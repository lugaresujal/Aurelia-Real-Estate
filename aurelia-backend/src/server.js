
const express = require("express");
const cors = require("cors");
const dotenv = require("dotenv");

dotenv.config();

const connectDB = require("./config/db");

const enquiriesRouter = require("./routes/enquiries");
const subscribeRouter = require("./routes/subscribe");
const authRouter = require("./routes/auth");
const userAuthRouter = require("./routes/userAuth");
const settingsRouter = require("./routes/settings");
const emailLogsRouter = require("./routes/emailLogs");
const contentRouter = require("./routes/content");
const uploadsRouter = require("./routes/uploads");
const adminsRouter = require("./routes/admins");
const customersRouter = require("./routes/customers");
const activitiesRouter = require("./routes/activities");
const notificationsRouter = require("./routes/notifications");
const visitRequestsRouter = require("./routes/visitRequests");
const { rateLimit } = require("./middleware/rateLimit");
const { seedAdminFromEnv } = require("./services/bootstrap");

const {
  indiaEmail,
  dubaiEmail,
  legacyEmail,
  isSmtpConfigured,
} = require("./config/email");

const app = express();

const allowedOrigins = (process.env.CLIENT_URL || "http://localhost:5173")
  .split(",")
  .map((o) => o.trim())
  .filter(Boolean);

const DEV_ORIGINS = new Set([
  "http://localhost:5173",
  "http://127.0.0.1:5173",
  "http://localhost:5174",
  "http://127.0.0.1:5174",
  "http://localhost:5175",
  "http://127.0.0.1:5175",
  "http://localhost:4173",
  "http://127.0.0.1:4173",
  "http://localhost:4174",
  "http://127.0.0.1:4174",
]);

app.use(cors({
  origin(origin, callback) {
    if (!origin) return callback(null, true);

    if (allowedOrigins.includes(origin) || DEV_ORIGINS.has(origin)) {
      return callback(null, true);
    }

    return callback(new Error(`Origin ${origin} not allowed by CORS`));
  },
  credentials: true,
}));

// Image/video uploads can be large â€” parse those bodies with a bigger limit
// BEFORE the global 100kb parser (the first matching parser wins).
app.use("/uploads", express.json({ limit: "150mb" }));

app.use(express.json({ limit: "100kb" }));

const enquiryLimiter = rateLimit({
  windowMs: Number(process.env.ENQUIRY_RATE_WINDOW_MS || 15 * 60 * 1000),
  max: Number(process.env.ENQUIRY_RATE_LIMIT || 6),
});

// Public form submissions only â€” admin GET/PUT/DELETE must not be throttled.
const onlyPost = (limiter) => (req, res, next) =>
  req.method === "POST" ? limiter(req, res, next) : next();

// Brute-force protection for the admin sign-in endpoint.
const authLimiter = rateLimit({
  windowMs: Number(process.env.AUTH_RATE_WINDOW_MS || 15 * 60 * 1000),
  max: Number(process.env.AUTH_RATE_LIMIT || 20),
  message: "Too many sign-in attempts. Please wait a few minutes and try again.",
});

app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Aurelia Backend API is running!",
  });
});

app.get("/health", (req, res) => {
  res.status(200).json({
    success: true,
    database: require("mongoose").connection.readyState === 1
      ? "connected"
      : "disconnected",
    recipients: {
      india: indiaEmail,
      dubai: dubaiEmail,
      fallback: legacyEmail,
    },
    smtpConfigured: isSmtpConfigured,
  });
});

app.use("/enquiries", onlyPost(enquiryLimiter), enquiriesRouter);
app.use("/subscribe", onlyPost(enquiryLimiter), subscribeRouter);
app.use("/auth/login", authLimiter);
app.use("/auth", authRouter);
app.use("/user-auth/login", authLimiter);
app.use("/user-auth/register", authLimiter);
app.use("/user-auth/forgot-password", authLimiter);
app.use("/user-auth", userAuthRouter);
app.use("/settings", settingsRouter);
app.use("/email-logs", emailLogsRouter);
app.use("/visit-requests", visitRequestsRouter);
app.use("/content", contentRouter);
app.use("/uploads", uploadsRouter);
app.use("/uploads", require("express").static(uploadsRouter.UPLOAD_DIR));
app.use(
  "/site-assets/images",
  require("express").static(require("path").resolve(__dirname, "../../aurelia-frontend/src/assets/images"))
);
app.use(
  "/site-assets/developer-partners",
  require("express").static(
    require("path").resolve(__dirname, "../../aurelia-frontend/src/assets/developer-partners")
  )
);
app.use("/admins", adminsRouter);
app.use("/customers", customersRouter);
app.use("/activities", activitiesRouter);
app.use("/notifications", notificationsRouter);

app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: "Route not found.",
  });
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

const startServer = async () => {
  try {
    await connectDB();
    // Create the first Super Admin from .env when none exists yet.
    await seedAdminFromEnv();
  } catch (error) {
    console.warn(
      "[server] Starting without active MongoDB connection (check MONGODB_URI / Atlas IP whitelist):",
      error.message
    );
  }

  app.listen(PORT, () => {
    console.log(`Aurelia backend running on port ${PORT}`);
    console.log(`India (Pune) enquiries â†’ ${indiaEmail}`);
    console.log(`Dubai enquiries â†’ ${dubaiEmail}`);

    console.log(
      isSmtpConfigured
        ? "SMTP transport: configured"
        : "SMTP transport: NOT configured"
    );
  });
};

// Start only when this file is executed directly.
if (require.main === module) {
  startServer();
}

module.exports = app;
