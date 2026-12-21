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

// Tests must NEVER read/save database settings — force the env-based config
// so recipient assertions stay deterministic even when a settings document
// exists in MongoDB.
process.env.AURELIA_SETTINGS_DISABLE = "1";

const assert = require("assert");
const path = require("path");
const { spawn } = require("child_process");

const {
  sendEnquiryEmail,
  buildSubject,
  buildRows,
  buildHtml,
  buildConfirmation,
} = require("../src/services/enquiryEmail");

const {
  validateName,
  validateEmail,
  validatePhone,
  validateMessage,
  validateEnquiry,
} = require("../src/lib/validateEnquiry");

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
      AURELIA_SETTINGS_DISABLE: "1", // env-only routing — never touch settings
      AURELIA_NOTIFICATIONS_DISABLE: "1", // test submissions never create CMS notifications
      ...env,
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  child.stdout.on("data", () => {});
  child.stderr.on("data", (d) => process.stderr.write(`[server:${port}] ${d}`));
  return child;
}

async function waitForServer(port, attempts = 250) {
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

let defaultCustomerToken = "";

async function post(port, pathName, body, token = defaultCustomerToken) {
  const headers = { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`http://localhost:${port}${pathName}`, {
    method: "POST",
    headers,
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

async function registerCustomer(port, email) {
  const res = await fetch(`http://localhost:${port}/user-auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "Enquiry Test Customer",
      email,
      countryCode: "+91",
      phone: "9876543210",
      password: "TestUserPass99",
      confirmPassword: "TestUserPass99",
      acceptTerms: true,
    }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || !json.token) {
    throw new Error(`Customer register failed (${res.status}): ${json.message}`);
  }
  return json.token;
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

  await test("customer confirmation email is built with country + type", () => {
    const confirmation = buildConfirmation({
      type: "contact",
      market: "Pune",
      country: "India",
      customerName: "Rahul Sharma",
      propertyOrProject: "Godrej River Crest (Baner, Pune)",
    });
    assert.ok(confirmation.subject.includes("Thank you"));
    assert.ok(confirmation.html.includes("India"));
    assert.ok(confirmation.html.includes("Contact Enquiry"));
    assert.ok(confirmation.html.includes("Rahul Sharma"));
    assert.ok(confirmation.html.includes("Godrej River Crest"));
    assert.ok(confirmation.text.includes("Contact Enquiry"));
  });

  await test("preferred visit date/time is rendered when provided", () => {
    const { rows } = buildRows({
      type: "schedule-visit",
      market: "Pune",
      country: "India",
      propertyOrProject: "Godrej River Crest (Baner, Pune)",
      fields: {
        "Full name": "Rahul Sharma",
        Email: "rahul@example.com",
        Mobile: "+91 98765 43210",
        "Preferred visit date": "2026-12-10",
        "Preferred visit time": "11:30 AM",
      },
    });
    const html = buildHtml(buildSubject({ type: "schedule-visit", country: "India" }), rows);
    assert.ok(html.includes("Preferred Visit Date / Time"));
    assert.ok(html.includes("2026-12-10 at 11:30 AM"));
    assert.ok(html.includes("Schedule a Visit"));
  });

  // ------------------------------------------------- field validation rules
  await test("name validation accepts real names", () => {
    assert.strictEqual(validateName("Rahul Sharma"), "");
    assert.strictEqual(validateName("Sara Al-Maktoum"), "");
    assert.strictEqual(validateName("  Vikram   Patil  "), "");
  });

  await test("name validation rejects empty, whitespace and dummy names", () => {
    assert.notStrictEqual(validateName(""), "");
    assert.notStrictEqual(validateName("   "), "");
    assert.notStrictEqual(validateName("a"), "");
    assert.notStrictEqual(validateName("test"), "");
    assert.notStrictEqual(validateName("abc"), "");
    assert.notStrictEqual(validateName("asdf"), "");
    assert.notStrictEqual(validateName("12345"), "");
    assert.notStrictEqual(validateName("aaaa"), "");
    assert.notStrictEqual(validateName("Rahul123"), "");
    assert.notStrictEqual(validateName("Test User"), "");
    assert.notStrictEqual(validateName("Dummy Name"), "");
    assert.notStrictEqual(validateName("x".repeat(81)), "");
  });

  await test("email validation accepts real formats and rejects fake ones", () => {
    assert.strictEqual(validateEmail("rahul@example.com"), "");
    assert.strictEqual(validateEmail("  rahul@example.com  "), "");
    assert.notStrictEqual(validateEmail(""), "");
    assert.notStrictEqual(validateEmail("not-an-email"), "");
    assert.notStrictEqual(validateEmail("a@b"), "");
    assert.notStrictEqual(validateEmail("a@b.c"), "");
    assert.notStrictEqual(validateEmail("test@test.com"), "");
    assert.notStrictEqual(validateEmail("fake@gmail.com"), "");
    assert.notStrictEqual(validateEmail("asdf@qwerty.com"), "");
    assert.notStrictEqual(validateEmail("two..dots@example.com"), "");
    assert.notStrictEqual(validateEmail("space in@example.com"), "");
  });

  await test("mobile validation accepts Indian and international numbers", () => {
    assert.strictEqual(validatePhone("+91 98765 43210"), "");
    assert.strictEqual(validatePhone("9822012345"), "");
    assert.strictEqual(validatePhone("+971 50 1234567"), "");
    assert.strictEqual(validatePhone("+971529998888"), "");
    assert.strictEqual(validatePhone("9765432101"), "");
    assert.strictEqual(validatePhone("+1 (415) 555-2671"), "");
    assert.strictEqual(validatePhone("+44 7700 900077"), "");
    assert.strictEqual(validatePhone("+966 50 123 4567"), "");
    assert.strictEqual(validatePhone("+65 9123 4567"), "");
    assert.strictEqual(validatePhone("98765 43210", { countryCode: "+91" }), "");
    assert.strictEqual(validatePhone("50 123 4567", { countryCode: "+971" }), "");
  });

  await test("mobile validation rejects dummy and invalid numbers", () => {
    assert.notStrictEqual(validatePhone(""), "");
    assert.notStrictEqual(validatePhone("0000000000"), "");
    assert.notStrictEqual(validatePhone("9999999999"), "");
    assert.notStrictEqual(validatePhone("1111111111"), "");
    assert.notStrictEqual(validatePhone("1234567890"), "");
    assert.notStrictEqual(validatePhone("+91 9999999999"), "");
    assert.notStrictEqual(validatePhone("+91 0000000000"), "");
    assert.notStrictEqual(validatePhone("+91 1234567890"), "");
    assert.notStrictEqual(validatePhone("+971 50 0000000"), "");
    assert.notStrictEqual(validatePhone("+91 12345"), "");
    assert.notStrictEqual(validatePhone("+971 1234"), "");
    assert.notStrictEqual(validatePhone("+971 5012345"), "");
    assert.notStrictEqual(validatePhone("+966 5012345"), "");
    assert.notStrictEqual(validatePhone("9999999999", { countryCode: "+91" }), "");
    assert.notStrictEqual(validatePhone("abcdefghij"), "");
    assert.notStrictEqual(validatePhone("98765#4321"), "");
    assert.notStrictEqual(validatePhone("12345"), "");
    assert.notStrictEqual(validatePhone("+09123456789"), "");
  });

  await test("message validation enforces length limits", () => {
    assert.strictEqual(validateMessage("Interested in a 3 BHK in Baner."), "");
    assert.notStrictEqual(validateMessage(""), "");
    assert.notStrictEqual(validateMessage("    "), "");
    assert.notStrictEqual(validateMessage("hi"), "");
    assert.notStrictEqual(validateMessage("x".repeat(2001)), "");
  });

  await test("validateEnquiry enforces required fields per form type", () => {
    const base = {
      "First name": "Rahul",
      "Last name": "Sharma",
      Email: "rahul@example.com",
      Mobile: "+91 98765 43210",
      Message: "Interested in 3 BHK in Baner.",
    };

    assert.strictEqual(validateEnquiry({ type: "contact", fields: base }), "");

    const noMobile = { ...base };
    delete noMobile.Mobile;
    assert.ok(/mobile number/i.test(validateEnquiry({ type: "contact", fields: noMobile })));

    const noName = { ...base };
    delete noName["First name"];
    delete noName["Last name"];
    assert.ok(/name/i.test(validateEnquiry({ type: "contact", fields: noName })));

    const noMessage = { ...base };
    delete noMessage.Message;
    assert.ok(/message/i.test(validateEnquiry({ type: "contact", fields: noMessage })));

    assert.notStrictEqual(
      validateEnquiry({ type: "contact", fields: { ...base, Email: "bad" } }),
      "",
    );
  });

  await test("validateEnquiry checks list-property and career specific fields", () => {
    const listFields = {
      "I want to": "Sell my property",
      "I am a": "Property owner",
      "First name": "Suresh",
      "Last name": "Joshi",
      Email: "suresh@example.com",
      Mobile: "9860011223",
      "Property location": "Koregaon Park, Pune",
      "Property type": "Villa",
    };
    assert.strictEqual(
      validateEnquiry({ type: "list-property", fields: listFields }),
      "",
    );

    const missingType = { ...listFields };
    delete missingType["Property type"];
    assert.ok(
      /Property type/i.test(
        validateEnquiry({ type: "list-property", fields: missingType }),
      ),
    );

    const careerFields = {
      "First name": "Neha",
      "Last name": "Kulkarni",
      Email: "neha@example.com",
      Mobile: "9765432101",
      "Role you’re applying for": "Property Consultant",
      "Tell us about yourself": "5 years in real estate sales.",
    };
    assert.strictEqual(
      validateEnquiry({ type: "career", fields: careerFields }),
      "",
    );

    const careerNoRole = { ...careerFields };
    delete careerNoRole["Role you’re applying for"];
    assert.ok(
      /Role/i.test(validateEnquiry({ type: "career", fields: careerNoRole })),
    );
  });

  // ------------------------------------------------------------- API tests
  const server = startServer(5099);
  await waitForServer(5099);
  const testCustomerEmail = `enquiry.tester.${Date.now()}@example.com`;
  defaultCustomerToken = await registerCustomer(5099, testCustomerEmail);

  try {
    await test("unauthenticated POST /enquiries and POST /subscribe are rejected (401)", async () => {
      const e = await post(5099, "/enquiries", PUNE_ENQUIRY, "");
      const s = await post(5099, "/subscribe", { email: "sub@example.com", market: "Pune", country: "India" }, "");
      assert.strictEqual(e.status, 401);
      assert.strictEqual(s.status, 401);
    });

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

    await test("dummy mobile number is rejected (400)", async () => {
      const { status, body } = await post(5099, "/enquiries", {
        ...PUNE_ENQUIRY,
        Mobile: "0000000000",
        at: new Date().toISOString(),
      });
      assert.strictEqual(status, 400);
      assert.strictEqual(body.success, false);
      assert.ok(/real mobile number/i.test(body.message));
    });

    await test("letters in the mobile number are rejected (400)", async () => {
      const { status, body } = await post(5099, "/enquiries", {
        ...PUNE_ENQUIRY,
        Mobile: "call-me-please",
        at: new Date().toISOString(),
      });
      assert.strictEqual(status, 400);
      assert.ok(/digits only/i.test(body.message));
    });

    await test("whitespace-only name is rejected (400)", async () => {
      const { status, body } = await post(5099, "/enquiries", {
        type: "contact",
        market: "Pune",
        country: "India",
        "First name": "   ",
        "Last name": "   ",
        Email: "rahul@example.com",
        Mobile: "+91 98765 43210",
        Message: "Please share details of flats in Baner.",
        at: new Date().toISOString(),
      });
      assert.strictEqual(status, 400);
      assert.ok(/name/i.test(body.message));
    });

    await test("dummy name is rejected (400)", async () => {
      const { status, body } = await post(5099, "/enquiries", {
        type: "contact",
        market: "Pune",
        country: "India",
        "First name": "test",
        "Last name": "user",
        Email: "rahul@example.com",
        Mobile: "+91 98765 43210",
        Message: "Please share details of flats in Baner.",
        at: new Date().toISOString(),
      });
      assert.strictEqual(status, 400);
      assert.ok(/real/i.test(body.message));
    });

    await test("missing required mobile is rejected (400)", async () => {
      const { status, body } = await post(5099, "/enquiries", {
        type: "contact",
        market: "Pune",
        country: "India",
        "First name": "Priya",
        "Last name": "Deshmukh",
        Email: "priya@example.com",
        Message: "Looking for a 2 BHK in Wakad.",
        at: new Date().toISOString(),
      });
      assert.strictEqual(status, 400);
      assert.ok(/mobile number/i.test(body.message));
    });

    await test("missing required message is rejected (400)", async () => {
      const { status, body } = await post(5099, "/enquiries", {
        type: "project",
        market: "Dubai",
        country: "Dubai",
        "Full name": "Omar Hassan",
        Email: "omar@example.com",
        Mobile: "+971 52 999 8888",
        at: new Date().toISOString(),
      });
      assert.strictEqual(status, 400);
      assert.ok(/message/i.test(body.message));
    });

    await test("list-property without a property type is rejected (400)", async () => {
      const { status, body } = await post(5099, "/enquiries", {
        type: "list-property",
        market: "Pune",
        country: "India",
        "I want to": "Sell my property",
        "I am a": "Property owner",
        "First name": "Ravi",
        "Last name": "Kulkarni",
        Email: "ravi@example.com",
        Mobile: "9860011224",
        "Property location": "Baner, Pune",
        at: new Date().toISOString(),
      });
      assert.strictEqual(status, 400);
      assert.ok(/Property type/i.test(body.message));
    });

    await test("identical repeated submission does not send a second email", async () => {
      const payload = {
        type: "contact",
        market: "Pune",
        country: "India",
        "First name": "Duplicate",
        "Last name": "Checker",
        Email: "duplicate.checker@example.com",
        Mobile: "+91 91234 56780",
        Message: "Duplicate submission guard check for the enquiry API.",
        at: new Date().toISOString(),
      };
      const first = await post(5099, "/enquiries", payload);
      const second = await post(5099, "/enquiries", {
        ...payload,
        at: new Date().toISOString(),
      });
      assert.strictEqual(first.status, 200);
      assert.strictEqual(second.status, 200);
      assert.notStrictEqual(first.body.duplicate, true);
      assert.strictEqual(second.body.duplicate, true);
      assert.strictEqual(second.body.email.to, first.body.email.to);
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

  try {
    const mongoose = require("mongoose");
    const connectDB = require("../src/config/db");
    const Enquiry = require("../src/models/Enquiry");
    const Subscriber = require("../src/models/Subscriber");
    const EmailLog = require("../src/models/EmailLog");
    const User = require("../src/models/User");
    await connectDB();
    await Enquiry.deleteMany({ email: /@(example|notifytest)\.com$/i });
    await Subscriber.deleteMany({ email: /@(example|notifytest)\.com$/i });
    await EmailLog.deleteMany({
      $or: [
        { to: /@(example|notifytest)\.com$/i },
        { customerEmail: /@(example|notifytest)\.com$/i },
        { text: /@(example|notifytest)\.com/i },
        { html: /@(example|notifytest)\.com/i },
      ],
    });
    await User.deleteOne({ email: testCustomerEmail });
    await mongoose.disconnect();
  } catch {
    // best-effort cleanup
  }

  console.log(`\n=== Results: ${passed} passed, ${failed} failed ===\n`);
  process.exit(failed > 0 ? 1 : 0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
