/**
 * Bootstraps the first Super Admin from environment variables.
 * Env remains the source of initial credentials — nothing is hardcoded.
 * Runs once when the admins collection is empty (idempotent, race-safe).
 */

const Admin = require("../models/Admin");

async function seedAdminFromEnv() {
  try {
    const count = await Admin.countDocuments();
    if (count > 0) return;

    const email = (process.env.AURELIA_ADMIN_EMAIL || "").trim().toLowerCase();
    const password = process.env.AURELIA_ADMIN_PASSWORD || "";
    const username = (process.env.AURELIA_ADMIN_USERNAME || "").trim();

    if (!email || !password) {
      console.warn(
        "[auth] No admin account seeded. Set AURELIA_ADMIN_EMAIL and AURELIA_ADMIN_PASSWORD in .env to enable the Settings APIs."
      );
      return;
    }

    await Admin.create({
      email,
      username: username || "Aurelia Admin",
      passwordHash: await Admin.hashPassword(password),
      role: "Super Admin",
      active: true,
    });

    console.log(`[auth] Seeded Super Admin account: ${email}`);
  } catch (err) {
    // Duplicate key = another instance seeded it first.
    if (err && err.code !== 11000) {
      console.warn("[auth] Admin bootstrap failed:", err.message);
    }
  }
}

module.exports = { seedAdminFromEnv };
