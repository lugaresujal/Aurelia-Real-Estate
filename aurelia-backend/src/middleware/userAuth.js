/**
 * JWT authentication middleware for public website customer accounts (`User`).
 * Uses `type: "user"` in JWT claims so customer tokens and CMS Admin tokens can
 * never be confused or cross-accepted.
 */

const crypto = require("crypto");
const jwt = require("jsonwebtoken");
const User = require("../models/User");

let devUserSecret = null;

function getJwtSecret() {
  const configured = (process.env.JWT_SECRET || "").trim();
  if (configured) return configured;

  if (!devUserSecret) {
    devUserSecret = crypto.randomBytes(32).toString("hex");
    console.warn(
      "[user-auth] JWT_SECRET is not set — using a temporary development secret. Set JWT_SECRET in .env."
    );
  }
  return devUserSecret;
}

function signUserToken(user, { remember = false } = {}) {
  const expiresIn = remember
    ? process.env.USER_JWT_REMEMBER_EXPIRES || "30d"
    : process.env.USER_JWT_EXPIRES || "7d";

  return jwt.sign(
    {
      sub: String(user._id),
      tv: user.tokenVersion || 0,
      type: "user",
    },
    getJwtSecret(),
    { expiresIn }
  );
}

function signStatePayload(payload, ttlSeconds = 300) {
  const data = {
    ...payload,
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  const encoded = Buffer.from(JSON.stringify(data), "utf8").toString("base64url");
  const sig = crypto
    .createHmac("sha256", getJwtSecret())
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

function verifyStatePayload(stateToken) {
  const raw = String(stateToken || "").trim();
  const dot = raw.indexOf(".");
  if (dot <= 0) return null;

  const encoded = raw.slice(0, dot);
  const sig = raw.slice(dot + 1);
  if (!encoded || !sig) return null;

  const expected = crypto
    .createHmac("sha256", getJwtSecret())
    .update(encoded)
    .digest("base64url");

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (
    sigBuf.length !== expBuf.length ||
    !crypto.timingSafeEqual(sigBuf, expBuf)
  ) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
    if (!parsed || typeof parsed.exp !== "number") return null;
    if (Math.floor(Date.now() / 1000) > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

function readBearer(req) {
  const header = req.headers.authorization || "";
  if (header.startsWith("Bearer ")) return header.slice(7).trim();
  return "";
}

async function requireUserAuth(req, res, next) {
  const token = readBearer(req);
  if (!token) {
    return res.status(401).json({
      success: false,
      code: "no_session",
      message: "Please sign in to continue.",
    });
  }

  let payload;
  try {
    payload = jwt.verify(token, getJwtSecret());
  } catch {
    return res.status(401).json({
      success: false,
      code: "invalid_session",
      message: "Your session has expired. Please sign in again.",
    });
  }

  if (!payload || payload.type !== "user" || !payload.sub) {
    return res.status(401).json({
      success: false,
      code: "invalid_session",
      message: "Invalid user session. Please sign in again.",
    });
  }

  try {
    const user = await User.findById(payload.sub);
    if (!user || user.active === false) {
      return res.status(401).json({
        success: false,
        code: "invalid_session",
        message: "This account is no longer active.",
      });
    }
    if ((user.tokenVersion || 0) !== payload.tv) {
      return res.status(401).json({
        success: false,
        code: "invalid_session",
        message: "Your session has ended. Please sign in again.",
      });
    }
    req.user = user;
    return next();
  } catch (err) {
    console.error("[user-auth] Session lookup failed:", err.message);
    return res.status(500).json({
      success: false,
      message: "Could not verify your session. Please try again.",
    });
  }
}

module.exports = {
  getJwtSecret,
  signUserToken,
  signStatePayload,
  verifyStatePayload,
  readBearer,
  requireUserAuth,
};
