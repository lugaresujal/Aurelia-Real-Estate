/**
 * Public website customer account model (`users` collection).
 * Strictly separate from CMS `admins` (`Admin.js`).
 *
 * Sensitive fields (`passwordHash`, `resetTokenHash`, etc.) are stripped by
 * `toJSON` / `toSafeProfile()` and are never returned by API responses.
 */

const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 254,
    },
    phone: {
      type: String,
      trim: true,
      default: "",
      maxlength: 32,
    },
    countryCode: {
      type: String,
      trim: true,
      default: "",
      maxlength: 12,
    },
    passwordHash: {
      type: String,
      default: "",
    },
    googleId: {
      type: String,
      trim: true,
      index: { unique: true, sparse: true },
    },
    avatar: {
      type: String,
      trim: true,
      default: "",
      maxlength: 600,
    },
    authProvider: {
      type: String,
      enum: ["local", "google", "both"],
      default: "local",
    },
    emailVerified: {
      type: Boolean,
      default: false,
    },
    marketPreference: {
      type: String,
      enum: ["Pune", "Dubai", ""],
      default: "",
    },
    role: {
      type: String,
      enum: ["user"],
      default: "user",
    },
    active: {
      type: Boolean,
      default: true,
    },
    // Bumped on password reset / logout — invalidates earlier customer JWTs.
    tokenVersion: {
      type: Number,
      default: 0,
    },
    lastLogin: {
      type: Date,
      default: null,
    },
    resetTokenHash: {
      type: String,
      default: "",
      index: true,
    },
    resetTokenExpiresAt: {
      type: Date,
      default: null,
    },
    resetUsedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: { createdAt: "createdAt", updatedAt: "updatedAt" },
    collection: "users",
    toJSON: {
      transform(_doc, ret) {
        delete ret.passwordHash;
        delete ret.resetTokenHash;
        delete ret.resetTokenExpiresAt;
        delete ret.resetUsedAt;
        delete ret.__v;
        return ret;
      },
    },
  }
);

userSchema.methods.verifyPassword = function verifyPassword(password) {
  if (!this.passwordHash) return Promise.resolve(false);
  return bcrypt.compare(String(password || ""), this.passwordHash);
};

userSchema.statics.hashPassword = function hashPassword(password) {
  return bcrypt.hash(String(password), 12);
};

userSchema.methods.toSafeProfile = function toSafeProfile() {
  return {
    id: String(this._id),
    name: this.name,
    email: this.email,
    phone: this.phone || "",
    countryCode: this.countryCode || "",
    avatar: this.avatar || "",
    authProvider: this.authProvider || "local",
    emailVerified: Boolean(this.emailVerified),
    marketPreference: this.marketPreference || "",
    createdAt: this.createdAt,
    lastLogin: this.lastLogin,
  };
};

module.exports = mongoose.models.User || mongoose.model("User", userSchema);
