/**
 * Application settings service.
 *
 * - Loads/creates the single "global" Setting document from MongoDB.
 * - Caches it briefly so every enquiry e-mail does not hit the database.
 * - Exposes *effective* values: database override → environment fallback
 *   (env remains the bootstrap source, exactly as before).
 *
 * Returns null whenever the database is unavailable or
 * AURELIA_SETTINGS_DISABLE=1 (used by the test-suite for hermetic runs),
 * so all pre-existing env-based behaviour is preserved.
 */

const mongoose = require("mongoose");
const Setting = require("../models/Setting");
const { decryptSecret } = require("../lib/secrets");

const CACHE_TTL_MS = 10_000;

// Required lazily so environment overrides (and the test-suite's
// withEmailConfig helper) are always observed at call time.
function envEmail() {
  return require("../config/email");
}

let cache = null;
let cacheAt = 0;

function dbReady() {
  return mongoose.connection.readyState === 1;
}

function settingsDisabled() {
  return process.env.AURELIA_SETTINGS_DISABLE === "1";
}

function envFlag(name, fallback) {
  const raw = process.env[name];
  if (raw === undefined || raw === "") return fallback;
  return String(raw).toLowerCase() !== "false";
}

/** Initial values seeded from the environment (bootstrap source). */
function buildDefaults() {
  const { smtp, indiaEmail, dubaiEmail, legacyEmail } = envEmail();
  const from =
    process.env.SMTP_FROM && !/your-(?:gmail-account|smtp-user)@gmail\.com/i.test(process.env.SMTP_FROM)
      ? process.env.SMTP_FROM
      : "";
  let fromEmail = "";
  let fromName = "";
  if (from) {
    const m = from.match(/^\s*"?([^"<]+?)"?\s*<([^>]+)>\s*$/);
    if (m) {
      fromName = m[1].trim();
      fromEmail = m[2].trim();
    } else {
      fromEmail = from.trim();
    }
  }

  const conf = envFlag("AURELIA_CUSTOMER_CONFIRMATION", true);

  return {
    key: "global",
    website: {
      name: "Aurelia Real Estate",
      logoUrl: "",
      faviconUrl: "",
      contactEmail: legacyEmail,
      contactPhone: "",
      defaultMarket: "Pune",
      maintenanceMode: false,
      footerCopyright: "© Aurelia Real Estate. All rights reserved.",
    },
    markets: {
      india: {
        contactEmail: indiaEmail,
        whatsapp: "",
        phone: "",
        address: "",
        displayName: "Aurelia India — Pune",
        tagline: "",
      },
      dubai: {
        contactEmail: dubaiEmail,
        whatsapp: "",
        phone: "",
        address: "",
        displayName: "Aurelia Dubai — UAE",
        tagline: "",
      },
    },
    email: {
      host: smtp.host,
      port: smtp.port,
      secure: smtp.secure,
      user: smtp.user,
      passEnc: "",
      fromEmail,
      fromName,
      indiaRecipient: indiaEmail,
      dubaiRecipient: dubaiEmail,
    },
    notifications: {
      newEnquiryEmail: true,
      newsletterEmail: true,
      customerConfirmation: conf,
    },
    social: { instagram: "", facebook: "", linkedin: "", youtube: "", others: [] },
    contact: {
      supportEmail: legacyEmail,
      supportPhone: "",
      businessName: "Aurelia Real Estate",
      businessHours: "",
      indiaAddress: "Camp, Pune - 411001, Maharashtra, India",
      dubaiAddress: "Business Bay, Dubai, United Arab Emirates",
    },
    seo: {
      metaTitle: "",
      metaDescription: "",
      keywords: "",
      ogImage: "",
      favicon: "",
      gaId: "",
      searchConsole: "",
    },
    lastBackupAt: null,
    updatedBy: "",
  };
}

function invalidateSettings() {
  cache = null;
  cacheAt = 0;
}

/**
 * Returns the settings document or null when unavailable.
 * Never throws — callers always fall back to environment values.
 */
async function getAppSettings() {
  if (settingsDisabled() || !dbReady()) return null;

  if (cache && Date.now() - cacheAt < CACHE_TTL_MS) return cache;

  try {
    let doc = await Setting.findOne({ key: "global" });
    if (!doc) {
      doc = await Setting.create(buildDefaults());
    }
    cache = doc;
    cacheAt = Date.now();
    return doc;
  } catch (err) {
    console.warn("[settings] Could not load settings:", err.message);
    return null;
  }
}

/** Effective SMTP configuration: DB override (password saved) → env. */
async function getEffectiveSmtp() {
  const { smtp } = envEmail();
  const envSmtp = {
    host: smtp.host,
    port: smtp.port,
    secure: smtp.secure,
    user: smtp.user,
    pass: smtp.pass,
    source: "env",
  };

  const s = await getAppSettings();
  if (!s || !s.email || !s.email.passEnc) return envSmtp;

  const pass = decryptSecret(s.email.passEnc);
  if (!s.email.user || !pass) return envSmtp;

  return {
    host: s.email.host || envSmtp.host,
    port: Number(s.email.port) || envSmtp.port,
    secure:
      typeof s.email.secure === "boolean"
        ? s.email.secure
        : Number(s.email.port) === 465,
    user: s.email.user,
    pass,
    source: "settings",
  };
}

/** Effective enquiry recipients: DB override → env chain. */
async function getEffectiveRecipients() {
  const { indiaEmail, dubaiEmail, legacyEmail } = envEmail();
  const s = await getAppSettings();
  return {
    india:
      (s && s.email && s.email.indiaRecipient) || indiaEmail,
    dubai:
      (s && s.email && s.email.dubaiRecipient) || dubaiEmail,
    fallback: legacyEmail,
    source: s && s.email && (s.email.indiaRecipient || s.email.dubaiRecipient)
      ? "settings"
      : "env",
  };
}

/** Effective "From" header: DB override → SMTP_FROM → default. */
async function getEffectiveFrom() {
  const s = await getAppSettings();
  if (s && s.email && s.email.fromEmail) {
    const name = s.email.fromName || "Aurelia Website";
    return `"${name.replace(/"/g, "")}" <${s.email.fromEmail}>`;
  }
  const raw = (process.env.SMTP_FROM || "").trim();
  if (raw && !/your-(?:gmail-account|smtp-user)@gmail\.com/i.test(raw)) {
    return raw;
  }
  return `"Aurelia Website" <${(await getEffectiveSmtp()).user || "no-reply@aurelia.local"}>`;
}

/** Notification toggles: DB override → env default. */
async function getNotificationFlags() {
  const s = await getAppSettings();
  if (!s || !s.notifications) {
    return {
      newEnquiryEmail: true,
      newsletterEmail: true,
      customerConfirmation: envFlag("AURELIA_CUSTOMER_CONFIRMATION", true),
      source: "env",
    };
  }
  return {
    newEnquiryEmail: s.notifications.newEnquiryEmail !== false,
    newsletterEmail: s.notifications.newsletterEmail !== false,
    customerConfirmation: s.notifications.customerConfirmation !== false,
    source: "settings",
  };
}

/** API payload: full settings with every secret stripped. */
function sanitizeSettings(doc) {
  const { smtp } = envEmail();
  const plain = typeof doc.toJSON === "function" ? doc.toJSON() : { ...doc };
  const out = { ...plain };
  if (out.email) {
    out.email = { ...out.email };
    const hasDbPass = Boolean(out.email.passEnc);
    const hasEnvFallback = Boolean(
      !hasDbPass &&
        smtp.user &&
        smtp.pass &&
        (!out.email.user || out.email.user === smtp.user)
    );
    delete out.email.passEnc;
    out.email.smtpPassSet = hasDbPass || hasEnvFallback;
    out.email.smtpPassSource = hasDbPass ? "settings" : hasEnvFallback ? "env" : "none";
    out.email.smtpUserSet = Boolean(out.email.user);
  }
  return out;
}

module.exports = {
  getAppSettings,
  invalidateSettings,
  getEffectiveSmtp,
  getEffectiveRecipients,
  getEffectiveFrom,
  getNotificationFlags,
  sanitizeSettings,
  buildDefaults,
  dbReady,
  settingsDisabled,
};
