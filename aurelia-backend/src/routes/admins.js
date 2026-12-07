/**
 * Admin user management (CMS "Admin users" screen).
 *
 *   GET    /admins       — list (Super Admin)
 *   POST   /admins       — create (Super Admin)
 *   PUT    /admins/:id   — update role/active/username/email/password (Super Admin)
 *   DELETE /admins/:id   — remove (Super Admin, not yourself)
 *
 * Password hashes are never returned.
 */

const router = require("express").Router();
const Admin = require("../models/Admin");
const { requireAuth, requireSuperAdmin } = require("../middleware/auth");
const SettingsActivity = require("../models/SettingsActivity");

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function profile(admin) {
  return {
    id: String(admin._id),
    name: admin.username,
    username: admin.username,
    email: admin.email,
    role: admin.role,
    active: admin.active !== false,
    lastLogin: admin.lastLogin || null,
    createdAt: admin.createdAt,
  };
}

router.get("/", requireAuth, requireSuperAdmin, async (_req, res) => {
  try {
    const docs = await Admin.find({}).sort({ createdAt: 1 }).limit(200);
    return res.json({ success: true, rows: docs.map(profile) });
  } catch (err) {
    console.error("[admins] list failed:", err.message);
    return res.status(500).json({ success: false, message: "Could not load admin users." });
  }
});

router.post("/", requireAuth, requireSuperAdmin, async (req, res) => {
  try {
    const body = req.body || {};
    const email = String(body.email || "").trim().toLowerCase();
    const username = String(body.name || body.username || "").trim();
    const password = String(body.password || "");

    if (!EMAIL_RE.test(email)) {
      return res.status(400).json({ success: false, message: "Enter a valid email address." });
    }
    if (username.length < 2) {
      return res.status(400).json({ success: false, message: "Name must be at least 2 characters." });
    }
    if (password.length < 8) {
      return res.status(400).json({ success: false, message: "Password must be at least 8 characters." });
    }
    const taken = await Admin.findOne({ email });
    if (taken) {
      return res.status(409).json({ success: false, message: "That email address is already in use." });
    }

    const doc = await Admin.create({
      email,
      username,
      passwordHash: await Admin.hashPassword(password),
      role: ["Super Admin", "Editor", "Viewer"].includes(body.role) ? body.role : "Editor",
      active: body.active !== false,
    });

    await SettingsActivity.record({
      adminEmail: req.admin.email,
      adminName: req.admin.username,
      action: "Created admin user",
      section: "users",
      detail: email,
    });

    return res.status(201).json({ success: true, row: profile(doc) });
  } catch (err) {
    console.error("[admins] create failed:", err.message);
    return res.status(500).json({ success: false, message: "Could not create the admin user." });
  }
});

router.put("/:id", requireAuth, requireSuperAdmin, async (req, res) => {
  try {
    const doc = await Admin.findById(req.params.id);
    if (!doc) {
      return res.status(404).json({ success: false, message: "Admin user not found." });
    }

    const body = req.body || {};
    const changes = [];

    if (body.name != null || body.username != null) {
      const username = String(body.name ?? body.username).trim();
      if (username.length >= 2 && username !== doc.username) {
        doc.username = username.slice(0, 80);
        changes.push("name");
      }
    }

    if (body.email != null) {
      const email = String(body.email).trim().toLowerCase();
      if (EMAIL_RE.test(email) && email !== doc.email) {
        const taken = await Admin.findOne({ email });
        if (taken && String(taken._id) !== String(doc._id)) {
          return res.status(409).json({ success: false, message: "That email address is already in use." });
        }
        doc.email = email;
        changes.push("email");
      }
    }

    if (body.role != null && ["Super Admin", "Editor", "Viewer"].includes(body.role)) {
      if (body.role !== doc.role) {
        // Never demote yourself out of Super Admin accidentally.
        if (String(doc._id) !== String(req.admin._id) || body.role === "Super Admin") {
          doc.role = body.role;
          changes.push("role");
        }
      }
    }

    if (body.active != null) {
      const active = !!body.active;
      if (String(doc._id) === String(req.admin._id) && !active) {
        return res.status(400).json({ success: false, message: "You cannot deactivate your own account." });
      }
      if (doc.active !== active) {
        doc.active = active;
        changes.push("active");
      }
    }

    if (body.password) {
      const password = String(body.password);
      if (password.length < 8) {
        return res.status(400).json({ success: false, message: "Password must be at least 8 characters." });
      }
      doc.passwordHash = await Admin.hashPassword(password);
      doc.tokenVersion = (doc.tokenVersion || 0) + 1;
      changes.push("password");
    }

    if (!changes.length) {
      return res.json({ success: true, row: profile(doc), message: "No changes to save." });
    }

    await doc.save();

    await SettingsActivity.record({
      adminEmail: req.admin.email,
      adminName: req.admin.username,
      action: `Updated admin user (${changes.join(", ")})`,
      section: "users",
      detail: doc.email,
    });

    return res.json({ success: true, row: profile(doc) });
  } catch (err) {
    console.error("[admins] update failed:", err.message);
    return res.status(500).json({ success: false, message: "Could not update the admin user." });
  }
});

router.delete("/:id", requireAuth, requireSuperAdmin, async (req, res) => {
  try {
    const doc = await Admin.findById(req.params.id);
    if (!doc) {
      return res.status(404).json({ success: false, message: "Admin user not found." });
    }
    if (String(doc._id) === String(req.admin._id)) {
      return res.status(400).json({ success: false, message: "You cannot delete your own account." });
    }
    await doc.deleteOne();

    await SettingsActivity.record({
      adminEmail: req.admin.email,
      adminName: req.admin.username,
      action: "Deleted admin user",
      section: "users",
      detail: doc.email,
    });

    return res.json({ success: true });
  } catch (err) {
    console.error("[admins] delete failed:", err.message);
    return res.status(500).json({ success: false, message: "Could not delete the admin user." });
  }
});

module.exports = router;
