/**
 * JWT authentication for Settings / account endpoints.
 * Tokens embed the admin id, role and a tokenVersion — a password change or
 * "log out everywhere" bumps the version and instantly invalidates old tokens.
 * Password hashes, JWT secrets and tokens are never returned to clients
 * beyond the token the caller authenticated with.
 */

const crypto = require("crypto");
const jwt = require("jsonwebtoken");
const Admin = require("../models/Admin");

let devSecret = null;

function getSecret() {
  const configured = (process.env.JWT_SECRET || "").trim();
  if (configured) return configured;

  if (!devSecret) {
    devSecret = crypto.randomBytes(32).toString("hex");
    console.warn(
      "[auth] JWT_SECRET is not set — using a temporary development secret. Tokens are invalidated on every restart. Set JWT_SECRET in .env."
    );
  }
  return devSecret;
}

function signToken(admin) {
  return jwt.sign(
    {
      sub: String(admin._id),
      tv: admin.tokenVersion || 0,
      role: admin.role,
    },
    getSecret(),
    { expiresIn: process.env.JWT_EXPIRES || "12h" }
  );
}

function readBearer(req) {
  const header = req.headers.authorization || "";
  if (header.startsWith("Bearer ")) return header.slice(7).trim();
  return "";
}

async function requireAuth(req, res, next) {
  const token = readBearer(req);
  if (!token) {
    return res.status(401).json({
      success: false,
      code: "no_session",
      message: "Sign in to access this area.",
    });
  }

  let payload;
  try {
    payload = jwt.verify(token, getSecret());
  } catch {
    return res.status(401).json({
      success: false,
      code: "invalid_session",
      message: "Your session expired. Sign in again.",
    });
  }

  try {
    const admin = await Admin.findById(payload.sub);
    if (!admin || admin.active === false) {
      return res.status(401).json({
        success: false,
        code: "invalid_session",
        message: "Your account is no longer active.",
      });
    }
    if ((admin.tokenVersion || 0) !== payload.tv) {
      return res.status(401).json({
        success: false,
        code: "invalid_session",
        message: "Your session was ended. Sign in again.",
      });
    }
    req.admin = admin;
    return next();
  } catch (err) {
    console.error("[auth] Session lookup failed:", err.message);
    return res.status(500).json({
      success: false,
      message: "Could not verify your session. Try again.",
    });
  }
}

function requireSuperAdmin(req, res, next) {
  if (!req.admin || req.admin.role !== "Super Admin") {
    return res.status(403).json({
      success: false,
      code: "forbidden",
      message: "Only Super Admins can change these settings.",
    });
  }
  return next();
}

function requireEditor(req, res, next) {
  if (!req.admin || !["Super Admin", "Editor"].includes(req.admin.role)) {
    return res.status(403).json({
      success: false,
      code: "forbidden",
      message: "Viewer accounts cannot modify content.",
    });
  }
  return next();
}

module.exports = { signToken, requireAuth, requireSuperAdmin, requireEditor };
