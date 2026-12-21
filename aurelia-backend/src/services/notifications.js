/**
 * Persistent MongoDB notification service + in-process SSE event broadcaster.
 * Guarantees idempotency via dedupeKey and never crashes enquiry/subscribe flows
 * if MongoDB is temporarily unavailable.
 */

const mongoose = require("mongoose");
const Notification = require("../models/Notification");

const clients = new Set();

const TYPE_TITLES = {
  property: "New Property Enquiry",
  project: "New Project Enquiry",
  contact: "New Contact Form Enquiry",
  "get-in-touch": "New Get-In-Touch Enquiry",
  "schedule-visit": "New Site Visit Request",
  "list-property": "New List Your Property Request",
  management: "New Property Management Enquiry",
  career: "New Career Application",
  newsletter: "New Newsletter Subscription",
};

const TYPE_LABELS = {
  property: "Property Enquiry",
  project: "Project Enquiry",
  contact: "Contact Form",
  "get-in-touch": "Get In Touch",
  "schedule-visit": "Schedule a Visit",
  "list-property": "List Your Property",
  management: "Property Management",
  career: "Career Application",
  newsletter: "Newsletter Subscription",
};

function dbReady() {
  return mongoose.connection.readyState === 1;
}

/**
 * Test runs (npm test) submit synthetic enquiries — they must never create
 * fake CMS notifications. Production behaviour is unchanged when unset.
 */
function notificationsDisabled() {
  return process.env.AURELIA_NOTIFICATIONS_DISABLE === "1";
}

function toNotificationRow(doc) {
  if (!doc) return null;
  const obj = typeof doc.toObject === "function" ? doc.toObject() : { ...doc };
  delete obj.__v;
  obj.id = String(obj._id || obj.id);
  delete obj._id;
  if (obj.submittedAt) obj.submittedAt = new Date(obj.submittedAt).toISOString();
  if (obj.createdAt) obj.createdAt = new Date(obj.createdAt).toISOString();
  if (obj.updatedAt) obj.updatedAt = new Date(obj.updatedAt).toISOString();
  if (obj.readAt) obj.readAt = new Date(obj.readAt).toISOString();
  return obj;
}

function addSseClient(res) {
  clients.add(res);
  return () => {
    clients.delete(res);
  };
}

function broadcast(eventName, payload) {
  if (!clients.size) return;
  const frame = `event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`;
  for (const res of clients) {
    try {
      res.write(frame);
    } catch {
      clients.delete(res);
    }
  }
}

async function getUnreadCounts() {
  if (!dbReady()) return { total: 0, pune: 0, dubai: 0, both: 0 };
  const [total, pune, dubai, both] = await Promise.all([
    Notification.countDocuments({ read: false }),
    Notification.countDocuments({ read: false, market: "Pune" }),
    Notification.countDocuments({ read: false, market: "Dubai" }),
    Notification.countDocuments({ read: false, market: "Both" }),
  ]);
  return { total, pune, dubai, both };
}

async function createNotification(input) {
  if (notificationsDisabled()) return null;
  if (!dbReady()) return null;
  try {
    if (input.dedupeKey) {
      const existing = await Notification.findOne({ dedupeKey: input.dedupeKey });
      if (existing) return toNotificationRow(existing);
    }

    const doc = await Notification.create({
      ...input,
      read: false,
      readAt: null,
      submittedAt: input.submittedAt ? new Date(input.submittedAt) : new Date(),
    });
    const row = toNotificationRow(doc);
    const counts = await getUnreadCounts().catch(() => null);
    broadcast("notification", { notification: row, unread: counts });
    return row;
  } catch (err) {
    if (err && err.code === 11000 && input.dedupeKey) {
      const existing = await Notification.findOne({ dedupeKey: input.dedupeKey }).catch(() => null);
      return toNotificationRow(existing);
    }
    console.error("[notifications] create failed:", err.message);
    return null;
  }
}

async function notifyEnquiry(enquiryDoc) {
  if (!enquiryDoc) return null;
  const id = String(enquiryDoc._id || enquiryDoc.id || "");
  const type = String(enquiryDoc.type || "contact").trim();
  const market = enquiryDoc.market === "Dubai" ? "Dubai" : "Pune";
  const country = market === "Dubai" ? "Dubai" : "India";
  const fields = enquiryDoc.fields && typeof enquiryDoc.fields === "object" ? enquiryDoc.fields : {};

  const isVisit =
    type === "schedule-visit" ||
    Boolean(fields["Preferred Date"] || fields["Preferred Time"] || fields["Visit Date"]);

  const category = type === "newsletter" ? "newsletter" : isVisit ? "visit" : "enquiry";
  const title = TYPE_TITLES[type] || (isVisit ? "New Site Visit Request" : "New Website Enquiry");
  const enquiryType = TYPE_LABELS[type] || type;

  const customerName =
    enquiryDoc.name ||
    fields["Full name"] ||
    fields["Name"] ||
    [fields["First name"], fields["Last name"]].filter(Boolean).join(" ") ||
    "";
  const phone =
    enquiryDoc.phone || fields["Mobile"] || fields["Phone"] || fields["Phone Number"] || "";
  const email = enquiryDoc.email || fields["Email"] || fields.email || "";
  const message =
    enquiryDoc.message ||
    fields["Message"] ||
    fields.message ||
    fields["Tell us about yourself"] ||
    fields["Additional details (optional)"] ||
    "";

  return createNotification({
    dedupeKey: id ? `enquiry:${id}` : undefined,
    category,
    type,
    title,
    customerName,
    phone,
    email,
    enquiryType,
    propertyOrProject: enquiryDoc.propertyOrProject || "",
    country,
    market,
    message,
    fields,
    source: enquiryDoc.source || "Website form",
    page: enquiryDoc.page || "",
    targetPath: isVisit
      ? id
        ? `/site-visits?open=${encodeURIComponent(id)}`
        : "/site-visits"
      : id
        ? `/enquiries?open=${encodeURIComponent(id)}`
        : "/enquiries",
    refId: id,
    refCollection: "enquiries",
    submittedAt: enquiryDoc.submittedAt || enquiryDoc.createdAt || new Date(),
  });
}

async function notifySubscriber(subscriberDoc, { isNew = true } = {}) {
  if (!subscriberDoc) return null;
  const id = String(subscriberDoc._id || subscriberDoc.id || "");
  const market = subscriberDoc.market === "Dubai" ? "Dubai" : "Pune";
  const country = market === "Dubai" ? "Dubai" : "India";
  const ts = subscriberDoc.subscribedAt ? new Date(subscriberDoc.subscribedAt).getTime() : Date.now();
  // Dedupe per subscriber document creation (or re-subscription minute bucket if reused)
  const dedupeKey = isNew && id ? `subscriber:${id}` : `subscriber:${id}:${Math.floor(ts / 60000)}`;

  return createNotification({
    dedupeKey,
    category: "newsletter",
    type: "newsletter",
    title: "New Newsletter Subscription",
    customerName: "",
    phone: "",
    email: subscriberDoc.email || "",
    enquiryType: "Newsletter Subscription",
    propertyOrProject: "",
    country,
    market,
    message: `Subscribed to ${market === "Dubai" ? "Dubai / UAE" : "India / Pune"} property updates.`,
    fields: { Email: subscriberDoc.email || "" },
    source: subscriberDoc.source || "Website footer newsletter",
    page: subscriberDoc.page || "",
    targetPath: id ? `/subscribers?open=${encodeURIComponent(id)}` : "/subscribers",
    refId: id,
    refCollection: "subscribers",
    submittedAt: subscriberDoc.subscribedAt || new Date(),
  });
}

async function notifySiteVisit(visitDoc) {
  if (!visitDoc) return null;
  const id = String(visitDoc.id || visitDoc._id || "");
  const market = (visitDoc.city ?? visitDoc.market) === "Dubai" ? "Dubai" : "Pune";
  const country = market === "Dubai" ? "Dubai" : "India";

  return createNotification({
    dedupeKey: id ? `siteVisit:${id}` : undefined,
    category: "visit",
    type: "schedule-visit",
    title: "New Site Visit Request",
    customerName: visitDoc.client || "",
    phone: visitDoc.phone || "",
    email: "",
    enquiryType: "Site Visit",
    propertyOrProject: visitDoc.property || "",
    country,
    market,
    message: visitDoc.notes || `Scheduled for ${visitDoc.date || ""} ${visitDoc.time || ""}`.trim(),
    fields: {
      Date: visitDoc.date || "",
      Time: visitDoc.time || "",
      Agent: visitDoc.agent || "",
      Status: visitDoc.status || "Scheduled",
    },
    source: "CMS Site Visits",
    page: "",
    targetPath: id ? `/site-visits?open=${encodeURIComponent(id)}` : "/site-visits",
    refId: id,
    refCollection: "siteVisits",
    submittedAt: visitDoc.createdAt || new Date(),
  });
}

async function notifyAdminActivity({ actor, action, target, type, refId, targetPath }) {
  const act = String(action || "").toLowerCase();
  if (!["created", "published", "unpublished", "deleted"].includes(act)) return null;
  const now = Date.now();
  return createNotification({
    // Same admin action on the same record within one minute never duplicates.
    dedupeKey: `activity:${type || "content"}:${act}:${refId || target || "item"}:${Math.floor(now / 60000)}`,
    category: "activity",
    type: type || "admin",
    title: `Admin ${act}: ${target || type || "record"}`,
    customerName: actor || "Admin",
    enquiryType: `Admin Activity (${type || "content"})`,
    country: "India",
    market: "Both",
    message: `${actor || "Admin"} ${act} ${target || type || "item"}.`,
    fields: { Actor: actor || "Admin", Action: act, Section: type || "content", Item: target || "" },
    source: "CMS Admin",
    targetPath: targetPath || "/",
    refId: refId || "",
    refCollection: type || "activities",
    submittedAt: new Date(),
  });
}

module.exports = {
  addSseClient,
  broadcast,
  getUnreadCounts,
  createNotification,
  notifyEnquiry,
  notifySubscriber,
  notifySiteVisit,
  notifyAdminActivity,
  toNotificationRow,
  dbReady,
};
