/**
 * Generic CMS content collections (one mongoose model per content type).
 * Documents store the website/admin shape as-is (strict: false), with common
 * workflow fields (status, active, order, id) normalised by the routes.
 */

const mongoose = require("mongoose");

/** Public website content + CMS-only sections managed from Pages & Content. */
const CONTENT_TYPES = [
  "banners",
  "projects",
  "properties",
  "blog",
  "team",
  "testimonials",
  "services",
  "stats",
  "offices",
  "socials",
  "seo",
  "faqs",
  "developers",
  "pages",
  "clients",
  "media",
  "siteVisits",
  "tasks",
  "activities",
];

const baseFields = {
  id: { type: String },
  status: { type: String, default: "Published" },
  active: { type: Boolean, default: true },
  order: { type: Number, default: 0 },
};

const contentSchema = new mongoose.Schema(baseFields, {
  strict: false,
  timestamps: { createdAt: "createdAt", updatedAt: "updatedAt" },
});

// Natural string ids (e.g. "rohan-ekam") must be unique when present.
contentSchema.index({ id: 1 }, { unique: true, sparse: true });

const cache = new Map();

function modelFor(type) {
  if (!CONTENT_TYPES.includes(type)) {
    throw new Error(`Unknown content type: ${type}`);
  }
  if (!cache.has(type)) {
    // Collection name matches the type key used by the admin store.
    const schema = contentSchema.clone();
    cache.set(
      type,
      mongoose.models[type] ||
        mongoose.model(type, schema, type)
    );
  }
  return cache.get(type);
}

/** Strip mongoose internals and expose the website-facing id. */
function toRow(doc) {
  if (!doc) return null;
  const obj = typeof doc.toObject === "function" ? doc.toObject() : { ...doc };
  delete obj.__v;
  obj.id = obj.id || String(obj._id);
  delete obj._id;
  return obj;
}

module.exports = { CONTENT_TYPES, modelFor, toRow };
