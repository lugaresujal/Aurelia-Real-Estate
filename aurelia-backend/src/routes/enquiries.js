/**
 * POST /enquiries — receives every website form submission
 * (contact, property, project, list-property, management, career)
 * and emails the full details to the centrally configured recipient.
 */

const router = require("express").Router();
const { sendEnquiryEmail } = require("../services/enquiryEmail");
const { parseCountryTab } = require("../lib/countryTab");

const ALLOWED_TYPES = new Set([
  "property",
  "project",
  "contact",
  "list-property",
  "management",
  "career",
  "newsletter",
]);

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_FIELDS = 40;
const MAX_KEY_LENGTH = 120;
const MAX_VALUE_LENGTH = 5000;

function sanitizeFields(raw) {
  const fields = {};
  let count = 0;

  for (const [key, value] of Object.entries(raw)) {
    if (count >= MAX_FIELDS) break;
    if (typeof value !== "string" && typeof value !== "number") continue;

    const label = String(key).trim().slice(0, MAX_KEY_LENGTH);
    const v = String(value).trim().slice(0, MAX_VALUE_LENGTH);
    if (!label || !v) continue;

    fields[label] = v;
    count += 1;
  }

  return fields;
}

router.post("/", async (req, res) => {
  try {
    const body = req.body;

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return res.status(400).json({
        success: false,
        message: "Invalid submission payload.",
      });
    }

    // Honeypot: real users never fill this hidden field.
    if (body.website || body.Website || body["Website URL"]) {
      return res.status(200).json({
        success: true,
        message: "Thank you! Your enquiry has been received.",
      });
    }

    const type = String(body.type || "").trim();
    if (!type || !ALLOWED_TYPES.has(type)) {
      return res.status(400).json({
        success: false,
        message: "Invalid enquiry type.",
      });
    }

    // Validate the country/tab (India — Pune or Dubai) before routing the email.
    const tab = parseCountryTab(body);
    if (tab.error) {
      return res.status(400).json({ success: false, message: tab.error });
    }
    const { market, country } = tab;
    const propertyOrProject =
      typeof body.propertyOrProject === "string"
        ? body.propertyOrProject.trim().slice(0, 300)
        : undefined;
    const page =
      typeof body.page === "string" ? body.page.trim().slice(0, 300) : undefined;
    const at =
      typeof body.at === "string" && !Number.isNaN(Date.parse(body.at))
        ? body.at
        : new Date().toISOString();

    const reserved = new Set([
      "type",
      "market",
      "country",
      "propertyOrProject",
      "page",
      "at",
      "website",
      "Website",
      "Website URL",
    ]);
    const rest = {};
    for (const [key, value] of Object.entries(body)) {
      if (!reserved.has(key)) rest[key] = value;
    }

    const fields = sanitizeFields(rest);

    const name = String(
      fields["Full name"] ||
        fields["Name"] ||
        fields.name ||
        [fields["First name"], fields["Last name"]].filter(Boolean).join(" "),
    ).trim();
    const email = String(fields["Email"] || fields.email || "").trim();
    const phone = String(
      fields["Mobile"] ||
        fields["Phone"] ||
        fields.mobile ||
        fields.phone ||
        fields["Phone Number"] ||
        "",
    ).trim();
    const message = String(
      fields["Message"] ||
        fields.message ||
        fields["Tell us about yourself"] ||
        fields["Additional details (optional)"] ||
        "",
    ).trim();

    if (email && (!EMAIL_RE.test(email) || email.length > 254)) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid email address.",
      });
    }

    if (!name && !email && !phone && !message) {
      return res.status(400).json({
        success: false,
        message: "Please share your contact details so we can reach you.",
      });
    }

    const result = await sendEnquiryEmail({
      type,
      market,
      country,
      propertyOrProject,
      fields,
      page,
      at,
    });

    return res.status(200).json({
      success: true,
      message: "Your enquiry has been submitted successfully. Our team will contact you shortly.",
      email: {
        delivered: !result.dev,
        to: result.to,
        subject: result.subject,
      },
    });
  } catch (err) {
    console.error("[enquiries] Failed to send enquiry email:", err);
    return res.status(502).json({
      success: false,
      message:
        "We could not send your enquiry right now. Please try again in a moment or reach us on WhatsApp.",
    });
  }
});

module.exports = router;
