/**
 * Settings change log: administrator, action, section, timestamp.
 * Secret values (passwords, SMTP credentials) are never written here —
 * only field NAMES are recorded.
 */

const mongoose = require("mongoose");

const MAX_ENTRIES = 200;

const settingsActivitySchema = new mongoose.Schema(
  {
    adminEmail: { type: String, required: true },
    adminName: { type: String, default: "" },
    action: { type: String, required: true, maxlength: 120 },
    section: { type: String, default: "", maxlength: 60 },
    detail: { type: String, default: "", maxlength: 300 },
    createdAt: { type: Date, default: Date.now },
  },
  {
    timestamps: { createdAt: "createdAt", updatedAt: false },
    collection: "settings_activities",
  }
);

settingsActivitySchema.statics.record = async function record(entry) {
  try {
    await this.create(entry);
    const count = await this.countDocuments();
    if (count > MAX_ENTRIES) {
      const overflow = await this.find()
        .sort({ createdAt: -1 })
        .skip(MAX_ENTRIES)
        .select("_id");
      if (overflow.length) {
        await this.deleteMany({ _id: { $in: overflow.map((d) => d._id) } });
      }
    }
  } catch (err) {
    console.warn("[settings] Could not record activity:", err.message);
  }
};

module.exports =
  mongoose.models.SettingsActivity ||
  mongoose.model("SettingsActivity", settingsActivitySchema);
