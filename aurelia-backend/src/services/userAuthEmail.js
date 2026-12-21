/**
 * Customer authentication email service (password reset emails).
 * Uses the existing backend SMTP configuration (Settings override -> .env fallback)
 * without touching or altering existing enquiry/notification email workflows.
 */

const nodemailer = require("nodemailer");
const { getEffectiveSmtp, getEffectiveFrom } = require("./appSettings");

const escapeHtml = (value) =>
  String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

let cachedTransporter = null;
let cachedKey = "";
let overrideSender = null;

async function getResetTransporter() {
  const cfg = await getEffectiveSmtp();
  const key = JSON.stringify(cfg);

  if (cachedTransporter && cachedKey === key) {
    return { transporter: cachedTransporter, dev: !(cfg.user && cfg.pass) };
  }

  const dev = !(cfg.user && cfg.pass);
  if (!dev) {
    cachedTransporter = nodemailer.createTransport({
      host: cfg.host,
      port: Number(cfg.port),
      secure: Boolean(cfg.secure),
      auth: { user: cfg.user, pass: cfg.pass },
    });
  } else {
    cachedTransporter = nodemailer.createTransport({ jsonTransport: true });
  }
  cachedKey = key;
  return { transporter: cachedTransporter, dev };
}

function buildPasswordResetEmail({ name, resetUrl, expiresMinutes = 30 }) {
  const safeName = name && String(name).trim() ? String(name).trim() : "Valued Member";
  const subject = "Reset Your Aurelia Real Estate Password";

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
                <p style="margin:6px 0 0;color:#ffffff;font-size:13px;">Member Account Security</p>
              </td>
            </tr>
            <tr>
              <td style="padding:28px;">
                <h2 style="margin:0 0 12px 0;font-size:18px;color:#141414;">Password Reset Request</h2>
                <p style="margin:0 0 14px 0;font-size:14px;color:#444444;line-height:1.6;">
                  Hello ${escapeHtml(safeName)},
                </p>
                <p style="margin:0 0 20px 0;font-size:14px;color:#444444;line-height:1.6;">
                  We received a request to reset the password for your Aurelia Real Estate account. Click the button below to choose a new password.
                </p>
                <p style="margin:0 0 24px 0;text-align:center;">
                  <a href="${escapeHtml(resetUrl)}" style="display:inline-block;padding:13px 28px;background:#c9a227;color:#141414;font-weight:bold;font-size:14px;text-decoration:none;border-radius:8px;">
                    Reset Password
                  </a>
                </p>
                <p style="margin:0 0 12px 0;font-size:13px;color:#555555;line-height:1.5;">
                  This secure link is valid for <strong>${Number(expiresMinutes)} minutes</strong> and can only be used once.
                </p>
                <p style="margin:0 0 14px 0;font-size:12px;color:#777777;line-height:1.5;word-break:break-all;">
                  If the button does not work, copy and paste this link into your browser:<br />
                  <a href="${escapeHtml(resetUrl)}" style="color:#9a7b2c;">${escapeHtml(resetUrl)}</a>
                </p>
                <p style="margin:18px 0 0 0;font-size:12px;color:#888888;line-height:1.5;">
                  If you did not request a password reset, no action is needed and your account remains secure.
                </p>
              </td>
            </tr>
            <tr>
              <td style="background:#141414;padding:14px 28px;">
                <p style="margin:0;font-size:12px;color:#bbbbbb;">© Aurelia Real Estate · Member Security Notification</p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  const text = [
    "Reset Your Aurelia Real Estate Password",
    "======================================",
    "",
    `Hello ${safeName},`,
    "",
    "We received a request to reset the password for your Aurelia Real Estate account.",
    `Open the link below within ${Number(expiresMinutes)} minutes (one-time use):`,
    "",
    resetUrl,
    "",
    "If you did not request a password reset, you can safely ignore this email.",
    "-- Aurelia Real Estate --",
  ].join("\n");

  return { subject, html, text };
}

async function sendPasswordResetEmail({ to, name, resetUrl, expiresMinutes = 30 }) {
  const { subject, html, text } = buildPasswordResetEmail({
    name,
    resetUrl,
    expiresMinutes,
  });

  if (typeof overrideSender === "function") {
    return overrideSender({ to, name, resetUrl, expiresMinutes, subject, html, text });
  }

  const from = await getEffectiveFrom();
  const { transporter, dev } = await getResetTransporter();

  const info = await transporter.sendMail({
    from,
    to,
    subject,
    text,
    html,
  });

  return {
    sent: !dev,
    dev,
    messageId: (info && info.messageId) || "",
  };
}

/** Test-only hook for intercepting reset emails without touching real SMTP. */
function __setResetEmailSender(fn) {
  overrideSender = typeof fn === "function" ? fn : null;
}

module.exports = {
  sendPasswordResetEmail,
  buildPasswordResetEmail,
  __setResetEmailSender,
};
