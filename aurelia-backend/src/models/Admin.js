/**
 * Admin account used to authenticate Settings / account APIs.
 * Passwords are bcrypt-hashed; the hash is never returned by any API.
 */

const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const adminSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 200,
    },
    username: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
    },
    passwordHash: {
      type: String,
      required: true,
    },
    role: {
      type: String,
      enum: ["Super Admin", "Editor", "Viewer"],
      default: "Super Admin",
    },
    active: {
      type: Boolean,
      default: true,
    },
    // Bumped on password change / "log out everywhere" — invalidates old JWTs.
    tokenVersion: {
      type: Number,
      default: 0,
    },
    lastLogin: {
      type: Date,
    },
    // Recent failed sign-in attempts (own account only, never exposed publicly).
    failedLogins: {
      type: [{ at: Date, ip: String }],
      default: [],
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: { createdAt: "createdAt", updatedAt: "updatedAt" },
    collection: "admins",
    toJSON: {
      transform(doc, ret) {
        delete ret.passwordHash;
        delete ret.__v;
        return ret;
      },
    },
  }
);

adminSchema.methods.verifyPassword = function verifyPassword(password) {
  return bcrypt.compare(String(password || ""), this.passwordHash);
};

adminSchema.statics.hashPassword = function hashPassword(password) {
  return bcrypt.hash(String(password), 12);
};

module.exports = mongoose.models.Admin || mongoose.model("Admin", adminSchema);
