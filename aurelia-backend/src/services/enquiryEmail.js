/**
 * Enquiry email service.
 *
 * Builds a clean, professional HTML + plain-text email for every website
 * form submission and delivers it to the country-specific recipient
 * (AURELIA_INDIA_ENQUIRY_EMAIL / AURELIA_DUBAI_ENQUIRY_EMAIL) through SMTP.
 */

const nodemailer = require("nodemailer");
const {
  resolveRecipient,
  smtp,
  isSmtpConfigured,
} = require("../config/email");

const TYPE_LABELS = {
  property: "Property Enquiry",
  project: "Project Enquiry",
  contact: "Contact Enquiry",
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

function buildRows(payload) {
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
    ["Property / Project Name", propName],
    ["Property / Project Location", propertyLocation],
    ["Form Type / Enquiry Type", typeLabel],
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

function getTransporter() {
  if (transporter) return transporter;

  if (isSmtpConfigured) {
    transporter = nodemailer.createTransport({
      host: smtp.host,
      port: smtp.port,
      secure: smtp.secure,
      auth: { user: smtp.user, pass: smtp.pass },
    });
  } else {
    // No SMTP credentials yet: build and capture the email without sending it.
    // Set SMTP_USER / SMTP_PASS in the backend .env to enable real delivery.
    console.warn(
      "[email] SMTP is not configured (SMTP_USER / SMTP_PASS). Using dev transport — emails are generated but NOT delivered.",
    );
    transporter = nodemailer.createTransport({ jsonTransport: true });
  }

  return transporter;
}

/**
 * Sends the enquiry email to the recipient configured for the submission's
 * country/tab (India → AURELIA_INDIA_ENQUIRY_EMAIL, Dubai → AURELIA_DUBAI_ENQUIRY_EMAIL).
 * Resolves with { messageId, to, subject, dev } or throws on failure.
 */
async function sendEnquiryEmail(payload) {
  const { rows, typeLabel } = buildRows(payload);
  const subject = buildSubject(payload);
  const html = buildHtml(subject, rows);
  const plain = buildText(subject, rows);

  const recipient = resolveRecipient({
    market: payload.market,
    country: payload.country,
  });

  const info = await getTransporter().sendMail({
    from:
      process.env.SMTP_FROM ||
      `"Aurelia Website" <${smtp.user || "no-reply@aurelia.local"}>`,
    to: recipient,
    replyTo: payload.fields && (payload.fields["Email"] || payload.fields.email)
      ? payload.fields["Email"] || payload.fields.email
      : undefined,
    subject,
    text: plain,
    html,
  });

  if (!isSmtpConfigured) {
    console.log(
      `[email] DEV email captured → to=${recipient} subject="${subject}" type=${typeLabel}`,
    );
  }

  return {
    messageId: info.messageId,
    to: recipient,
    subject,
    typeLabel,
    dev: !isSmtpConfigured,
  };
}

module.exports = {
  sendEnquiryEmail,
  buildSubject,
  buildRows,
  buildHtml,
  buildText,
  TYPE_LABELS,
};
