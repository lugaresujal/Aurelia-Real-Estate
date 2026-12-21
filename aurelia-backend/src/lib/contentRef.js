/**
 * Resolves the CMS project/property a website enquiry refers to, so the
 * existing enquiry emails can carry real database details (title, location,
 * country, price, type, description, cover image and the frontend
 * detail-page URL) instead of only the "Name (Location)" string submitted
 * by the form.
 *
 * Design rules:
 *  - Best effort: never throws. Any failure (database offline, unknown id,
 *    no match) returns null and the caller falls back to the submitted
 *    string exactly as before.
 *  - Fully dynamic: looks up whatever is currently in the `projects` /
 *    `properties` collections — a project or property added through the
 *    CMS a second later is eligible with zero configuration.
 *  - No secrets: only reads public content fields and builds URLs from
 *    CLIENT_URL (frontend) / the request origin (backend uploads).
 */

const mongoose = require("mongoose");
const { modelFor } = require("../models/content");

const text = (value) =>
  value === undefined || value === null ? "" : String(value).trim();

function dbReady() {
  return mongoose.connection.readyState === 1;
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Splits "Name (Location)" into its parts (same rule as enquiryEmail). */
function splitProperty(propertyOrProject) {
  const raw = text(propertyOrProject);
  if (!raw) return { name: "", location: "" };
  const match = raw.match(/^(.*?)\s*\(([^)]*)\)\s*$/);
  if (match) return { name: match[1].trim(), location: match[2].trim() };
  return { name: raw, location: "" };
}

function countryForMarket(market) {
  if (market === "Pune" || market === "India") return "India";
  if (market === "Dubai") return "Dubai";
  return "";
}

/** Frontend base URL (no trailing slash). Empty when CLIENT_URL is unset. */
function frontendBase() {
  return text(process.env.CLIENT_URL).replace(/\/+$/, "");
}

/** Absolute URL for a cover image served by the backend /uploads route. */
function absoluteImageUrl(image, origin) {
  const img = text(image);
  if (!img) return "";
  if (/^https?:\/\//i.test(img)) return img;
  const base = text(origin).replace(/\/+$/, "");
  if (!base) return img; // relative path — still useful as a fallback
  return `${base}${img.startsWith("/") ? "" : "/"}${img}`;
}

/** Frontend detail-page URL for a project or property (HashRouter). */
function detailUrl(kind, id) {
  const base = frontendBase();
  if (!base || !id) return "";
  const segment = kind === "project" ? "exclusive-projects" : "properties";
  return `${base}/#/${segment}/${id}`;
}

/** Human-readable price, e.g. "₹15,000,000" / "AED 4,500,000". */
function formatPrice(price, currency) {
  const n = Number(price);
  if (!Number.isFinite(n) || n <= 0) return "";
  const cur = text(currency).toUpperCase();
  const symbol = cur === "AED" ? "AED " : cur === "INR" || !cur ? "₹" : `${cur} `;
  try {
    return `${symbol}${n.toLocaleString("en-US")}`;
  } catch (e) {
    return `${symbol}${n}`;
  }
}

/** Normalises a project document into the shared enquiry-email ref shape. */
function refFromProject(doc, origin) {
  const id = text(doc.id) || text(doc._id);
  const market = doc.city === "Dubai" || doc.market === "Dubai" ? "Dubai" : "Pune";
  return {
    kind: "project",
    id,
    name: text(doc.name) || id,
    location: text(doc.location || doc.loc),
    market,
    country: countryForMarket(market),
    price: doc.startingPrice,
    currency: text(doc.currency) || (market === "Dubai" ? "AED" : "INR"),
    propertyType: text(doc.type || doc.category),
    description: text(doc.description || doc.desc),
    image: absoluteImageUrl(doc.image || doc.img, origin),
    url: detailUrl("project", id),
  };
}

/** Normalises a property/listing document into the shared ref shape. */
function refFromListing(doc, origin) {
  const id = text(doc.id) || text(doc._id);
  const market = doc.city === "Dubai" || doc.market === "Dubai" ? "Dubai" : "Pune";
  return {
    kind: "property",
    id,
    name: text(doc.title) || id,
    location: text(doc.area || doc.loc),
    market,
    country: countryForMarket(market),
    price: doc.price != null && doc.price !== "" ? doc.price : doc.amt,
    currency: text(doc.currency) || (market === "Dubai" ? "AED" : "INR"),
    propertyType: text(doc.propertyType || doc.type),
    description: text(doc.description || doc.desc),
    image: absoluteImageUrl(doc.image || doc.img, origin),
    url: detailUrl("property", id),
  };
}

async function findById(type, id) {
  try {
    return await modelFor(type).findOne({ id }).lean();
  } catch (e) {
    return null;
  }
}

async function findByName(type, nameField, name, market) {
  if (!name) return null;
  const rx = { $regex: `^${escapeRegex(name)}$`, $options: "i" };
  try {
    const Model = modelFor(type);
    if (market) {
      const scoped = await Model.findOne({
        [nameField]: rx,
        $or: [{ market }, { city: market }],
      }).lean();
      if (scoped) return scoped;
    }
    return await Model.findOne({ [nameField]: rx }).lean();
  } catch (e) {
    return null;
  }
}

/**
 * Resolves the project/property an enquiry refers to.
 *
 * @param {object} opts
 * @param {string} [opts.type]            enquiry type (project / property / schedule-visit / …)
 * @param {string} [opts.contentId]       exact CMS id passed by the detail page
 * @param {string} [opts.propertyOrProject] "Name (Location)" string from the form
 * @param {string} [opts.market]          "Pune" | "Dubai"
 * @param {string} [opts.origin]          backend origin (scheme://host) for image URLs
 * @returns {Promise<object|null>} normalised ref or null (never throws)
 */
async function resolveContentRef({
  type,
  contentId,
  propertyOrProject,
  market,
  origin,
} = {}) {
  try {
    const id = text(contentId);
    const { name } = splitProperty(propertyOrProject);
    if (!id && !name) return null;
    if (!dbReady()) return null;

    const wantsProject = type === "project";
    const wantsProperty = type === "property" || type === "schedule-visit";
    // Unknown/other types that still reference a property: search both.
    const collections = wantsProject
      ? ["projects"]
      : wantsProperty
        ? ["properties"]
        : ["properties", "projects"];

    // 1) Exact CMS id (preferred — sent by the detail pages).
    if (id) {
      for (const typeKey of collections) {
        const doc = await findById(typeKey, id);
        if (doc) {
          return typeKey === "projects"
            ? refFromProject(doc, origin)
            : refFromListing(doc, origin);
        }
      }
      // Id may belong to the other collection (e.g. schedule-visit sent a
      // project id, or an unknown type guessed wrong): try it as fallback.
      for (const typeKey of ["projects", "properties"]) {
        if (collections.includes(typeKey)) continue;
        const doc = await findById(typeKey, id);
        if (doc) {
          return typeKey === "projects"
            ? refFromProject(doc, origin)
            : refFromListing(doc, origin);
        }
      }
    }

    // 2) Case-insensitive exact name match from "Name (Location)".
    if (name) {
      for (const typeKey of collections) {
        const nameField = typeKey === "projects" ? "name" : "title";
        const doc = await findByName(typeKey, nameField, name, market);
        if (doc) {
          return typeKey === "projects"
            ? refFromProject(doc, origin)
            : refFromListing(doc, origin);
        }
      }
    }

    return null;
  } catch (err) {
    console.warn("[contentRef] resolve failed:", err.message);
    return null;
  }
}

module.exports = {
  resolveContentRef,
  splitProperty,
  formatPrice,
  detailUrl,
  absoluteImageUrl,
};
