/**
 * Settings API for the CMS Settings module.
 *
 * GET    /settings            — full settings (secrets stripped) [any admin]
 * PUT    /settings            — update one section               [Super Admin]
 * POST   /settings/email/test — send a test email with the SAVED config
 * GET    /settings/activity   — settings change log              [any admin]
 * GET    /settings/status     — DB / SMTP / backup status        [any admin]
 *
 * Secrets: SMTP passwords are stored AES-encrypted and never returned.
 * Validation runs on the server for every field; SMTP credential changes
 * are verified against the server before they are applied.
 */

const router = require("express").Router();
const nodemailer = require("nodemailer");
const mongoose = require("mongoose");

const Setting = require("../models/Setting");
const SettingsActivity = require("../models/SettingsActivity");
const Enquiry = require("../models/Enquiry");
const Subscriber = require("../models/Subscriber");
const { requireAuth, requireSuperAdmin } = require("../middleware/auth");
const { rateLimit } = require("../middleware/rateLimit");
const {
  validateSection,
  changesSmtpCredentials,
} = require("../lib/validateSettings");
const { encryptSecret, decryptSecret } = require("../lib/secrets");
const {
  getAppSettings,
  invalidateSettings,
  getEffectiveSmtp,
  getEffectiveFrom,
  sanitizeSettings,
  dbReady,
} = require("../services/appSettings");
const { resetTransporter } = require("../services/enquiryEmail");

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const testEmailLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 5,
  message: "Too many test emails. Wait a minute and try again.",
});

const SECTION_LABELS = {
  website: "Website configuration",
  markets: "India & Dubai configuration",
  email: "Email configuration",
  notifications: "Notification settings",
  social: "Social media",
  contact: "Contact information",
  seo: "SEO settings",
};

function fieldNames(data) {
  return Object.keys(data || {})
    .map((k) => k.split(".").pop())
    .join(", ");
}

async function verifySmtp(host, port, secure, user, pass) {
  const transport = nodemailer.createTransport({
    host,
    port: Number(port),
    secure: Boolean(secure),
    auth: { user, pass },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
  });
  await transport.verify();
}

// ---------------------------------------------------------- public read
router.get("/public", async (_req, res) => {
  try {
    const settings = await getAppSettings();
    if (!settings) {
      return res.json({ success: true, settings: null, database: "disconnected" });
    }
    const safe = sanitizeSettings(settings);
    return res.json({
      success: true,
      database: "connected",
      settings: {
        website: safe.website || {},
        markets: safe.markets || {},
        social: safe.social || {},
        contact: safe.contact || {},
        seo: safe.seo || {},
      },
    });
  } catch (err) {
    console.error("[settings] public GET failed:", err.message);
    return res.status(500).json({ success: false, message: "Could not load public settings." });
  }
});

// ------------------------------------------------------------------ read
router.get("/", requireAuth, async (req, res) => {
  try {
    const settings = await getAppSettings();
    if (!settings) {
      return res.status(503).json({
        success: false,
        message:
          "Settings storage is unavailable — the database is not connected.",
      });
    }
    return res.json({ success: true, settings: sanitizeSettings(settings) });
  } catch (err) {
    console.error("[settings] GET failed:", err.message);
    return res.status(500).json({
      success: false,
      message: "Could not load settings. Try again.",
    });
  }
});

// ----------------------------------------------------------------- write
router.put("/", requireAuth, requireSuperAdmin, async (req, res) => {
  try {
    const body = req.body || {};
    const section = String(body.section || "");
    const data = body.data;

    if (!section || typeof data !== "object" || data === null || Array.isArray(data)) {
      return res.status(400).json({
        success: false,
        message: "Provide a settings section and its data.",
      });
    }

    const result = validateSection(section, data);
    if (result.error) {
      return res.status(400).json({ success: false, message: result.error });
    }

    const doc = await getAppSettings();
    if (!doc) {
      return res.status(503).json({
        success: false,
        message:
          "Settings storage is unavailable — the database is not connected.",
      });
    }

    const patch = { ...result.data };
    const detailParts = [];

    // ---------------------------------------------------------- email
    if (section === "email") {
      const current = doc.email || {};
      const newPassword = result.password; // null → keep stored password
      const envSmtp = require("../config/email").smtp;

      const finalUser = patch["email.user"] || "";
      const storedPass = decryptSecret(current.passEnc || "");
      const usingEnvPass = Boolean(
        newPassword === null &&
          !storedPass &&
          envSmtp.pass &&
          finalUser === (envSmtp.user || "") &&
          patch["email.host"] === (envSmtp.host || "smtp.gmail.com") &&
          Number(patch["email.port"]) === Number(envSmtp.port || 587) &&
          Boolean(patch["email.secure"]) === Boolean(envSmtp.secure)
      );
      const finalPass =
        newPassword !== null ? newPassword : storedPass || (usingEnvPass ? envSmtp.pass : "");

      const credsChanged =
        newPassword !== null ||
        finalUser !== (current.user || "") ||
        patch["email.host"] !== (current.host || "") ||
        Number(patch["email.port"]) !== Number(current.port || 587) ||
        Boolean(patch["email.secure"]) !== Boolean(current.secure);

      if (finalUser && !finalPass) {
        return res.status(400).json({
          success: false,
          message:
            "Set an SMTP password to activate these credentials, or clear the SMTP username to keep using the .env defaults.",
        });
      }

      if (newPassword !== null && !finalUser) {
        return res.status(400).json({
          success: false,
          message: "SMTP username is required when setting a password.",
        });
      }

      // Verify changed credentials BEFORE applying them.
      if (credsChanged && finalUser && finalPass) {
        try {
          await verifySmtp(
            patch["email.host"],
            patch["email.port"],
            patch["email.secure"],
            finalUser,
            finalPass
          );
        } catch (err) {
          return res.status(400).json({
            success: false,
            message: `SMTP verification failed — settings were not saved. ${
              err.message || ""
            }`.trim(),
          });
        }
      }

      if (newPassword !== null) {
        patch["email.passEnc"] = encryptSecret(newPassword);
      } else if (!finalUser) {
        patch["email.passEnc"] = ""; // credentials cleared → env fallback
      } else {
        patch["email.passEnc"] = current.passEnc || ""; // unchanged
      }

      detailParts.push(fieldNames(patch));
      if (newPassword !== null) detailParts.push("password");
    } else {
      detailParts.push(fieldNames(patch));
    }

    // ------------------------------------------------------------ save
    patch.updatedBy = req.admin.email;
    patch.updatedAt = new Date();

    await Setting.updateOne(
      { key: "global" },
      { $set: patch },
      { upsert: false }
    );

    invalidateSettings();
    if (section === "email") resetTransporter();

    await SettingsActivity.record({
      adminEmail: req.admin.email,
      adminName: req.admin.username,
      action: `Updated ${SECTION_LABELS[section] || section}`,
      section,
      detail: `Changed: ${detailParts.filter(Boolean).join(", ")}`.slice(0, 300),
    });

    const fresh = await getAppSettings();
    return res.json({
      success: true,
      message: `${SECTION_LABELS[section] || "Settings"} saved.`,
      settings: sanitizeSettings(fresh),
    });
  } catch (err) {
    console.error("[settings] PUT failed:", err.message);
    if (err.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "Settings were modified elsewhere. Reload and try again.",
      });
    }
    return res.status(500).json({
      success: false,
      message: "Could not save settings. Try again.",
    });
  }
});

// ----------------------------------------------------------- test email
router.post(
  "/email/test",
  requireAuth,
  requireSuperAdmin,
  testEmailLimiter,
  async (req, res) => {
    try {
      const body = req.body || {};
      const settings = await getAppSettings();

      let to = String(body.to || "").trim().toLowerCase();
      if (!to) {
        to =
          (settings && settings.email && settings.email.fromEmail) ||
          (settings && settings.email && settings.email.indiaRecipient) ||
          req.admin.email;
      }
      if (!EMAIL_RE.test(to)) {
        return res.status(400).json({
          success: false,
          message: "Enter a valid recipient email address.",
        });
      }

      const smtpCfg = await getEffectiveSmtp();
      const from = await getEffectiveFrom();
      const hasCreds = Boolean(smtpCfg.user && smtpCfg.pass);

      const transport = hasCreds
        ? nodemailer.createTransport({
            host: smtpCfg.host,
            port: Number(smtpCfg.port),
            secure: Boolean(smtpCfg.secure),
            auth: { user: smtpCfg.user, pass: smtpCfg.pass },
            connectionTimeout: 10000,
            greetingTimeout: 10000,
          })
        : nodemailer.createTransport({ jsonTransport: true });

      if (hasCreds) {
        try {
          await transport.verify();
        } catch (err) {
          return res.status(502).json({
            success: false,
            message: `Could not connect to the saved SMTP server: ${
              err.message || "verification failed"
            }`,
          });
        }
      }

      const info = await transport.sendMail({
        from,
        to,
        subject: "Aurelia Settings — test email",
        text: [
          "This is a test email from the Aurelia CMS Settings screen.",
          "",
          `SMTP source: ${smtpCfg.source}`,
          `Host: ${smtpCfg.host}:${smtpCfg.port}`,
          `Sent at: ${new Date().toISOString()}`,
          "",
          "If you received this, your email configuration works.",
        ].join("\n"),
        html: `
          <div style="font-family:Arial,sans-serif;background:#f2f2f2;padding:24px 0;">
            <div style="max-width:520px;margin:0 auto;background:#fff;border:1px solid #e3e3e3;border-radius:10px;overflow:hidden;">
              <div style="background:#141414;padding:18px 24px;">
                <p style="margin:0;color:#c9a227;font-size:18px;font-weight:bold;letter-spacing:2px;">AURELIA</p>
                <p style="margin:6px 0 0;color:#fff;font-size:12px;">Settings test email</p>
              </div>
              <div style="padding:22px 24px;">
                <h2 style="margin:0 0 8px;font-size:16px;color:#141414;">Your email configuration works</h2>
                <p style="margin:0;font-size:13px;color:#555;">This test was sent using the configuration saved in the CMS Settings screen (source: <strong>${smtpCfg.source}</strong>, host ${smtpCfg.host}:${smtpCfg.port}).</p>
                <p style="margin:14px 0 0;font-size:12px;color:#888;">Sent at ${new Date().toISOString()}</p>
              </div>
            </div>
          </div>`,
      });

      await SettingsActivity.record({
        adminEmail: req.admin.email,
        adminName: req.admin.username,
        action: "Sent test email",
        section: "email",
        detail: `Test email → ${to} (source: ${smtpCfg.source})`,
      });

      return res.json({
        success: true,
        dev: !hasCreds,
        messageId: info.messageId || "",
        to,
        smtpSource: smtpCfg.source,
        message: hasCreds
          ? `Test email sent to ${to}.`
          : `SMTP credentials are not configured — the email was generated but NOT delivered. Save SMTP credentials in this tab first.`,
      });
    } catch (err) {
      console.error("[settings] Test email failed:", err.message);
      return res.status(502).json({
        success: false,
        message: `Test email failed: ${err.message || "unknown error"}`,
      });
    }
  }
);

// -------------------------------------------------------------- activity
router.get("/activity", requireAuth, async (req, res) => {
  try {
    if (!dbReady()) {
      return res.json({ success: true, activities: [], database: "disconnected" });
    }
    const rows = await SettingsActivity.find()
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();
    return res.json({ success: true, activities: rows, database: "connected" });
  } catch (err) {
    console.error("[settings] Activity read failed:", err.message);
    return res.status(500).json({
      success: false,
      message: "Could not load the activity log.",
    });
  }
});

// --------------------------------------------------------------- status
router.get("/status", requireAuth, async (req, res) => {
  try {
    const connected = dbReady();
    const smtpCfg = await getEffectiveSmtp();
    const settings = connected ? await getAppSettings() : null;

    let counts = null;
    if (connected) {
      const [enquiries, subscribers] = await Promise.all([
        Enquiry.countDocuments(),
        Subscriber.countDocuments(),
      ]);
      counts = { enquiries, subscribers };
    }

    return res.json({
      success: true,
      status: {
        database: connected ? "connected" : "disconnected",
        databaseName:
          connected && mongoose.connection.name
            ? mongoose.connection.name
            : "",
        smtpConfigured: Boolean(smtpCfg.user && smtpCfg.pass),
        smtpSource: smtpCfg.source,
        settingsSaved: Boolean(settings),
        settingsUpdatedBy: (settings && settings.updatedBy) || "",
        settingsUpdatedAt: (settings && settings.updatedAt) || null,
        counts,
        backups: "MongoDB Atlas + JSON Exports",
        lastBackup: (settings && settings.lastBackupAt) || null,
      },
    });
  } catch (err) {
    console.error("[settings] Status failed:", err.message);
    return res.status(500).json({
      success: false,
      message: "Could not read the system status.",
    });
  }
});

// --------------------------------------------------------------- exports
router.get("/export", requireAuth, requireSuperAdmin, async (req, res) => {
  try {
    const settings = await getAppSettings();
    if (!settings) {
      return res.status(503).json({
        success: false,
        message: "Settings export is unavailable — the database is not connected.",
      });
    }
    const now = new Date();
    await Setting.updateOne({ key: "global" }, { $set: { lastBackupAt: now } });
    invalidateSettings();
    await SettingsActivity.record({
      adminEmail: req.admin.email,
      adminName: req.admin.username,
      action: "Exported settings backup",
      section: "backup",
      detail: "Downloaded sanitized Settings JSON (secrets excluded)",
    });
    return res.json({
      success: true,
      exportedAt: now.toISOString(),
      settings: sanitizeSettings(settings),
    });
  } catch (err) {
    console.error("[settings] Export settings failed:", err.message);
    return res.status(500).json({
      success: false,
      message: "Could not export settings.",
    });
  }
});

router.get("/export/enquiries", requireAuth, requireSuperAdmin, async (req, res) => {
  try {
    if (!dbReady()) {
      return res.status(503).json({
        success: false,
        message: "Enquiry export is unavailable — the database is not connected.",
      });
    }
    const now = new Date();
    const enquiries = await Enquiry.find().sort({ createdAt: -1 }).lean();
    await Setting.updateOne({ key: "global" }, { $set: { lastBackupAt: now } });
    invalidateSettings();
    await SettingsActivity.record({
      adminEmail: req.admin.email,
      adminName: req.admin.username,
      action: "Exported enquiry data",
      section: "backup",
      detail: `Exported ${enquiries.length} enquiry record(s)`,
    });
    return res.json({
      success: true,
      exportedAt: now.toISOString(),
      count: enquiries.length,
      enquiries,
    });
  } catch (err) {
    console.error("[settings] Export enquiries failed:", err.message);
    return res.status(500).json({
      success: false,
      message: "Could not export enquiry data.",
    });
  }
});

router.get("/export/subscribers", requireAuth, requireSuperAdmin, async (req, res) => {
  try {
    if (!dbReady()) {
      return res.status(503).json({
        success: false,
        message: "Subscriber export is unavailable — the database is not connected.",
      });
    }
    const now = new Date();
    const subscribers = await Subscriber.find().sort({ createdAt: -1 }).lean();
    await Setting.updateOne({ key: "global" }, { $set: { lastBackupAt: now } });
    invalidateSettings();
    await SettingsActivity.record({
      adminEmail: req.admin.email,
      adminName: req.admin.username,
      action: "Exported subscriber data",
      section: "backup",
      detail: `Exported ${subscribers.length} subscriber record(s)`,
    });
    return res.json({
      success: true,
      exportedAt: now.toISOString(),
      count: subscribers.length,
      subscribers,
    });
  } catch (err) {
    console.error("[settings] Export subscribers failed:", err.message);
    return res.status(500).json({
      success: false,
      message: "Could not export subscriber data.",
    });
  }
});

module.exports = router;
