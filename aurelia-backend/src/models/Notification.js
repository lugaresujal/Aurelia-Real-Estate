const mongoose = require("mongoose");

const notificationSchema = new mongoose.Schema(
  {
    dedupeKey: {
      type: String,
      trim: true,
    },
    category: {
      type: String,
      enum: ["enquiry", "visit", "newsletter", "activity"],
      default: "enquiry",
    },
    type: {
      type: String,
      trim: true,
      default: "contact",
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    customerName: {
      type: String,
      trim: true,
      default: "",
    },
    phone: {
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
    enquiryType: {
      type: String,
      trim: true,
      default: "",
    },
    propertyOrProject: {
      type: String,
      trim: true,
      default: "",
    },
    country: {
      type: String,
      trim: true,
      default: "India",
    },
    market: {
      type: String,
      enum: ["Pune", "Dubai", "Both"],
      default: "Pune",
    },
    message: {
      type: String,
      default: "",
    },
    fields: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    source: {
      type: String,
      trim: true,
      default: "Website form",
    },
    page: {
      type: String,
      trim: true,
      default: "",
    },
    targetPath: {
      type: String,
      trim: true,
      default: "/enquiries",
    },
    refId: {
      type: String,
      trim: true,
      default: "",
    },
    refCollection: {
      type: String,
      trim: true,
      default: "",
    },
    read: {
      type: Boolean,
      default: false,
    },
    readAt: {
      type: Date,
      default: null,
    },
    submittedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
    collection: "notifications",
  }
);

notificationSchema.index({ dedupeKey: 1 }, { unique: true, sparse: true });
notificationSchema.index({ createdAt: -1 });
notificationSchema.index({ read: 1, createdAt: -1 });
notificationSchema.index({ market: 1, createdAt: -1 });

module.exports =
  mongoose.models.Notification ||
  mongoose.model("Notification", notificationSchema);
