/**
 * Email Logs API for the CMS Email Logs module.
 *
 * GET    /email-logs         — paginated list + statistics  [any admin]
 * GET    /email-logs/stats   — statistics only               [any admin]
 * GET    /email-logs/:id     — single record with full body  [any admin]
 * PATCH  /email-logs/:id     — edit editable fields          [any admin]
 * DELETE /email-logs         — permanently delete ALL records [any admin]
 * DELETE /email-logs/:id     — permanently delete one record [any admin]
 *
 * Every response is built from the `emailLogs` MongoDB collection written by
 * src/services/emailLog.js. Inputs are validated and sanitised, and no
 * secrets (SMTP credentials, API keys) are ever exposed.
 *
 * Editable fields are limited to operator-correctable content (recipient,
 * sender, subject, status, note, type label). System-generated fields —
 * _id, attemptKey, message ID, error/delivery history, attempted/completed
 * and creation timestamps, html/text bodies — are never accepted from the
 * client so the audit trail cannot be rewritten.
 */

const router = require("express").Router();
const mongoose = require("mongoose");

const EmailLog = require("../models/EmailLog");
const { requireAuth } = require("../middleware/auth");
const { dbReady } = require("../services/emailLog");

const STATUSES = new Set(["pending", "sent", "delivered", "failed", "skipped"]);
const COUNTRIES = new Set(["India", "Dubai"]);
const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 100;
const MAX_QUERY_LENGTH = 200;

const EMPTY_STATS = () => ({
    total: 0,
    sent: 0,
    delivered: 0,
    pending: 0,
    failed: 0,
    skipped: 0,
});

function escapeRegex(value) {
    return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function badRequest(res, message) {
    return res.status(400).json({ success: false, message });
}

/** Parses + validates the shared list/stats query parameters. */
function parseQuery(raw) {
    const pageRaw = raw.page === undefined || raw.page === "" ? 1 : Number(raw.page);
    const limitRaw = raw.limit === undefined || raw.limit === "" ? DEFAULT_LIMIT : Number(raw.limit);

    if (!Number.isInteger(pageRaw) || pageRaw < 1 || pageRaw > 100000) {
        return { error: "page must be a positive integer." };
    }
    if (!Number.isInteger(limitRaw) || limitRaw < 1 || limitRaw > MAX_LIMIT) {
        return { error: `limit must be an integer between 1 and ${MAX_LIMIT}.` };
    }

    const q = String(raw.q || "").trim().slice(0, MAX_QUERY_LENGTH);

    const statusRaw = String(raw.status || "").trim().toLowerCase();
    if (statusRaw && statusRaw !== "all" && !STATUSES.has(statusRaw)) {
        return { error: "Unknown email status filter." };
    }

    const countryRaw = String(raw.country || "").trim();
    if (countryRaw && countryRaw !== "all" && !COUNTRIES.has(countryRaw)) {
        return { error: "Country filter must be India or Dubai." };
    }

    const parseDate = (value, endOfDay) => {
        if (!value) return null;
        const rawValue = String(value).trim();
        const iso = /^\d{4}-\d{2}-\d{2}$/.test(rawValue)
            ? `${rawValue}T${endOfDay ? "23:59:59.999" : "00:00:00.000"}Z`
            : rawValue;
        const parsed = Date.parse(iso);
        if (Number.isNaN(parsed)) return null;
        return new Date(parsed);
    };

    const fromDate = parseDate(raw.from, false);
    const toDate = parseDate(raw.to, true);
    const sinceDate = parseDate(raw.since, false);

    if ((raw.from && !fromDate) || (raw.to && !toDate) || (raw.since && !sinceDate)) {
        return { error: "Invalid date filter. Use YYYY-MM-DD or an ISO date." };
    }
    if (fromDate && toDate && fromDate.getTime() > toDate.getTime()) {
        return { error: "The start date must be before the end date." };
    }

    const match = {};

    if (q) {
        const re = new RegExp(escapeRegex(q), "i");
        match.$or = [
            { to: re },
            { subject: re },
            { typeLabel: re },
            { type: re },
            { propertyOrProject: re },
            { customerEmail: re },
        ];
    }

    if (countryRaw && countryRaw !== "all") {
        match.country = countryRaw;
    }

    const dateRange = {};
    if (fromDate) dateRange.$gte = fromDate;
    if (toDate) dateRange.$lte = toDate;
    if (sinceDate) dateRange.$gt = sinceDate;
    if (Object.keys(dateRange).length > 0) match.createdAt = dateRange;

    const status = statusRaw && statusRaw !== "all" ? statusRaw : "";

    return {
        page: pageRaw,
        limit: limitRaw,
        match,
        status,
        listMatch: status ? { ...match, status } : match,
    };
}

async function buildStats(match) {
    const rows = await EmailLog.aggregate([
        { $match: match },
        { $group: { _id: "$status", count: { $sum: 1 } } },
    ]);

    const stats = EMPTY_STATS();
    for (const row of rows) {
        if (Object.prototype.hasOwnProperty.call(stats, row._id)) {
            stats[row._id] = row.count;
        }
        stats.total += row.count;
    }
    return stats;
}

/** List payload without the (potentially large) email bodies. */
function shapeRow(doc) {
    return {
        _id: doc._id,
        scope: doc.scope,
        type: doc.type,
        typeLabel: doc.typeLabel,
        to: doc.to,
        from: doc.from,
        subject: doc.subject,
        country: doc.country,
        market: doc.market,
        status: doc.status,
        messageId: doc.messageId,
        error: doc.error,
        note: doc.note,
        refId: doc.refId,
        customerEmail: doc.customerEmail,
        propertyOrProject: doc.propertyOrProject,
        attemptedAt: doc.attemptedAt,
        completedAt: doc.completedAt,
        createdAt: doc.createdAt,
        updatedAt: doc.updatedAt,
    };
}

// ---------------------------------------------------------------- list
router.get("/", requireAuth, async (req, res) => {
    try {
        const parsed = parseQuery(req.query || {});
        if (parsed.error) return badRequest(res, parsed.error);

        if (!dbReady()) {
            return res.json({
                success: true,
                logs: [],
                total: 0,
                page: parsed.page,
                pages: 0,
                limit: parsed.limit,
                stats: EMPTY_STATS(),
                database: "disconnected",
                generatedAt: new Date().toISOString(),
            });
        }

        const [total, stats, docs] = await Promise.all([
            EmailLog.countDocuments(parsed.listMatch),
            buildStats(parsed.match),
            EmailLog.find(parsed.listMatch)
                .sort({ createdAt: -1, _id: -1 })
                .skip((parsed.page - 1) * parsed.limit)
                .limit(parsed.limit)
                .lean(),
        ]);

        return res.json({
            success: true,
            logs: docs.map(shapeRow),
            total,
            page: parsed.page,
            pages: Math.max(0, Math.ceil(total / parsed.limit)),
            limit: parsed.limit,
            stats,
            database: "connected",
            generatedAt: new Date().toISOString(),
        });
    } catch (err) {
        console.error("[emailLogs] List failed:", err.message);
        return res.status(500).json({
            success: false,
            message: "Could not load the email logs. Try again.",
        });
    }
});

// --------------------------------------------------------------- stats
router.get("/stats", requireAuth, async (req, res) => {
    try {
        const parsed = parseQuery(req.query || {});
        if (parsed.error) return badRequest(res, parsed.error);

        if (!dbReady()) {
            return res.json({
                success: true,
                stats: EMPTY_STATS(),
                database: "disconnected",
                generatedAt: new Date().toISOString(),
            });
        }

        const stats = await buildStats(parsed.match);
        return res.json({
            success: true,
            stats,
            database: "connected",
            generatedAt: new Date().toISOString(),
        });
    } catch (err) {
        console.error("[emailLogs] Stats failed:", err.message);
        return res.status(500).json({
            success: false,
            message: "Could not load the email statistics. Try again.",
        });
    }
});

// -------------------------------------------------------------- detail
router.get("/:id", requireAuth, async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return badRequest(res, "Invalid email log id.");
        }

        if (!dbReady()) {
            return res.status(503).json({
                success: false,
                message: "Email logs are unavailable — the database is not connected.",
            });
        }

        const log = await EmailLog.findById(id).lean();
        if (!log) {
            return res.status(404).json({
                success: false,
                message: "That email log record no longer exists.",
            });
        }

        return res.json({ success: true, log });
    } catch (err) {
        console.error("[emailLogs] Detail failed:", err.message);
        return res.status(500).json({
            success: false,
            message: "Could not load the email details. Try again.",
        });
    }
});

// --------------------------------------------------------------- update
// Only operator-correctable content is editable; everything system-generated
// (ids, timestamps, message ids, error/delivery history, bodies) is rejected.
const EDITABLE_FIELDS = new Set(["to", "from", "subject", "status", "note", "typeLabel"]);
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_TO = 320;
const MAX_FROM = 320;
const MAX_SUBJECT = 500;
const MAX_NOTE = 500;
const MAX_TYPE_LABEL = 120;

function pickEditableUpdates(body, errors) {
    const updates = {};
    if (!body || typeof body !== "object") return updates;

    const has = (key) => Object.prototype.hasOwnProperty.call(body, key);

    if (has("to")) {
        const to = String(body.to ?? "").trim().toLowerCase().slice(0, MAX_TO);
        if (!to || !EMAIL_RE.test(to)) errors.push("Recipient must be a valid email address.");
        else updates.to = to;
    }
    if (has("from")) {
        updates.from = String(body.from ?? "").trim().slice(0, MAX_FROM);
    }
    if (has("subject")) {
        const subject = String(body.subject ?? "").trim().slice(0, MAX_SUBJECT);
        if (!subject) errors.push("Subject is required.");
        else updates.subject = subject;
    }
    if (has("status")) {
        const status = String(body.status ?? "").trim().toLowerCase();
        if (!EmailLog.STATUSES.includes(status)) errors.push("Unknown email status.");
        else updates.status = status;
    }
    if (has("note")) {
        updates.note = String(body.note ?? "").trim().slice(0, MAX_NOTE);
    }
    if (has("typeLabel")) {
        updates.typeLabel =
            String(body.typeLabel ?? "").trim().slice(0, MAX_TYPE_LABEL) || "General Enquiry";
    }

    return updates;
}

router.patch("/:id", requireAuth, async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return badRequest(res, "Invalid email log id.");
        }

        if (!dbReady()) {
            return res.status(503).json({
                success: false,
                message: "Email logs are unavailable — the database is not connected.",
            });
        }

        const body = req.body && typeof req.body === "object" ? req.body : {};
        const errors = [];
        const updates = pickEditableUpdates(body, errors);

        // Ignore unknown/system fields — but complain when nothing editable arrived.
        const clientSentEditable = Object.keys(body).some((key) => EDITABLE_FIELDS.has(key));
        if (!clientSentEditable) {
            return badRequest(
                res,
                "No editable fields were provided. Recipient, sender, subject, status, note and type label are editable."
            );
        }
        if (errors.length > 0) {
            return badRequest(res, errors[0]);
        }
        if (Object.keys(updates).length === 0) {
            return badRequest(res, "No editable fields were provided.");
        }

        const log = await EmailLog.findByIdAndUpdate(
            id,
            { $set: updates },
            { new: true, runValidators: true }
        ).lean();

        if (!log) {
            return res.status(404).json({
                success: false,
                message: "That email log record no longer exists.",
            });
        }

        return res.json({ success: true, log });
    } catch (err) {
        console.error("[emailLogs] Update failed:", err.message);
        return res.status(500).json({
            success: false,
            message: "Could not update the email log. Try again.",
        });
    }
});

// ----------------------------------------------------------- delete all
// Deletes every document in the `emailLogs` collection (and nothing else —
// EmailLog is the only model touched, so enquiries/subscribers/notifications
// are unaffected). Intended for the CMS "Delete All" action after an
// explicit admin confirmation.
router.delete("/", requireAuth, async (req, res) => {
    try {
        if (!dbReady()) {
            return res.status(503).json({
                success: false,
                message: "Email logs are unavailable — the database is not connected.",
            });
        }

        const result = await EmailLog.deleteMany({});
        return res.json({
            success: true,
            deletedCount: result.deletedCount || 0,
            message: "All email logs permanently deleted.",
        });
    } catch (err) {
        console.error("[emailLogs] Delete all failed:", err.message);
        return res.status(500).json({
            success: false,
            message: "Could not delete the email logs. Try again.",
        });
    }
});

// --------------------------------------------------------------- delete
router.delete("/:id", requireAuth, async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return badRequest(res, "Invalid email log id.");
        }

        if (!dbReady()) {
            return res.status(503).json({
                success: false,
                message: "Email logs are unavailable — the database is not connected.",
            });
        }

        const log = await EmailLog.findByIdAndDelete(id).lean();
        if (!log) {
            return res.status(404).json({
                success: false,
                message: "That email log record no longer exists.",
            });
        }

        return res.json({
            success: true,
            id,
            message: "Email log permanently deleted.",
        });
    } catch (err) {
        console.error("[emailLogs] Delete failed:", err.message);
        return res.status(500).json({
            success: false,
            message: "Could not delete the email log. Try again.",
        });
    }
});

module.exports = router;
