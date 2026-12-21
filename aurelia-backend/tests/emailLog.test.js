/**
 * Email Logs tests — run with: npm test  (node tests/emailLog.test.js)
 *
 * Verifies the CMS Email Logs pipeline end to end:
 *  - attempt-key fingerprinting (one delivery attempt = one record)
 *  - best-effort recording that never throws (no database → no crash)
 *  - status handling: pending / sent / delivered / failed / skipped
 *  - MongoDB persistence through the /email-logs API
 *  - admin authentication (401 without a valid session)
 *  - search, status filter, country filter, date filter, pagination
 *  - statistics and single-record detail (full email body)
 *  - input validation (bad status / country / date / id → 400)
 *
 * NOTE: tests always force the dev transport (no real email is ever sent).
 * Database-backed assertions are skipped automatically when MongoDB is down.
 */

require("dotenv").config();

// Tests must NEVER send real email — force the dev transport.
process.env.SMTP_USER = "";
process.env.SMTP_PASS = "";
process.env.AURELIA_SETTINGS_DISABLE = "1";
process.env.AURELIA_CUSTOMER_CONFIRMATION = "true";

const assert = require("assert");
const path = require("path");
const { spawn } = require("child_process");

const {
  buildAttemptKey,
  recordEmailLog,
  markDelivered,
} = require("../src/services/emailLog");

let passed = 0;
let failed = 0;

function ok(name) {
  passed += 1;
  console.log(`  ✓ ${name}`);
}

function fail(name, err) {
  failed += 1;
  console.error(`  ✗ ${name}\n    ${err && err.message ? err.message : err}`);
}

async function test(name, fn) {
  try {
    await fn();
    ok(name);
  } catch (err) {
    fail(name, err);
  }
}

function startServer(port) {
  const child = spawn(process.execPath, [path.join(__dirname, "..", "src", "server.js")], {
    env: {
      ...process.env,
      PORT: String(port),
      ENQUIRY_RATE_LIMIT: "100",
      AUTH_RATE_LIMIT: "100",
      SMTP_USER: "",
      SMTP_PASS: "",
      AURELIA_SETTINGS_DISABLE: "1",
      AURELIA_NOTIFICATIONS_DISABLE: "1", // test submissions never create CMS notifications
      AURELIA_CUSTOMER_CONFIRMATION: "true",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  child.stdout.on("data", () => {});
  child.stderr.on("data", (d) => process.stderr.write(`[server:${port}] ${d}`));
  return child;
}

async function waitForServer(port, attempts = 130) {
  for (let i = 0; i < attempts; i += 1) {
    try {
      const res = await fetch(`http://localhost:${port}/health`);
      if (res.ok) return;
    } catch (e) {
      // not up yet
    }
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error(`Server on port ${port} did not start`);
}

async function call(port, method, urlPath, { token, body } = {}) {
  const headers = { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`http://localhost:${port}${urlPath}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  let json = null;
  try {
    json = await res.json();
  } catch (e) {
    // non-JSON
  }
  return { status: res.status, body: json };
}

async function main() {
  console.log("\n=== Aurelia Email Logs tests ===\n");

  // ------------------------------------------------------------ unit tests
  await test("buildAttemptKey is deterministic for the same attempt", () => {
    const input = {
      scope: "notification",
      type: "contact",
      to: "Rahul@Example.com",
      subject: "New India Contact Enquiry – Aurelia Website",
      at: "2026-12-01T10:30:00.000Z",
    };
    assert.strictEqual(buildAttemptKey(input), buildAttemptKey(input));
    assert.strictEqual(
      buildAttemptKey(input),
      buildAttemptKey({ ...input, to: "  rahul@example.com " }),
    );
  });

  await test("buildAttemptKey changes when any attempt detail changes", () => {
    const base = {
      scope: "notification",
      type: "contact",
      to: "rahul@example.com",
      subject: "Subject",
      at: "2026-12-01T10:30:00.000Z",
    };
    const key = buildAttemptKey(base);
    assert.notStrictEqual(key, buildAttemptKey({ ...base, scope: "confirmation" }));
    assert.notStrictEqual(key, buildAttemptKey({ ...base, to: "sara@example.com" }));
    assert.notStrictEqual(key, buildAttemptKey({ ...base, subject: "Other" }));
    assert.notStrictEqual(key, buildAttemptKey({ ...base, at: "2026-12-01T10:31:00.000Z" }));
    assert.strictEqual(key.length, 40);
  });

  await test("recordEmailLog never throws when MongoDB is unavailable", async () => {
    const mongoose = require("mongoose");
    if (mongoose.connection.readyState === 1) return; // covered by the DB tests below
    const result = await recordEmailLog({
      scope: "notification",
      type: "contact",
      typeLabel: "Contact Enquiry",
      to: "offline@example.com",
      subject: "Offline record",
      status: "sent",
      at: new Date().toISOString(),
    });
    assert.strictEqual(result, null);
  });

  // --------------------------------------- direct MongoDB record behaviour
  const mongoose = require("mongoose");
  let dbUp = false;
  const stamp = randomLetters(10);
  // Separate token so the direct-record fixtures never match API queries
  // scoped with `stamp`.
  const marker = `emaillog.${randomLetters(12)}@example.com`;

  try {
    if (process.env.MONGODB_URI) {
      // Mirror src/config/db.js — the project may use custom DNS servers
      // for MongoDB SRV records.
      const dnsServers = process.env.MONGODB_DNS_SERVERS;
      if (dnsServers) {
        require("dns")
          .setServers(dnsServers.split(",").map((s) => s.trim()));
      }
      await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 10000 });
      dbUp = mongoose.connection.readyState === 1;
    }
  } catch (err) {
    console.log(`  (MongoDB not reachable for direct record tests: ${err.message})`);
  }

  if (!dbUp) {
    console.log("  (skipping direct MongoDB record tests — MongoDB not connected)\n");
  } else {
    const EmailLog = require("../src/models/EmailLog");

    await test("the same delivery attempt is stored exactly once", async () => {
      const entry = {
        scope: "notification",
        type: "contact",
        typeLabel: "Contact Enquiry",
        to: marker,
        from: '"Aurelia Website" <no-reply@aurelia.local>',
        subject: "Deduped attempt",
        html: "<p>hello</p>",
        text: "hello",
        country: "India",
        market: "Pune",
        status: "sent",
        messageId: "",
        at: "2026-12-01T10:30:00.000Z",
      };
      const first = await recordEmailLog(entry);
      const second = await recordEmailLog(entry);
      assert.ok(first, "first attempt must be recorded");
      assert.strictEqual(first, second, "second call must resolve to the same attemptKey");

      const count = await EmailLog.countDocuments({ to: marker, subject: "Deduped attempt" });
      assert.strictEqual(count, 1);
    });

    await test("failed attempts store the error details", async () => {
      await recordEmailLog({
        scope: "notification",
        type: "property",
        typeLabel: "Property Enquiry",
        to: marker,
        subject: "Failed attempt",
        status: "failed",
        error: "Connection refused by SMTP server",
        country: "Dubai",
        market: "Dubai",
        at: "2026-12-01T11:00:00.000Z",
      });
      const doc = await EmailLog.findOne({ to: marker, subject: "Failed attempt" }).lean();
      assert.ok(doc, "failed attempt must be recorded");
      assert.strictEqual(doc.status, "failed");
      assert.ok(doc.error.includes("Connection refused"));
    });

    await test("markDelivered only flips sent/pending records", async () => {
      await recordEmailLog({
        scope: "notification",
        type: "contact",
        typeLabel: "Contact Enquiry",
        to: marker,
        subject: "Deliverable attempt",
        status: "sent",
        messageId: "msg-deliver-1",
        at: "2026-12-01T12:00:00.000Z",
      });

      const modified = await markDelivered({ messageId: "msg-deliver-1", to: marker });
      assert.strictEqual(modified, 1);

      const doc = await EmailLog.findOne({ messageId: "msg-deliver-1" }).lean();
      assert.strictEqual(doc.status, "delivered");

      const failedDoc = await EmailLog.findOne({ to: marker, subject: "Failed attempt" }).lean();
      const flipped = await markDelivered({ messageId: "", to: failedDoc.subject });
      assert.strictEqual(flipped, 0);
    });

    await test("logs carry the country/region and timestamps", async () => {
      const docs = await EmailLog.find({ to: marker }).lean();
      assert.ok(docs.length >= 3);
      for (const doc of docs) {
        assert.ok(["India", "Dubai", ""].includes(doc.country));
        assert.ok(doc.createdAt instanceof Date);
        assert.ok(doc.attemptedAt instanceof Date);
        assert.ok(doc.attemptKey);
      }
    });
  }

  // ----------------------------------------------------------- HTTP tests
  const port = 5094;
  const server = startServer(port);
  await waitForServer(port);

  try {
    await test("GET /email-logs requires a session (401)", async () => {
      const { status } = await call(port, "GET", "/email-logs");
      assert.strictEqual(status, 401);
    });

    await test("a garbage bearer token is rejected (401)", async () => {
      const { status } = await call(port, "GET", "/email-logs", { token: "not.a.jwt" });
      assert.strictEqual(status, 401);
    });

    await test("GET /email-logs/:id requires a session (401)", async () => {
      const { status } = await call(port, "GET", "/email-logs/507f1f77bcf86cd799439011");
      assert.strictEqual(status, 401);
    });

    await test("invalid query parameters are rejected (400)", async () => {
      const token = await login(port);
      for (const qs of [
        "?status=hacked",
        "?country=Mars",
        "?page=0",
        "?limit=999",
        "?from=not-a-date",
        "?from=2026-12-10&to=2026-12-01",
      ]) {
        // eslint-disable-next-line no-await-in-loop
        const { status, body } = await call(port, "GET", `/email-logs${qs}`, { token });
        assert.strictEqual(status, 400, `${qs} → ${status}`);
        assert.strictEqual(body.success, false);
      }
    });

    await test("invalid ids are rejected (400) and unknown ids return 404", async () => {
      const token = await login(port);
      const bad = await call(port, "GET", "/email-logs/not-an-id", { token });
      assert.strictEqual(bad.status, 400);

      const missing = await call(port, "GET", "/email-logs/507f1f77bcf86cd799439011", { token });
      // 404 when the database is up, 503 when it is offline.
      assert.ok(
        missing.status === 404 || missing.status === 503,
        `expected 404/503, got ${missing.status}`,
      );
    });

    const health = await (await fetch(`http://localhost:${port}/health`)).json();
    const apiDbUp = health.database === "connected";

    if (!apiDbUp) {
      console.log("  (skipping database-backed API flows — MongoDB not connected)\n");
    } else {
      const token = await login(port);
      const userEmail = `log.customer.${stamp}@example.com`;
      const regRes = await call(port, "POST", "/user-auth/register", {
        body: {
          name: "EmailLog Customer",
          email: userEmail,
          countryCode: "+91",
          phone: "9823456781",
          password: "TestUserPass99",
          confirmPassword: "TestUserPass99",
          acceptTerms: true,
        },
      });
      assert.strictEqual(regRes.status, 201, JSON.stringify(regRes.body));
      const userToken = regRes.body.token;

      const india = {
        type: "contact",
        market: "Pune",
        country: "India",
        "First name": "Rohan",
        "Last name": `Kulkarni ${stamp}`,
        Email: `rohan.${stamp}@example.com`,
        Mobile: "+91 98765 43210",
        Message: "Interested in a 3 BHK apartment in Baner, Pune.",
        page: "#/contact-us",
        at: new Date().toISOString(),
      };

      const dubai = {
        type: "property",
        market: "Dubai",
        country: "Dubai",
        propertyOrProject: "Palm Jebel Ali (Jebel Ali, Dubai)",
        "Full name": `Sara Al-Maktoum ${stamp}`,
        Email: `sara.${stamp}@example.com`,
        Mobile: "+971 50 1234567",
        Message: "Please share the brochure for the beach villas.",
        at: new Date().toISOString(),
      };

      await test("website enquiry submissions are accepted", async () => {
        const a = await call(port, "POST", "/enquiries", { token: userToken, body: india });
        const b = await call(port, "POST", "/enquiries", { token: userToken, body: dubai });
        assert.strictEqual(a.status, 200, JSON.stringify(a.body));
        assert.strictEqual(b.status, 200, JSON.stringify(b.body));
        assert.strictEqual(a.body.email.subject, "New India Contact Enquiry – Aurelia Website");
        assert.strictEqual(b.body.email.subject, "New Dubai Property Enquiry – Aurelia Website");
      });

      await test("newsletter subscriptions are accepted", async () => {
        const { status, body } = await call(port, "POST", "/subscribe", {
          token: userToken,
          body: {
            email: `subscriber.${stamp}@example.com`,
            market: "Dubai",
            country: "Dubai",
            page: "#/",
          },
        });
        assert.strictEqual(status, 200, JSON.stringify(body));
        assert.strictEqual(body.success, true);
      });

      await test("every email attempt appears in GET /email-logs", async () => {
        const { status, body } = await call(port, "GET", "/email-logs?limit=50", { token });
        assert.strictEqual(status, 200, JSON.stringify(body));
        assert.strictEqual(body.success, true);
        assert.strictEqual(body.database, "connected");
        // 2 enquiries × (notification + confirmation) + 2 subscribe emails = 6
        assert.ok(body.total >= 6, `expected at least 6 logs, got ${body.total}`);
        assert.ok(body.logs.length >= 6);
        assert.ok(body.pages >= 1);

        const recipients = body.logs.map((l) => l.to);
        assert.ok(recipients.includes(`rohan.${stamp}@example.com`));
        assert.ok(recipients.includes(`sara.${stamp}@example.com`));

        // Latest first
        for (let i = 1; i < body.logs.length; i += 1) {
          assert.ok(
            new Date(body.logs[i - 1].createdAt).getTime() >=
              new Date(body.logs[i].createdAt).getTime(),
            "records must be sorted latest first",
          );
        }

        // List payloads never ship the full body.
        assert.strictEqual(body.logs[0].html, undefined);
        assert.strictEqual(body.logs[0].text, undefined);
      });

      await test("statistics reflect the real database", async () => {
        const { status, body } = await call(port, "GET", "/email-logs/stats", { token });
        assert.strictEqual(status, 200, JSON.stringify(body));
        const s = body.stats;
        assert.ok(s.total >= 6, `unfiltered total ${s.total}`);
        assert.strictEqual(
          s.total,
          s.sent + s.delivered + s.pending + s.failed + s.skipped,
          `unfiltered stats do not add up: ${JSON.stringify(s)}`,
        );

        // Scoped to this run only (unique stamp) — dev transport records are
        // captured but never falsely reported as sent or delivered.
        const scoped = await call(
          port,
          "GET",
          `/email-logs/stats?q=${encodeURIComponent(stamp)}`,
          { token },
        );
        assert.strictEqual(scoped.status, 200, JSON.stringify(scoped.body));
        const cs = scoped.body.stats;
        assert.ok(cs.total >= 3, `expected >= 3 stamped logs, got ${cs.total}`);
        assert.strictEqual(
          cs.total,
          cs.sent + cs.delivered + cs.pending + cs.failed + cs.skipped,
          `scoped stats do not add up: ${JSON.stringify(cs)}`,
        );
        assert.strictEqual(cs.pending, cs.total, `scoped: ${JSON.stringify(cs)}`);
        assert.strictEqual(cs.sent, 0, `scoped: ${JSON.stringify(cs)}`);
        assert.strictEqual(cs.delivered, 0, `scoped: ${JSON.stringify(cs)}`);
        assert.strictEqual(cs.failed, 0, `scoped: ${JSON.stringify(cs)}`);
      });

      await test("search matches recipient and subject", async () => {
        const byRecipient = await call(
          port,
          "GET",
          `/email-logs?q=${encodeURIComponent(`rohan.${stamp}`)}&limit=50`,
          { token },
        );
        assert.strictEqual(byRecipient.status, 200);
        assert.ok(byRecipient.body.total >= 1);
        for (const row of byRecipient.body.logs) {
          // Search covers recipient, subject, type, customer email and the
          // referenced property/project — a notification's `to` is the team
          // inbox while its customerEmail still carries the stamp.
          assert.ok(
            row.to.includes(`rohan.${stamp}`) ||
              row.subject.toLowerCase().includes(`rohan.${stamp}`) ||
              String(row.customerEmail || "").includes(`rohan.${stamp}`) ||
              String(row.propertyOrProject || "").includes(`rohan.${stamp}`),
            `unexpected search hit: ${JSON.stringify({
              to: row.to,
              subject: row.subject,
              customerEmail: row.customerEmail,
            })}`,
          );
        }

        const bySubject = await call(
          port,
          "GET",
          `/email-logs?q=${encodeURIComponent("Dubai Property Enquiry")}&limit=50`,
          { token },
        );
        assert.strictEqual(bySubject.status, 200);
        assert.ok(bySubject.body.total >= 1);
        for (const row of bySubject.body.logs) {
          assert.ok(/dubai property enquiry/i.test(row.subject));
        }
      });

      await test("country filter separates India and Dubai records", async () => {
        const indiaRows = await call(port, "GET", "/email-logs?country=India&limit=50", { token });
        const dubaiRows = await call(port, "GET", "/email-logs?country=Dubai&limit=50", { token });
        assert.strictEqual(indiaRows.status, 200);
        assert.strictEqual(dubaiRows.status, 200);
        assert.ok(indiaRows.body.total >= 2);
        assert.ok(dubaiRows.body.total >= 4);
        for (const row of indiaRows.body.logs) assert.strictEqual(row.country, "India");
        for (const row of dubaiRows.body.logs) assert.strictEqual(row.country, "Dubai");
      });

      await test("status filter returns only matching records", async () => {
        const pending = await call(port, "GET", "/email-logs?status=pending&limit=50", { token });
        assert.strictEqual(pending.status, 200);
        for (const row of pending.body.logs) assert.strictEqual(row.status, "pending");

        const failedRows = await call(port, "GET", "/email-logs?status=failed", { token });
        assert.strictEqual(failedRows.status, 200);
        for (const row of failedRows.body.logs) assert.strictEqual(row.status, "failed");
      });

      await test("date range filtering works", async () => {
        const today = new Date().toISOString().slice(0, 10);
        const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000)
          .toISOString()
          .slice(0, 10);

        const inRange = await call(
          port,
          "GET",
          `/email-logs?from=${yesterday}&to=${today}&limit=50`,
          { token },
        );
        assert.strictEqual(inRange.status, 200);
        assert.ok(inRange.body.total >= 6);

        const futureFrom = "2099-01-01";
        const outOfRange = await call(
          port,
          "GET",
          `/email-logs?from=${futureFrom}&to=2099-12-31`,
          { token },
        );
        assert.strictEqual(outOfRange.status, 200);
        assert.strictEqual(outOfRange.body.total, 0);
        assert.strictEqual(outOfRange.body.logs.length, 0);
      });

      await test("pagination walks through the record set", async () => {
        const first = await call(port, "GET", "/email-logs?page=1&limit=2", { token });
        const second = await call(port, "GET", "/email-logs?page=2&limit=2", { token });
        assert.strictEqual(first.status, 200);
        assert.strictEqual(second.status, 200);
        assert.strictEqual(first.body.logs.length, 2);
        assert.strictEqual(first.body.page, 1);
        assert.strictEqual(second.body.page, 2);
        assert.strictEqual(first.body.total, second.body.total);
        assert.notStrictEqual(first.body.logs[0]._id, second.body.logs[0]._id);
      });

      await test("refresh (since) returns only the newest records", async () => {
        const all = await call(port, "GET", "/email-logs?limit=1", { token });
        const newest = all.body.logs[0];
        const since = new Date(newest.createdAt).toISOString();

        const fresh = await call(
          port,
          "GET",
          `/email-logs?since=${encodeURIComponent(since)}&limit=50`,
          { token },
        );
        assert.strictEqual(fresh.status, 200);
        for (const row of fresh.body.logs) {
          assert.ok(new Date(row.createdAt).getTime() >= new Date(since).getTime());
        }
      });

      await test("GET /email-logs/:id returns the full email body", async () => {
        const list = await call(
          port,
          "GET",
          `/email-logs?q=${encodeURIComponent("India Contact Enquiry")}&limit=5`,
          { token },
        );
        assert.strictEqual(list.status, 200, JSON.stringify(list.body));
        assert.ok(list.body.logs.length >= 1, "expected a notification record");
        const id = list.body.logs[0]._id;

        const { status, body } = await call(port, "GET", `/email-logs/${id}`, { token });
        assert.strictEqual(status, 200, JSON.stringify(body));
        assert.strictEqual(body.success, true);
        const log = body.log;
        assert.strictEqual(log._id, id);
        assert.ok(log.to.includes("@"), "recipient must be exposed");
        assert.ok(/contact enquiry/i.test(log.subject));
        assert.strictEqual(log.typeLabel, "Contact Enquiry");
        assert.ok(log.html && log.html.includes("AURELIA"), "html body must be stored");
        assert.ok(log.text && log.text.includes("Customer Name"), "text body must be stored");
        assert.ok(["India", "Dubai"].includes(log.country));
        assert.ok(["pending", "sent", "delivered", "failed", "skipped"].includes(log.status));
        assert.strictEqual(typeof log.from, "string");
        assert.ok(log.from.length > 0, "sender must be exposed");
        const smtpPass = process.env.SMTP_PASS || "";
        if (smtpPass.length >= 6) {
          assert.strictEqual(JSON.stringify(body).includes(smtpPass), false);
        }
      });

      await test("repeated identical submissions do not duplicate email logs", async () => {
        const payload = {
          ...india,
          Email: `repeat.${stamp}@example.com`,
          "Last name": `Duplicate ${stamp}`,
          at: new Date().toISOString(),
        };
        const first = await call(port, "POST", "/enquiries", { token: userToken, body: payload });
        const countBefore = (
          await call(port, "GET", `/email-logs?q=repeat.${stamp}&limit=50`, { token })
        ).body.total;
        const second = await call(port, "POST", "/enquiries", {
          token: userToken,
          body: { ...payload, at: payload.at },
        });

        assert.strictEqual(first.status, 200);
        assert.strictEqual(second.status, 200);
        assert.strictEqual(second.body.duplicate, true);

        const countAfter = (
          await call(port, "GET", `/email-logs?q=repeat.${stamp}&limit=50`, { token })
        ).body.total;
        assert.strictEqual(countAfter, countBefore, "duplicate must not add email logs");
      });
    }
  } finally {
    server.kill();
  }

  if (dbUp) {
    try {
      const EmailLog = require("../src/models/EmailLog");
      const Enquiry = require("../src/models/Enquiry");
      const Subscriber = require("../src/models/Subscriber");
      const User = require("../src/models/User");
      const stampRx = new RegExp(stamp, "i");
      await Enquiry.deleteMany({ email: stampRx });
      await Subscriber.deleteMany({ email: stampRx });
      await EmailLog.deleteMany({
        $or: [
          { to: marker },
          { to: stampRx },
          { customerEmail: stampRx },
          { subject: stampRx },
          { text: stampRx },
          { html: stampRx },
        ],
      });
      await User.deleteMany({ email: { $regex: /^log\.customer\./ } });
      await mongoose.disconnect();
    } catch (e) {
      // best-effort cleanup
    }
  }

  console.log(`\n=== Results: ${passed} passed, ${failed} failed ===\n`);
  process.exit(failed > 0 ? 1 : 0);
}

/** Letters-only token: names are validated as real names (no digits). */
function randomLetters(len) {
  const alphabet = "abcdefghijklmnopqrstuvwxyz";
  let out = "";
  for (let i = 0; i < len; i += 1) {
    out += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return out;
}

async function login(port) {
  const adminEmail =
    (process.env.AURELIA_ADMIN_EMAIL || "").trim() || "admin@aurelia.com";
  const adminPassword = process.env.AURELIA_ADMIN_PASSWORD || "admin123";
  const { status, body } = await call(port, "POST", "/auth/login", {
    body: { email: adminEmail, password: adminPassword },
  });
  if (status !== 200 || !body.token) {
    throw new Error(`admin login failed (${status}): ${body && body.message}`);
  }
  return body.token;
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
