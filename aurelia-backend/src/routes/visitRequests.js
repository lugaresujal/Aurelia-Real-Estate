/**
 * GET  /visit-requests           — list website visit-form submissions (auth).
 * POST /visit-requests/:id/accept — mark Accepted + email the customer (auth).
 * POST /visit-requests/:id/cancel — mark Cancelled (reason required) + email.
 *
 * Backed by the existing `enquiries` collection (type: "schedule-visit"),
 * which every Property Inner Page Visit Form submission creates via
 * POST /enquiries. Status transitions are atomic so a request can only be
 * accepted or cancelled once, and the customer email is only attempted
 * after the status update succeeds (no duplicate notifications).
 */

const mongoose = require("mongoose");
const router = require("express").Router();
const Enquiry = require("../models/Enquiry");
const { requireAuth, requireEditor, requireSuperAdmin } = require("../middleware/auth");
const {
  sendVisitAcceptanceEmail,
  sendVisitCancellationEmail,
} = require("../services/visitEmail");

const VALID_STATUSES = new Set(["Pending", "Accepted", "Cancelled"]);
const MAX_REASON = 500;

const text = (value) =>
  value === undefined || value === null ? "" : String(value).trim();

/** Splits "Name (Location)" into its parts (same rule as enquiryEmail). */
function splitProperty(propertyOrProject) {
  const raw = text(propertyOrProject);
  if (!raw) return { name: "", location: "" };
  const match = raw.match(/^(.*?)\s*\(([^)]*)\)\s*$/);
  if (match) return { name: match[1].trim(), location: match[2].trim() };
  return { name: raw, location: "" };
}

/** Pending = explicit Pending OR legacy visit docs created before the field. */
const PENDING_FILTER = [
  { visitStatus: "Pending" },
  { visitStatus: { $exists: false } },
  { visitStatus: null },
];

function toRow(doc) {
  const obj = doc.toObject ? doc.toObject() : { ...doc };
  const { name: propertyName, location: propertyLocation } = splitProperty(
    obj.propertyOrProject
  );
  const fields = obj.fields || {};
  return {
    id: String(obj._id),
    name: text(obj.name),
    email: text(obj.email),
    phone: text(obj.phone),
    propertyName,
    propertyLocation,
    visitDate: text(fields["Preferred visit date"]),
    visitTime: text(fields["Preferred visit time"]),
    visitMode: text(fields["Visit mode"]),
    guests: text(fields["Number of visitors"]),
    message: text(fields["Message"] || obj.message),
    market: text(obj.market),
    country: text(obj.country),
    propertyOrProject: text(obj.propertyOrProject),
    page: text(obj.page),
    submittedAt: obj.submittedAt || obj.createdAt,
    createdAt: obj.createdAt,
    visitStatus: text(obj.visitStatus) || "Pending",
    visitCancelReason: text(obj.visitCancelReason),
    visitActionAt: obj.visitActionAt || null,
    visitHistory: Array.isArray(obj.visitHistory)
      ? obj.visitHistory.map((h) => ({
          status: text(h.status),
          at: h.at || null,
          reason: text(h.reason),
        }))
      : [],
    visitEmailStatus: text(obj.visitEmailStatus),
    visitEmailError: text(obj.visitEmailError),
  };
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// ------------------------------------------------------------- CMS reads
router.get("/", requireAuth, async (req, res) => {
  try {
    const statusParam = text(req.query.status);
    const status = VALID_STATUSES.has(statusParam) ? statusParam : "";
    const q = text(req.query.q).toLowerCase();
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));

    const filter = { type: "schedule-visit" };
    if (status) {
      filter.$or =
        status === "Pending"
          ? PENDING_FILTER
          : [{ visitStatus: status }];
    }
    if (q) {
      const rx = new RegExp(escapeRegex(q), "i");
      filter.$and = [
        { $or: [{ name: rx }, { email: rx }, { phone: rx }, { propertyOrProject: rx }] },
      ];
    }

    const [rows, total, pending, accepted, cancelled] = await Promise.all([
      Enquiry.find(filter)
        .sort({ submittedAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      Enquiry.countDocuments(filter),
      Enquiry.countDocuments({ type: "schedule-visit", $or: PENDING_FILTER }),
      Enquiry.countDocuments({ type: "schedule-visit", visitStatus: "Accepted" }),
      Enquiry.countDocuments({ type: "schedule-visit", visitStatus: "Cancelled" }),
    ]);

    return res.json({
      success: true,
      rows: rows.map(toRow),
      total,
      page,
      pages: Math.max(1, Math.ceil(total / limit)),
      stats: { total: pending + accepted + cancelled, pending, accepted, cancelled },
    });
  } catch (err) {
    console.error("[visit-requests] list failed:", err.message);
    return res
      .status(500)
      .json({ success: false, message: "Could not load site visit requests." });
  }
});

/** Atomic Pending -> target transition. Returns the updated doc or null. */
async function transition(id, target, setFields, historyEntry) {
  return Enquiry.findOneAndUpdate(
    {
      _id: id,
      type: "schedule-visit",
      $or: PENDING_FILTER,
    },
    {
      $set: {
        visitStatus: target,
        visitActionAt: new Date(),
        visitEmailStatus: "",
        visitEmailError: "",
        ...setFields,
      },
      $push: { visitHistory: historyEntry },
    },
    { new: true }
  );
}

async function findExisting(id) {
  return Enquiry.findOne({ _id: id, type: "schedule-visit" }).select(
    "visitStatus visitCancelReason"
  );
}

function invalidId(res) {
  return res
    .status(404)
    .json({ success: false, message: "Site visit request not found." });
}

function alreadyProcessed(res, doc) {
  const state = text(doc.visitStatus) || "processed";
  return res.status(409).json({
    success: false,
    code: "ALREADY_PROCESSED",
    message: `This request has already been ${state.toLowerCase()}.`,
  });
}

// ------------------------------------------------------------ CMS actions
router.post("/:id/accept", requireAuth, requireEditor, async (req, res) => {
  try {
    const id = req.params.id;
    if (!mongoose.Types.ObjectId.isValid(id)) return invalidId(res);

    const now = new Date();
    const doc = await transition(id, "Accepted", {}, {
      status: "Accepted",
      at: now,
    });

    if (!doc) {
      const existing = await findExisting(id);
      if (!existing) return invalidId(res);
      return alreadyProcessed(res, existing);
    }

    // Status is now Accepted — send the customer email exactly once.
    const result = await sendVisitAcceptanceEmail(doc);
    await Enquiry.updateOne(
      { _id: doc._id },
      { $set: { visitEmailStatus: result.status, visitEmailError: result.error || "" } }
    );
    const row = toRow(await Enquiry.findById(doc._id));

    return res.json({
      success: true,
      row,
      email: {
        delivered: !result.dev && result.status === "sent",
        to: result.to,
        subject: result.subject,
        status: result.status,
        error: result.error || "",
      },
    });
  } catch (err) {
    console.error("[visit-requests] accept failed:", err.message);
    return res.status(500).json({
      success: false,
      message: "Could not accept this site visit request.",
    });
  }
});

router.post("/:id/cancel", requireAuth, requireEditor, async (req, res) => {
  try {
    const id = req.params.id;
    if (!mongoose.Types.ObjectId.isValid(id)) return invalidId(res);

    const reason = text(req.body && req.body.reason);
    if (!reason) {
      return res.status(400).json({
        success: false,
        code: "REASON_REQUIRED",
        message: "A cancellation reason is required.",
      });
    }
    if (reason.length > MAX_REASON) {
      return res.status(400).json({
        success: false,
        message: `The cancellation reason must be ${MAX_REASON} characters or fewer.`,
      });
    }

    const now = new Date();
    const doc = await transition(
      id,
      "Cancelled",
      { visitCancelReason: reason },
      { status: "Cancelled", at: now, reason }
    );

    if (!doc) {
      const existing = await findExisting(id);
      if (!existing) return invalidId(res);
      return alreadyProcessed(res, existing);
    }

    // Status is now Cancelled — send the customer email exactly once.
    const result = await sendVisitCancellationEmail(doc, reason);
    await Enquiry.updateOne(
      { _id: doc._id },
      { $set: { visitEmailStatus: result.status, visitEmailError: result.error || "" } }
    );
    const row = toRow(await Enquiry.findById(doc._id));

    return res.json({
      success: true,
      row,
      email: {
        delivered: !result.dev && result.status === "sent",
        to: result.to,
        subject: result.subject,
        status: result.status,
        error: result.error || "",
      },
    });
  } catch (err) {
    console.error("[visit-requests] cancel failed:", err.message);
    return res.status(500).json({
      success: false,
      message: "Could not cancel this site visit request.",
    });
  }
});

// ------------------------------------------------------------ CMS deletes
router.delete("/", requireAuth, requireEditor, async (req, res) => {
  try {
    if (String(req.query.all || "") === "true") {
      if (!req.admin || req.admin.role !== "Super Admin") {
        return res.status(403).json({
          success: false,
          message: "Only Super Admins can delete all site visit requests.",
        });
      }
      const filter = { type: "schedule-visit" };
      const statusParam = text(req.query.status);
      if (VALID_STATUSES.has(statusParam)) {
        filter.$or =
          statusParam === "Pending" ? PENDING_FILTER : [{ visitStatus: statusParam }];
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
    const result = await Enquiry.deleteMany({
      _id: { $in: ids },
      type: "schedule-visit",
    });
    return res.json({ success: true, deleted: result.deletedCount || 0 });
  } catch (err) {
    console.error("[visit-requests] bulk delete failed:", err.message);
    return res.status(500).json({
      success: false,
      message: "Could not delete site visit requests.",
    });
  }
});

router.delete("/:id", requireAuth, requireEditor, async (req, res) => {
  try {
    const id = text(req.params.id);
    if (!mongoose.Types.ObjectId.isValid(id)) return invalidId(res);

    const doc = await Enquiry.findOne({ _id: id, type: "schedule-visit" });
    if (!doc) return invalidId(res);
    await doc.deleteOne();
    return res.json({ success: true });
  } catch (err) {
    console.error("[visit-requests] delete failed:", err.message);
    return res.status(500).json({
      success: false,
      message: "Could not delete this site visit request.",
    });
  }
});

module.exports = router;
