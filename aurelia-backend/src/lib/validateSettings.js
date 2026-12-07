/**
 * Server-side validation for every Settings section.
 * Each validator returns { error } or { data } (a whitelist-only patch).
 * Frontend validation is never trusted on its own.
 */

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const URL_RE = /^https?:\/\/[^\s/$.?#].[^\s]*$/i;
const GA_RE = /^(G-[A-Z0-9]{4,}|UA-\d{1,6}-\d{1,6})$/i;

const str = (v, max, fallback = "") =>
  typeof v === "string" ? v.trim().slice(0, max) : fallback;

const bool = (v, fallback = false) =>
  typeof v === "boolean" ? v : fallback;

const email = (v) => {
  const s = str(v, 200);
  if (!s) return { ok: true, value: "" };
  if (!EMAIL_RE.test(s)) return { ok: false, error: "Enter a valid email address." };
  return { ok: true, value: s.toLowerCase() };
};

const url = (v, label = "URL") => {
  const s = str(v, 500);
  if (!s) return { ok: true, value: "" };
  if (!URL_RE.test(s)) return { ok: false, error: `${label} must start with http:// or https://.` };
  return { ok: true, value: s };
};

const phone = (v, label = "Phone number") => {
  const s = str(v, 40);
  if (!s) return { ok: true, value: "" };
  if (!/^\+?[\d\s().-]+$/.test(s)) {
    return { ok: false, error: `${label} may only contain digits, +, spaces and hyphens.` };
  }
  const digits = s.replace(/\D/g, "");
  if (digits.length < 7 || digits.length > 15) {
    return { ok: false, error: `${label} must be 7 to 15 digits.` };
  }
  return { ok: true, value: s };
};

const port = (v) => {
  const n = Number(v);
  if (!Number.isInteger(n) || n < 1 || n > 65535) {
    return { ok: false, error: "Port must be a number between 1 and 65535." };
  }
  return { ok: true, value: n };
};

function validateWebsite(input) {
  const d = input || {};
  const name = str(d.name, 120);
  if (!name) return { error: "Website name is required." };
  const logo = url(d.logoUrl, "Logo URL");
  if (logo.error) return { error: logo.error };
  const favicon = url(d.faviconUrl, "Favicon URL");
  if (favicon.error) return { error: favicon.error };
  const contactEmail = email(d.contactEmail);
  if (contactEmail.error) return { error: `Website contact email: ${contactEmail.error}` };
  const contactPhone = phone(d.contactPhone, "Website phone number");
  if (contactPhone.error) return { error: contactPhone.error };
  const defaultMarket = d.defaultMarket === "Dubai" ? "Dubai" : "Pune";
  return {
    data: {
      "website.name": name,
      "website.logoUrl": logo.value,
      "website.faviconUrl": favicon.value,
      "website.contactEmail": contactEmail.value,
      "website.contactPhone": contactPhone.value,
      "website.defaultMarket": defaultMarket,
      "website.maintenanceMode": bool(d.maintenanceMode),
      "website.footerCopyright": str(d.footerCopyright, 300),
    },
  };
}

function validateMarket(prefix, input) {
  const d = input || {};
  const contact = email(d.contactEmail);
  if (contact.error) return { error: `${prefix} contact email: ${contact.error}` };
  const wa = phone(d.whatsapp, `${prefix} WhatsApp number`);
  if (wa.error) return { error: wa.error };
  const ph = phone(d.phone, `${prefix} phone number`);
  if (ph.error) return { error: ph.error };
  return {
    data: {
      [`${prefix}.contactEmail`]: contact.value,
      [`${prefix}.whatsapp`]: wa.value,
      [`${prefix}.phone`]: ph.value,
      [`${prefix}.address`]: str(d.address, 300),
      [`${prefix}.displayName`]: str(d.displayName, 120),
      [`${prefix}.tagline`]: str(d.tagline, 200),
    },
  };
}

function validateMarkets(input) {
  const d = input || {};
  const india = validateMarket("markets.india", d.india);
  if (india.error) return { error: india.error };
  const dubai = validateMarket("markets.dubai", d.dubai);
  if (dubai.error) return { error: dubai.error };
  return { data: { ...india.data, ...dubai.data } };
}

/**
 * SMTP section. `password` semantics:
 *  - undefined / ""  → keep the stored password (or env credentials)
 *  - non-empty       → new password (caller must verify SMTP before saving)
 */
function validateEmailSection(input) {
  const d = input || {};
  const host = str(d.host, 200);
  const p = port(d.port === undefined || d.port === "" ? 587 : d.port);
  if (p.error) return { error: p.error };

  const user = str(d.user, 200);
  if (user && !EMAIL_RE.test(user)) {
    return { error: "SMTP username must be a valid email address." };
  }

  const fromEmail = email(d.fromEmail);
  if (fromEmail.error) return { error: `Sender email: ${fromEmail.error}` };

  const india = email(d.indiaRecipient);
  if (india.error) return { error: `India enquiry recipient: ${india.error}` };
  const dubai = email(d.dubaiRecipient);
  if (dubai.error) return { error: `Dubai enquiry recipient: ${dubai.error}` };

  const password =
    typeof d.password === "string" && d.password.length > 0
      ? d.password
      : null; // null → keep existing

  if (password !== null && password.length < 6) {
    return { error: "SMTP password must be at least 6 characters." };
  }

  return {
    data: {
      "email.host": host || "smtp.gmail.com",
      "email.port": p.value,
      "email.secure": bool(d.secure, p.value === 465),
      "email.user": user,
      "email.fromEmail": fromEmail.value,
      "email.fromName": str(d.fromName, 120),
      "email.indiaRecipient": india.value,
      "email.dubaiRecipient": dubai.value,
    },
    password, // handled by the route (encryption + SMTP verify)
  };
}

function validateNotifications(input) {
  const d = input || {};
  return {
    data: {
      "notifications.newEnquiryEmail": bool(d.newEnquiryEmail, true),
      "notifications.newsletterEmail": bool(d.newsletterEmail, true),
      "notifications.customerConfirmation": bool(d.customerConfirmation, true),
    },
  };
}

function validateSocial(input) {
  const d = input || {};
  const out = {};
  for (const key of ["instagram", "facebook", "linkedin", "youtube"]) {
    const r = url(d[key], key.charAt(0).toUpperCase() + key.slice(1));
    if (r.error) return { error: r.error };
    out[`social.${key}`] = r.value;
  }

  const others = Array.isArray(d.others) ? d.others.slice(0, 8) : [];
  const cleanOthers = [];
  for (const item of others) {
    const label = str(item && item.label, 60);
    const r = url(item && item.url, "Link");
    if (r.error) return { error: r.error };
    if (label && r.value) cleanOthers.push({ label, url: r.value });
  }
  out["social.others"] = cleanOthers;
  return { data: out };
}

function validateContact(input) {
  const d = input || {};
  const supportEmail = email(d.supportEmail);
  if (supportEmail.error) return { error: supportEmail.error };
  const supportPhone = phone(d.supportPhone, "Support phone number");
  if (supportPhone.error) return { error: supportPhone.error };
  return {
    data: {
      "contact.supportEmail": supportEmail.value,
      "contact.supportPhone": supportPhone.value,
      "contact.businessName": str(d.businessName, 120),
      "contact.businessHours": str(d.businessHours, 200),
      "contact.indiaAddress": str(d.indiaAddress, 300),
      "contact.dubaiAddress": str(d.dubaiAddress, 300),
    },
  };
}

function validateSeo(input) {
  const d = input || {};
  const og = url(d.ogImage, "Open Graph image URL");
  if (og.error) return { error: og.error };
  const favicon = url(d.favicon, "Favicon URL");
  if (favicon.error) return { error: favicon.error };

  const gaId = str(d.gaId, 40);
  if (gaId && !GA_RE.test(gaId)) {
    return { error: "Google Analytics ID must look like G-XXXXXXX or UA-XXXXXXX-Y." };
  }

  return {
    data: {
      "seo.metaTitle": str(d.metaTitle, 120),
      "seo.metaDescription": str(d.metaDescription, 300),
      "seo.keywords": str(d.keywords, 500),
      "seo.ogImage": og.value,
      "seo.favicon": favicon.value,
      "seo.gaId": gaId,
      "seo.searchConsole": str(d.searchConsole, 256),
    },
  };
}

const SECTION_VALIDATORS = {
  website: validateWebsite,
  markets: validateMarkets,
  email: validateEmailSection,
  notifications: validateNotifications,
  social: validateSocial,
  contact: validateContact,
  seo: validateSeo,
};

function validateSection(section, data) {
  const fn = SECTION_VALIDATORS[section];
  if (!fn) return { error: "Unknown settings section." };
  return fn(data);
}

/** True when the payload changes SMTP credentials (needs verification). */
function changesSmtpCredentials(section, data) {
  if (section !== "email") return false;
  const d = data || {};
  return typeof d.password === "string" && d.password.length > 0;
}

module.exports = {
  validateSection,
  changesSmtpCredentials,
  SECTION_VALIDATORS,
  EMAIL_RE,
  URL_RE,
};
