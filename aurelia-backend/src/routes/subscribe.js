/**
 * POST /subscribe — footer newsletter subscription.
 * Sends the subscription to the recipient configured for the country/tab.
 */

const router = require("express").Router();
const { sendEnquiryEmail } = require("../services/enquiryEmail");
const { parseCountryTab } = require("../lib/countryTab");

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

router.post("/", async (req, res) => {
  try {
    const body = req.body || {};

    if (body.website || body.Website) {
      return res.status(200).json({ success: true, message: "Thank you!" });
    }

    const email = String(body.email || body.Email || "").trim();
    if (!email || email.length > 254 || !EMAIL_RE.test(email)) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid email address.",
      });
    }

    // Validate the country/tab (India — Pune or Dubai) before routing the email.
    const tab = parseCountryTab(body);
    if (tab.error) {
      return res.status(400).json({ success: false, message: tab.error });
    }
    const { market, country } = tab;

    const result = await sendEnquiryEmail({
      type: "newsletter",
      market,
      country,
      fields: {
        Email: email,
        Message: `Newsletter subscription from the Aurelia website (${
          market === "Pune"
            ? "Pune, India"
            : market === "Dubai"
              ? "Dubai, UAE"
              : "website footer"
        }).`,
      },
      page: typeof body.page === "string" ? body.page : undefined,
      at: new Date().toISOString(),
    });

    return res.status(200).json({
      success: true,
      message: "Thank you for subscribing! You will receive our latest property updates.",
      email: {
        delivered: !result.dev,
        to: result.to,
        subject: result.subject,
      },
    });
  } catch (err) {
    console.error("[subscribe] Failed to send subscription email:", err);
    return res.status(502).json({
      success: false,
      message: "We could not process your subscription right now. Please try again later.",
    });
  }
});

module.exports = router;
