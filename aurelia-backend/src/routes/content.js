/**
 * CMS content endpoints.
 *
 *   GET    /content/:type            — list all rows (auth)
 *   POST   /content/:type            — create (auth)
 *   PUT    /content/:type/:id        — update (auth)
 *   DELETE /content/:type/:id        — delete (auth)
 *   DELETE /content/:type            — delete many ?ids=a,b (auth)
 *   GET    /content/public/:type     — published rows for the website (no auth)
 */

const router = require("express").Router();
const mongoose = require("mongoose");
const { requireAuth, requireEditor } = require("../middleware/auth");
const { CONTENT_TYPES, modelFor, toRow } = require("../models/content");

const TYPE_RE = /^[a-zA-Z]+$/;

const isPublicType = (type) =>
  [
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
  ].includes(type);

function parseType(req, res) {
  const type = String(req.params.type || "");
  if (!TYPE_RE.test(type) || !CONTENT_TYPES.includes(type)) {
    res.status(404).json({ success: false, message: "Unknown content type." });
    return null;
  }
  return type;
}

async function findById(Model, id) {
  const oid = mongoose.Types.ObjectId.isValid(id) ? id : null;
  return Model.findOne({ $or: [{ id }, { _id: oid || new mongoose.Types.ObjectId() }] });
}

function slugify(value) {
  return String(value || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

async function uniqueId(Model, desired) {
  let base = slugify(desired) || "row";
  let candidate = base;
  let n = 1;
  // eslint-disable-next-line no-await-in-loop
  while (await Model.findOne({ id: candidate })) {
    n += 1;
    candidate = `${base}-${n}`;
  }
  return candidate;
}

// Light validation for the two dynamic listing types (projects / properties).
// The schema is schemaless, so guard the fields the website actually reads.
const MARKET_VALUES = ["Pune", "Dubai", "Both"];
const LIST_KEYS = {
  projects: ["gallery", "amenities", "beds", "near", "videos", "highlights"],
  properties: ["gallery", "amenities", "videos", "highlights", "near", "floorPlans"],
};

function validateListingBody(type, body) {
  if (type !== "projects" && type !== "properties") return null;

  for (const key of LIST_KEYS[type]) {
    if (body[key] != null && body[key] !== "" && !Array.isArray(body[key])) {
      return `${key} must be a list.`;
    }
  }

  for (const key of ["city", "market"]) {
    const v = body[key];
    if (v != null && v !== "" && !MARKET_VALUES.includes(v)) {
      return "Market must be Pune, Dubai or Both.";
    }
  }

  if (type === "projects" && body.coords != null && body.coords !== "") {
    const c = body.coords;
    const ok =
      (Array.isArray(c) && c.length === 2 && c.every((n) => Number.isFinite(Number(n)))) ||
      (typeof c === "string" && /^-?\d{1,3}(\.\d+)?\s*,\s*-?\d{1,3}(\.\d+)?$/.test(c.trim()));
    if (!ok) return 'coords must be [lat, lng] or "lat, lng".';
  }

  if (type === "projects" && body.sold != null && body.sold !== "") {
    const sold = Number(body.sold);
    if (!Number.isFinite(sold) || sold < 0 || sold > 100) {
      return "sold must be a number between 0 and 100.";
    }
  }

  return null;
}

// ---------------------------------------------------------------- public
router.get("/public/:type", async (req, res) => {
  try {
    const type = parseType(req, res);
    if (!type) return undefined;
    if (!isPublicType(type)) {
      return res.status(404).json({ success: false, message: "Not a public content type." });
    }

    const Model = modelFor(type);
    const clauses = [
      { status: "Published" },
      { $or: [{ active: { $ne: false } }, { active: { $exists: false } }] },
    ];

    const market = String(req.query.market || req.query.city || "").trim();
    if (market === "Pune" || market === "Dubai") {
      clauses.push({
        $or: [
          { market: { $in: [market, "Both"] } },
          { city: { $in: [market, "Both"] } },
          { market: { $exists: false }, city: { $exists: false } },
        ],
      });
    }

    if (String(req.query.featured || "") === "true") {
      clauses.push({ featured: true });
    }

    const docs = await Model.find(clauses.length === 1 ? clauses[0] : { $and: clauses })
      .sort({ order: 1, createdAt: 1 })
      .limit(500);

    return res.json({ success: true, rows: docs.map(toRow) });
  } catch (err) {
    console.error(`[content] public list failed:`, err.message);
    return res.status(500).json({ success: false, message: "Could not load content." });
  }
});

router.get("/public/:type/:id", async (req, res) => {
  try {
    const type = parseType(req, res);
    if (!type) return undefined;
    if (!isPublicType(type)) {
      return res.status(404).json({ success: false, message: "Not a public content type." });
    }

    const Model = modelFor(type);
    const doc = await findById(Model, String(req.params.id));
    if (!doc || doc.status !== "Published" || doc.active === false) {
      return res.status(404).json({ success: false, message: "Record not found." });
    }
    return res.json({ success: true, row: toRow(doc) });
  } catch (err) {
    console.error(`[content] public detail failed:`, err.message);
    return res.status(500).json({ success: false, message: "Could not load record." });
  }
});

// ------------------------------------------------------------------ list
router.get("/:type", requireAuth, async (req, res) => {
  try {
    const type = parseType(req, res);
    if (!type) return undefined;

    const Model = modelFor(type);
    const docs = await Model.find({}).sort({ order: 1, createdAt: 1 }).limit(2000);
    return res.json({ success: true, rows: docs.map(toRow) });
  } catch (err) {
    console.error(`[content] list failed:`, err.message);
    return res.status(500).json({ success: false, message: "Could not load content." });
  }
});

// ---------------------------------------------------------------- create
router.post("/:type", requireAuth, requireEditor, async (req, res) => {
  try {
    const type = parseType(req, res);
    if (!type) return undefined;

    const Model = modelFor(type);
    const body = { ...(req.body || {}) };
    delete body._id;
    delete body.__v;
    delete body.createdAt;
    delete body.updatedAt;

    if (body.status && !["Draft", "Published"].includes(body.status)) {
      return res.status(400).json({ success: false, message: "Status must be Draft or Published." });
    }
    const invalid = validateListingBody(type, body);
    if (invalid) {
      return res.status(400).json({ success: false, message: invalid });
    }
    if (type === "team") {
      const chosen = body.city ?? body.market;
      if (chosen != null && chosen !== "") {
        if (!MARKET_VALUES.includes(chosen)) {
          return res.status(400).json({ success: false, message: "Market must be Pune, Dubai or Both." });
        }
        body.city = chosen;
        body.market = chosen;
      }
    }
    if (!body.status) body.status = "Published";
    if (body.active == null) body.active = true;
    if (body.order == null) body.order = 0;

    if (!body.id || typeof body.id !== "string" || !slugify(body.id)) {
      body.id = await uniqueId(Model, body.name || body.title || body.question || body.email);
    } else {
      body.id = slugify(body.id);
      if (await Model.findOne({ id: body.id })) {
        return res.status(409).json({ success: false, message: "A record with that id already exists." });
      }
    }

    const doc = await Model.create(body);
    return res.status(201).json({ success: true, row: toRow(doc) });
  } catch (err) {
    console.error(`[content] create failed:`, err.message);
    if (err.code === 11000) {
      return res.status(409).json({ success: false, message: "A record with that id already exists." });
    }
    return res.status(500).json({ success: false, message: "Could not save the record." });
  }
});

// ---------------------------------------------------------------- update
router.put("/:type/:id", requireAuth, requireEditor, async (req, res) => {
  try {
    const type = parseType(req, res);
    if (!type) return undefined;

    const Model = modelFor(type);
    const doc = await findById(Model, String(req.params.id));
    if (!doc) {
      return res.status(404).json({ success: false, message: "Record not found." });
    }

    const body = { ...(req.body || {}) };
    delete body._id;
    delete body.__v;
    delete body.createdAt;
    delete body.updatedAt;

    if (body.status != null && !["Draft", "Published"].includes(body.status)) {
      return res.status(400).json({ success: false, message: "Status must be Draft or Published." });
    }
    const invalid = validateListingBody(type, body);
    if (invalid) {
      return res.status(400).json({ success: false, message: invalid });
    }
    if (type === "team") {
      const chosen =
        body.city !== undefined && body.city !== doc.city
          ? body.city
          : body.market !== undefined && body.market !== doc.market
          ? body.market
          : body.city ?? body.market;
      if (chosen != null && chosen !== "") {
        if (!MARKET_VALUES.includes(chosen)) {
          return res.status(400).json({ success: false, message: "Market must be Pune, Dubai or Both." });
        }
        body.city = chosen;
        body.market = chosen;
      }
    }
    if (body.status === "Published" && body.active === undefined && doc.status === "Draft") {
      body.active = true;
    }

    // id may be renamed — enforce uniqueness.
    if (body.id != null) {
      const nextId = slugify(body.id);
      if (!nextId) {
        return res.status(400).json({ success: false, message: "Invalid id." });
      }
      if (nextId !== doc.id) {
        const taken = await Model.findOne({ id: nextId });
        if (taken) {
          return res.status(409).json({ success: false, message: "A record with that id already exists." });
        }
      }
      body.id = nextId;
    }

    doc.set(body);
    await doc.save();
    return res.json({ success: true, row: toRow(doc) });
  } catch (err) {
    console.error(`[content] update failed:`, err.message);
    if (err.code === 11000) {
      return res.status(409).json({ success: false, message: "A record with that id already exists." });
    }
    return res.status(500).json({ success: false, message: "Could not update the record." });
  }
});

// ---------------------------------------------------------------- delete
router.delete("/:type/:id", requireAuth, requireEditor, async (req, res) => {
  try {
    const type = parseType(req, res);
    if (!type) return undefined;

    const Model = modelFor(type);
    const doc = await findById(Model, String(req.params.id));
    if (!doc) {
      return res.status(404).json({ success: false, message: "Record not found." });
    }
    await doc.deleteOne();
    return res.json({ success: true });
  } catch (err) {
    console.error(`[content] delete failed:`, err.message);
    return res.status(500).json({ success: false, message: "Could not delete the record." });
  }
});

// delete many: DELETE /content/:type?ids=a,b,c
router.delete("/:type", requireAuth, requireEditor, async (req, res) => {
  try {
    const type = parseType(req, res);
    if (!type) return undefined;

    const ids = String(req.query.ids || "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (!ids.length) {
      return res.status(400).json({ success: false, message: "No ids supplied." });
    }

    const objectIds = ids.filter((id) => mongoose.Types.ObjectId.isValid(id));
    const Model = modelFor(type);
    const result = await Model.deleteMany(
      objectIds.length
        ? { $or: [{ id: { $in: ids } }, { _id: { $in: objectIds } }] }
        : { id: { $in: ids } }
    );
    return res.json({ success: true, deleted: result.deletedCount || 0 });
  } catch (err) {
    console.error(`[content] bulk delete failed:`, err.message);
    return res.status(500).json({ success: false, message: "Could not delete records." });
  }
});

module.exports = router;
