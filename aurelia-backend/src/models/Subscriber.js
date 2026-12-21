
const mongoose = require("mongoose");

const subscriberSchema = new mongoose.Schema(
    {
        email: {
            type: String,
            required: true,
            trim: true,
            lowercase: true,
        },

        market: {
            type: String,
            enum: ["Pune", "Dubai"],
            required: true,
        },

        country: {
            type: String,
            required: true,
            trim: true,
        },

        page: {
            type: String,
            default: "",
        },

        // Authenticated website customer account (`users` collection).
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null,
            index: true,
        },

        subscribedAt: {
            type: Date,
            default: Date.now,
        },

        emailStatus: {
            type: String,
            enum: ["pending", "sent", "failed", "dev", "skipped"],
            default: "pending",
        },

        emailTo: {
            type: String,
            default: "",
        },

        emailSubject: {
            type: String,
            default: "",
        },

        emailError: {
            type: String,
            default: "",
        },

        source: {
            type: String,
            default: "Website form",
            trim: true,
        },

        status: {
            type: String,
            enum: ["Active", "Unsubscribed"],
            default: "Active",
        },

        notes: {
            type: String,
            default: "",
        },
    },
    {
        timestamps: true,
        collection: "subscribers",
    }
);

subscriberSchema.index(
    { email: 1, market: 1, country: 1 },
    { unique: true }
);

module.exports =
    mongoose.models.Subscriber ||
    mongoose.model("Subscriber", subscriberSchema);
