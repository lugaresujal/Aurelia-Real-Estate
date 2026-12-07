/**
 * Admin authentication endpoints (used by the CMS Settings module).
 *
 * POST /auth/login        — email + password → JWT (bcrypt, generic errors)
 * GET  /auth/me           — own profile + login activity
 * POST /auth/profile      — change username / email (current password required)
 * POST /auth/password     — change password (current password, strength rules)
 * POST /auth/logout-all   — invalidate every other session (tokenVersion++)
 *
 * Never exposes password hashes, JWT secrets or other users' data.
 */

const router = require("express").Router();
const Admin = require("../models/Admin");
const SettingsActivity = require("../models/SettingsActivity");
const { signToken, requireAuth } = require("../middleware/auth");

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const MAX_FAILED = 10;

const clientIp = (req) =>
  (req.headers["x-forwarded-for"] || "").split(",")[0].trim() ||
  req.ip ||
  req.socket.remoteAddress ||
  "unknown";

const profile = (admin) => ({
  email: admin.email,
  username: admin.username,
  role: admin.role,
  createdAt: admin.createdAt,
  lastLogin: admin.lastLogin || null,
  tokenVersion: admin.tokenVersion || 0,
});

const loginActivity = (admin) => ({
  lastLogin: admin.lastLogin || null,
  failedLogins: (admin.failedLogins || []).map((f) => ({
    at: f.at,
    ip: f.ip || "",
  })),
});

async function recordFailed(admin, ip) {
  try {
    const list = (admin.failedLogins || []).slice();
    list.unshift({ at: new Date(), ip });
    admin.failedLogins = list.slice(0, MAX_FAILED);
    await admin.save();
  } catch (err) {
    console.warn("[auth] Could not record failed login:", err.message);
  }
}

function passwordProblem(password) {
  const pw = String(password || "");
  if (pw.length < 8) return "Password must be at least 8 characters.";
  if (pw.length > 200) return "Password is too long.";
  if (!/[a-zA-Z]/.test(pw)) return "Password must contain a letter.";
  if (!/[0-9]/.test(pw)) return "Password must contain a number.";
  return "";
}

// ------------------------------------------------------------------ login
router.post("/login", async (req, res) => {
  try {
    const body = req.body || {};
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");

    if (!email || !password || !EMAIL_RE.test(email)) {
      return res.status(401).json({
        success: false,
        message: "Email or password is incorrect.",
      });
    }

    const admin = await Admin.findOne({ email });

    if (!admin || admin.active === false) {
      // Same generic message — never reveal which accounts exist.
      return res.status(401).json({
        success: false,
        message: "Email or password is incorrect.",
      });
    }

    const ok = await admin.verifyPassword(password);
    if (!ok) {
      await recordFailed(admin, clientIp(req));
      return res.status(401).json({
        success: false,
        message: "Email or password is incorrect.",
      });
    }

    admin.lastLogin = new Date();
    await admin.save();

    return res.json({
      success: true,
      token: signToken(admin),
      admin: profile(admin),
      loginActivity: loginActivity(admin),
    });
  } catch (err) {
    console.error("[auth] Login failed:", err.message);
    return res.status(500).json({
      success: false,
      message: "Sign-in is unavailable right now. Try again shortly.",
    });
  }
});

// -------------------------------------------------------------------- me
router.get("/me", requireAuth, async (req, res) => {
  res.json({
    success: true,
    admin: profile(req.admin),
    loginActivity: loginActivity(req.admin),
  });
});

// --------------------------------------------------------------- profile
router.post("/profile", requireAuth, async (req, res) => {
  try {
    const body = req.body || {};
    const currentPassword = String(body.currentPassword || "");
    const newUsername = typeof body.username === "string" ? body.username.trim() : "";
    const newEmail = String(body.email || "").trim().toLowerCase();

    if (!currentPassword) {
      return res.status(400).json({
        success: false,
        message: "Enter your current password to confirm this change.",
      });
    }

    const ok = await req.admin.verifyPassword(currentPassword);
    if (!ok) {
      return res.status(401).json({
        success: false,
        message: "Current password is incorrect.",
      });
    }

    const changes = [];
    const update = {};

    if (newUsername && newUsername !== req.admin.username) {
      if (newUsername.length < 2) {
        return res.status(400).json({
          success: false,
          message: "Username must be at least 2 characters.",
        });
      }
      update.username = newUsername.slice(0, 80);
      changes.push("username");
    }

    if (newEmail && newEmail !== req.admin.email) {
      if (!EMAIL_RE.test(newEmail)) {
        return res.status(400).json({
          success: false,
          message: "Enter a valid email address.",
        });
      }
      const taken = await Admin.findOne({ email: newEmail });
      if (taken && String(taken._id) !== String(req.admin._id)) {
        return res.status(409).json({
          success: false,
          message: "That email address is already in use.",
        });
      }
      update.email = newEmail;
      changes.push("email");
    }

    if (!changes.length) {
      return res.json({
        success: true,
        admin: profile(req.admin),
        message: "No changes to save.",
      });
    }

    Object.assign(req.admin, update);
    await req.admin.save();

    await SettingsActivity.record({
      adminEmail: req.admin.email,
      adminName: req.admin.username,
      action: `Updated ${changes.join(" and ")}`,
      section: "account",
      detail: `Profile change (${changes.join(", ")})`,
    });

    return res.json({
      success: true,
      admin: profile(req.admin),
      message: "Profile updated.",
    });
  } catch (err) {
    console.error("[auth] Profile update failed:", err.message);
    return res.status(500).json({
      success: false,
      message: "Could not update the profile. Try again.",
    });
  }
});

// -------------------------------------------------------------- password
router.post("/password", requireAuth, async (req, res) => {
  try {
    const body = req.body || {};
    const currentPassword = String(body.currentPassword || "");
    const newPassword = String(body.newPassword || "");

    if (!currentPassword) {
      return res.status(400).json({
        success: false,
        message: "Enter your current password.",
      });
    }

    const ok = await req.admin.verifyPassword(currentPassword);
    if (!ok) {
      return res.status(401).json({
        success: false,
        message: "Current password is incorrect.",
      });
    }

    const problem = passwordProblem(newPassword);
    if (problem) {
      return res.status(400).json({ success: false, message: problem });
    }
    if (newPassword === currentPassword) {
      return res.status(400).json({
        success: false,
        message: "The new password must be different from the current one.",
      });
    }

    req.admin.passwordHash = await Admin.hashPassword(newPassword);
    req.admin.tokenVersion = (req.admin.tokenVersion || 0) + 1; // end other sessions
    await req.admin.save();

    await SettingsActivity.record({
      adminEmail: req.admin.email,
      adminName: req.admin.username,
      action: "Changed password",
      section: "security",
      detail: "Password updated; other sessions were signed out.",
    });

    // Fresh token so the current session continues immediately.
    return res.json({
      success: true,
      token: signToken(req.admin),
      admin: profile(req.admin),
      message: "Password changed. Other sessions were signed out.",
    });
  } catch (err) {
    console.error("[auth] Password change failed:", err.message);
    return res.status(500).json({
      success: false,
      message: "Could not change the password. Try again.",
    });
  }
});

// ------------------------------------------------------------ logout-all
router.post("/logout-all", requireAuth, async (req, res) => {
  try {
    req.admin.tokenVersion = (req.admin.tokenVersion || 0) + 1;
    await req.admin.save();

    await SettingsActivity.record({
      adminEmail: req.admin.email,
      adminName: req.admin.username,
      action: "Signed out other sessions",
      section: "security",
      detail: "All other sessions were invalidated.",
    });

    return res.json({
      success: true,
      token: signToken(req.admin), // keep this session alive
      message: "All other sessions were signed out.",
    });
  } catch (err) {
    console.error("[auth] logout-all failed:", err.message);
    return res.status(500).json({
      success: false,
      message: "Could not sign out other sessions. Try again.",
    });
  }
});

module.exports = router;
