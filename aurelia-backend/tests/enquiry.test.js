/**
 * Email integration tests for all Aurelia website forms.
 * Run with: npm test  (node tests/enquiry.test.js)
 *
 * Verifies:
 *  - professional email content for every form type (India + Dubai)
 *  - country-specific recipients (AURELIA_INDIA_ENQUIRY_EMAIL / AURELIA_DUBAI_ENQUIRY_EMAIL)
 *  - recipient independence, legacy fallback and country/tab validation
 *  - backend validation, error responses and rate limiting
 *
 * NOTE: tests always force the dev transport (no real email is ever sent).
 */

require("dotenv").config();

// Tests must NEVER send real email — force the dev transport.
process.env.SMTP_USER = "";
process.env.SMTP_PASS = "";

const assert = require("assert");
const path = require("path");
const { spawn } = require("child_process");

const {
  sendEnquiryEmail,
  buildSubject,
  buildRows,
  buildHtml,
} = require("../src/services/enquiryEmail");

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

/** Re-loads src/config/email.js with temporary env overrides. */
function withEmailConfig(overrides, fn) {
  const configPath = require.resolve("../src/config/email");
  const keys = Object.keys(overrides);
  const saved = {};
  for (const key of keys) saved[key] = process.env[key];

  try {
    for (const key of keys) {
      if (overrides[key] === undefined) delete process.env[key];
      else process.env[key] = overrides[key];
    }
    delete require.cache[configPath];
    return fn(require(configPath));
  } finally {
    for (const key of keys) {
      if (saved[key] === undefined) delete process.env[key];
      else process.env[key] = saved[key];
    }
    delete require.cache[configPath];
    require(configPath); // restore the original config for later tests
  }
}

function startServer(port, env = {}) {
  const child = spawn(process.execPath, [path.join(__dirname, "..", "src", "server.js")], {
    env: {
      ...process.env,
      PORT: String(port),
      ENQUIRY_RATE_LIMIT: "100",
      SMTP_USER: "", // dev transport — never send real email from tests
      SMTP_PASS: "",
      ...env,
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  child.stdout.on("data", () => {});
  child.stderr.on("data", (d) => process.stderr.write(`[server:${port}] ${d}`));
  return child;
}

async function waitForServer(port, attempts = 40) {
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

async function post(port, pathName, body) {
  const res = await fetch(`http://localhost:${port}${pathName}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  let json = null;
  try {
    json = await res.json();
  } catch (e) {
    // ignore
  }
  return { status: res.status, body: json };
}

const INDIA_DEFAULT = "lugaresujal99@gmail.com";

const PUNE_ENQUIRY = {
  type: "contact",
  market: "Pune",
  country: "India",
  "First name": "Rahul",
  "Last name": "Sharma",
  Email: "rahul@example.com",
  Mobile: "+91 98765 43210",
  Message: "Interested in 3 BHK in Baner.",
  page: "#/contact-us",
  at: "2026-12-01T10:30:00.000Z",
};

const DUBAI_ENQUIRY = {
  type: "property",
  market: "Dubai",
  country: "Dubai",
  propertyOrProject: "Palm Jebel Ali (Jebel Ali, Dubai)",
  "Full name": "Sara Al-Maktoum",
  Email: "sara@example.com",
  Mobile: "+971 50 1234567",
  Message: "Requesting brochure for 6 BR Beach Villa.",
  at: "2026-12-01T10:30:00.000Z",
};

async function main() {
  console.log("\n=== Aurelia email integration tests ===\n");

  // ------------------------------------------------------------------ config
  await test("India and Dubai recipients are both configured", () => {
    const config = require("../src/config/email");
    assert.strictEqual(config.indiaEmail, INDIA_DEFAULT);
    assert.strictEqual(config.dubaiEmail, INDIA_DEFAULT);
    assert.notStrictEqual(config.indiaEmail, undefined);
    assert.notStrictEqual(config.dubaiEmail, undefined);
  });

  await test("resolveRecipient routes by country/tab", () => {
    const { resolveRecipient } = require("../src/config/email");
    assert.strictEqual(resolveRecipient({ market: "Pune" }), INDIA_DEFAULT);
    assert.strictEqual(resolveRecipient({ country: "India" }), INDIA_DEFAULT);
    assert.strictEqual(resolveRecipient({ market: "Dubai" }), INDIA_DEFAULT);
    assert.strictEqual(resolveRecipient({ country: "Dubai" }), INDIA_DEFAULT);
    assert.strictEqual(resolveRecipient({}), require("../src/config/email").legacyEmail);
  });

  await test("changing the India variable does not affect the Dubai recipient", () => {
    withEmailConfig(
      {
        AURELIA_INDIA_ENQUIRY_EMAIL: "india-only@example.com",
        AURELIA_DUBAI_ENQUIRY_EMAIL: INDIA_DEFAULT,
        AURELIA_ENQUIRY_EMAIL: undefined,
      },
      (config) => {
        assert.strictEqual(config.indiaEmail, "india-only@example.com");
        assert.strictEqual(config.dubaiEmail, INDIA_DEFAULT);
        assert.strictEqual(
          config.resolveRecipient({ market: "Pune" }),
          "india-only@example.com",
        );
        assert.strictEqual(
          config.resolveRecipient({ market: "Dubai" }),
          INDIA_DEFAULT,
        );
      },
    );
  });

  await test("changing the Dubai variable does not affect the India recipient", () => {
    withEmailConfig(
      {
        AURELIA_INDIA_ENQUIRY_EMAIL: INDIA_DEFAULT,
        AURELIA_DUBAI_ENQUIRY_EMAIL: "dubai-only@example.com",
        AURELIA_ENQUIRY_EMAIL: undefined,
      },
      (config) => {
        assert.strictEqual(config.dubaiEmail, "dubai-only@example.com");
        assert.strictEqual(config.indiaEmail, INDIA_DEFAULT);
        assert.strictEqual(
          config.resolveRecipient({ market: "Dubai" }),
          "dubai-only@example.com",
        );
        assert.strictEqual(
          config.resolveRecipient({ market: "Pune" }),
          INDIA_DEFAULT,
        );
      },
    );
  });

  await test("legacy AURELIA_ENQUIRY_EMAIL is used as a safe fallback", () => {
    withEmailConfig(
      {
        AURELIA_INDIA_ENQUIRY_EMAIL: undefined,
        AURELIA_DUBAI_ENQUIRY_EMAIL: undefined,
        AURELIA_ENQUIRY_EMAIL: "legacy-fallback@example.com",
      },
      (config) => {
        assert.strictEqual(config.indiaEmail, "legacy-fallback@example.com");
        assert.strictEqual(config.dubaiEmail, "legacy-fallback@example.com");
        assert.strictEqual(
          config.resolveRecipient({ market: "Dubai" }),
          "legacy-fallback@example.com",
        );
      },
    );
  });

  await test("default recipient applies when nothing is configured", () => {
    withEmailConfig(
      {
        AURELIA_INDIA_ENQUIRY_EMAIL: undefined,
        AURELIA_DUBAI_ENQUIRY_EMAIL: undefined,
        AURELIA_ENQUIRY_EMAIL: undefined,
      },
      (config) => {
        assert.strictEqual(config.indiaEmail, INDIA_DEFAULT);
        assert.strictEqual(config.dubaiEmail, INDIA_DEFAULT);
      },
    );
  });

  // ------------------------------------------------------- email content
  const dubaiProperty = {
    type: "property",
    market: "Dubai",
    country: "Dubai",
    propertyOrProject: "Palm Jebel Ali (Jebel Ali, Dubai)",
    at: "2026-12-01T10:30:00.000Z",
    page: "#/exclusive-projects/palm-jebel-ali",
    fields: {
      "Full name": "Sara Al-Maktoum",
      Email: "sara@example.com",
      Mobile: "+971 50 1234567",
      Message: "Requesting brochure for 6 BR Beach Villa.",
    },
  };

  await test("Dubai property enquiry subject", () => {
    const subject = buildSubject(dubaiProperty);
    assert.strictEqual(subject, "New Dubai Property Enquiry – Aurelia Website");
  });

  await test("India project enquiry subject", () => {
    const subject = buildSubject({
      type: "project",
      market: "Pune",
      country: "India",
    });
    assert.strictEqual(subject, "New India Project Enquiry – Aurelia Website");
  });

  await test("email body contains all required details", () => {
    const { rows } = buildRows(dubaiProperty);
    const html = buildHtml(buildSubject(dubaiProperty), rows);

    const expected = [
      "Sara Al-Maktoum",
      "sara@example.com",
      "+971 50 1234567",
      "Dubai (UAE)",
      "Palm Jebel Ali",
      "Jebel Ali, Dubai",
      "Property Enquiry",
      "Requesting brochure for 6 BR Beach Villa.",
      "Submission Date &amp; Time",
    ];
    for (const value of expected) {
      assert.ok(html.includes(value), `email HTML missing: ${value}`);
    }
  });

  await test("email HTML escapes user input", () => {
    const html = buildHtml(
      "subject",
      [["Message", '<script>alert("xss")</script>']],
    );
    assert.ok(!html.includes("<script>alert"));
    assert.ok(html.includes("&lt;script&gt;"));
  });

  await test("sendEnquiryEmail resolves with recipient + subject", async () => {
    const result = await sendEnquiryEmail(dubaiProperty);
    assert.strictEqual(result.to, INDIA_DEFAULT);
    assert.strictEqual(result.subject, "New Dubai Property Enquiry – Aurelia Website");
    assert.strictEqual(result.typeLabel, "Property Enquiry");
  });

  // ------------------------------------------------------------- API tests
  const server = startServer(5099);
  await waitForServer(5099);

  try {
    await test("GET /health exposes both country recipients", async () => {
      const res = await fetch("http://localhost:5099/health");
      const json = await res.json();
      assert.strictEqual(res.status, 200);
      assert.strictEqual(json.recipients.india, INDIA_DEFAULT);
      assert.strictEqual(json.recipients.dubai, INDIA_DEFAULT);
    });

    await test("Contact form (India tab) accepted", async () => {
      const { status, body } = await post(5099, "/enquiries", PUNE_ENQUIRY);
      assert.strictEqual(status, 200);
      assert.strictEqual(body.success, true);
      assert.strictEqual(body.email.to, INDIA_DEFAULT);
      assert.strictEqual(body.email.subject, "New India Contact Enquiry – Aurelia Website");
    });

    await test("Property detail enquiry (Dubai tab) accepted", async () => {
      const { status, body } = await post(5099, "/enquiries", {
        ...DUBAI_ENQUIRY,
        propertyOrProject: "Lumena Omniyat (Business Bay, Dubai)",
      });
      assert.strictEqual(status, 200);
      assert.strictEqual(body.success, true);
      assert.strictEqual(body.email.to, INDIA_DEFAULT);
      assert.strictEqual(
        body.email.subject,
        "New Dubai Property Enquiry – Aurelia Website",
      );
    });

    await test("Project detail enquiry (India tab) accepted", async () => {
      const { status, body } = await post(5099, "/enquiries", {
        type: "project",
        market: "Pune",
        country: "India",
        propertyOrProject: "Godrej River Crest (Baner, Pune)",
        "Full name": "Vikram Patil",
        Email: "vikram@example.com",
        Mobile: "9822012345",
        Message: "Send me the floor plans.",
        at: new Date().toISOString(),
      });
      assert.strictEqual(status, 200);
      assert.strictEqual(body.success, true);
      assert.strictEqual(body.email.to, INDIA_DEFAULT);
      assert.strictEqual(body.email.subject, "New India Project Enquiry – Aurelia Website");
    });

    await test("Project detail enquiry (Dubai tab) accepted", async () => {
      const { status, body } = await post(5099, "/enquiries", {
        type: "project",
        market: "Dubai",
        country: "Dubai",
        propertyOrProject: "Damac Lagoons (Dubailand, Dubai)",
        "Full name": "Omar Hassan",
        Email: "omar@example.com",
        Mobile: "+971 52 999 8888",
        Message: "Interested in 4 BR villa.",
        at: new Date().toISOString(),
      });
      assert.strictEqual(status, 200);
      assert.strictEqual(body.success, true);
      assert.strictEqual(body.email.to, INDIA_DEFAULT);
      assert.strictEqual(body.email.subject, "New Dubai Project Enquiry – Aurelia Website");
    });

    await test("List property form (India tab) accepted", async () => {
      const { status, body } = await post(5099, "/enquiries", {
        type: "list-property",
        market: "Pune",
        country: "India",
        "I want to": "Sell my property",
        "I am a": "Property owner",
        "First name": "Suresh",
        "Last name": "Joshi",
        Email: "suresh@example.com",
        Mobile: "9860011223",
        "Property location": "Koregaon Park, Pune",
        "Property type": "Villa",
        "Additional details (optional)": "4 BHK bungalow, 3500 sq ft",
        at: new Date().toISOString(),
      });
      assert.strictEqual(status, 200);
      assert.strictEqual(body.success, true);
      assert.strictEqual(body.email.to, INDIA_DEFAULT);
      assert.strictEqual(
        body.email.subject,
        "New India List Property Submission – Aurelia Website",
      );
    });

    await test("Property management form (Dubai tab) accepted", async () => {
      const { status, body } = await post(5099, "/enquiries", {
        type: "management",
        market: "Dubai",
        country: "Dubai",
        "First name": "Fatima",
        "Last name": "Ali",
        Email: "fatima@example.com",
        Mobile: "+971 50 777 6666",
        Message: "Need tenant management for Marina apartment.",
        at: new Date().toISOString(),
      });
      assert.strictEqual(status, 200);
      assert.strictEqual(body.success, true);
      assert.strictEqual(body.email.to, INDIA_DEFAULT);
      assert.strictEqual(
        body.email.subject,
        "New Dubai Property Management Enquiry – Aurelia Website",
      );
    });

    await test("Career form accepted", async () => {
      const { status, body } = await post(5099, "/enquiries", {
        type: "career",
        market: "Pune",
        country: "India",
        "First name": "Neha",
        "Last name": "Kulkarni",
        Email: "neha@example.com",
        Mobile: "9765432101",
        "Role you’re applying for": "Property Consultant",
        "Tell us about yourself": "5 years in real estate sales.",
        at: new Date().toISOString(),
      });
      assert.strictEqual(status, 200);
      assert.strictEqual(body.success, true);
      assert.strictEqual(body.email.to, INDIA_DEFAULT);
      assert.strictEqual(body.email.subject, "New India Career Application – Aurelia Website");
    });

    await test("Newsletter subscribe (India tab) accepted", async () => {
      const { status, body } = await post(5099, "/subscribe", {
        email: "india.subscriber@example.com",
        market: "Pune",
        country: "India",
        page: "#/",
      });
      assert.strictEqual(status, 200);
      assert.strictEqual(body.success, true);
      assert.strictEqual(body.email.to, INDIA_DEFAULT);
      assert.strictEqual(
        body.email.subject,
        "New India Newsletter Subscription – Aurelia Website",
      );
    });

    await test("Newsletter subscribe (Dubai tab) accepted", async () => {
      const { status, body } = await post(5099, "/subscribe", {
        email: "dubai.subscriber@example.com",
        market: "Dubai",
        country: "Dubai",
        page: "#/",
      });
      assert.strictEqual(status, 200);
      assert.strictEqual(body.success, true);
      assert.strictEqual(body.email.to, INDIA_DEFAULT);
      assert.strictEqual(
        body.email.subject,
        "New Dubai Newsletter Subscription – Aurelia Website",
      );
    });

    await test("invalid enquiry type is rejected (400)", async () => {
      const { status, body } = await post(5099, "/enquiries", {
        type: "hacker",
        Email: "x@example.com",
      });
      assert.strictEqual(status, 400);
      assert.strictEqual(body.success, false);
    });

    await test("invalid country tab is rejected (400)", async () => {
      const { status, body } = await post(5099, "/enquiries", {
        ...PUNE_ENQUIRY,
        market: "USA",
      });
      assert.strictEqual(status, 400);
      assert.strictEqual(body.success, false);
      assert.ok(/country tab/i.test(body.message));
    });

    await test("invalid country is rejected (400)", async () => {
      const { status, body } = await post(5099, "/enquiries", {
        ...PUNE_ENQUIRY,
        country: "Atlantis",
      });
      assert.strictEqual(status, 400);
      assert.strictEqual(body.success, false);
      assert.ok(/invalid country/i.test(body.message));
    });

    await test("mismatched country and tab are rejected (400)", async () => {
      const { status, body } = await post(5099, "/enquiries", {
        ...PUNE_ENQUIRY,
        country: "Dubai", // market is "Pune"
      });
      assert.strictEqual(status, 400);
      assert.strictEqual(body.success, false);
      assert.ok(/do not match/i.test(body.message));
    });

    await test("subscribe with an invalid tab is rejected (400)", async () => {
      const { status, body } = await post(5099, "/subscribe", {
        email: "someone@example.com",
        market: "Goa",
      });
      assert.strictEqual(status, 400);
      assert.strictEqual(body.success, false);
    });

    await test("invalid email is rejected (400)", async () => {
      const { status, body } = await post(5099, "/enquiries", {
        type: "contact",
        "Full name": "Test User",
        Email: "not-an-email",
      });
      assert.strictEqual(status, 400);
      assert.strictEqual(body.success, false);
      assert.ok(/valid email/i.test(body.message));
    });

    await test("empty submission is rejected (400)", async () => {
      const { status, body } = await post(5099, "/enquiries", {
        type: "contact",
      });
      assert.strictEqual(status, 400);
      assert.strictEqual(body.success, false);
    });

    await test("invalid subscribe email is rejected (400)", async () => {
      const { status, body } = await post(5099, "/subscribe", {
        email: "nope",
      });
      assert.strictEqual(status, 400);
      assert.strictEqual(body.success, false);
    });

    await test("invalid JSON is rejected (400)", async () => {
      const res = await fetch("http://localhost:5099/enquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{invalid json",
      });
      assert.strictEqual(res.status, 400);
    });

    await test("unknown route returns 404", async () => {
      const res = await fetch("http://localhost:5099/does-not-exist");
      assert.strictEqual(res.status, 404);
    });
  } finally {
    server.kill();
  }

  // ------------------------------------------- country-specific routing (E2E)
  const routing = startServer(5097, {
    AURELIA_INDIA_ENQUIRY_EMAIL: "india-routing@example.com",
    AURELIA_DUBAI_ENQUIRY_EMAIL: "dubai-routing@example.com",
    AURELIA_ENQUIRY_EMAIL: INDIA_DEFAULT,
  });
  await waitForServer(5097);
  try {
    await test("Pune submissions go to AURELIA_INDIA_ENQUIRY_EMAIL", async () => {
      const { status, body } = await post(5097, "/enquiries", PUNE_ENQUIRY);
      assert.strictEqual(status, 200);
      assert.strictEqual(body.email.to, "india-routing@example.com");
    });

    await test("Dubai submissions go to AURELIA_DUBAI_ENQUIRY_EMAIL", async () => {
      const { status, body } = await post(5097, "/enquiries", DUBAI_ENQUIRY);
      assert.strictEqual(status, 200);
      assert.strictEqual(body.email.to, "dubai-routing@example.com");
    });

    await test("both recipients are independent and configurable", async () => {
      const health = await (await fetch("http://localhost:5097/health")).json();
      assert.strictEqual(health.recipients.india, "india-routing@example.com");
      assert.strictEqual(health.recipients.dubai, "dubai-routing@example.com");
      assert.notStrictEqual(health.recipients.india, health.recipients.dubai);
    });

    await test("newsletter subscriptions follow the same routing", async () => {
      const india = await post(5097, "/subscribe", {
        email: "in@example.com",
        market: "Pune",
        country: "India",
      });
      const dubai = await post(5097, "/subscribe", {
        email: "ae@example.com",
        market: "Dubai",
        country: "Dubai",
      });
      assert.strictEqual(india.body.email.to, "india-routing@example.com");
      assert.strictEqual(dubai.body.email.to, "dubai-routing@example.com");
    });
  } finally {
    routing.kill();
  }

  // ------------------------------------------------------- legacy fallback
  const fallback = startServer(5096, {
    AURELIA_INDIA_ENQUIRY_EMAIL: "",
    AURELIA_DUBAI_ENQUIRY_EMAIL: "",
    AURELIA_ENQUIRY_EMAIL: "legacy-fallback@example.com",
  });
  await waitForServer(5096);
  try {
    await test("missing country vars fall back to AURELIA_ENQUIRY_EMAIL", async () => {
      const india = await post(5096, "/enquiries", PUNE_ENQUIRY);
      const dubai = await post(5096, "/enquiries", DUBAI_ENQUIRY);
      assert.strictEqual(india.status, 200);
      assert.strictEqual(dubai.status, 200);
      assert.strictEqual(india.body.email.to, "legacy-fallback@example.com");
      assert.strictEqual(dubai.body.email.to, "legacy-fallback@example.com");
    });
  } finally {
    fallback.kill();
  }

  // ------------------------------------------------------- rate limiting
  const limited = startServer(5098, { ENQUIRY_RATE_LIMIT: "3" });
  await waitForServer(5098);
  try {
    await test("rate limiting returns 429 after the limit", async () => {
      const statuses = [];
      for (let i = 0; i < 5; i += 1) {
        // eslint-disable-next-line no-await-in-loop
        const { status } = await post(5098, "/enquiries", {
          ...PUNE_ENQUIRY,
          at: new Date().toISOString(),
        });
        statuses.push(status);
      }
      assert.ok(statuses.slice(0, 3).every((s) => s === 200), `got ${statuses}`);
      assert.ok(statuses.slice(3).every((s) => s === 429), `got ${statuses}`);
    });
  } finally {
    limited.kill();
  }

  console.log(`\n=== Results: ${passed} passed, ${failed} failed ===\n`);
  process.exit(failed > 0 ? 1 : 0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
