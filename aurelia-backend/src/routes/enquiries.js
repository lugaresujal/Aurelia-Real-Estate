
/**
 * POST /enquiries        — saves every website enquiry (public).
 * GET  /enquiries        — list for the CMS (auth).
 * PUT  /enquiries/:id    — update pipeline fields (auth).
 * DELETE /enquiries/:id  — remove (auth).
 */

const mongoose = require("mongoose");
const router = require("express").Router();
const Enquiry = require("../models/Enquiry");
const { requireAuth, requireEditor, requireSuperAdmin } = require("../middleware/auth");
const { requireUserAuth } = require("../middleware/userAuth");
const { sendEnquiryEmail } = require("../services/enquiryEmail");
const { parseCountryTab } = require("../lib/countryTab");
const { validateEnquiry } = require("../lib/validateEnquiry");
const { findRecent, rememberRecent } = require("../lib/dedupe");
const { notifyEnquiry } = require("../services/notifications");

const ALLOWED_TYPES = new Set([
  "property",
  "project",
  "contact",
  "get-in-touch",
  "schedule-visit",
  "list-property",
  "management",
  "career",
  "newsletter",
]);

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

router.post("/", requireUserAuth, async (req, res) => {
  let savedEnquiry = null;

  try {
    const body = req.body;

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return res.status(400).json({
        success: false,
        message: "Invalid submission payload.",
      });
    }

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

    const tab = parseCountryTab(body);

    if (tab.error) {
      return res.status(400).json({
        success: false,
        message: tab.error,
      });
    }

    const { market, country } = tab;

    const propertyOrProject =
      typeof body.propertyOrProject === "string"
        ? body.propertyOrProject.trim().slice(0, 300)
        : "";

    // Optional CMS id of the project/property (sent by the detail pages) —
    // used to enrich the notification email with dynamic database details.
    const contentId =
      typeof body.contentId === "string"
        ? body.contentId.trim().slice(0, 120)
        : "";

    const page =
      typeof body.page === "string"
        ? body.page.trim().slice(0, 300)
        : "";

    const at =
      typeof body.at === "string" && !Number.isNaN(Date.parse(body.at))
        ? body.at
        : new Date().toISOString();

    const reserved = new Set([
      "type",
      "market",
      "country",
      "propertyOrProject",
      "contentId",
      "page",
      "at",
      "website",
      "Website",
      "Website URL",
      "userId",
      "userEmail",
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
      [fields["First name"], fields["Last name"]]
        .filter(Boolean)
        .join(" ")
    ).trim();

    const email = String(
      fields["Email"] || fields.email || ""
    ).trim();

    const phone = String(
      fields["Mobile"] ||
      fields["Phone"] ||
      fields.mobile ||
      fields.phone ||
      fields["Phone Number"] ||
      ""
    ).trim();

    const message = String(
      fields["Message"] ||
      fields.message ||
      fields["Tell us about yourself"] ||
      fields["Additional details (optional)"] ||
      ""
    ).trim();

    const validationError = validateEnquiry({ type, fields });

    if (validationError) {
      return res.status(400).json({
        success: false,
        message: validationError,
      });
    }

    const dedupeKey = JSON.stringify([
      type,
      market,
      country,
      propertyOrProject || "",
      name.toLowerCase(),
      email.toLowerCase(),
      phone,
      message,
    ]);

    const duplicate = findRecent(dedupeKey);

    if (duplicate) {
      return res.status(200).json({
        ...duplicate,
        duplicate: true,
      });
    }

    // Save enquiry first so it is not lost if email delivery fails.
    savedEnquiry = await Enquiry.create({
      type,
      market,
      country,
      propertyOrProject,
      contentId,
      userId: req.user._id,
      userEmail: req.user.email,
      name,
      email,
      phone,
      message,
      fields,
      page,
      submittedAt: new Date(at),
      emailStatus: "pending",
      // Site Visit Requests: every website visit-form submission starts Pending.
      ...(type === "schedule-visit"
        ? {
            visitStatus: "Pending",
            visitHistory: [{ status: "Pending", at: new Date() }],
          }
        : {}),
    });

    // Persist the CMS bell notification (deduped by enquiry id, never blocks the response).
    notifyEnquiry(savedEnquiry).catch((notifyError) => {
      console.warn("[enquiries] notification skipped:", notifyError.message);
    });

    // Send notification email using the existing India/Dubai routing.
    // contentId + origin let the email service look up the CMS
    // project/property and include its dynamic details + detail-page URL.
    const origin = `${req.protocol}://${req.get("host") || ""}`;
    const result = await sendEnquiryEmail({
      type,
      market,
      country,
      propertyOrProject,
      contentId,
      origin,
      fields,
      page,
      at,
    });

    const emailStatus = result.skipped
      ? "skipped"
      : result.dev
        ? "dev"
        : "sent";

    await Enquiry.updateOne(
      { _id: savedEnquiry._id },
      {
        $set: {
          emailStatus,
          emailTo: result.to || "",
          emailSubject: result.subject || "",
          emailError: "",
        },
      }
    );

    const response = {
      success: true,
      message:
        "Your enquiry has been submitted successfully. Our team will contact you shortly.",
      email: {
        delivered: !result.dev && !result.skipped,
        to: result.to,
        subject: result.subject,
      },
    };

    rememberRecent(dedupeKey, response);

    return res.status(200).json(response);
  } catch (err) {
    console.error(
      "[enquiries] Submission failed:",
      err.message
    );

    if (savedEnquiry) {
      try {
        await Enquiry.updateOne(
          { _id: savedEnquiry._id },
          {
            $set: {
              emailStatus: "failed",
              emailError: String(err.message || "Email delivery failed").slice(
                0,
                500
              ),
            },
          }
        );
      } catch (updateError) {
        console.error(
          "[enquiries] Could not update email status:",
          updateError.message
        );
      }

      return res.status(502).json({
        success: false,
        saved: true,
        message:
          "Your enquiry has been saved, but we could not send the notification right now. Please try again later or contact us on WhatsApp.",
      });
    }

    return res.status(500).json({
      success: false,
      message:
        "We could not save your enquiry right now. Please try again in a moment.",
    });
  }
});

// ------------------------------------------------------------- CMS reads
const PIPELINE_FIELDS = [
  "status",
  "notes",
  "assignedTo",
  "source",
  "interest",
  "name",
  "email",
  "phone",
  "message",
  "propertyOrProject",
  "type",
  "market",
];

const VALID_STATUS = new Set(["New", "Contacted", "Qualified", "Closed"]);
const VALID_EMAIL_STATUS = new Set(["pending", "sent", "failed", "dev", "skipped", "Pending", "Delivered", "Failed", "Not sent"]);

function toRow(doc) {
  const obj = doc.toObject ? doc.toObject() : { ...doc };
  delete obj.__v;
  obj.id = String(obj._id);
  delete obj._id;
  if (!obj.city && obj.market) obj.city = obj.market;
  if (!obj.property && obj.propertyOrProject) obj.property = obj.propertyOrProject;
  if (!obj.createdAt && obj.submittedAt) obj.createdAt = obj.submittedAt;
  return obj;
}

router.get("/", requireAuth, async (req, res) => {
  try {
    const includeVisits = String(req.query.includeVisits || "") === "true";
    const filter = includeVisits ? {} : { type: { $ne: "schedule-visit" } };
    const docs = await Enquiry.find(filter).sort({ submittedAt: -1 }).limit(1000);
    return res.json({ success: true, rows: docs.map(toRow) });
  } catch (err) {
    console.error("[enquiries] list failed:", err.message);
    return res.status(500).json({ success: false, message: "Could not load enquiries." });
  }
});

router.post("/cms", requireAuth, requireEditor, async (req, res) => {
  try {
    const body = req.body || {};
    const name = String(body.name || "").trim();
    if (!name) {
      return res.status(400).json({ success: false, message: "Customer name is required." });
    }
    const market = body.market === "Dubai" || body.city === "Dubai" ? "Dubai" : "Pune";
    const country = market === "Dubai" ? "Dubai" : "India";
    const status = VALID_STATUS.has(body.status) ? body.status : "New";
    const doc = await Enquiry.create({
      type: String(body.type || "Contact").trim(),
      market,
      country,
      propertyOrProject: String(body.propertyOrProject ?? body.property ?? "").trim(),
      name,
      email: String(body.email || "").trim().toLowerCase(),
      phone: String(body.phone || "").trim(),
      message: String(body.message || "").trim(),
      notes: String(body.notes || "").trim(),
      assignedTo: String(body.assignedTo || "").trim(),
      source: String(body.source || "Manual").trim(),
      interest: String(body.interest || "").trim(),
      status,
      emailStatus: VALID_EMAIL_STATUS.has(body.emailStatus) ? body.emailStatus : "pending",
      submittedAt: new Date(),
    });
    return res.status(201).json({ success: true, row: toRow(doc) });
  } catch (err) {
    console.error("[enquiries] CMS create failed:", err.message);
    return res.status(500).json({ success: false, message: "Could not save the enquiry." });
  }
});

router.put("/:id", requireAuth, requireEditor, async (req, res) => {
  try {
    const doc = await Enquiry.findById(req.params.id);
    if (!doc) {
      return res.status(404).json({ success: false, message: "Enquiry not found." });
    }

    const body = req.body || {};
    if (body.city !== undefined && body.market === undefined) {
      body.market = body.city === "Dubai" ? "Dubai" : "Pune";
    }
    if (body.property !== undefined && body.propertyOrProject === undefined) {
      body.propertyOrProject = body.property;
    }
    if (body.status !== undefined && !VALID_STATUS.has(body.status)) {
      return res.status(400).json({ success: false, message: "Invalid pipeline status." });
    }
    if (body.market !== undefined && body.market !== "Pune" && body.market !== "Dubai") {
      return res.status(400).json({ success: false, message: "Market must be Pune or Dubai." });
    }
    if (body.market !== undefined) {
      doc.country = body.market === "Dubai" ? "Dubai" : "India";
    }
    for (const key of PIPELINE_FIELDS) {
      if (body[key] !== undefined) doc[key] = body[key];
    }
    await doc.save();
    return res.json({ success: true, row: toRow(doc) });
  } catch (err) {
    console.error("[enquiries] update failed:", err.message);
    return res.status(500).json({ success: false, message: "Could not update the enquiry." });
  }
});

router.delete("/", requireAuth, requireEditor, async (req, res) => {
  try {
    if (String(req.query.all || "") === "true") {
      if (req.admin.role !== "Super Admin") {
        return res.status(403).json({ success: false, message: "Only Super Admins can clear all enquiries." });
      }
      const filter =
        String(req.query.includeVisits || "") === "true"
          ? {}
          : { type: { $ne: "schedule-visit" } };
      if (req.query.market === "Pune" || req.query.market === "Dubai") {
        filter.market = req.query.market;
      }
      const result = await Enquiry.deleteMany(filter);
      return res.json({ success: true, deleted: result.deletedCount || 0 });
    }

    const ids = String(req.query.ids || "")
      .split(",")
      .map((s) => s.trim())
      .filter((id) => mongoose.Types.ObjectId.isValid(id));
    if (!ids.length) {
      return res.status(400).json({ success: false, message: "No valid ids supplied." });
    }
    const result = await Enquiry.deleteMany({ _id: { $in: ids } });
    return res.json({ success: true, deleted: result.deletedCount || 0 });
  } catch (err) {
    console.error("[enquiries] bulk delete failed:", err.message);
    return res.status(500).json({ success: false, message: "Could not delete enquiries." });
  }
});

router.delete("/:id", requireAuth, requireEditor, async (req, res) => {
  try {
    const doc = await Enquiry.findById(req.params.id);
    if (!doc) {
      return res.status(404).json({ success: false, message: "Enquiry not found." });
    }
    await doc.deleteOne();
    return res.json({ success: true });
  } catch (err) {
    console.error("[enquiries] delete failed:", err.message);
    return res.status(500).json({ success: false, message: "Could not delete the enquiry." });
  }
});

module.exports = router;
