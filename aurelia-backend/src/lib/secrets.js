/**
 * Symmetric encryption for values stored in MongoDB that must not sit in
 * plain text (currently: the SMTP password edited from Settings).
 *
 * Key source (env stays the bootstrap for secrets):
 *   SETTINGS_ENCRYPTION_KEY  → preferred
 *   JWT_SECRET               → fallback
 *   development key          → last resort, with a loud warning
 *
 * Format: base64(iv).base64(authTag).base64(ciphertext)  (AES-256-GCM)
 */

const crypto = require("crypto");

const ALGO = "aes-256-gcm";
const IV_LEN = 12;
const DEV_KEY = "aurelia-settings-dev-key";

let warned = false;

function getKey() {
  const secret =
    (process.env.SETTINGS_ENCRYPTION_KEY || "").trim() ||
    (process.env.JWT_SECRET || "").trim();

  if (!secret && !warned) {
    warned = true;
    console.warn(
      "[settings] SETTINGS_ENCRYPTION_KEY / JWT_SECRET not set — using a development encryption key. Set SETTINGS_ENCRYPTION_KEY in .env for production."
    );
  }

  return crypto
    .createHash("sha256")
    .update(secret || DEV_KEY)
    .digest();
}

/** Encrypts a plain-text secret. Returns "" for empty input. */
function encryptSecret(plain) {
  const value = String(plain || "");
  if (!value) return "";
  try {
    const iv = crypto.randomBytes(IV_LEN);
    const cipher = crypto.createCipheriv(ALGO, getKey(), iv);
    const enc = Buffer.concat([
      cipher.update(value, "utf8"),
      cipher.final(),
    ]);
    const tag = cipher.getAuthTag();
    return `${iv.toString("base64")}.${tag.toString("base64")}.${enc.toString("base64")}`;
  } catch (err) {
    console.error("[settings] Secret encryption failed:", err.message);
    return "";
  }
}

/** Decrypts a stored secret. Returns "" when missing or unreadable. */
function decryptSecret(stored) {
  const raw = String(stored || "");
  if (!raw) return "";
  try {
    const [ivB64, tagB64, dataB64] = raw.split(".");
    if (!ivB64 || !tagB64 || !dataB64) return "";
    const decipher = crypto.createDecipheriv(
      ALGO,
      getKey(),
      Buffer.from(ivB64, "base64")
    );
    decipher.setAuthTag(Buffer.from(tagB64, "base64"));
    const dec = Buffer.concat([
      decipher.update(Buffer.from(dataB64, "base64")),
      decipher.final(),
    ]);
    return dec.toString("utf8");
  } catch {
    // Wrong key or corrupted value — treat as absent.
    return "";
  }
}

module.exports = { encryptSecret, decryptSecret };
