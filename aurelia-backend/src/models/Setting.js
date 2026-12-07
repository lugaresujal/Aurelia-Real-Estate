/**
 * Single "global" settings document edited from the CMS Settings screen.
 * Secrets (SMTP password) are stored encrypted (see src/lib/secrets.js)
 * and are NEVER returned by the API.
 */

const mongoose = require("mongoose");

const marketSchema = new mongoose.Schema(
  {
    contactEmail: { type: String, default: "" },
    whatsapp: { type: String, default: "" },
    phone: { type: String, default: "" },
    address: { type: String, default: "" },
    displayName: { type: String, default: "" },
    tagline: { type: String, default: "" },
  },
  { _id: false }
);

const settingSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true, default: "global" },

    website: {
      name: { type: String, default: "" },
      logoUrl: { type: String, default: "" },
      faviconUrl: { type: String, default: "" },
      contactEmail: { type: String, default: "" },
      contactPhone: { type: String, default: "" },
      defaultMarket: { type: String, enum: ["Pune", "Dubai"], default: "Pune" },
      maintenanceMode: { type: Boolean, default: false },
      footerCopyright: { type: String, default: "" },
    },

    markets: {
      india: { type: marketSchema, default: () => ({}) },
      dubai: { type: marketSchema, default: () => ({}) },
    },

    email: {
      host: { type: String, default: "" },
      port: { type: Number, default: 587 },
      secure: { type: Boolean, default: false },
      user: { type: String, default: "" },
      // AES-256-GCM ciphertext — stripped from every API response.
      passEnc: { type: String, default: "" },
      fromEmail: { type: String, default: "" },
      fromName: { type: String, default: "" },
      // Enquiry notification routing (per country tab).
      indiaRecipient: { type: String, default: "" },
      dubaiRecipient: { type: String, default: "" },
    },

    notifications: {
      newEnquiryEmail: { type: Boolean, default: true },
      newsletterEmail: { type: Boolean, default: true },
      customerConfirmation: { type: Boolean, default: true },
    },

    social: {
      instagram: { type: String, default: "" },
      facebook: { type: String, default: "" },
      linkedin: { type: String, default: "" },
      youtube: { type: String, default: "" },
      others: {
        type: [{ label: String, url: String }],
        default: [],
      },
    },

    contact: {
      supportEmail: { type: String, default: "" },
      supportPhone: { type: String, default: "" },
      businessName: { type: String, default: "" },
      businessHours: { type: String, default: "" },
      indiaAddress: { type: String, default: "" },
      dubaiAddress: { type: String, default: "" },
    },

    seo: {
      metaTitle: { type: String, default: "" },
      metaDescription: { type: String, default: "" },
      keywords: { type: String, default: "" },
      ogImage: { type: String, default: "" },
      favicon: { type: String, default: "" },
      gaId: { type: String, default: "" },
      searchConsole: { type: String, default: "" },
    },

    lastBackupAt: { type: Date, default: null },
    updatedBy: { type: String, default: "" },
    updatedAt: { type: Date },
  },
  {
    timestamps: { updatedAt: "updatedAt" },
    collection: "settings",
    toJSON: {
      transform(doc, ret) {
        if (ret.email) delete ret.email.passEnc;
        delete ret.__v;
        return ret;
      },
    },
  }
);

module.exports =
  mongoose.models.Setting || mongoose.model("Setting", settingSchema);
