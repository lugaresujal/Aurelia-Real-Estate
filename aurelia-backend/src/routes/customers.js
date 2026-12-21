/**
 * Admin Customer Management endpoints (`/customers/*`).
 *
 * Reads genuine registered customer accounts (`users` collection via `User.js`)
 * strictly separated from CMS Admin accounts (`admins`).
 * Sensitive fields (`passwordHash`, `resetTokenHash`, `resetUsedAt`, `tokenVersion`)
 * are NEVER returned to any API caller.
 *
 *   GET    /customers             — list + search + filter + stats (auth)
 *   GET    /customers/:id         — profile + enquiry & site visit history (auth)
 *   PUT    /customers/:id         — update customer details (editor+)
 *   PATCH  /customers/:id/status  — activate / deactivate customer account (editor+)
 *   DELETE /customers/:id         — permanently delete customer account (editor+)
 */

const mongoose = require("mongoose");
const router = require("express").Router();
const User = require("../models/User");
const Enquiry = require("../models/Enquiry");
const Subscriber = require("../models/Subscriber");
const { requireAuth, requireEditor } = require("../middleware/auth");
const {
  validateName,
  validateEmail,
  validatePhone,
} = require("../lib/validateEnquiry");

const text = (v) => (v === undefined || v === null ? "" : String(v).trim());

function escapeRegex(value) {
  return String(value || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function normalizeDialCode(raw) {
  const clean = text(raw).replace(/\s+/g, "");
  if (!clean) return "";
  return clean.startsWith("+") ? clean : `+${clean}`;
}

async function getActivityCountsForUser(user) {
  const normalizedEmail = text(user.email).toLowerCase();
  const matchConditions = [{ userId: user._id }];
  if (normalizedEmail) {
    matchConditions.push({ userEmail: normalizedEmail }, { email: normalizedEmail });
  }
  const related = await Enquiry.find({ $or: matchConditions }).select("type").lean();
  let enquiryCount = 0;
  let visitCount = 0;
  for (const item of related) {
    if (item.type === "schedule-visit") visitCount += 1;
    else enquiryCount += 1;
  }
  return { enquiryCount, visitCount };
}

function safeCustomer(doc, extras = {}) {
  const obj = typeof doc.toObject === "function" ? doc.toObject() : { ...doc };
  return {
    id: String(obj._id || obj.id),
    name: text(obj.name),
    email: text(obj.email),
    phone: text(obj.phone),
    countryCode: text(obj.countryCode),
    avatar: text(obj.avatar),
    authProvider: obj.authProvider || "local",
    emailVerified: Boolean(obj.emailVerified),
    marketPreference: text(obj.marketPreference),
    active: obj.active !== false,
    createdAt: obj.createdAt || null,
    lastLogin: obj.lastLogin || null,
    ...extras,
  };
}

// ------------------------------------------------------------------ list
router.get("/", requireAuth, async (req, res) => {
  try {
    const q = text(req.query.q);
    const status = text(req.query.status).toLowerCase() || "all";
    const provider = text(req.query.provider).toLowerCase() || "all";
    const market = text(req.query.market) || "all";
    const page = Math.max(1, parseInt(String(req.query.page || "1"), 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(String(req.query.limit || "20"), 10) || 20));

    const filter = {};
    if (status === "active") filter.active = { $ne: false };
    else if (status === "inactive") filter.active = false;

    if (provider === "local" || provider === "google" || provider === "both") {
      filter.authProvider = provider;
    }

    if (market === "Pune" || market === "Dubai") {
      filter.marketPreference = market;
    }

    if (q) {
      const rx = new RegExp(escapeRegex(q), "i");
      filter.$or = [{ name: rx }, { email: rx }, { phone: rx }];
    }

    const [
      users,
      total,
      allCount,
      activeCount,
      inactiveCount,
      googleCount,
      localCount,
    ] = await Promise.all([
      User.find(filter)
        .select("-passwordHash -resetTokenHash -resetUsedAt -tokenVersion -__v")
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      User.countDocuments(filter),
      User.countDocuments({}),
      User.countDocuments({ active: { $ne: false } }),
      User.countDocuments({ active: false }),
      User.countDocuments({ authProvider: { $in: ["google", "both"] } }),
      User.countDocuments({ authProvider: "local" }),
    ]);

    // Compute real enquiry & site visit counts per customer from MongoDB `enquiries`.
    const userIds = users.map((u) => u._id);
    const userEmails = users.map((u) => text(u.email).toLowerCase()).filter(Boolean);

    const countsByKey = new Map();
    if (userIds.length || userEmails.length) {
      const matchOr = [];
      if (userIds.length) matchOr.push({ userId: { $in: userIds } });
      if (userEmails.length) {
        matchOr.push({ userEmail: { $in: userEmails } });
        matchOr.push({ email: { $in: userEmails } });
      }

      const relatedEnquiries = await Enquiry.find({ $or: matchOr })
        .select("userId userEmail email type")
        .lean();

      for (const e of relatedEnquiries) {
        const keys = new Set();
        if (e.userId) keys.add(`id:${String(e.userId)}`);
        if (e.userEmail) keys.add(`email:${String(e.userEmail).toLowerCase()}`);
        if (e.email) keys.add(`email:${String(e.email).toLowerCase()}`);

        const isVisit = e.type === "schedule-visit";
        for (const k of keys) {
          const prev = countsByKey.get(k) || { enquiryCount: 0, visitCount: 0 };
          if (isVisit) prev.visitCount += 1;
          else prev.enquiryCount += 1;
          countsByKey.set(k, prev);
        }
      }
    }

    const rows = users.map((u) => {
      const byId = countsByKey.get(`id:${String(u._id)}`);
      const byEmail = countsByKey.get(`email:${text(u.email).toLowerCase()}`);
      const enquiryCount = Math.max(byId?.enquiryCount || 0, byEmail?.enquiryCount || 0);
      const visitCount = Math.max(byId?.visitCount || 0, byEmail?.visitCount || 0);
      return safeCustomer(u, { enquiryCount, visitCount });
    });

    return res.json({
      success: true,
      rows,
      total,
      page,
      pages: Math.max(1, Math.ceil(total / limit)),
      stats: {
        total: allCount,
        active: activeCount,
        inactive: inactiveCount,
        googleUsers: googleCount,
        localUsers: localCount,
      },
    });
  } catch (err) {
    console.error("[customers] list failed:", err.message);
    return res.status(500).json({
      success: false,
      message: "Could not load registered customers.",
    });
  }
});

// ------------------------------------------------------------------ detail
router.get("/:id", requireAuth, async (req, res) => {
  try {
    const id = text(req.params.id);
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: "Invalid customer ID." });
    }

    const user = await User.findById(id).select(
      "-passwordHash -resetTokenHash -resetUsedAt -tokenVersion -__v"
    );
    if (!user) {
      return res.status(404).json({ success: false, message: "Customer not found." });
    }

    const normalizedEmail = text(user.email).toLowerCase();
    const matchConditions = [{ userId: user._id }];
    if (normalizedEmail) {
      matchConditions.push({ userEmail: normalizedEmail }, { email: normalizedEmail });
    }

    const [allActivity, subscriptions] = await Promise.all([
      Enquiry.find({ $or: matchConditions }).sort({ submittedAt: -1 }).limit(200).lean(),
      Subscriber.find({
        $or: normalizedEmail
          ? [{ userId: user._id }, { email: normalizedEmail }]
          : [{ userId: user._id }],
      })
        .sort({ subscribedAt: -1 })
        .limit(20)
        .lean(),
    ]);

    const enquiries = [];
    const siteVisits = [];

    for (const item of allActivity) {
      const mapped = {
        id: String(item._id),
        type: text(item.type),
        market: text(item.market),
        country: text(item.country),
        propertyOrProject: text(item.propertyOrProject),
        name: text(item.name),
        email: text(item.email),
        phone: text(item.phone),
        message: text(item.message || (item.fields && item.fields.Message)),
        status: text(item.status) || "New",
        visitStatus: text(item.visitStatus) || "Pending",
        visitDate: text(item.fields && item.fields["Preferred visit date"]),
        visitTime: text(item.fields && item.fields["Preferred visit time"]),
        visitMode: text(item.fields && item.fields["Visit mode"]),
        submittedAt: item.submittedAt || item.createdAt,
      };
      if (item.type === "schedule-visit") siteVisits.push(mapped);
      else enquiries.push(mapped);
    }

    return res.json({
      success: true,
      customer: safeCustomer(user, {
        enquiryCount: enquiries.length,
        visitCount: siteVisits.length,
      }),
      enquiries,
      siteVisits,
      subscriptions: subscriptions.map((s) => ({
        id: String(s._id),
        email: text(s.email),
        market: text(s.market),
        country: text(s.country),
        status: text(s.status) || "Active",
        subscribedAt: s.subscribedAt || s.createdAt,
      })),
    });
  } catch (err) {
    console.error("[customers] detail failed:", err.message);
    return res.status(500).json({
      success: false,
      message: "Could not load customer details.",
    });
  }
});

// ------------------------------------------------------------------ update
router.put("/:id", requireAuth, requireEditor, async (req, res) => {
  try {
    const id = text(req.params.id);
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: "Invalid customer ID." });
    }

    const user = await User.findById(id);
    if (!user) {
      return res.status(404).json({ success: false, message: "Customer not found." });
    }

    const body = req.body || {};
    const name = text(body.name).replace(/\s+/g, " ");
    const email = text(body.email).toLowerCase();
    const rawCountryCode = text(body.countryCode);
    const countryCode = rawCountryCode ? normalizeDialCode(rawCountryCode) : "";
    const rawPhone = text(body.phone);
    const marketPreference =
      body.marketPreference !== undefined ? text(body.marketPreference) : user.marketPreference || "";

    const fieldErrors = {};

    const nameErr = validateName(name, { label: "customer name" });
    if (nameErr) fieldErrors.name = nameErr;

    const emailErr = validateEmail(email, { required: true });
    if (emailErr) fieldErrors.email = emailErr;

    if (countryCode && !/^\+\d{1,4}$/.test(countryCode)) {
      fieldErrors.countryCode = "Country code must be digits like +91 or +971.";
    }

    if (rawPhone) {
      const phoneErr = validatePhone(rawPhone, {
        required: false,
        countryCode: rawPhone.startsWith("+") ? undefined : countryCode || undefined,
      });
      if (phoneErr) fieldErrors.phone = phoneErr;
    }

    if (!["", "Pune", "Dubai"].includes(marketPreference)) {
      fieldErrors.marketPreference = "Market preference must be Pune, Dubai, or unset.";
    }

    if (body.active !== undefined && typeof body.active !== "boolean") {
      fieldErrors.active = "Account status must be a boolean.";
    }

    const firstError = Object.values(fieldErrors)[0];
    if (firstError) {
      return res.status(400).json({
        success: false,
        message: firstError,
        fieldErrors,
      });
    }

    if (email !== text(user.email).toLowerCase()) {
      const existing = await User.findOne({ email, _id: { $ne: user._id } }).select("_id");
      if (existing) {
        return res.status(409).json({
          success: false,
          code: "email_exists",
          message: "Another customer account already uses this email address.",
          fieldErrors: { email: "This email address is already registered." },
        });
      }
      user.email = email;
    }

    user.name = name;
    user.countryCode = countryCode;
    user.phone = rawPhone
      ? rawPhone.startsWith("+")
        ? rawPhone
        : countryCode
          ? `${countryCode} ${rawPhone}`.trim()
          : rawPhone
      : "";
    user.marketPreference = marketPreference;

    if (typeof body.active === "boolean") {
      const wasActive = user.active !== false;
      user.active = body.active;
      if (wasActive && !body.active) {
        // Immediately revoke active customer sessions when deactivated via Edit.
        user.tokenVersion = (user.tokenVersion || 0) + 1;
      }
    }

    await user.save();

    const counts = await getActivityCountsForUser(user);
    return res.json({
      success: true,
      customer: safeCustomer(user, counts),
      message: "Customer details updated successfully.",
    });
  } catch (err) {
    if (err && err.code === 11000) {
      return res.status(409).json({
        success: false,
        code: "email_exists",
        message: "Another customer account already uses this email address.",
        fieldErrors: { email: "This email address is already registered." },
      });
    }
    console.error("[customers] update failed:", err.message);
    return res.status(500).json({
      success: false,
      message: "Could not update customer details.",
    });
  }
});

// ------------------------------------------------------------------ status
router.patch("/:id/status", requireAuth, requireEditor, async (req, res) => {
  try {
    const id = text(req.params.id);
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: "Invalid customer ID." });
    }
    const active = (req.body || {}).active;
    if (typeof active !== "boolean") {
      return res.status(400).json({ success: false, message: "`active` boolean is required." });
    }

    const user = await User.findById(id);
    if (!user) {
      return res.status(404).json({ success: false, message: "Customer not found." });
    }

    user.active = active;
    if (!active) {
      // Immediately revoke active sessions if account is deactivated.
      user.tokenVersion = (user.tokenVersion || 0) + 1;
    }
    await user.save();

    return res.json({
      success: true,
      customer: safeCustomer(user),
      message: active ? "Customer account activated." : "Customer account deactivated.",
    });
  } catch (err) {
    console.error("[customers] status update failed:", err.message);
    return res.status(500).json({
      success: false,
      message: "Could not update customer status.",
    });
  }
});

// ------------------------------------------------------------------ delete
router.delete("/:id", requireAuth, requireEditor, async (req, res) => {
  try {
    const id = text(req.params.id);
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: "Invalid customer ID." });
    }

    const deleted = await User.findByIdAndDelete(id);
    if (!deleted) {
      return res.status(404).json({ success: false, message: "Customer not found." });
    }

    return res.json({
      success: true,
      id,
      message: "Customer permanently deleted.",
    });
  } catch (err) {
    console.error("[customers] delete failed:", err.message);
    return res.status(500).json({
      success: false,
      message: "Could not delete customer.",
    });
  }
});

module.exports = router;
