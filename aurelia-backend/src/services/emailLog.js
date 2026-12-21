/**
 * Email Log service — records every delivery attempt made by the existing
 * enquiry email service into MongoDB (collection: `emailLogs`).
 *
 * Design rules:
 *  - Best effort: logging NEVER throws and NEVER breaks a form submission or
 *    an email send. Failures are only warned about.
 *  - Idempotent: one delivery attempt produces exactly one record. The
 *    attemptKey is a deterministic fingerprint of the attempt, backed by a
 *    unique index, so retries/duplicates cannot create a second row.
 *  - Honest statuses: SMTP success = "sent", never "delivered". "delivered"
 *    is reserved for provider delivery events/webhooks (see markDelivered).
 */

const crypto = require("crypto");
const mongoose = require("mongoose");

const EmailLog = require("../models/EmailLog");

// Hard cap so a runaway template can never bloat a single document.
const MAX_CONTENT = 150000;
const MAX_ERROR = 500;
const MAX_NOTE = 500;

const text = (value) => (value === undefined || value === null ? "" : String(value));

function dbReady() {
    return mongoose.connection.readyState === 1;
}

/**
 * Deterministic fingerprint of a single delivery attempt.
 * Same scope + recipient + subject + submission time → same key.
 */
function buildAttemptKey({
    scope = "notification",
    type = "",
    to = "",
    subject = "",
    at = "",
    refId = "",
} = {}) {
    const raw = [
        scope,
        type,
        text(to).trim().toLowerCase(),
        text(subject).trim(),
        text(at).trim(),
        text(refId).trim(),
    ].join("|");

    return crypto.createHash("sha1").update(raw).digest("hex");
}

function normalize(entry) {
    const now = new Date();
    const attemptedAt =
        entry.attemptedAt && !Number.isNaN(Date.parse(entry.attemptedAt))
            ? new Date(entry.attemptedAt)
            : now;

    return {
        scope: entry.scope === "confirmation" ? "confirmation" : "notification",
        type: text(entry.type).trim().slice(0, 60) || "contact",
        typeLabel: text(entry.typeLabel).trim().slice(0, 120) || "General Enquiry",
        to: text(entry.to).trim().toLowerCase().slice(0, 320),
        from: text(entry.from).trim().slice(0, 320),
        subject: text(entry.subject).trim().slice(0, 500),
        html: text(entry.html).slice(0, MAX_CONTENT),
        text: text(entry.text).slice(0, MAX_CONTENT),
        country: entry.country === "India" || entry.country === "Dubai" ? entry.country : "",
        market: entry.market === "Pune" || entry.market === "Dubai" ? entry.market : "",
        status: EmailLog.STATUSES.includes(entry.status) ? entry.status : "pending",
        messageId: text(entry.messageId).trim().slice(0, 300),
        error: text(entry.error).trim().slice(0, MAX_ERROR),
        note: text(entry.note).trim().slice(0, MAX_NOTE),
        refId: text(entry.refId).trim().slice(0, 60),
        customerEmail: text(entry.customerEmail).trim().toLowerCase().slice(0, 320),
        propertyOrProject: text(entry.propertyOrProject).trim().slice(0, 300),
        attemptedAt,
        completedAt:
            entry.completedAt && !Number.isNaN(Date.parse(entry.completedAt))
                ? new Date(entry.completedAt)
                : now,
    };
}

/**
 * Records one delivery attempt. Resolves with the attemptKey, or null when
 * the record could not be stored (database offline / duplicate attempt).
 * Never throws.
 */
async function recordEmailLog(entry) {
    try {
        if (!dbReady()) return null;

        const doc = normalize(entry);
        doc.attemptKey = buildAttemptKey({
            scope: doc.scope,
            type: doc.type,
            to: doc.to,
            subject: doc.subject,
            at: entry.at || entry.attemptedAt,
            refId: doc.refId,
        });

        await EmailLog.updateOne(
            { attemptKey: doc.attemptKey },
            { $setOnInsert: doc },
            { upsert: true }
        );

        return doc.attemptKey;
    } catch (err) {
        if (err && err.code === 11000) return null; // same attempt already stored
        console.warn("[emailLog] Could not record email log:", err.message);
        return null;
    }
}

/**
 * Marks a previously recorded attempt as delivered from a provider
 * delivery event/webhook. SMTP-only transports do not emit such events, so
 * this is only invoked when a delivery callback is available.
 * Never throws.
 */
async function markDelivered({ messageId, to = "", subject = "" } = {}) {
    try {
        if (!dbReady() || !messageId) return 0;

        const result = await EmailLog.updateOne(
            {
                messageId: text(messageId).trim(),
                ...(to ? { to: text(to).trim().toLowerCase() } : {}),
                ...(subject ? { subject: text(subject).trim() } : {}),
                status: { $in: ["sent", "pending"] },
            },
            {
                $set: {
                    status: "delivered",
                    completedAt: new Date(),
                    note: "Confirmed delivered by the email provider.",
                },
            }
        );
        return result.modifiedCount || 0;
    } catch (err) {
        console.warn("[emailLog] Could not mark delivered:", err.message);
        return 0;
    }
}

module.exports = {
    recordEmailLog,
    buildAttemptKey,
    markDelivered,
    dbReady,
};
