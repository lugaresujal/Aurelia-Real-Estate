/**
 * Public website customer authentication routes (`/user-auth/*`).
 *
 * Strictly separate from CMS Admin authentication (`/auth/*` + `Admin`),
 * preserving all existing CMS admin logins, settings, and enquiry flows.
 *
 * Endpoints:
 *   POST /user-auth/register
 *   POST /user-auth/login
 *   GET  /user-auth/me
 *   POST /user-auth/logout
 *   POST /user-auth/forgot-password
 *   GET  /user-auth/reset-password/verify
 *   POST /user-auth/reset-password
 *   GET  /user-auth/google/config
 *   GET  /user-auth/google
 *   GET  /user-auth/google/callback
 *   POST /user-auth/google/exchange
 *   POST /user-auth/google/token
 */

const crypto = require("crypto");
const express = require("express");
const User = require("../models/User");
const {
  validateName,
  validateEmail,
  validatePhone,
  EMAIL_RE,
} = require("../lib/validateEnquiry");
const {
  signUserToken,
  signStatePayload,
  verifyStatePayload,
  readBearer,
  requireUserAuth,
  getJwtSecret,
} = require("../middleware/userAuth");
const { sendPasswordResetEmail } = require("../services/userAuthEmail");
const jwt = require("jsonwebtoken");

const router = express.Router();

const RESET_TTL_MINUTES = Math.max(
  5,
  Number(process.env.PASSWORD_RESET_EXPIRES_MINUTES || 30)
);
const OAUTH_EXCHANGE_TTL_MS = 90 * 1000;
const MAX_PENDING_OAUTH = 500;

const WEAK_PASSWORDS = new Set([
  "password",
  "password1",
  "password123",
  "12345678",
  "123456789",
  "qwerty123",
  "abcd1234",
  "letmein1",
  "welcome1",
  "aurelia123",
]);

// Ephemeral single-use handoff store for Google OAuth callback -> frontend exchange.
const pendingOAuthExchanges = new Map();

// Test hook so unit/integration tests can verify Google OAuth handling without live Google HTTP.
let googleHttpOverride = null;

function __setGoogleClientOverride(fn) {
  googleHttpOverride = typeof fn === "function" ? fn : null;
}

const text = (v) => (v === undefined || v === null ? "" : String(v).trim());

function sha256Hex(raw) {
  return crypto.createHash("sha256").update(String(raw)).digest("hex");
}

function validatePassword(password) {
  const pw = String(password || "");
  if (!pw || !pw.trim()) return "Please enter a password.";
  if (pw.length < 8) return "Password must be at least 8 characters.";
  if (pw.length > 128) return "Password must be 128 characters or fewer.";
  if (!/[A-Za-z]/.test(pw) || !/[0-9]/.test(pw)) {
    return "Password must include both letters and numbers.";
  }
  if (WEAK_PASSWORDS.has(pw.toLowerCase())) {
    return "Please choose a stronger password that is not easy to guess.";
  }
  return "";
}

function maskEmail(email) {
  const clean = text(email).toLowerCase();
  const at = clean.indexOf("@");
  if (at <= 1) return clean;
  const local = clean.slice(0, at);
  const domain = clean.slice(at + 1);
  return `${local[0]}${"*".repeat(Math.min(5, local.length - 1))}${
    local.length > 2 ? local[local.length - 1] : ""
  }@${domain}`;
}

const ALLOWED_DEV_ORIGINS = new Set([
  "http://localhost:5173",
  "http://127.0.0.1:5173",
  "http://localhost:5174",
  "http://127.0.0.1:5174",
  "http://localhost:5175",
  "http://127.0.0.1:5175",
  "http://localhost:4173",
  "http://127.0.0.1:4173",
  "http://localhost:4174",
  "http://127.0.0.1:4174",
]);

function getConfiguredClientOrigins() {
  return (process.env.CLIENT_URL || "http://localhost:5173")
    .split(",")
    .map((o) => o.trim().replace(/\/$/, ""))
    .filter(Boolean);
}

function resolveClientBaseUrl(req, preferredOrigin) {
  const configured = getConfiguredClientOrigins();
  const candidates = [preferredOrigin, req.headers.origin]
    .map((v) => text(v).replace(/\/$/, ""))
    .filter(Boolean);

  for (const candidate of candidates) {
    if (configured.includes(candidate) || ALLOWED_DEV_ORIGINS.has(candidate)) {
      return candidate;
    }
  }
  return configured[0] || "http://localhost:5173";
}

function sanitizeNextPath(raw) {
  const next = text(raw);
  if (!next || !next.startsWith("/") || next.startsWith("//")) return "/";
  if (/[\r\n]/.test(next)) return "/";
  return next;
}

function normalizeMarket(value) {
  const v = text(value);
  if (v === "Pune" || v === "Dubai") return v;
  if (v.toLowerCase() === "india") return "Pune";
  return "";
}

function getGoogleConfig(req) {
  const clientId = text(process.env.GOOGLE_CLIENT_ID);
  const clientSecret = text(process.env.GOOGLE_CLIENT_SECRET);
  const configuredCallback = text(
    process.env.GOOGLE_CALLBACK_URL || process.env.GOOGLE_REDIRECT_URI
  );

  let callbackUrl = configuredCallback;
  if (!callbackUrl && req) {
    const proto = text(req.headers["x-forwarded-proto"]) || req.protocol || "http";
    const host = text(req.headers["x-forwarded-host"]) || req.get("host") || "localhost:5000";
    callbackUrl = `${proto}://${host}/user-auth/google/callback`;
  }

  return {
    clientId,
    clientSecret,
    callbackUrl,
    enabled: Boolean(clientId && clientSecret),
  };
}

function pruneExpiredOAuthCodes() {
  const now = Date.now();
  for (const [k, entry] of pendingOAuthExchanges.entries()) {
    if (!entry || entry.exp <= now) {
      pendingOAuthExchanges.delete(k);
    }
  }
  while (pendingOAuthExchanges.size >= MAX_PENDING_OAUTH) {
    const oldestKey = pendingOAuthExchanges.keys().next().value;
    if (!oldestKey) break;
    pendingOAuthExchanges.delete(oldestKey);
  }
}

async function upsertGoogleUser({ sub, email, emailVerified, name, picture, market }) {
  const googleId = text(sub);
  const normalizedEmail = text(email).toLowerCase();

  if (!googleId || !normalizedEmail || !EMAIL_RE.test(normalizedEmail)) {
    const err = new Error("Google account did not return a valid email address.");
    err.status = 400;
    throw err;
  }

  if (emailVerified === false || emailVerified === "false") {
    const err = new Error(
      "Your Google email address is not verified. Please verify it with Google first."
    );
    err.status = 403;
    throw err;
  }

  let isNewUser = false;
  let user = await User.findOne({ googleId });

  if (!user) {
    user = await User.findOne({ email: normalizedEmail });
    if (user) {
      // Safely link an existing local account without clearing passwordHash or phone.
      user.googleId = googleId;
      user.emailVerified = true;
      user.authProvider = user.passwordHash ? "both" : "google";
      if (!user.avatar && picture) user.avatar = text(picture).slice(0, 600);
      if (!user.name && name) user.name = text(name).slice(0, 120);
    }
  } else {
    // Keep profile image fresh when available and still missing/updated from Google.
    if (picture && (!user.avatar || user.avatar.includes("googleusercontent.com"))) {
      user.avatar = text(picture).slice(0, 600);
    }
    user.emailVerified = true;
  }

  if (!user) {
    isNewUser = true;
    const derivedName =
      text(name).slice(0, 120) ||
      normalizedEmail.split("@")[0].replace(/[._-]+/g, " ").trim() ||
      "Aurelia Member";

    user = new User({
      name: derivedName,
      email: normalizedEmail,
      googleId,
      avatar: text(picture).slice(0, 600),
      authProvider: "google",
      emailVerified: true,
      marketPreference: normalizeMarket(market),
    });
  }

  if (user.active === false) {
    const err = new Error("This account has been deactivated. Please contact Aurelia support.");
    err.status = 403;
    throw err;
  }

  user.lastLogin = new Date();
  await user.save();

  return { user, isNewUser };
}

async function exchangeGoogleCode({ code, clientId, clientSecret, redirectUri }) {
  if (googleHttpOverride) {
    return googleHttpOverride("exchangeCode", { code, clientId, clientSecret, redirectUri });
  }

  const body = new URLSearchParams({
    code,
    client_id: clientId,
    client_secret: clientSecret,
    redirect_uri: redirectUri,
    grant_type: "authorization_code",
  });

  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: body.toString(),
  });

  const tokenData = await tokenRes.json().catch(() => ({}));
  if (!tokenRes.ok || !tokenData.access_token) {
    const detail = tokenData.error_description || tokenData.error || "Token exchange failed";
    throw new Error(`Google authentication failed (${detail}).`);
  }

  const infoRes = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
    headers: { Authorization: `Bearer ${tokenData.access_token}` },
  });
  const profile = await infoRes.json().catch(() => ({}));
  if (!infoRes.ok || !profile.sub || !profile.email) {
    throw new Error("Could not retrieve verified profile information from Google.");
  }

  return profile;
}

async function verifyGoogleIdToken({ idToken, expectedClientId }) {
  if (googleHttpOverride) {
    return googleHttpOverride("verifyIdToken", { idToken, expectedClientId });
  }

  const url = `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`;
  const res = await fetch(url);
  const payload = await res.json().catch(() => ({}));
  if (!res.ok || !payload.sub || !payload.email) {
    throw new Error("Invalid Google credential token.");
  }
  if (expectedClientId && payload.aud !== expectedClientId) {
    throw new Error("Google token audience mismatch.");
  }
  return payload;
}

// ------------------------------------------------------------------ register
router.post("/register", async (req, res) => {
  try {
    const body = req.body || {};
    const name = text(body.name).replace(/\s+/g, " ");
    const email = text(body.email).toLowerCase();
    const countryCode = text(body.countryCode);
    const rawPhone = text(body.phone);
    const password = String(body.password || "");
    const confirmPassword = String(body.confirmPassword || "");
    const acceptTerms = body.acceptTerms !== false; // forms require acceptance
    const marketPreference = normalizeMarket(body.market);

    const fieldErrors = {};

    const nameErr = validateName(name, { label: "full name" });
    if (nameErr) fieldErrors.name = nameErr;

    const emailErr = validateEmail(email, { required: true });
    if (emailErr) fieldErrors.email = emailErr;

    const phoneErr = validatePhone(rawPhone, { required: true, countryCode });
    if (phoneErr) fieldErrors.phone = phoneErr;

    const pwErr = validatePassword(password);
    if (pwErr) fieldErrors.password = pwErr;

    if (!confirmPassword) {
      fieldErrors.confirmPassword = "Please confirm your password.";
    } else if (confirmPassword !== password) {
      fieldErrors.confirmPassword = "Passwords do not match.";
    }

    if (body.acceptTerms !== undefined && !acceptTerms) {
      fieldErrors.terms = "You must agree to the Terms of Service and Privacy Policy.";
    }

    const firstError = Object.values(fieldErrors)[0];
    if (firstError) {
      return res.status(400).json({
        success: false,
        message: firstError,
        fieldErrors,
      });
    }

    const existing = await User.findOne({ email });
    if (existing) {
      return res.status(409).json({
        success: false,
        code: "email_exists",
        message:
          existing.authProvider === "google" && !existing.passwordHash
            ? "An account with this email already exists via Google Sign-In. Continue with Google or use Forgot Password to set a password."
            : "An account with this email address already exists. Please sign in instead.",
        fieldErrors: {
          email: "This email address is already registered.",
        },
      });
    }

    const formattedPhone = rawPhone.startsWith("+")
      ? rawPhone
      : countryCode
        ? `${countryCode} ${rawPhone}`.trim()
        : rawPhone;

    const user = new User({
      name,
      email,
      phone: formattedPhone,
      countryCode,
      passwordHash: await User.hashPassword(password),
      authProvider: "local",
      marketPreference,
      lastLogin: new Date(),
    });

    await user.save();

    const token = signUserToken(user, { remember: true });

    return res.status(201).json({
      success: true,
      token,
      user: user.toSafeProfile(),
      message: "Your Aurelia account has been created.",
    });
  } catch (err) {
    if (err && err.code === 11000) {
      return res.status(409).json({
        success: false,
        code: "email_exists",
        message: "An account with this email address already exists.",
      });
    }
    console.error("[user-auth] Register failed:", err.message);
    return res.status(500).json({
      success: false,
      message: "Could not create your account right now. Please try again.",
    });
  }
});

// --------------------------------------------------------------------- login
router.post("/login", async (req, res) => {
  try {
    const body = req.body || {};
    const email = text(body.email).toLowerCase();
    const password = String(body.password || "");
    const remember = Boolean(body.remember);

    if (!email) {
      return res.status(400).json({
        success: false,
        message: "Please enter your email address.",
        fieldErrors: { email: "Please enter your email address." },
      });
    }

    if (!EMAIL_RE.test(email)) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid email address.",
        fieldErrors: { email: "Please enter a valid email address." },
      });
    }

    if (!password) {
      return res.status(400).json({
        success: false,
        message: "Please enter your password.",
        fieldErrors: { password: "Please enter your password." },
      });
    }

    const user = await User.findOne({ email });
    if (!user) {
      return res.status(401).json({
        success: false,
        code: "invalid_credentials",
        message: "Invalid email or password.",
      });
    }

    if (user.active === false) {
      return res.status(403).json({
        success: false,
        code: "inactive_account",
        message: "This account is inactive. Please contact Aurelia support.",
      });
    }

    if (!user.passwordHash) {
      return res.status(401).json({
        success: false,
        code: "google_only_account",
        message:
          "This account was created with Google Sign-In. Click 'Continue with Google' or reset your password to add a password.",
      });
    }

    const matched = await user.verifyPassword(password);
    if (!matched) {
      return res.status(401).json({
        success: false,
        code: "invalid_credentials",
        message: "Invalid email or password.",
      });
    }

    user.lastLogin = new Date();
    await user.save();

    const token = signUserToken(user, { remember });

    return res.json({
      success: true,
      token,
      user: user.toSafeProfile(),
    });
  } catch (err) {
    console.error("[user-auth] Login failed:", err.message);
    return res.status(500).json({
      success: false,
      message: "Sign-in failed right now. Please try again.",
    });
  }
});

// ------------------------------------------------------------------------ me
router.get("/me", requireUserAuth, (req, res) => {
  res.json({
    success: true,
    user: req.user.toSafeProfile(),
  });
});

// -------------------------------------------------------------------- logout
router.post("/logout", async (req, res) => {
  try {
    const token = readBearer(req);
    if (token) {
      const payload = jwt.verify(token, getJwtSecret());
      if (payload && payload.type === "user" && payload.sub) {
        const user = await User.findById(payload.sub);
        if (user && (user.tokenVersion || 0) === payload.tv) {
          user.tokenVersion = (user.tokenVersion || 0) + 1;
          await user.save();
        }
      }
    }
  } catch {
    // Expired or already-invalidated token — still clear cleanly on logout.
  }

  return res.json({
    success: true,
    message: "Signed out successfully.",
  });
});

// ----------------------------------------------------------- forgot-password
router.post("/forgot-password", async (req, res) => {
  try {
    const body = req.body || {};
    const email = text(body.email).toLowerCase();

    if (!email) {
      return res.status(400).json({
        success: false,
        message: "Please enter your email address.",
      });
    }

    if (!EMAIL_RE.test(email) || email.length > 254 || /\s/.test(email)) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid email address.",
      });
    }

    const user = await User.findOne({ email });
    const genericMessage =
      "If an account exists for that email address, we have sent password reset instructions.";

    if (!user || user.active === false) {
      return res.json({ success: true, message: genericMessage });
    }

    const rawToken = crypto.randomBytes(32).toString("hex");
    user.resetTokenHash = sha256Hex(rawToken);
    user.resetTokenExpiresAt = new Date(
      Date.now() + RESET_TTL_MINUTES * 60 * 1000
    );
    user.resetUsedAt = null;
    await user.save();

    const clientBase = resolveClientBaseUrl(req, body.origin);
    const resetUrl = `${clientBase}/#/reset-password?token=${encodeURIComponent(
      rawToken
    )}`;

    try {
      await sendPasswordResetEmail({
        to: user.email,
        name: user.name,
        resetUrl,
        expiresMinutes: RESET_TTL_MINUTES,
      });
    } catch (mailErr) {
      console.error("[user-auth] Failed to send password reset email:", mailErr.message);
      return res.status(502).json({
        success: false,
        message:
          "Unable to send the password reset email right now. Please try again shortly.",
      });
    }

    return res.json({
      success: true,
      message: genericMessage,
    });
  } catch (err) {
    console.error("[user-auth] Forgot password failed:", err.message);
    return res.status(500).json({
      success: false,
      message: "Could not process password reset right now. Please try again.",
    });
  }
});

// ---------------------------------------------------- reset-password verify
router.get("/reset-password/verify", async (req, res) => {
  try {
    const token = text(req.query.token);
    if (!token || token.length < 20) {
      return res.status(400).json({
        success: false,
        valid: false,
        code: "invalid_token",
        message: "This password reset link is invalid.",
      });
    }

    const user = await User.findOne({ resetTokenHash: sha256Hex(token) });
    if (!user || user.active === false) {
      return res.status(400).json({
        success: false,
        valid: false,
        code: "invalid_token",
        message: "This password reset link is invalid or has already been replaced.",
      });
    }

    if (user.resetUsedAt) {
      return res.status(400).json({
        success: false,
        valid: false,
        code: "used_token",
        message: "This password reset link has already been used. Please request a new one.",
      });
    }

    if (!user.resetTokenExpiresAt || user.resetTokenExpiresAt.getTime() <= Date.now()) {
      return res.status(400).json({
        success: false,
        valid: false,
        code: "expired_token",
        message: "This password reset link has expired. Please request a new one.",
      });
    }

    return res.json({
      success: true,
      valid: true,
      email: maskEmail(user.email),
    });
  } catch (err) {
    console.error("[user-auth] Verify reset token failed:", err.message);
    return res.status(500).json({
      success: false,
      valid: false,
      message: "Could not validate your reset link. Please try again.",
    });
  }
});

// ------------------------------------------------------------ reset-password
router.post("/reset-password", async (req, res) => {
  try {
    const body = req.body || {};
    const token = text(body.token);
    const password = String(body.password || "");
    const confirmPassword = String(body.confirmPassword || "");

    if (!token || token.length < 20) {
      return res.status(400).json({
        success: false,
        code: "invalid_token",
        message: "This password reset link is invalid.",
      });
    }

    const user = await User.findOne({ resetTokenHash: sha256Hex(token) });
    if (!user || user.active === false) {
      return res.status(400).json({
        success: false,
        code: "invalid_token",
        message: "This password reset link is invalid or has already been replaced.",
      });
    }

    if (user.resetUsedAt) {
      return res.status(400).json({
        success: false,
        code: "used_token",
        message: "This password reset link has already been used. Please request a new one.",
      });
    }

    if (!user.resetTokenExpiresAt || user.resetTokenExpiresAt.getTime() <= Date.now()) {
      return res.status(400).json({
        success: false,
        code: "expired_token",
        message: "This password reset link has expired. Please request a new one.",
      });
    }

    const pwErr = validatePassword(password);
    if (pwErr) {
      return res.status(400).json({
        success: false,
        message: pwErr,
        fieldErrors: { password: pwErr },
      });
    }

    if (!confirmPassword) {
      return res.status(400).json({
        success: false,
        message: "Please confirm your new password.",
        fieldErrors: { confirmPassword: "Please confirm your new password." },
      });
    }

    if (confirmPassword !== password) {
      return res.status(400).json({
        success: false,
        message: "Passwords do not match.",
        fieldErrors: { confirmPassword: "Passwords do not match." },
      });
    }

    user.passwordHash = await User.hashPassword(password);
    user.resetUsedAt = new Date();
    user.tokenVersion = (user.tokenVersion || 0) + 1;
    if (user.authProvider === "google") {
      user.authProvider = "both";
    }
    await user.save();

    return res.json({
      success: true,
      message: "Your password has been updated. You can now sign in with your new password.",
    });
  } catch (err) {
    console.error("[user-auth] Reset password failed:", err.message);
    return res.status(500).json({
      success: false,
      message: "Could not reset your password right now. Please try again.",
    });
  }
});

// ------------------------------------------------------------- google config
router.get("/google/config", (req, res) => {
  const { enabled, clientId, callbackUrl } = getGoogleConfig(req);
  res.json({
    success: true,
    enabled,
    clientId: enabled ? clientId : "",
    callbackUrl,
  });
});

// ----------------------------------------------------------- google redirect
router.get("/google", (req, res) => {
  const mode = text(req.query.mode) === "register" ? "register" : "login";
  const nextPath = sanitizeNextPath(req.query.next);
  const market = normalizeMarket(req.query.market);
  const originHint = text(req.query.origin) || text(req.headers.referer);
  let parsedOrigin = "";
  if (originHint) {
    try {
      parsedOrigin = new URL(originHint).origin;
    } catch {
      parsedOrigin = originHint;
    }
  }

  const clientBase = resolveClientBaseUrl(req, parsedOrigin);
  const googleCfg = getGoogleConfig(req);

  if (!googleCfg.enabled) {
    const errMsg =
      "Google Sign-In is not configured on the server yet. Please configure GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in the backend .env file.";
    return res.redirect(
      `${clientBase}/#/${mode}?auth_error=${encodeURIComponent(errMsg)}`
    );
  }

  const state = signStatePayload({
    mode,
    next: nextPath,
    market,
    clientBase,
    nonce: crypto.randomBytes(12).toString("hex"),
  });

  const authParams = new URLSearchParams({
    client_id: googleCfg.clientId,
    redirect_uri: googleCfg.callbackUrl,
    response_type: "code",
    scope: "openid email profile",
    prompt: "select_account",
    access_type: "online",
    state,
  });

  return res.redirect(
    `https://accounts.google.com/o/oauth2/v2/auth?${authParams.toString()}`
  );
});

// ----------------------------------------------------------- google callback
router.get("/google/callback", async (req, res) => {
  const stateData = verifyStatePayload(req.query.state);
  const mode = stateData && stateData.mode === "register" ? "register" : "login";
  const clientBase =
    (stateData && stateData.clientBase) || resolveClientBaseUrl(req);
  const nextPath = sanitizeNextPath(stateData && stateData.next);

  const redirectError = (message) =>
    res.redirect(
      `${clientBase}/#/${mode}?auth_error=${encodeURIComponent(message)}`
    );

  if (req.query.error) {
    const errCode = text(req.query.error);
    const msg =
      errCode === "access_denied"
        ? "Google sign-in was cancelled."
        : "Google sign-in could not be completed. Please try again.";
    return redirectError(msg);
  }

  if (!stateData) {
    return redirectError("Your Google sign-in session expired. Please try again.");
  }

  const code = text(req.query.code);
  if (!code) {
    return redirectError("Google sign-in did not return an authorization code.");
  }

  const googleCfg = getGoogleConfig(req);
  if (!googleCfg.enabled) {
    return redirectError("Google Sign-In is not configured on the server.");
  }

  try {
    const profile = await exchangeGoogleCode({
      code,
      clientId: googleCfg.clientId,
      clientSecret: googleCfg.clientSecret,
      redirectUri: googleCfg.callbackUrl,
    });

    const { user, isNewUser } = await upsertGoogleUser({
      sub: profile.sub,
      email: profile.email,
      emailVerified: profile.email_verified,
      name: profile.name,
      picture: profile.picture,
      market: stateData.market,
    });

    const token = signUserToken(user, { remember: true });

    pruneExpiredOAuthCodes();
    const oauthCode = crypto.randomBytes(24).toString("hex");
    pendingOAuthExchanges.set(oauthCode, {
      token,
      user: user.toSafeProfile(),
      isNewUser,
      next: nextPath,
      exp: Date.now() + OAUTH_EXCHANGE_TTL_MS,
    });

    return res.redirect(
      `${clientBase}/#/${mode}?oauth_code=${encodeURIComponent(oauthCode)}`
    );
  } catch (err) {
    console.error("[user-auth] Google callback failed:", err.message);
    return redirectError(
      err.message || "Google authentication failed. Please try again."
    );
  }
});

// ----------------------------------------------------------- google exchange
router.post("/google/exchange", (req, res) => {
  pruneExpiredOAuthCodes();
  const code = text((req.body || {}).code);
  if (!code) {
    return res.status(400).json({
      success: false,
      message: "Missing Google sign-in verification code.",
    });
  }

  const entry = pendingOAuthExchanges.get(code);
  pendingOAuthExchanges.delete(code); // strictly single-use

  if (!entry || entry.exp <= Date.now()) {
    return res.status(400).json({
      success: false,
      message: "Your Google sign-in session expired. Please try again.",
    });
  }

  return res.json({
    success: true,
    token: entry.token,
    user: entry.user,
    isNewUser: entry.isNewUser,
    next: entry.next,
  });
});

// -------------------------------------------------------------- google token
router.post("/google/token", async (req, res) => {
  try {
    const body = req.body || {};
    const idToken = text(body.credential || body.idToken);
    if (!idToken) {
      return res.status(400).json({
        success: false,
        message: "Missing Google credential token.",
      });
    }

    const googleCfg = getGoogleConfig(req);
    if (!googleCfg.clientId) {
      return res.status(503).json({
        success: false,
        message: "Google Sign-In is not configured on the server yet.",
      });
    }

    const profile = await verifyGoogleIdToken({
      idToken,
      expectedClientId: googleCfg.clientId,
    });

    const { user, isNewUser } = await upsertGoogleUser({
      sub: profile.sub,
      email: profile.email,
      emailVerified: profile.email_verified,
      name: profile.name,
      picture: profile.picture,
      market: body.market,
    });

    const token = signUserToken(user, { remember: true });

    return res.json({
      success: true,
      token,
      user: user.toSafeProfile(),
      isNewUser,
    });
  } catch (err) {
    console.error("[user-auth] Google token verification failed:", err.message);
    return res.status(err.status || 401).json({
      success: false,
      message: err.message || "Google authentication failed.",
    });
  }
});

module.exports = router;
module.exports.validatePassword = validatePassword;
module.exports.upsertGoogleUser = upsertGoogleUser;
module.exports.__setGoogleClientOverride = __setGoogleClientOverride;
