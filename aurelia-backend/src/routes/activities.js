/**
 * CMS activity feed (dashboard "Recent activities").
 *
 *   GET    /activities      — list newest first (auth)
 *   POST   /activities      — record an action (auth)
 *
 * Activities are logged client-side by the admin console after each mutation.
 */

const router = require("express").Router();
const mongoose = require("mongoose");
const { requireAuth } = require("../middleware/auth");
const { notifyAdminActivity } = require("../services/notifications");

const MAX_ENTRIES = 150;

// Where the CMS should land when an admin activity notification is opened.
const ACTIVITY_PATHS = {
  enquiry: "/enquiries",
  visit: "/site-visits",
  lead: "/clients",
  property: "/properties",
  project: "/projects",
  team: "/team",
  subscriber: "/subscribers",
};

const activitySchema = new mongoose.Schema(
  {
    id: { type: String },
    actor: { type: String, default: "Admin" },
    action: { type: String, required: true, maxlength: 40 },
    target: { type: String, default: "", maxlength: 200 },
    type: { type: String, default: "content", maxlength: 60 },
    createdAt: { type: Date, default: Date.now },
  },
  {
    strict: false,
    timestamps: { createdAt: "createdAt", updatedAt: false },
    collection: "activities",
  }
);

const Activity =
  mongoose.models.Activity || mongoose.model("Activity", activitySchema);

function toRow(doc) {
  const obj = doc.toObject ? doc.toObject() : { ...doc };
  delete obj.__v;
  obj.id = obj.id || String(obj._id);
  delete obj._id;
  if (obj.createdAt) obj.createdAt = new Date(obj.createdAt).toISOString();
  return obj;
}

router.get("/", requireAuth, async (_req, res) => {
  try {
    const docs = await Activity.find({}).sort({ createdAt: -1 }).limit(MAX_ENTRIES);
    return res.json({ success: true, rows: docs.map(toRow) });
  } catch (err) {
    console.error("[activities] list failed:", err.message);
    return res.status(500).json({ success: false, message: "Could not load activities." });
  }
});

router.post("/", requireAuth, async (req, res) => {
  try {
    const body = req.body || {};
    const actor =
      String(body.actor || "").trim() ||
      (req.admin ? req.admin.username : "Admin");

    const doc = await Activity.create({
      actor: actor.slice(0, 80),
      action: String(body.action || "updated").slice(0, 40),
      target: String(body.target || "").slice(0, 200),
      type: String(body.type || "content").slice(0, 60),
      createdAt: new Date(),
    });

    // Keep the collection bounded.
    const count = await Activity.countDocuments();
    if (count > MAX_ENTRIES) {
      const overflow = await Activity.find()
        .sort({ createdAt: -1 })
        .skip(MAX_ENTRIES)
        .select("_id");
      if (overflow.length) {
        await Activity.deleteMany({ _id: { $in: overflow.map((d) => d._id) } });
      }
    }

    // Mirror important admin actions into the CMS bell (created/published/unpublished/deleted only).
    notifyAdminActivity({
      actor: doc.actor,
      action: doc.action,
      target: doc.target,
      type: doc.type,
      refId: typeof doc.id === "string" && doc.id ? doc.id : "",
      targetPath: ACTIVITY_PATHS[doc.type] || "/",
    }).catch((notifyError) => {
      console.warn("[activities] notification skipped:", notifyError.message);
    });

    return res.status(201).json({ success: true, row: toRow(doc) });
  } catch (err) {
    console.error("[activities] create failed:", err.message);
    return res.status(500).json({ success: false, message: "Could not record the activity." });
  }
});

module.exports = router;
