
const mongoose = require("mongoose");

const enquirySchema = new mongoose.Schema(
    {
        type: {
            type: String,
            required: true,
            trim: true,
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

        propertyOrProject: {
            type: String,
            trim: true,
            default: "",
        },

        // CMS id of the project/property the enquiry refers to (optional —
        // sent by the detail pages so emails can include dynamic details).
        contentId: {
            type: String,
            trim: true,
            default: "",
        },

        // Authenticated website customer account (`users` collection).
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null,
            index: true,
        },

        userEmail: {
            type: String,
            trim: true,
            lowercase: true,
            default: "",
        },

        name: {
            type: String,
            trim: true,
            default: "",
        },

        email: {
            type: String,
            trim: true,
            lowercase: true,
            default: "",
        },

        phone: {
            type: String,
            trim: true,
            default: "",
        },

        message: {
            type: String,
            default: "",
        },

        fields: {
            type: mongoose.Schema.Types.Mixed,
            default: {},
        },

        page: {
            type: String,
            default: "",
        },

        submittedAt: {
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

        // --- CMS pipeline fields (admin console) ---
        status: {
            type: String,
            enum: ["New", "Contacted", "Qualified", "Closed"],
            default: "New",
        },

        notes: {
            type: String,
            default: "",
        },

        assignedTo: {
            type: String,
            default: "",
        },

        source: {
            type: String,
            default: "",
        },

        interest: {
            type: String,
            default: "",
        },

        // --- Site Visit Requests (public visit form -> CMS section) ---
        // Set to "Pending" on creation for type "schedule-visit" only.
        visitStatus: {
            type: String,
            enum: ["Pending", "Accepted", "Cancelled"],
        },
        visitCancelReason: {
            type: String,
            default: "",
        },
        visitActionAt: {
            type: Date,
            default: null,
        },
        visitEmailStatus: {
            type: String,
            default: "",
        },
        visitEmailError: {
            type: String,
            default: "",
        },
        visitHistory: {
            type: [
                {
                    _id: false,
                    status: { type: String, required: true },
                    at: { type: Date, default: Date.now },
                    reason: { type: String, default: "" },
                },
            ],
            default: [],
        },
    },
    {
        timestamps: true,
        collection: "enquiries",
    }
);

module.exports =
    mongoose.models.Enquiry ||
    mongoose.model("Enquiry", enquirySchema);
