/**
 * Site Visit Request status emails (Accept / Cancel).
 *
 * Sent to the customer's registered email address AFTER the CMS has
 * successfully updated the request's status. Reuses the existing SMTP
 * configuration (Settings -> .env fallback), the dev-transport fallback
 * when SMTP is not configured, and Email Logs recording — the same
 * integration every website enquiry email uses.
 *
 * These helpers never throw: a delivery failure is returned as
 * { status: "failed", error } so the route can persist it on the request
 * without ever duplicating a notification (the atomic status transition
 * guarantees one email attempt per action).
 */

const nodemailer = require("nodemailer");
const { getEffectiveSmtp, getEffectiveFrom } = require("./appSettings");
const { recordEmailLog } = require("./emailLog");

const ACCEPT_SUBJECT =
  "Your Property Visit Request Has Been Accepted – Aurelia Real Estate";
const CANCEL_SUBJECT =
  "Update Regarding Your Property Visit Request – Aurelia Real Estate";

const TYPE_LABEL = "Site Visit Request";

const text = (value) =>
  value === undefined || value === null ? "" : String(value).trim();

const escapeHtml = (value) =>
  text(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

/** Splits "Name (Location)" into its parts (same rule as enquiryEmail). */
function splitProperty(propertyOrProject) {
  const raw = text(propertyOrProject);
  if (!raw) return { name: "", location: "" };
  const match = raw.match(/^(.*?)\s*\(([^)]*)\)\s*$/);
  if (match) return { name: match[1].trim(), location: match[2].trim() };
  return { name: raw, location: "" };
}

function buildAcceptanceText(propertyName) {
  return [
    "Dear Customer,",
    "",
    `Good news! Your property visit request for ${propertyName} has been accepted.`,
    "",
    "Our team will coordinate with you regarding the visit details.",
    "",
    "Thank you for choosing Aurelia Real Estate.",
    "",
    "Best Regards,",
    "Aurelia Real Estate Team",
  ].join("\n");
}

function buildCancellationText(propertyName, reason) {
  return [
    "Dear Customer,",
    "",
    `We regret to inform you that your property visit request for ${propertyName} has been cancelled.`,
    "",
    `Reason: ${reason}`,
    "",
    "We apologize for any inconvenience caused.",
    "",
    "Best Regards,",
    "Aurelia Real Estate Team",
  ].join("\n");
}

function buildHtml(subject, bodyLines) {
  const paragraphs = bodyLines
    .map((line) =>
      line
        ? `<p style="margin:0 0 14px 0;font-size:14px;color:#333333;line-height:1.6;">${escapeHtml(line)}</p>`
        : `<p style="margin:0 0 8px 0;">&nbsp;</p>`
    )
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
                <p style="margin:6px 0 0;color:#ffffff;font-size:13px;">Premium Real Estate &ndash; Site Visit Request</p>
              </td>
            </tr>
            <tr>
              <td style="padding:26px 28px 10px 28px;">
                <h2 style="margin:0 0 14px 0;font-size:17px;color:#141414;">${escapeHtml(subject)}</h2>
                ${paragraphs}
              </td>
            </tr>
            <tr>
              <td style="background:#141414;padding:14px 28px;">
                <p style="margin:0;font-size:12px;color:#bbbbbb;">&copy; Aurelia Real Estate &ndash; This is an automated message regarding your website visit request.</p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

/**
 * Shared sender for visit-request status emails.
 * Resolves with { status: "sent" | "dev" | "failed", to, subject, dev,
 * messageId, error } and never throws.
 */
async function sendCustomerStatusEmail({ enquiry, subject, plain }) {
  const to = text(enquiry && enquiry.email);
  const propertyName =
    splitProperty(enquiry && enquiry.propertyOrProject).name ||
    text(enquiry && enquiry.propertyOrProject) ||
    "the requested property";

  if (!to) {
    return {
      status: "failed",
      to: "",
      subject,
      dev: false,
      messageId: "",
      error: "This request has no customer email address.",
    };
  }

  const body = plain(propertyName);
  const html = buildHtml(
    subject,
    body.split("\n")
  );

  const country =
    enquiry.country === "India" || enquiry.country === "Dubai"
      ? enquiry.country
      : enquiry.market === "Pune"
        ? "India"
        : enquiry.market === "Dubai"
          ? "Dubai"
          : "";
  const market =
    enquiry.market === "Pune" || enquiry.market === "Dubai"
      ? enquiry.market
      : "";

  const attemptAt = new Date().toISOString();
  const baseLog = {
    scope: "confirmation",
    type: "schedule-visit",
    typeLabel: TYPE_LABEL,
    to,
    subject,
    html,
    text: body,
    country,
    market,
    at: attemptAt,
    refId: String(enquiry._id || ""),
  };

  try {
    const from = await getEffectiveFrom();
    const cfg = await getEffectiveSmtp();
    const dev = !(cfg.user && cfg.pass);

    const transporter = dev
      ? nodemailer.createTransport({ jsonTransport: true })
      : nodemailer.createTransport({
          host: cfg.host,
          port: Number(cfg.port),
          secure: Boolean(cfg.secure),
          auth: { user: cfg.user, pass: cfg.pass },
        });

    const info = await transporter.sendMail({
      from,
      to,
      subject,
      text: body,
      html,
    });

    await recordEmailLog({
      ...baseLog,
      from,
      status: dev ? "pending" : "sent",
      messageId: (info && info.messageId) || "",
      note: dev
        ? "SMTP is not configured — the email was generated with the dev transport but NOT delivered."
        : `Site visit request ${text(enquiry.visitStatus).toLowerCase()} by the CMS.`,
      completedAt: new Date(),
    });

    return {
      status: dev ? "dev" : "sent",
      to,
      subject,
      dev,
      messageId: (info && info.messageId) || "",
      error: "",
    };
  } catch (err) {
    const message = String((err && err.message) || err).slice(0, 500);
    await recordEmailLog({
      ...baseLog,
      to,
      status: "failed",
      error: message,
      completedAt: new Date(),
    });
    return {
      status: "failed",
      to,
      subject,
      dev: false,
      messageId: "",
      error: message,
    };
  }
}

/** Acceptance email — sent after the request status becomes Accepted. */
async function sendVisitAcceptanceEmail(enquiry) {
  return sendCustomerStatusEmail({
    enquiry,
    subject: ACCEPT_SUBJECT,
    plain: buildAcceptanceText,
  });
}

/** Cancellation email — sent after the request status becomes Cancelled. */
async function sendVisitCancellationEmail(enquiry, reason) {
  const cleanReason = text(reason);
  return sendCustomerStatusEmail({
    enquiry,
    subject: CANCEL_SUBJECT,
    plain: (propertyName) =>
      buildCancellationText(propertyName, cleanReason),
  });
}

module.exports = {
  sendVisitAcceptanceEmail,
  sendVisitCancellationEmail,
  ACCEPT_SUBJECT,
  CANCEL_SUBJECT,
  TYPE_LABEL,
};
