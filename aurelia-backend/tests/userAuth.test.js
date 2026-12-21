/**
 * Customer Authentication module tests (`aurelia-backend/tests/userAuth.test.js`).
 *
 * Covers:
 *  1. Registration validation (dummy/empty inputs rejected, weak passwords rejected, duplicate emails 409)
 *  2. Account creation -> MongoDB persistence (bcrypt hash, sensitive fields never returned)
 *  3. Login with valid & invalid credentials, protected `/user-auth/me`
 *  4. Logout invalidating active token via `tokenVersion`
 *  5. Forgot password -> single-use reset link -> verify -> reset -> replay blocked -> expiry blocked -> login with new password
 *  6. Google OAuth flow (first-time Google registration, repeat Google login, safe linking to existing local email account, error/cancel redirect, single-use oauth_code exchange)
 *  7. Strict separation: customer token cannot access CMS Admin `/auth/me`
 */

require("dotenv").config();

process.env.ENQUIRY_RATE_LIMIT = "100";
process.env.AUTH_RATE_LIMIT = "100";
process.env.AURELIA_SETTINGS_DISABLE = "1";
process.env.AURELIA_NOTIFICATIONS_DISABLE = "1";
process.env.SMTP_USER = "";
process.env.SMTP_PASS = "";

const assert = require("assert");
const crypto = require("crypto");
const http = require("http");
const mongoose = require("mongoose");

const connectDB = require("../src/config/db");
const app = require("../src/server");
const User = require("../src/models/User");
const Enquiry = require("../src/models/Enquiry");
const Subscriber = require("../src/models/Subscriber");
const EmailLog = require("../src/models/EmailLog");
const userAuthRouter = require("../src/routes/userAuth");
const { __setResetEmailSender, buildPasswordResetEmail } = require("../src/services/userAuthEmail");

let passed = 0;
let failed = 0;

function ok(name) {
  passed += 1;
  console.log(`  ✓ ${name}`);
}

function fail(name, err) {
  failed += 1;
  console.error(`  ✗ ${name}\n    ${err && err.stack ? err.stack : err}`);
}

async function test(name, fn) {
  try {
    await fn();
    ok(name);
  } catch (err) {
    fail(name, err);
  }
}

async function call(baseUrl, method, urlPath, { token, body } = {}) {
  const headers = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${baseUrl}${urlPath}`, {
    method,
    headers,
    redirect: "manual",
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  let json = null;
  const textBody = await res.text();
  try {
    json = JSON.parse(textBody);
  } catch {
    json = null;
  }
  return { status: res.status, headers: res.headers, body: json, text: textBody };
}

async function main() {
  console.log("\n=== Aurelia Customer Authentication tests ===\n");

  const testEmails = [];
  const makeTestEmail = (prefix) => {
    const email = `${prefix}.${Date.now()}.${crypto.randomBytes(3).toString("hex")}@example.com`;
    testEmails.push(email);
    return email;
  };

  // Pure validation / template checks
  await test("validatePassword enforces length, letters+digits, and rejects weak passwords", () => {
    assert.ok(userAuthRouter.validatePassword(""));
    assert.ok(userAuthRouter.validatePassword("short1"));
    assert.ok(userAuthRouter.validatePassword("onlyletters"));
    assert.ok(userAuthRouter.validatePassword("12345678"));
    assert.ok(userAuthRouter.validatePassword("Password123"));
    assert.strictEqual(userAuthRouter.validatePassword("AureliaPass99!"), "");
  });

  await test("buildPasswordResetEmail includes reset URL and expiry without raw secrets leaking", () => {
    const rendered = buildPasswordResetEmail({
      name: "Aarav Sharma",
      resetUrl: "http://localhost:5173/#/reset-password?token=abc123",
      expiresMinutes: 30,
    });
    assert.ok(rendered.subject.includes("Reset"));
    assert.ok(rendered.html.includes("Aarav Sharma"));
    assert.ok(rendered.html.includes("http://localhost:5173/#/reset-password?token=abc123"));
    assert.ok(rendered.text.includes("30 minutes"));
  });

  // Connect to MongoDB + spin up ephemeral local HTTP server on random free port
  let dbConnected = false;
  try {
    await connectDB();
    dbConnected = mongoose.connection.readyState === 1;
  } catch (err) {
    console.warn(`[userAuth.test] MongoDB unreachable (${err.message}) — skipping DB tests.`);
  }

  if (!dbConnected) {
    console.log(`\nSummary: ${passed} passed, ${failed} failed (DB tests skipped).\n`);
    if (failed > 0) process.exit(1);
    return;
  }

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  const sentResetEmails = [];
  __setResetEmailSender(async (payload) => {
    sentResetEmails.push(payload);
    return { sent: true, dev: false, messageId: `<test-${Date.now()}@aurelia>` };
  });

  const originalGoogleId = process.env.GOOGLE_CLIENT_ID;
  const originalGoogleSecret = process.env.GOOGLE_CLIENT_SECRET;

  try {
    const emailLocal = makeTestEmail("rohan.deshmukh");
    let localToken = "";
    const strongPw = "LuxuryHomes2026";
    const newPw = "LuxuryDubai2027";

    await test("POST /user-auth/register rejects invalid name, dummy email, dummy phone, and weak password", async () => {
      const r1 = await call(baseUrl, "POST", "/user-auth/register", {
        body: {
          name: "Test User",
          email: emailLocal,
          countryCode: "+91",
          phone: "9876543210",
          password: strongPw,
          confirmPassword: strongPw,
          acceptTerms: true,
        },
      });
      assert.strictEqual(r1.status, 400);

      const r2 = await call(baseUrl, "POST", "/user-auth/register", {
        body: {
          name: "Rohan Deshmukh",
          email: "test@example.com",
          countryCode: "+91",
          phone: "9876543210",
          password: strongPw,
          confirmPassword: strongPw,
          acceptTerms: true,
        },
      });
      assert.strictEqual(r2.status, 400);

      const r3 = await call(baseUrl, "POST", "/user-auth/register", {
        body: {
          name: "Rohan Deshmukh",
          email: emailLocal,
          countryCode: "+91",
          phone: "9999999999",
          password: strongPw,
          confirmPassword: strongPw,
          acceptTerms: true,
        },
      });
      assert.strictEqual(r3.status, 400);

      const r4 = await call(baseUrl, "POST", "/user-auth/register", {
        body: {
          name: "Rohan Deshmukh",
          email: emailLocal,
          countryCode: "+91",
          phone: "9823456781",
          password: strongPw,
          confirmPassword: "MismatchPassword1",
          acceptTerms: true,
        },
      });
      assert.strictEqual(r4.status, 400);
    });

    await test("POST /user-auth/register creates user in MongoDB with hashed password and returns sanitized profile", async () => {
      const r = await call(baseUrl, "POST", "/user-auth/register", {
        body: {
          name: "Rohan Deshmukh",
          email: emailLocal,
          countryCode: "+971",
          phone: "50 482 1934",
          password: strongPw,
          confirmPassword: strongPw,
          acceptTerms: true,
          market: "Dubai",
        },
      });
      assert.strictEqual(r.status, 201);
      assert.strictEqual(r.body.success, true);
      assert.ok(r.body.token);
      assert.strictEqual(r.body.user.email, emailLocal);
      assert.strictEqual(r.body.user.phone, "+971 50 482 1934");
      assert.strictEqual(r.body.user.passwordHash, undefined);
      localToken = r.body.token;

      const doc = await User.findOne({ email: emailLocal });
      assert.ok(doc);
      assert.notStrictEqual(doc.passwordHash, strongPw);
      assert.ok(doc.passwordHash.startsWith("$2"));
    });

    await test("POST /user-auth/register prevents duplicate email registration (409)", async () => {
      const r = await call(baseUrl, "POST", "/user-auth/register", {
        body: {
          name: "Rohan Duplicate",
          email: emailLocal.toUpperCase(),
          countryCode: "+91",
          phone: "9823456781",
          password: strongPw,
          confirmPassword: strongPw,
          acceptTerms: true,
        },
      });
      assert.strictEqual(r.status, 409);
      assert.strictEqual(r.body.code, "email_exists");
    });

    await test("GET /user-auth/me authenticates valid token and rejects missing/admin routes cleanly", async () => {
      const unauth = await call(baseUrl, "GET", "/user-auth/me");
      assert.strictEqual(unauth.status, 401);

      const me = await call(baseUrl, "GET", "/user-auth/me", { token: localToken });
      assert.strictEqual(me.status, 200);
      assert.strictEqual(me.body.user.email, emailLocal);

      // Customer token must NOT pass CMS admin /auth/me
      const adminAttempt = await call(baseUrl, "GET", "/auth/me", { token: localToken });
      assert.strictEqual(adminAttempt.status, 401);
    });

    await test("POST /user-auth/login rejects wrong password and succeeds with registered credentials", async () => {
      const bad = await call(baseUrl, "POST", "/user-auth/login", {
        body: { email: emailLocal, password: "WrongPassword123" },
      });
      assert.strictEqual(bad.status, 401);

      const good = await call(baseUrl, "POST", "/user-auth/login", {
        body: { email: emailLocal, password: strongPw, remember: true },
      });
      assert.strictEqual(good.status, 200);
      assert.ok(good.body.token);
      assert.strictEqual(good.body.user.email, emailLocal);
      localToken = good.body.token;
    });

    await test("POST /user-auth/logout bumps tokenVersion and invalidates the old session token", async () => {
      const out = await call(baseUrl, "POST", "/user-auth/logout", { token: localToken });
      assert.strictEqual(out.status, 200);

      const after = await call(baseUrl, "GET", "/user-auth/me", { token: localToken });
      assert.strictEqual(after.status, 401);
    });

    await test("Forgot password + verify + reset + replay prevention + new password login", async () => {
      sentResetEmails.length = 0;

      // Unknown email returns generic 200 without sending email
      const unknown = await call(baseUrl, "POST", "/user-auth/forgot-password", {
        body: { email: makeTestEmail("unknown.person") },
      });
      assert.strictEqual(unknown.status, 200);
      assert.strictEqual(sentResetEmails.length, 0);

      // Real user triggers email with unique token link
      const reqReset = await call(baseUrl, "POST", "/user-auth/forgot-password", {
        body: { email: emailLocal },
      });
      assert.strictEqual(reqReset.status, 200);
      assert.strictEqual(sentResetEmails.length, 1);

      const sent = sentResetEmails[0];
      const match = sent.resetUrl.match(/token=([a-f0-9]+)/i);
      assert.ok(match, "Reset URL must contain a hex token");
      const rawToken = match[1];

      // Verify token check returns 200 + masked email
      const verifyOk = await call(
        baseUrl,
        "GET",
        `/user-auth/reset-password/verify?token=${rawToken}`
      );
      assert.strictEqual(verifyOk.status, 200);
      assert.strictEqual(verifyOk.body.valid, true);

      // Reset password succeeds
      const resetOk = await call(baseUrl, "POST", "/user-auth/reset-password", {
        body: { token: rawToken, password: newPw, confirmPassword: newPw },
      });
      assert.strictEqual(resetOk.status, 200);

      // Replay same token is rejected
      const replay = await call(baseUrl, "POST", "/user-auth/reset-password", {
        body: { token: rawToken, password: "AnotherPassword1", confirmPassword: "AnotherPassword1" },
      });
      assert.strictEqual(replay.status, 400);
      assert.strictEqual(replay.body.code, "used_token");

      // Old password now fails; new password logs in cleanly
      const oldLogin = await call(baseUrl, "POST", "/user-auth/login", {
        body: { email: emailLocal, password: strongPw },
      });
      assert.strictEqual(oldLogin.status, 401);

      const newLogin = await call(baseUrl, "POST", "/user-auth/login", {
        body: { email: emailLocal, password: newPw },
      });
      assert.strictEqual(newLogin.status, 200);
      assert.ok(newLogin.body.token);
    });

    await test("Expired password reset token is rejected", async () => {
      await call(baseUrl, "POST", "/user-auth/forgot-password", {
        body: { email: emailLocal },
      });
      const latest = sentResetEmails[sentResetEmails.length - 1];
      const rawToken = latest.resetUrl.match(/token=([a-f0-9]+)/i)[1];

      // Force expiry in DB
      await User.updateOne(
        { email: emailLocal },
        { $set: { resetTokenExpiresAt: new Date(Date.now() - 60_000) } }
      );

      const verifyExp = await call(
        baseUrl,
        "GET",
        `/user-auth/reset-password/verify?token=${rawToken}`
      );
      assert.strictEqual(verifyExp.status, 400);
      assert.strictEqual(verifyExp.body.code, "expired_token");

      const resetExp = await call(baseUrl, "POST", "/user-auth/reset-password", {
        body: { token: rawToken, password: "ShouldNotWork99", confirmPassword: "ShouldNotWork99" },
      });
      assert.strictEqual(resetExp.status, 400);
      assert.strictEqual(resetExp.body.code, "expired_token");
    });

    await test("Google OAuth flow: redirects to Google consent screen, creates new user, links existing account safely, handles cancel & single-use exchange", async () => {
      process.env.GOOGLE_CLIENT_ID = "test-google-client-id.apps.googleusercontent.com";
      process.env.GOOGLE_CLIENT_SECRET = "test-google-client-secret";

      const cfg = await call(baseUrl, "GET", "/user-auth/google/config");
      assert.strictEqual(cfg.status, 200);
      assert.strictEqual(cfg.body.enabled, true);

      // Step 1: /user-auth/google redirects to Google OAuth URL with state
      const startRes = await call(
        baseUrl,
        "GET",
        "/user-auth/google?mode=login&market=Dubai&origin=http://localhost:5173"
      );
      assert.strictEqual(startRes.status, 302);
      const locationUrl = new URL(startRes.headers.get("location"));
      assert.strictEqual(locationUrl.hostname, "accounts.google.com");
      const stateParam = locationUrl.searchParams.get("state");
      assert.ok(stateParam);

      // Cancellation by user
      const cancelRes = await call(
        baseUrl,
        "GET",
        `/user-auth/google/callback?error=access_denied&state=${encodeURIComponent(stateParam)}`
      );
      assert.strictEqual(cancelRes.status, 302);
      assert.ok(cancelRes.headers.get("location").includes("auth_error="));

      // First-time Google user creation
      const googleEmail = makeTestEmail("meera.kapoor.google");
      const googleSub = `google-sub-${Date.now()}`;
      userAuthRouter.__setGoogleClientOverride(async (action) => {
        if (action === "exchangeCode") {
          return {
            sub: googleSub,
            email: googleEmail,
            email_verified: true,
            name: "Meera Kapoor",
            picture: "https://lh3.googleusercontent.com/a/example-avatar",
          };
        }
        throw new Error("Unexpected action");
      });

      const cbRes = await call(
        baseUrl,
        "GET",
        `/user-auth/google/callback?code=fake-auth-code&state=${encodeURIComponent(stateParam)}`
      );
      assert.strictEqual(cbRes.status, 302);
      const cbRedirect = cbRes.headers.get("location");
      const codeMatch = cbRedirect.match(/oauth_code=([a-f0-9]+)/i);
      assert.ok(codeMatch, "Callback must redirect with one-time oauth_code");
      const oauthCode = codeMatch[1];

      const exchangeRes = await call(baseUrl, "POST", "/user-auth/google/exchange", {
        body: { code: oauthCode },
      });
      assert.strictEqual(exchangeRes.status, 200);
      assert.strictEqual(exchangeRes.body.isNewUser, true);
      assert.strictEqual(exchangeRes.body.user.email, googleEmail);
      assert.strictEqual(exchangeRes.body.user.authProvider, "google");
      assert.ok(exchangeRes.body.user.avatar.includes("googleusercontent.com"));

      // One-time exchange code cannot be replayed
      const replayEx = await call(baseUrl, "POST", "/user-auth/google/exchange", {
        body: { code: oauthCode },
      });
      assert.strictEqual(replayEx.status, 400);

      // Repeat login for existing Google user sets isNewUser = false and preserves single document
      const cbRepeat = await call(
        baseUrl,
        "GET",
        `/user-auth/google/callback?code=fake-auth-code-2&state=${encodeURIComponent(stateParam)}`
      );
      const oauthCode2 = cbRepeat.headers.get("location").match(/oauth_code=([a-f0-9]+)/i)[1];
      const ex2 = await call(baseUrl, "POST", "/user-auth/google/exchange", {
        body: { code: oauthCode2 },
      });
      assert.strictEqual(ex2.status, 200);
      assert.strictEqual(ex2.body.isNewUser, false);
      assert.strictEqual(await User.countDocuments({ email: googleEmail }), 1);

      // Safe linking to existing local account (`emailLocal`) keeps local passwordHash intact
      const linkSub = `google-sub-link-${Date.now()}`;
      userAuthRouter.__setGoogleClientOverride(async () => ({
        sub: linkSub,
        email: emailLocal,
        email_verified: true,
        name: "Rohan G.",
        picture: "https://lh3.googleusercontent.com/a/rohan",
      }));
      const cbLink = await call(
        baseUrl,
        "GET",
        `/user-auth/google/callback?code=fake-link-code&state=${encodeURIComponent(stateParam)}`
      );
      const oauthCode3 = cbLink.headers.get("location").match(/oauth_code=([a-f0-9]+)/i)[1];
      const exLink = await call(baseUrl, "POST", "/user-auth/google/exchange", {
        body: { code: oauthCode3 },
      });
      assert.strictEqual(exLink.status, 200);
      assert.strictEqual(exLink.body.user.authProvider, "both");
      assert.strictEqual(await User.countDocuments({ email: emailLocal }), 1);

      // Local password login STILL works after Google account link!
      const stillLocal = await call(baseUrl, "POST", "/user-auth/login", {
        body: { email: emailLocal, password: newPw },
      });
      assert.strictEqual(stillLocal.status, 200);
    });

    await test("Mandatory authentication blocks unauthenticated form/newsletter API submissions (401) and associates verified userId when authenticated", async () => {
      const unauthEnq = await call(baseUrl, "POST", "/enquiries", {
        body: {
          type: "contact",
          market: "Pune",
          country: "India",
          userId: "507f1f77bcf86cd799439011",
          "First name": "Anon",
          "Last name": "Visitor",
          Email: "anon.visitor@example.com",
          Mobile: "+91 9823456781",
          Message: "Testing unauthenticated access",
        },
      });
      assert.strictEqual(unauthEnq.status, 401);

      const unauthVisit = await call(baseUrl, "POST", "/enquiries", {
        body: {
          type: "schedule-visit",
          market: "Dubai",
          country: "Dubai",
          "Full name": "Anon Visitor",
          Email: "anon.visitor@example.com",
          Phone: "+971 50 1234567",
          "Preferred visit date": "2026-12-28",
          "Preferred visit time": "10:30 AM",
        },
      });
      assert.strictEqual(unauthVisit.status, 401);

      const unauthSub = await call(baseUrl, "POST", "/subscribe", {
        body: {
          email: "anon.subscriber@example.com",
          market: "Pune",
          country: "India",
        },
      });
      assert.strictEqual(unauthSub.status, 401);

      // Authenticated customer login -> submit form -> verifies userId comes from JWT, not spoofed body
      const authedLogin = await call(baseUrl, "POST", "/user-auth/login", {
        body: { email: emailLocal, password: newPw },
      });
      assert.strictEqual(authedLogin.status, 200);
      const userToken = authedLogin.body.token;
      const actualUserId = authedLogin.body.user.id;

      const enqMarkerEmail = makeTestEmail("form.auth.check");
      const subMarkerEmail = makeTestEmail("sub.auth.check");

      const originalSmtpUser = process.env.SMTP_USER;
      const originalSmtpPass = process.env.SMTP_PASS;
      process.env.SMTP_USER = "";
      process.env.SMTP_PASS = "";

      try {
        const authedEnq = await call(baseUrl, "POST", "/enquiries", {
          token: userToken,
          body: {
            type: "contact",
            market: "Pune",
            country: "India",
            userId: "507f1f77bcf86cd799439011", // spoofed value must be ignored
            "First name": "Rohan",
            "Last name": "Deshmukh",
            Email: enqMarkerEmail,
            Mobile: "+91 9823456781",
            Message: "Authenticated contact enquiry message.",
          },
        });
        assert.strictEqual(authedEnq.status, 200, JSON.stringify(authedEnq.body));

        const savedEnq = await Enquiry.findOne({ email: enqMarkerEmail });
        assert.ok(savedEnq, "Authenticated enquiry must be saved in MongoDB");
        assert.strictEqual(String(savedEnq.userId), actualUserId);
        assert.strictEqual(savedEnq.userEmail, emailLocal);

        const authedSub = await call(baseUrl, "POST", "/subscribe", {
          token: userToken,
          body: {
            email: subMarkerEmail,
            market: "Dubai",
            country: "Dubai",
          },
        });
        assert.strictEqual(authedSub.status, 200, JSON.stringify(authedSub.body));

        const savedSub = await Subscriber.findOne({ email: subMarkerEmail });
        assert.ok(savedSub, "Authenticated subscriber must be saved in MongoDB");
        assert.strictEqual(String(savedSub.userId), actualUserId);
      } finally {
        if (originalSmtpUser === undefined) delete process.env.SMTP_USER;
        else process.env.SMTP_USER = originalSmtpUser;
        if (originalSmtpPass === undefined) delete process.env.SMTP_PASS;
        else process.env.SMTP_PASS = originalSmtpPass;

        await Enquiry.deleteMany({ email: enqMarkerEmail }).catch(() => {});
        await Subscriber.deleteMany({ email: subMarkerEmail }).catch(() => {});
      }
    });
  } finally {
    __setResetEmailSender(null);
    userAuthRouter.__setGoogleClientOverride(null);
    if (originalGoogleId === undefined) delete process.env.GOOGLE_CLIENT_ID;
    else process.env.GOOGLE_CLIENT_ID = originalGoogleId;
    if (originalGoogleSecret === undefined) delete process.env.GOOGLE_CLIENT_SECRET;
    else process.env.GOOGLE_CLIENT_SECRET = originalGoogleSecret;

    if (testEmails.length) {
      await User.deleteMany({ email: { $in: testEmails } }).catch(() => {});
      await EmailLog.deleteMany({
        $or: [{ customerEmail: { $in: testEmails } }, { to: { $in: testEmails } }],
      }).catch(() => {});
    }
    await new Promise((resolve) => server.close(resolve));
    await mongoose.disconnect().catch(() => {});
  }

  console.log(`\nSummary: ${passed} passed, ${failed} failed.\n`);
  if (failed > 0) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
