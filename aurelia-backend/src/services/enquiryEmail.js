/**
 * Enquiry email service.
 *
 * Builds a clean, professional HTML + plain-text email for every website
 * form submission and delivers it to the country-specific recipient
 * (AURELIA_INDIA_ENQUIRY_EMAIL / AURELIA_DUBAI_ENQUIRY_EMAIL) through SMTP.
 */

const nodemailer = require("nodemailer");
const {
  getEffectiveSmtp,
  getEffectiveFrom,
  getEffectiveRecipients,
  getNotificationFlags,
} = require("./appSettings");
const { recordEmailLog } = require("./emailLog");
const { resolveContentRef, formatPrice } = require("../lib/contentRef");

const TYPE_LABELS = {
  property: "Property Enquiry",
  project: "Project Enquiry",
  contact: "Contact Enquiry",
  "get-in-touch": "Get In Touch Enquiry",
  "schedule-visit": "Schedule a Visit",
  "list-property": "List Property Submission",
  management: "Property Management Enquiry",
  career: "Career Application",
  newsletter: "Newsletter Subscription",
};

const escapeHtml = (value) =>
  String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

const text = (value) => (value === undefined || value === null ? "" : String(value).trim());

function resolveCountry(market, country) {
  if (country === "India" || country === "Dubai") return country;
  if (market === "Pune") return "India";
  if (market === "Dubai") return "Dubai";
  return "";
}

/** Splits "Name (Location)" into its parts. */
function splitProperty(propertyOrProject) {
  const raw = text(propertyOrProject);
  if (!raw) return { name: "", location: "" };
  const match = raw.match(/^(.*?)\s*\(([^)]*)\)\s*$/);
  if (match) return { name: match[1].trim(), location: match[2].trim() };
  return { name: raw, location: "" };
}

function formatSubmittedAt(at) {
  const parsed = Date.parse(text(at));
  const date = Number.isNaN(parsed) ? new Date() : new Date(parsed);
  let readable;
  try {
    readable = date.toLocaleString("en-GB", {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  } catch (e) {
    readable = date.toUTCString();
  }
  return `${readable} (${date.toISOString()})`;
}

/** Trims a description for the email body (keeps it scannable). */
function truncate(value, max = 320) {
  const v = text(value);
  if (v.length <= max) return v;
  return `${v.slice(0, max - 1).trimEnd()}…`;
}

/**
 * Extra rows contributed by the CMS record the enquiry refers to
 * (price, type, description, detail-page URL, cover image). Empty when the
 * record could not be resolved — the email then falls back to the submitted
 * "Name (Location)" string exactly as before.
 */
function contentRefRows(contentRef) {
  if (!contentRef) return [];
  const price = formatPrice(contentRef.price, contentRef.currency);
  return [
    ...(price ? [["Price", price]] : []),
    ...(text(contentRef.propertyType)
      ? [["Property / Project Type", text(contentRef.propertyType)]]
      : []),
    ...(text(contentRef.description)
      ? [["Description", truncate(contentRef.description)]]
      : []),
    ...(text(contentRef.url) ? [["Detail Page", text(contentRef.url)]] : []),
    ...(text(contentRef.image) ? [["Cover Image", text(contentRef.image)]] : []),
  ];
}

function buildRows(payload, contentRef) {
  const {
    type = "contact",
    market,
    country,
    propertyOrProject,
    fields = {},
    page,
    at,
  } = payload;

  const typeLabel = TYPE_LABELS[type] || "General Enquiry";
  const resolvedCountry = resolveCountry(market, country);
  const propName = splitProperty(propertyOrProject).name;
  const propLocFromName = splitProperty(propertyOrProject).location;

  const firstName = text(fields["First name"] || fields.firstName);
  const lastName = text(fields["Last name"] || fields.lastName);
  const fullName = text(
    fields["Full name"] || fields.fullName || fields["Name"] || fields.name,
  );
  const customerName =
    fullName || (firstName || lastName ? `${firstName} ${lastName}`.trim() : "");

  const email = text(fields["Email"] || fields.email);
  const phone = text(
    fields["Mobile"] ||
      fields["Phone"] ||
      fields["mobile"] ||
      fields["phone"] ||
      fields["Phone Number"],
  );
  const message = text(
    fields["Message"] ||
      fields.message ||
      fields["Tell us about yourself"] ||
      fields["Additional details (optional)"],
  );
  const propertyLocation = text(
    fields["Property location"] || fields["Property Location"] || propLocFromName,
  );

  // Prefer the CMS record's own title/location when it was resolved —
  // they are the source of truth for newly added projects/properties.
  const displayName = (contentRef && text(contentRef.name)) || propName;
  const displayLocation =
    (contentRef && text(contentRef.location)) || propertyLocation;

  const visitDate = text(
    fields["Preferred visit date"] ||
      fields["Preferred Date"] ||
      fields["Visit date"] ||
      fields["Visit Date"] ||
      fields.preferredDate ||
      fields.visitDate,
  );
  const visitTime = text(
    fields["Preferred visit time"] ||
      fields["Preferred Time"] ||
      fields["Visit time"] ||
      fields["Visit Time"] ||
      fields.preferredTime ||
      fields.visitTime,
  );
  const visitDateTime = text(
    fields["Preferred visit date/time"] ||
      fields["Preferred Visit Date/Time"] ||
      fields.visitDateTime ||
      [visitDate, visitTime].filter(Boolean).join(" at "),
  );

  const selectedTab = !resolvedCountry
    ? ""
    : resolvedCountry === "India"
      ? "India (Pune)"
      : "Dubai (UAE)";

  const rows = [
    ["Customer Name", customerName],
    ["Email Address", email],
    ["Phone Number", phone],
    ["Selected Country / Tab", selectedTab],
    ["Property / Project Name", displayName],
    ["Property / Project Location", displayLocation],
    ...contentRefRows(contentRef),
    ["Form Type / Enquiry Type", typeLabel],
    ...(visitDateTime ? [["Preferred Visit Date / Time", visitDateTime]] : []),
    ["Message / Additional Details", message],
    ["Submission Date & Time", formatSubmittedAt(at)],
  ];

  // Extra form-specific fields that were not captured above.
  const handledKeys = new Set([
    "First name",
    "firstName",
    "Last name",
    "lastName",
    "Full name",
    "fullName",
    "Name",
    "name",
    "Mobile",
    "Phone",
    "mobile",
    "phone",
    "Phone Number",
    "Email",
    "email",
    "Message",
    "message",
    "Tell us about yourself",
    "Additional details (optional)",
    "Property location",
    "Property Location",
    "Preferred visit date",
    "Preferred Date",
    "Visit date",
    "Visit Date",
    "preferredDate",
    "visitDate",
    "Preferred visit time",
    "Preferred Time",
    "Visit time",
    "Visit Time",
    "preferredTime",
    "visitTime",
    "Preferred visit date/time",
    "Preferred Visit Date/Time",
    "visitDateTime",
    "page",
  ]);

  for (const [key, value] of Object.entries(fields)) {
    if (handledKeys.has(key)) continue;
    const v = text(value);
    if (v) rows.push([key, v]);
  }

  if (page) rows.push(["Page", text(page)]);

  return { rows, typeLabel, resolvedCountry };
}

function buildSubject({ type, country, market }) {
  const typeLabel = TYPE_LABELS[type] || "General Enquiry";
  const resolvedCountry = resolveCountry(market, country);
  const prefix = resolvedCountry ? `New ${resolvedCountry} ` : "New ";
  return `${prefix}${typeLabel} – Aurelia Website`;
}

function buildHtml(subject, rows) {
  const rowHtml = rows
    .map(([label, value]) => {
      const v = value
        ? escapeHtml(value).replace(/\r?\n/g, "<br />")
        : '<span style="color:#999;">—</span>';
      return `<tr>
            <td style="padding:11px 14px;border-bottom:1px solid #ececec;background:#fafafa;color:#555;font-size:13px;font-weight:bold;width:34%;vertical-align:top;">${escapeHtml(label)}</td>
            <td style="padding:11px 14px;border-bottom:1px solid #ececec;color:#1f1f1f;font-size:13px;vertical-align:top;">${v}</td>
          </tr>`;
    })
    .join("");

  return `<!DOCTYPE html>
<html>
  <body style="margin:0;padding:0;background:#f2f2f2;font-family:Arial,Helvetica,sans-serif;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f2f2f2;padding:24px 0;">
      <tr>
        <td align="center">
          <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;background:#ffffff;border-radius:10px;overflow:hidden;border:1px solid #e3e3e3;">
            <tr>
              <td style="background:#141414;padding:22px 28px;">
                <p style="margin:0;color:#c9a227;font-size:20px;font-weight:bold;letter-spacing:2px;">AURELIA</p>
                <p style="margin:6px 0 0;color:#ffffff;font-size:13px;">Premium Real Estate — Website Enquiry</p>
              </td>
            </tr>
            <tr>
              <td style="padding:26px 28px 8px 28px;">
                <h2 style="margin:0 0 6px 0;font-size:17px;color:#141414;">${escapeHtml(subject)}</h2>
                <p style="margin:0 0 18px 0;font-size:13px;color:#666666;">A new enquiry has been submitted through the Aurelia website. The details are below.</p>
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #e3e3e3;border-radius:8px;border-collapse:collapse;overflow:hidden;">
                  ${rowHtml}
                </table>
              </td>
            </tr>
            <tr>
              <td style="padding:18px 28px 24px 28px;">
                <p style="margin:0;font-size:12px;color:#8a8a8a;">This enquiry was received from the Aurelia Real Estate website (India — Pune &amp; Dubai — UAE). Reply directly to this email to contact the customer.</p>
              </td>
            </tr>
            <tr>
              <td style="background:#141414;padding:14px 28px;">
                <p style="margin:0;font-size:12px;color:#bbbbbb;">© Aurelia Real Estate · Sent automatically by the website enquiry system</p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

function buildText(subject, rows) {
  const lines = [subject, "=".repeat(Math.min(subject.length, 60)), ""];
  for (const [label, value] of rows) {
    lines.push(`${label}:`);
    lines.push(`  ${value ? String(value).replace(/\r?\n/g, "\n  ") : "—"}`);
    lines.push("");
  }
  lines.push("-- Sent via Aurelia Real Estate website --");
  return lines.join("\n");
}

let transporter = null;
let transporterKey = "";

/** Country tab for a submission — mirrors config/email resolveRecipient. */
function resolveTab({ market, country } = {}) {
  if (country === "India" || country === "Dubai") return country;
  if (market === "Pune") return "India";
  if (market === "Dubai") return "Dubai";
  return "";
}

/**
 * Transporter built from the EFFECTIVE SMTP configuration
 * (Settings screen override → .env fallback). Rebuilt automatically when
 * the configuration changes; resetTransporter() forces a rebuild after save.
 */
async function getTransporter() {
  const cfg = await getEffectiveSmtp();
  const key = JSON.stringify(cfg);

  if (transporter && transporterKey === key) return transporter;

  if (cfg.user && cfg.pass) {
    transporter = nodemailer.createTransport({
      host: cfg.host,
      port: Number(cfg.port),
      secure: Boolean(cfg.secure),
      auth: { user: cfg.user, pass: cfg.pass },
    });
  } else {
    // No SMTP credentials yet: build and capture the email without sending it.
    // Configure SMTP in Settings (or SMTP_USER / SMTP_PASS in .env) to deliver.
    console.warn(
      "[email] SMTP is not configured (Settings screen or SMTP_USER / SMTP_PASS). Using dev transport — emails are generated but NOT delivered.",
    );
    transporter = nodemailer.createTransport({ jsonTransport: true });
  }

  transporterKey = key;
  return transporter;
}

/** Drops the cached transporter (called after email settings are saved). */
function resetTransporter() {
  transporter = null;
  transporterKey = "";
}

/** Customer-facing "we received your enquiry" confirmation (best effort). */
function buildConfirmation({
  type,
  country,
  market,
  customerName,
  propertyOrProject,
  contentRef,
}) {
  const typeLabel = TYPE_LABELS[type] || "your enquiry";
  const resolvedCountry = resolveCountry(market, country);
  const subject = `Thank you for contacting Aurelia — we've received your ${typeLabel.toLowerCase()}`;
  const greeting = resolvedCountry
    ? `We have received your ${typeLabel.toLowerCase()} for our ${resolvedCountry} team.`
    : `We have received your ${typeLabel.toLowerCase()}.`;
  const salutation = text(customerName) ? `Hello ${text(customerName)},` : "Hello,";

  // Prefer the CMS record's display name when it could be resolved.
  const displayRef =
    (contentRef && text(contentRef.name)
      ? text(contentRef.location)
        ? `${text(contentRef.name)} (${text(contentRef.location)})`
        : text(contentRef.name)
      : "") || text(propertyOrProject);
  const refPrice = contentRef
    ? formatPrice(contentRef.price, contentRef.currency)
    : "";
  const refUrl = contentRef ? text(contentRef.url) : "";

  const rows = [
    ["Enquiry Type", typeLabel],
    ["Selected Country / Tab", resolvedCountry || "—"],
    ...(displayRef ? [["Property / Project", displayRef]] : []),
    ...(refPrice ? [["Price", refPrice]] : []),
    ...(refUrl ? [["Detail Page", refUrl]] : []),
  ];

  const html = `<!DOCTYPE html>
<html>
  <body style="margin:0;padding:0;background:#f2f2f2;font-family:Arial,Helvetica,sans-serif;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f2f2f2;padding:24px 0;">
      <tr>
        <td align="center">
          <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;background:#ffffff;border-radius:10px;overflow:hidden;border:1px solid #e3e3e3;">
            <tr>
              <td style="background:#141414;padding:22px 28px;">
                <p style="margin:0;color:#c9a227;font-size:20px;font-weight:bold;letter-spacing:2px;">AURELIA</p>
                <p style="margin:6px 0 0;color:#ffffff;font-size:13px;">Premium Real Estate</p>
              </td>
            </tr>
            <tr>
              <td style="padding:26px 28px;">
                <h2 style="margin:0 0 10px 0;font-size:17px;color:#141414;">Thank you — your enquiry is confirmed</h2>
                <p style="margin:0 0 16px 0;font-size:14px;color:#444444;">${escapeHtml(salutation)}</p>
                <p style="margin:0 0 16px 0;font-size:14px;color:#444444;">${escapeHtml(greeting)} Our team will contact you shortly.</p>
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #e3e3e3;border-radius:8px;border-collapse:collapse;">
                  ${rows
                    .map(
                      ([label, value]) => `<tr>
                    <td style="padding:10px 14px;border-bottom:1px solid #ececec;background:#fafafa;color:#555;font-size:13px;font-weight:bold;width:40%;">${escapeHtml(label)}</td>
                    <td style="padding:10px 14px;border-bottom:1px solid #ececec;color:#1f1f1f;font-size:13px;">${escapeHtml(value)}</td>
                  </tr>`,
                    )
                    .join("")}
                </table>
                <p style="margin:18px 0 0 0;font-size:13px;color:#666666;">If you have any questions, simply reply to this email or reach us on WhatsApp.</p>
              </td>
            </tr>
            <tr>
              <td style="background:#141414;padding:14px 28px;">
                <p style="margin:0;font-size:12px;color:#bbbbbb;">© Aurelia Real Estate · This is an automated acknowledgement</p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  const plain = [
    "Thank you — your enquiry is confirmed",
    "====================================",
    "",
    salutation,
    greeting,
    "Our team will contact you shortly.",
    "",
    ...rows.map(([label, value]) => `${label}: ${value}`),
    "",
    "If you have any questions, simply reply to this email or reach us on WhatsApp.",
    "-- Aurelia Real Estate --",
  ].join("\n");

  return { subject, html, text: plain };
}

/**
 * Customer-facing "we received your enquiry" confirmation (best effort).
 * Every attempt (sent / failed / skipped) is written to the Email Logs
 * collection — failures never break the enquiry flow.
 */
async function sendCustomerConfirmation({
  to,
  type,
  market,
  country,
  customerName,
  propertyOrProject,
  contentRef,
  at,
}) {
  if (!to) return false;

  const typeLabel = TYPE_LABELS[type] || "General Enquiry";
  const { subject, html, text: plain } = buildConfirmation({
    type,
    country,
    market,
    customerName,
    propertyOrProject,
    contentRef,
  });

  const baseLog = {
    scope: "confirmation",
    type: type || "contact",
    typeLabel,
    to,
    customerEmail: to,
    propertyOrProject:
      (contentRef && text(contentRef.name)) || text(propertyOrProject),
    subject,
    html,
    text: plain,
    country: resolveCountry(market, country),
    market: market === "Pune" || market === "Dubai" ? market : "",
    at,
  };

  // Toggle comes from the Settings screen (falls back to AURELIA_CUSTOMER_CONFIRMATION).
  const flags = await getNotificationFlags();
  if (!flags.customerConfirmation) {
    await recordEmailLog({
      ...baseLog,
      status: "skipped",
      note: "Customer confirmation emails are turned off in Settings — not sent.",
      completedAt: new Date(),
    });
    return false;
  }

  try {
    const from = await getEffectiveFrom();
    const cfg = await getEffectiveSmtp();
    const dev = !(cfg.user && cfg.pass);

    const info = await (await getTransporter()).sendMail({
      from,
      to,
      subject,
      text: plain,
      html,
    });

    await recordEmailLog({
      ...baseLog,
      from,
      status: dev ? "pending" : "sent",
      messageId: (info && info.messageId) || "",
      note: dev
        ? "SMTP is not configured — the email was generated with the dev transport but NOT delivered."
        : "",
      completedAt: new Date(),
    });

    return true;
  } catch (err) {
    console.warn("[email] Customer confirmation not sent:", err.message);
    await recordEmailLog({
      ...baseLog,
      status: "failed",
      error: String(err.message || err).slice(0, 500),
      completedAt: new Date(),
    });
    return false;
  }
}

/**
 * Sends the enquiry email to the recipient configured for the submission's
 * country/tab (India → AURELIA_INDIA_ENQUIRY_EMAIL, Dubai → AURELIA_DUBAI_ENQUIRY_EMAIL).
 * Resolves with { messageId, to, subject, dev } or throws on failure.
 *
 * Every attempt (sent / pending / skipped / failed) is recorded in the
 * Email Logs collection so the CMS Email Logs screen shows real delivery
 * records. Logging is best effort and never changes the outcome.
 */
async function sendEnquiryEmail(payload) {
  // Resolve the CMS project/property this enquiry refers to (best effort).
  // Newly added CMS items are picked up automatically — no configuration.
  const contentRef =
    payload.contentRef !== undefined
      ? payload.contentRef
      : await resolveContentRef({
          type: payload.type,
          contentId: payload.contentId,
          propertyOrProject: payload.propertyOrProject,
          market: payload.market,
          origin: payload.origin,
        });

  const { rows, typeLabel } = buildRows(payload, contentRef);
  const subject = buildSubject(payload);
  const html = buildHtml(subject, rows);
  const plain = buildText(subject, rows);

  const customerEmail = payload.fields
    ? payload.fields["Email"] || payload.fields.email
    : "";
  const displayRef =
    (contentRef && text(contentRef.name)) || text(payload.propertyOrProject);

  // Settings override → env fallback for the country-specific recipient.
  const recipients = await getEffectiveRecipients();
  const tab = resolveTab(payload);
  const recipient =
    tab === "India"
      ? recipients.india
      : tab === "Dubai"
        ? recipients.dubai
        : recipients.fallback;

  const flags = await getNotificationFlags();
  const isNewsletter = payload.type === "newsletter";
  const internalEnabled = isNewsletter
    ? flags.newsletterEmail
    : flags.newEnquiryEmail;

  const cfg = await getEffectiveSmtp();
  const dev = !(cfg.user && cfg.pass);
  const from = await getEffectiveFrom();
  const attemptAt =
    typeof payload.at === "string" && payload.at
      ? payload.at
      : new Date().toISOString();

  const baseLog = {
    scope: "notification",
    type: payload.type || "contact",
    typeLabel,
    from,
    customerEmail: text(customerEmail).toLowerCase(),
    propertyOrProject: displayRef,
    subject,
    html,
    text: plain,
    country: resolveCountry(payload.market, payload.country),
    market: payload.market === "Pune" || payload.market === "Dubai" ? payload.market : "",
    at: attemptAt,
  };

  let info = { messageId: "" };
  let skipped = false;

  if (internalEnabled) {
    try {
      info = await (await getTransporter()).sendMail({
        from,
        to: recipient,
        replyTo: payload.fields && (payload.fields["Email"] || payload.fields.email)
          ? payload.fields["Email"] || payload.fields.email
          : undefined,
        subject,
        text: plain,
        html,
      });
    } catch (err) {
      await recordEmailLog({
        ...baseLog,
        to: recipient,
        status: "failed",
        error: String((err && err.message) || err).slice(0, 500),
        completedAt: new Date(),
      });
      throw err;
    }

    await recordEmailLog({
      ...baseLog,
      to: recipient,
      status: dev ? "pending" : "sent",
      messageId: (info && info.messageId) || "",
      note: dev
        ? "SMTP is not configured — the email was generated with the dev transport but NOT delivered."
        : "",
      completedAt: new Date(),
    });

    if (dev) {
      console.log(
        `[email] DEV email captured → to=${recipient} subject="${subject}" type=${typeLabel}`,
      );
    }
  } else {
    // The enquiry itself is already saved to MongoDB — only the internal
    // notification is suppressed by the Settings toggle.
    skipped = true;
    await recordEmailLog({
      ...baseLog,
      to: recipient,
      status: "skipped",
      note: `Internal ${
        isNewsletter ? "newsletter" : "new enquiry"
      } notification disabled in Settings — not sent.`,
      completedAt: new Date(),
    });
    console.log(
      `[email] Internal ${isNewsletter ? "newsletter" : "new enquiry"} notification disabled in Settings → skipped (saved only)`,
    );
  }

  // Customer confirmation email (best effort — never fails the enquiry).
  const customerNameRow = rows.find(([label]) => label === "Customer Name");
  const customerName = customerNameRow ? customerNameRow[1] : "";
  if (customerEmail) {
    await sendCustomerConfirmation({
      to: customerEmail,
      type: payload.type,
      market: payload.market,
      country: payload.country,
      customerName,
      propertyOrProject: payload.propertyOrProject,
      contentRef,
      at: attemptAt,
    });
  }

  return {
    messageId: info.messageId,
    to: recipient,
    subject,
    typeLabel,
    dev,
    skipped,
  };
}

module.exports = {
  sendEnquiryEmail,
  sendCustomerConfirmation,
  resetTransporter,
  buildSubject,
  buildRows,
  buildHtml,
  buildText,
  buildConfirmation,
  TYPE_LABELS,
};
