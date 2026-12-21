/**
 * POST /uploads — store a base64/data-url image and return its public path.
 * GET  /uploads — list stored files (auth).
 *
 * Files live in <repo>/aurelia-backend/uploads and are served statically
 * by express at /uploads (see server.js).
 */

const router = require("express").Router();
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { requireAuth, requireEditor } = require("../middleware/auth");
const { modelFor } = require("../models/content");

const UPLOAD_DIR = path.resolve(__dirname, "..", "..", "uploads");
const MAX_IMAGE_BYTES = 20 * 1024 * 1024; // 20 MB decoded
const MAX_VIDEO_BYTES = 100 * 1024 * 1024; // 100 MB decoded
const MAX_BYTES = MAX_IMAGE_BYTES; // backwards-compatible default (images)

const MIME_EXT = {
  "image/png": ".png",
  "image/jpeg": ".jpg",
  "image/webp": ".webp",
  "image/gif": ".gif",
  "image/svg+xml": ".svg",
  "video/mp4": ".mp4",
  "video/webm": ".webm",
  "video/ogg": ".ogg",
};

function ensureDir() {
  if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

function decodePayload(payload) {
  if (typeof payload !== "string" || !payload) throw new Error("Empty upload payload.");
  const m = payload.match(/^data:([^;]+);base64,(.*)$/s);
  let mime = "application/octet-stream";
  let b64 = payload;
  if (m) {
    mime = m[1];
    b64 = m[2];
  }
  const buf = Buffer.from(b64, "base64");
  if (!buf.length) throw new Error("Could not decode upload.");
  const isVideo = mime.startsWith("video/");
  const max = isVideo ? MAX_VIDEO_BYTES : MAX_IMAGE_BYTES;
  if (buf.length > max) {
    const mb = Math.round(max / (1024 * 1024));
    throw new Error(`File is too large (max ${mb} MB).`);
  }
  return { mime, buf };
}

function safeExt(name, mime) {
  const byMime = MIME_EXT[mime];
  if (byMime) return byMime;
  const byName = path.extname(String(name || "")).toLowerCase();
  return /^\.(png|jpe?g|webp|gif|svg|mp4|webm|ogg)$/.test(byName) ? byName : ".png";
}

router.post("/", requireAuth, requireEditor, async (req, res) => {
  try {
    const body = req.body || {};
    const payload = body.data || body.file || body.image || "";
    const { mime, buf } = decodePayload(payload);

    ensureDir();
    const ext = safeExt(body.name, mime);
    const base =
      path
        .basename(String(body.name || "image"), path.extname(String(body.name || "image")))
        .replace(/[^a-zA-Z0-9_-]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 60) || "image";
    const name = `${base}-${crypto.randomBytes(4).toString("hex")}${ext}`;
    fs.writeFileSync(path.join(UPLOAD_DIR, name), buf);
    const url = `/uploads/${name}`;

    // Best-effort sync to Media Library collection when requested (default true unless disabled).
    if (body.registerMedia !== false) {
      try {
        const Media = modelFor("media");
        await Media.create({
          id: name,
          name: String(body.name || name),
          tag: String(body.tag || "Other"),
          image: url,
          alt: String(body.alt || ""),
          status: "Published",
          active: true,
          size: buf.length,
        });
      } catch {
        /* ignore duplicate or disconnected DB */
      }
    }

    return res.status(201).json({ success: true, url, name });
  } catch (err) {
    console.error("[uploads] failed:", err.message);
    return res.status(400).json({ success: false, message: err.message });
  }
});

router.delete("/:name", requireAuth, requireEditor, async (req, res) => {
  try {
    const safeName = path.basename(String(req.params.name || ""));
    if (!safeName || safeName.startsWith(".")) {
      return res.status(400).json({ success: false, message: "Invalid filename." });
    }
    const target = path.join(UPLOAD_DIR, safeName);
    if (fs.existsSync(target)) {
      fs.unlinkSync(target);
    }
    return res.json({ success: true });
  } catch (err) {
    console.error("[uploads] delete failed:", err.message);
    return res.status(500).json({ success: false, message: "Could not delete file." });
  }
});

router.get("/", requireAuth, (_req, res) => {
  try {
    ensureDir();
    const rows = fs
      .readdirSync(UPLOAD_DIR)
      .filter((f) => !f.startsWith("."))
      .map((f) => {
        const st = fs.statSync(path.join(UPLOAD_DIR, f));
        return { name: f, url: `/uploads/${f}`, size: st.size, createdAt: st.mtime.toISOString() };
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return res.json({ success: true, rows });
  } catch (err) {
    console.error("[uploads] list failed:", err.message);
    return res.status(500).json({ success: false, message: "Could not list uploads." });
  }
});

module.exports = router;
module.exports.UPLOAD_DIR = UPLOAD_DIR;
