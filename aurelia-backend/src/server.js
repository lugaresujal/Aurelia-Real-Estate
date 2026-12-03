const express = require("express");
const cors = require("cors");
const dotenv = require("dotenv");

dotenv.config();

const enquiriesRouter = require("./routes/enquiries");
const subscribeRouter = require("./routes/subscribe");
const { rateLimit } = require("./middleware/rateLimit");
const {
  indiaEmail,
  dubaiEmail,
  legacyEmail,
  isSmtpConfigured,
} = require("./config/email");

const app = express();

app.use(cors({
  origin: process.env.CLIENT_URL || "http://localhost:5173",
  credentials: true,
}));

app.use(express.json({ limit: "100kb" }));

// Spam protection for public enquiry endpoints (per IP).
const enquiryLimiter = rateLimit({
  windowMs: Number(process.env.ENQUIRY_RATE_WINDOW_MS || 15 * 60 * 1000),
  max: Number(process.env.ENQUIRY_RATE_LIMIT || 6),
});

app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Aurelia Backend API is running!",
  });
});

// Country-specific email recipients (single source of truth).
app.get("/health", (req, res) => {
  res.status(200).json({
    success: true,
    recipients: {
      india: indiaEmail,
      dubai: dubaiEmail,
      fallback: legacyEmail,
    },
    smtpConfigured: isSmtpConfigured,
  });
});

app.use("/enquiries", enquiryLimiter, enquiriesRouter);
app.use("/subscribe", enquiryLimiter, subscribeRouter);

app.use((req, res) => {
  res.status(404).json({ success: false, message: "Route not found." });
});

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err.type === "entity.parse.failed") {
    return res.status(400).json({
      success: false,
      message: "Invalid JSON payload.",
    });
  }

  console.error("[server] Unhandled error:", err);
  return res.status(500).json({
    success: false,
    message: "Something went wrong on our side. Please try again later.",
  });
});

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`Aurelia backend running on port ${PORT}`);
  console.log(`India (Pune) enquiries → ${indiaEmail}`);
  console.log(`Dubai enquiries → ${dubaiEmail}`);
  console.log(
    isSmtpConfigured
      ? "SMTP transport: configured"
      : "SMTP transport: NOT configured (set SMTP_USER / SMTP_PASS in .env for real delivery)",
  );
});

module.exports = app;
