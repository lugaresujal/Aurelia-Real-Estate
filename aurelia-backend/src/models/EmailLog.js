
/**
 * Email Log model — permanent record of every email the Aurelia website
 * notification system attempts to send (internal enquiry notifications and
 * customer confirmation emails).
 *
 * Statuses:
 *   pending   — captured but awaiting processing/confirmation (e.g. dev
 *               transport with no SMTP credentials yet)
 *   sent      — the email provider (SMTP) accepted the sending request
 *   delivered — the provider confirmed final delivery (only set by delivery
 *               events/webhooks — never inferred from a successful SMTP call)
 *   failed    — the sending attempt errored (error details are stored)
 *   skipped   — intentionally not sent (notification toggle off in Settings)
 *
 * `attemptKey` is a deterministic fingerprint of one delivery attempt and is
 * uniquely indexed so the same attempt can never be stored twice.
 */

const mongoose = require("mongoose");

const STATUSES = ["pending", "sent", "delivered", "failed", "skipped"];

const emailLogSchema = new mongoose.Schema(
    {
        attemptKey: {
            type: String,
            required: true,
            unique: true,
        },

        // notification = internal team email, confirmation = customer email
        scope: {
            type: String,
            enum: ["notification", "confirmation"],
            default: "notification",
        },

        type: {
            type: String,
            trim: true,
            default: "contact",
        },

        typeLabel: {
            type: String,
            trim: true,
            default: "General Enquiry",
        },

        to: {
            type: String,
            trim: true,
            lowercase: true,
            default: "",
        },

        from: {
            type: String,
            trim: true,
            default: "",
        },

        subject: {
            type: String,
            trim: true,
            default: "",
        },

        html: {
            type: String,
            default: "",
        },

        text: {
            type: String,
            default: "",
        },

        country: {
            type: String,
            enum: ["India", "Dubai", ""],
            default: "",
        },

        market: {
            type: String,
            enum: ["Pune", "Dubai", ""],
            default: "",
        },

        status: {
            type: String,
            enum: STATUSES,
            default: "pending",
        },

        messageId: {
            type: String,
            default: "",
        },

        error: {
            type: String,
            default: "",
        },

        note: {
            type: String,
            default: "",
        },

        // Optional link back to the enquiry / subscriber document.
        refId: {
            type: String,
            default: "",
        },

        // Customer who submitted the enquiry (the `to` above is the
        // configured team recipient for notification-scope emails).
        customerEmail: {
            type: String,
            default: "",
        },

        // Project / property the enquiry refers to (CMS title, dynamic).
        propertyOrProject: {
            type: String,
            default: "",
        },

        attemptedAt: {
            type: Date,
            default: Date.now,
        },

        completedAt: {
            type: Date,
            default: null,
        },
    },
    {
        timestamps: true,
        collection: "emailLogs",
    }
);

emailLogSchema.index({ createdAt: -1 });
emailLogSchema.index({ status: 1, createdAt: -1 });
emailLogSchema.index({ country: 1, createdAt: -1 });
emailLogSchema.index({ to: 1, createdAt: -1 });
emailLogSchema.index({ propertyOrProject: 1, createdAt: -1 });
emailLogSchema.index({ customerEmail: 1, createdAt: -1 });

module.exports =
    mongoose.models.EmailLog ||
    mongoose.model("EmailLog", emailLogSchema);

module.exports.STATUSES = STATUSES;
