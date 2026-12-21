/**
 * CMS Real-Time Notification API routes.
 *
 *   GET    /notifications              — list notifications + unread counts (auth)
 *   GET    /notifications/unread-count — lightweight unread count check (auth)
 *   GET    /notifications/stream       — SSE real-time stream (?token= or Bearer)
 *   PATCH  /notifications/read-all     — mark all (or one market) as read (auth)
 *   PATCH  /notifications/:id/read     — mark single notification read/unread (auth)
 *   DELETE /notifications/:id          — delete a notification (auth)
 *   DELETE /notifications              — bulk delete / delete all notifications (auth)
 */

const router = require("express").Router();
const mongoose = require("mongoose");
const jwt = require("jsonwebtoken");
const Admin = require("../models/Admin");
const Notification = require("../models/Notification");
const { requireAuth } = require("../middleware/auth");
const {
  addSseClient,
  broadcast,
  dbReady,
  getUnreadCounts,
  toNotificationRow,
} = require("../services/notifications");

async function authenticateStreamRequest(req) {
  const bearer = String(req.headers.authorization || "");
  const token = bearer.startsWith("Bearer ")
    ? bearer.slice(7).trim()
    : String(req.query.token || "").trim();
  if (!token) return null;

  try {
    const secret = (process.env.JWT_SECRET || "").trim();
    if (!secret) return null;
    const payload = jwt.verify(token, secret);
    const admin = await Admin.findById(payload.sub);
    if (!admin || admin.active === false) return null;
    if ((admin.tokenVersion || 0) !== payload.tv) return null;
    return admin;
  } catch {
    return null;
  }
}

router.get("/stream", async (req, res) => {
  // Prefer requireAuth header verification, falling back to ?token= for EventSource
  let admin = null;
  if (req.headers.authorization && req.headers.authorization.startsWith("Bearer ")) {
    await new Promise((resolve) => {
      requireAuth(req, res, () => {
        admin = req.admin;
        resolve();
      });
    });
    if (!admin) return;
  } else {
    admin = await authenticateStreamRequest(req);
    if (!admin) {
      return res.status(401).json({ success: false, message: "Authentication required." });
    }
  }

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no");
  if (typeof res.flushHeaders === "function") res.flushHeaders();

  const removeClient = addSseClient(res);
  const unread = await getUnreadCounts().catch(() => ({ total: 0, pune: 0, dubai: 0, both: 0 }));
  res.write(`event: connected\ndata: ${JSON.stringify({ unread })}\n\n`);

  const heartbeat = setInterval(() => {
    try {
      res.write(`: ping ${Date.now()}\n\n`);
    } catch {
      clearInterval(heartbeat);
      removeClient();
    }
  }, 25000);

  req.on("close", () => {
    clearInterval(heartbeat);
    removeClient();
  });
});

router.get("/unread-count", requireAuth, async (_req, res) => {
  try {
    const unread = await getUnreadCounts();
    return res.json({
      success: true,
      unread,
      database: dbReady() ? "connected" : "disconnected",
    });
  } catch (err) {
    console.error("[notifications] unread-count failed:", err.message);
    return res.status(500).json({ success: false, message: "Could not load unread count." });
  }
});

router.get("/", requireAuth, async (req, res) => {
  try {
    if (!dbReady()) {
      return res.json({
        success: true,
        notifications: [],
        total: 0,
        page: 1,
        pages: 1,
        unread: { total: 0, pune: 0, dubai: 0, both: 0 },
        database: "disconnected",
      });
    }

    const page = Math.max(1, parseInt(String(req.query.page || "1"), 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(String(req.query.limit || "30"), 10) || 30));
    const filter = {};

    const market = String(req.query.market || "all").trim();
    if (market === "Pune" || market === "Dubai") {
      filter.market = { $in: [market, "Both"] };
    }

    const status = String(req.query.status || "all").trim().toLowerCase();
    if (status === "unread") filter.read = false;
    else if (status === "read") filter.read = true;

    const category = String(req.query.category || "all").trim().toLowerCase();
    if (["enquiry", "visit", "newsletter", "activity"].includes(category)) {
      filter.category = category;
    }

    const q = String(req.query.q || "").trim();
    if (q) {
      const rx = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
      filter.$or = [
        { title: rx },
        { customerName: rx },
        { email: rx },
        { phone: rx },
        { propertyOrProject: rx },
        { message: rx },
        { enquiryType: rx },
      ];
    }

    const [docs, total, unread] = await Promise.all([
      Notification.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      Notification.countDocuments(filter),
      getUnreadCounts(),
    ]);

    return res.json({
      success: true,
      notifications: docs.map(toNotificationRow),
      total,
      page,
      pages: Math.max(1, Math.ceil(total / limit)),
      limit,
      unread,
      database: "connected",
    });
  } catch (err) {
    console.error("[notifications] list failed:", err.message);
    return res.status(500).json({ success: false, message: "Could not load notifications." });
  }
});

router.patch("/read-all", requireAuth, async (req, res) => {
  try {
    const market = String(req.body?.market || req.query.market || "").trim();
    const filter = { read: false };
    if (market === "Pune" || market === "Dubai") {
      filter.market = { $in: [market, "Both"] };
    }

    const result = await Notification.updateMany(filter, {
      $set: { read: true, readAt: new Date() },
    });
    const unread = await getUnreadCounts();
    broadcast("refresh", { action: "read-all", unread });

    return res.json({
      success: true,
      modified: result.modifiedCount || 0,
      unread,
    });
  } catch (err) {
    console.error("[notifications] read-all failed:", err.message);
    return res.status(500).json({ success: false, message: "Could not mark notifications as read." });
  }
});

router.patch("/:id/read", requireAuth, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid notification id." });
    }
    const nextRead = req.body?.read !== undefined ? Boolean(req.body.read) : true;
    const doc = await Notification.findByIdAndUpdate(
      req.params.id,
      { $set: { read: nextRead, readAt: nextRead ? new Date() : null } },
      { new: true }
    );
    if (!doc) {
      return res.status(404).json({ success: false, message: "Notification not found." });
    }
    const row = toNotificationRow(doc);
    const unread = await getUnreadCounts();
    broadcast("refresh", { action: "updated", id: row.id, read: nextRead, unread });

    return res.json({ success: true, notification: row, unread });
  } catch (err) {
    console.error("[notifications] read toggle failed:", err.message);
    return res.status(500).json({ success: false, message: "Could not update notification." });
  }
});

router.delete("/:id", requireAuth, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid notification id." });
    }
    const doc = await Notification.findByIdAndDelete(req.params.id);
    if (!doc) {
      return res.status(404).json({ success: false, message: "Notification not found." });
    }
    const unread = await getUnreadCounts();
    broadcast("refresh", { action: "deleted", id: String(req.params.id), unread });

    return res.json({ success: true, unread });
  } catch (err) {
    console.error("[notifications] delete failed:", err.message);
    return res.status(500).json({ success: false, message: "Could not delete notification." });
  }
});

router.delete("/", requireAuth, async (req, res) => {
  try {
    const deleteAll =
      String(req.query.all || "") === "true" || String(req.query.scope || "") === "all";
    const ids = String(req.query.ids || "")
      .split(",")
      .map((s) => s.trim())
      .filter((id) => mongoose.Types.ObjectId.isValid(id));

    let result;
    let action = "bulk-deleted";
    if (deleteAll) {
      result = await Notification.deleteMany({});
      action = "deleted-all";
    } else if (ids.length) {
      result = await Notification.deleteMany({ _id: { $in: ids } });
    } else if (String(req.query.scope || "") === "read") {
      result = await Notification.deleteMany({ read: true });
    } else {
      return res.status(400).json({
        success: false,
        message: "Specify all=true, ids, or scope=read.",
      });
    }

    const unread = await getUnreadCounts();
    broadcast("refresh", { action, unread });
    return res.json({
      success: true,
      deleted: result.deletedCount || 0,
      unread,
      ...(deleteAll ? { message: "All notifications deleted permanently." } : {}),
    });
  } catch (err) {
    console.error("[notifications] bulk delete failed:", err.message);
    return res.status(500).json({ success: false, message: "Could not delete notifications." });
  }
});

module.exports = router;
