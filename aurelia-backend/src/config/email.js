/**
 * Centralised email configuration for the Aurelia website.
 *
 * Separate recipient per country tab (change independently in the backend .env):
 *   AURELIA_INDIA_ENQUIRY_EMAIL — every India (Pune) form submission
 *   AURELIA_DUBAI_ENQUIRY_EMAIL — every Dubai form submission
 *
 * Safe fallback chain when a country-specific variable is missing:
 *   country var → legacy AURELIA_ENQUIRY_EMAIL → default address.
 *
 * SMTP credentials stay shared for both countries and never leave the backend.
 */

const DEFAULT_ENQUIRY_EMAIL = "lugaresujal99@gmail.com";

const pick = (value) => (value || "").trim();

/** Legacy single recipient — kept only as a fallback. */
const legacyEmail = pick(process.env.AURELIA_ENQUIRY_EMAIL) || DEFAULT_ENQUIRY_EMAIL;

/** India (Pune) recipient. */
const indiaEmail = pick(process.env.AURELIA_INDIA_ENQUIRY_EMAIL) || legacyEmail;

/** Dubai recipient. */
const dubaiEmail = pick(process.env.AURELIA_DUBAI_ENQUIRY_EMAIL) || legacyEmail;

/**
 * Resolves the recipient for a submission from its country/tab.
 * Accepts the validated values used by the routes:
 *   market:  'Pune' | 'Dubai'
 *   country: 'India' | 'Dubai'
 * Falls back to the legacy recipient when no tab is provided.
 */
function resolveRecipient({ market, country } = {}) {
  const tab =
    country === "India" || country === "Dubai"
      ? country
      : market === "Pune"
        ? "India"
        : market === "Dubai"
          ? "Dubai"
          : undefined;

  if (tab === "India") return indiaEmail;
  if (tab === "Dubai") return dubaiEmail;
  return legacyEmail;
}

const smtp = {
  host: process.env.SMTP_HOST || "smtp.gmail.com",
  port: Number(process.env.SMTP_PORT || 587),
  secure:
    String(process.env.SMTP_SECURE || "").toLowerCase() === "true" ||
    Number(process.env.SMTP_PORT || 587) === 465,
  user: (process.env.SMTP_USER || "").trim(),
  pass: process.env.SMTP_PASS || "",
};

/** True when real SMTP credentials are configured (otherwise dev transport is used). */
const isSmtpConfigured = Boolean(smtp.user && smtp.pass);

module.exports = {
  DEFAULT_ENQUIRY_EMAIL,
  indiaEmail,
  dubaiEmail,
  legacyEmail,
  /** @deprecated use indiaEmail / dubaiEmail / resolveRecipient() */
  enquiryEmail: legacyEmail,
  resolveRecipient,
  smtp,
  isSmtpConfigured,
};
