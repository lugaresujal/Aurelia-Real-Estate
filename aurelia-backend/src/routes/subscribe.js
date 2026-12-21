
/**
 * POST /subscribe          — saves newsletter subscribers (public).
 * GET  /subscribe          — list for the CMS (auth).
 * PUT  /subscribe/:id      — update (auth).
 * DELETE /subscribe/:id    — remove (auth).
 */

const mongoose = require("mongoose");
const router = require("express").Router();
const Subscriber = require("../models/Subscriber");
const { requireAuth, requireEditor } = require("../middleware/auth");
const { requireUserAuth } = require("../middleware/userAuth");
const { sendEnquiryEmail } = require("../services/enquiryEmail");
const { parseCountryTab } = require("../lib/countryTab");
const { validateEmail } = require("../lib/validateEnquiry");
const { findRecent, rememberRecent } = require("../lib/dedupe");
const { notifySubscriber } = require("../services/notifications");

router.post("/", requireUserAuth, async (req, res) => {
  let savedSubscriber = null;

  try {
    const body = req.body || {};

    if (body.website || body.Website) {
      return res.status(200).json({
        success: true,
        message: "Thank you!",
      });
    }

    const email = String(body.email || body.Email || "")
      .trim()
      .toLowerCase();

    const emailError = validateEmail(email);

    if (emailError) {
      return res.status(400).json({
        success: false,
        message: emailError,
      });
    }

    const tab = parseCountryTab(body);

    if (tab.error) {
      return res.status(400).json({
        success: false,
        message: tab.error,
      });
    }

    const { market, country } = tab;

    const dedupeKey = JSON.stringify([
      "subscribe",
      email.toLowerCase(),
      market,
      country,
    ]);

    const duplicate = findRecent(dedupeKey);

    if (duplicate) {
      return res.status(200).json({
        ...duplicate,
        duplicate: true,
      });
    }

    const page =
      typeof body.page === "string"
        ? body.page.trim().slice(0, 300)
        : "";

    // Reuse an existing subscriber instead of creating duplicate records.
    let isNewSubscriber = false;
    savedSubscriber = await Subscriber.findOne({
      email,
      market,
      country,
    });

    if (!savedSubscriber) {
      try {
        savedSubscriber = await Subscriber.create({
          email,
          market,
          country,
          page,
          userId: req.user._id,
          subscribedAt: new Date(),
          emailStatus: "pending",
        });
        isNewSubscriber = true;
      } catch (createError) {
        // Handle simultaneous submissions protected by the unique index.
        if (createError.code === 11000) {
          savedSubscriber = await Subscriber.findOne({
            email,
            market,
            country,
          });
        } else {
          throw createError;
        }
      }
    }

    // Persist the CMS bell notification (deduped, never blocks the response).
    notifySubscriber(savedSubscriber, { isNew: isNewSubscriber }).catch((notifyError) => {
      console.warn("[subscribe] notification skipped:", notifyError.message);
    });

    const result = await sendEnquiryEmail({
      type: "newsletter",
      market,
      country,
      fields: {
        Email: email,
        Message: `Newsletter subscription from the Aurelia website (${market === "Pune"
            ? "Pune, India"
            : market === "Dubai"
              ? "Dubai, UAE"
              : "website footer"
          }).`,
      },
      page,
      at: new Date().toISOString(),
    });

    const emailStatus = result.skipped
      ? "skipped"
      : result.dev
        ? "dev"
        : "sent";

    const updateSet = {
      emailStatus,
      emailTo: result.to || "",
      emailSubject: result.subject || "",
      emailError: "",
    };
    if (!savedSubscriber.userId && req.user && req.user._id) {
      updateSet.userId = req.user._id;
    }

    await Subscriber.updateOne(
      { _id: savedSubscriber._id },
      {
        $set: updateSet,
      }
    );

    const response = {
      success: true,
      message:
        "Thank you for subscribing! You will receive our latest property updates.",
      email: {
        delivered: !result.dev && !result.skipped,
        to: result.to,
        subject: result.subject,
      },
    };

    rememberRecent(dedupeKey, response);

    return res.status(200).json(response);
  } catch (err) {
    console.error(
      "[subscribe] Subscription processing failed:",
      err.message
    );

    if (savedSubscriber) {
      try {
        await Subscriber.updateOne(
          { _id: savedSubscriber._id },
          {
            $set: {
              emailStatus: "failed",
              emailError: String(err.message || "Email delivery failed").slice(
                0,
                500
              ),
            },
          }
        );
      } catch (updateError) {
        console.error(
          "[subscribe] Could not update email status:",
          updateError.message
        );
      }

      return res.status(502).json({
        success: false,
        saved: true,
        message:
          "Your subscription has been saved, but we could not send the notification right now. Please try again later.",
      });
    }

    return res.status(500).json({
      success: false,
      message:
        "We could not save your subscription right now. Please try again later.",
    });
  }
});

// ------------------------------------------------------------- CMS reads
function toRow(doc) {
  const obj = doc.toObject ? doc.toObject() : { ...doc };
  delete obj.__v;
  obj.id = String(obj._id);
  delete obj._id;
  if (!obj.city && obj.market) obj.city = obj.market;
  if (!obj.createdAt && obj.subscribedAt) obj.createdAt = obj.subscribedAt;
  return obj;
}

router.get("/", requireAuth, async (_req, res) => {
  try {
    const docs = await Subscriber.find({}).sort({ subscribedAt: -1 }).limit(2000);
    return res.json({ success: true, rows: docs.map(toRow) });
  } catch (err) {
    console.error("[subscribe] list failed:", err.message);
    return res.status(500).json({ success: false, message: "Could not load subscribers." });
  }
});

router.post("/cms", requireAuth, requireEditor, async (req, res) => {
  try {
    const body = req.body || {};
    const email = String(body.email || "").trim().toLowerCase();
    const emailError = validateEmail(email);
    if (emailError) {
      return res.status(400).json({ success: false, message: emailError });
    }
    const market = body.market === "Dubai" || body.city === "Dubai" ? "Dubai" : "Pune";
    const country = market === "Dubai" ? "Dubai" : "India";
    const existing = await Subscriber.findOne({ email, market, country });
    if (existing) {
      return res.status(409).json({ success: false, message: "Subscriber already exists for this market." });
    }
    const doc = await Subscriber.create({
      email,
      market,
      country,
      page: String(body.page || "").trim(),
      source: String(body.source || "Manual entry").trim(),
      status: body.status === "Unsubscribed" ? "Unsubscribed" : "Active",
      notes: String(body.notes || "").trim(),
      emailStatus: ["pending", "sent", "failed", "dev", "skipped"].includes(body.emailStatus)
        ? body.emailStatus
        : "pending",
      subscribedAt: new Date(),
    });
    return res.status(201).json({ success: true, row: toRow(doc) });
  } catch (err) {
    console.error("[subscribe] CMS create failed:", err.message);
    return res.status(500).json({ success: false, message: "Could not save subscriber." });
  }
});

router.put("/:id", requireAuth, requireEditor, async (req, res) => {
  try {
    const doc = await Subscriber.findById(req.params.id);
    if (!doc) {
      return res.status(404).json({ success: false, message: "Subscriber not found." });
    }
    const body = req.body || {};
    if (body.email !== undefined) {
      const nextEmail = String(body.email || "").trim().toLowerCase();
      const emailErr = validateEmail(nextEmail);
      if (emailErr) return res.status(400).json({ success: false, message: emailErr });
      doc.email = nextEmail;
    }
    if (body.market !== undefined || body.city !== undefined) {
      const m = (body.market || body.city) === "Dubai" ? "Dubai" : "Pune";
      doc.market = m;
      doc.country = m === "Dubai" ? "Dubai" : "India";
    }
    if (body.emailStatus !== undefined) doc.emailStatus = body.emailStatus;
    if (body.page !== undefined) doc.page = String(body.page);
    if (body.source !== undefined) doc.source = String(body.source);
    if (body.status !== undefined && ["Active", "Unsubscribed"].includes(body.status)) {
      doc.status = body.status;
    }
    if (body.notes !== undefined) doc.notes = String(body.notes);
    await doc.save();
    return res.json({ success: true, row: toRow(doc) });
  } catch (err) {
    console.error("[subscribe] update failed:", err.message);
    if (err.code === 11000) {
      return res.status(409).json({ success: false, message: "Subscriber already exists for this market." });
    }
    return res.status(500).json({ success: false, message: "Could not update the subscriber." });
  }
});

router.delete("/", requireAuth, requireEditor, async (req, res) => {
  try {
    const ids = String(req.query.ids || "")
      .split(",")
      .map((s) => s.trim())
      .filter((id) => mongoose.Types.ObjectId.isValid(id));
    if (!ids.length) {
      return res.status(400).json({ success: false, message: "No valid ids supplied." });
    }
    const result = await Subscriber.deleteMany({ _id: { $in: ids } });
    return res.json({ success: true, deleted: result.deletedCount || 0 });
  } catch (err) {
    console.error("[subscribe] bulk delete failed:", err.message);
    return res.status(500).json({ success: false, message: "Could not delete subscribers." });
  }
});

router.delete("/:id", requireAuth, requireEditor, async (req, res) => {
  try {
    const doc = await Subscriber.findById(req.params.id);
    if (!doc) {
      return res.status(404).json({ success: false, message: "Subscriber not found." });
    }
    await doc.deleteOne();
    return res.json({ success: true });
  } catch (err) {
    console.error("[subscribe] delete failed:", err.message);
    return res.status(500).json({ success: false, message: "Could not delete the subscriber." });
  }
});

module.exports = router;
