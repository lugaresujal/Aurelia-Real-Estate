/**
 * CMS content → email integration tests.
 * Run with: npm test  (node tests/contentEmail.test.js)
 *
 * Verifies the end-to-end requirement: a project/property added through the
 * CMS automatically works with enquiry emails.
 *
 * Unit (in-process, no server):
 *  - formatPrice currency rendering
 *  - buildRows / buildConfirmation enrich with CMS details when a ref exists
 *  - classic layout is unchanged when no ref is resolved (back-compat)
 *  - resolveContentRef never throws and returns null while the DB is down
 *
 * E2E (spawned server + real MongoDB):
 *  - create a Published project + Dubai property through the CMS API
 *  - the new project appears in the public (website) content list
 *  - project enquiry with contentId → email contains Price / Type /
 *    Description / Detail Page URL / Cover Image from the database
 *  - property enquiry (Dubai) → AED price + property detail URL, Dubai routing
 *  - name-based resolution works when contentId is not sent
 *  - enquiries without any reference keep the classic email (no Detail Page)
 *  - Email Logs record customerEmail + propertyOrProject for every attempt
 *  - customer confirmation email carries the same CMS details
 *
 * NOTE: tests always force the dev transport (no real email is ever sent).
 */

require("dotenv").config();

// Tests must NEVER send real email — force the dev transport.
process.env.SMTP_USER = "";
process.env.SMTP_PASS = "";

// Tests must NEVER read/save database settings — keep routing deterministic.
process.env.AURELIA_SETTINGS_DISABLE = "1";

const assert = require("assert");
const path = require("path");
const { spawn } = require("child_process");

const {
  buildRows,
  buildHtml,
  buildSubject,
  buildConfirmation,
} = require("../src/services/enquiryEmail");
const { resolveContentRef, formatPrice } = require("../src/lib/contentRef");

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
      SMTP_USER: "", // dev transport — never send real email from tests
      SMTP_PASS: "",
      AURELIA_SETTINGS_DISABLE: "1",
      AURELIA_NOTIFICATIONS_DISABLE: "1", // test submissions never create CMS notifications
      AURELIA_CUSTOMER_CONFIRMATION: "true", // exercise the confirmation email too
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

/** Fetches the full email body for a list row via the detail endpoint. */
async function logDetail(port, token, row) {
  const { status, body } = await call(port, "GET", `/email-logs/${row._id}`, { token });
  assert.strictEqual(status, 200, JSON.stringify(body));
  assert.ok(body.log && typeof body.log.html === "string", "detail must include html");
  return body.log;
}

/** Finds the newest log matching a search term + scope. */
async function findLog(port, token, q, scope) {
  const { status, body } = await call(port, "GET", `/email-logs?limit=50&q=${encodeURIComponent(q)}`, {
    token,
  });
  assert.strictEqual(status, 200, JSON.stringify(body));
  const row = (body.logs || []).find((l) => l.scope === scope);
  assert.ok(row, `expected a ${scope} log for q="${q}"`);
  return row;
}

async function main() {
  console.log("\n=== Aurelia CMS content → email tests ===\n");

  const PROJECT_ID = "tmp-email-project";
  const PROPERTY_ID = "tmp-email-property";
  const PROJECT_NAME = "Temp Email Project Alpha";
  const PROPERTY_NAME = "Temp Email Villa Alpha";
  const PROJECT_CUSTOMER = "customer.project@example.com";
  const PROPERTY_CUSTOMER = "customer.property@example.com";
  const NAME_CUSTOMER = "customer.name@example.com";
  const PLAIN_CUSTOMER = "customer.contact@example.com";
  const CLIENT = "http://localhost:5173";
  const createdLogIds = new Set();

  // ------------------------------------------------------------- unit tests
  await test("formatPrice renders INR and AED amounts", () => {
    assert.strictEqual(formatPrice(15000000, "INR"), "₹15,000,000");
    assert.strictEqual(formatPrice(4500000, "AED"), "AED 4,500,000");
    assert.strictEqual(formatPrice("", "INR"), "");
    assert.strictEqual(formatPrice(0, "INR"), "");
    assert.strictEqual(formatPrice("not-a-number", "INR"), "");
  });

  await test("buildRows without a contentRef keeps the classic layout", () => {
    const payload = {
      type: "property",
      market: "Dubai",
      country: "Dubai",
      propertyOrProject: "Legacy Villa (Marina, Dubai)",
      fields: {
        "Full name": "Sara Al-Maktoum",
        Email: "sara@example.com",
        Mobile: "+971 50 1234567",
        Message: "Brochure please.",
      },
      at: "2026-12-01T10:30:00.000Z",
    };
    const { rows } = buildRows(payload);
    const html = buildHtml(buildSubject(payload), rows);
    assert.ok(html.includes("Legacy Villa"), "name comes from the submitted string");
    assert.ok(html.includes("Marina, Dubai"), "location comes from the submitted string");
    assert.ok(!html.includes("Detail Page"), "no detail URL without a CMS ref");
    assert.ok(!html.includes("Cover Image"), "no cover image without a CMS ref");
    assert.ok(!html.includes("₹"), "no price without a CMS ref");
  });

  await test("buildRows with a contentRef adds the dynamic CMS details", () => {
    const ref = {
      kind: "project",
      id: "demo-1",
      name: "Aurum Residences",
      location: "Baner, Pune",
      market: "Pune",
      country: "India",
      price: 15000000,
      currency: "INR",
      propertyType: "Residential",
      description: "Luxury homes near the river.",
      image: `${CLIENT}/uploads/cover.jpg`,
      url: `${CLIENT}/#/exclusive-projects/demo-1`,
    };
    const payload = {
      type: "project",
      market: "Pune",
      country: "India",
      propertyOrProject: "Wrong Name (Wrong Loc)",
      fields: { Email: "x@example.com", Message: "Hi" },
      at: "2026-12-01T10:30:00.000Z",
    };
    const { rows } = buildRows(payload, ref);
    const html = buildHtml(buildSubject(payload), rows);
    assert.ok(html.includes("Aurum Residences"), "CMS title wins over the form string");
    assert.ok(html.includes("Baner, Pune"), "CMS location wins over the form string");
    assert.ok(html.includes("₹15,000,000"), "price row");
    assert.ok(html.includes("Residential"), "type row");
    assert.ok(html.includes("Luxury homes near the river."), "description row");
    assert.ok(html.includes(`${CLIENT}/#/exclusive-projects/demo-1`), "detail page row");
    assert.ok(html.includes(`${CLIENT}/uploads/cover.jpg`), "cover image row");
  });

  await test("buildConfirmation with a contentRef includes price + detail page", () => {
    const ref = {
      kind: "property",
      id: "demo-2",
      name: "Marina View Villa",
      location: "Dubai Marina",
      market: "Dubai",
      country: "Dubai",
      price: 4500000,
      currency: "AED",
      propertyType: "Villa",
      description: "",
      image: "",
      url: `${CLIENT}/#/properties/demo-2`,
    };
    const { html } = buildConfirmation({
      type: "property",
      market: "Dubai",
      country: "Dubai",
      customerName: "Sara",
      propertyOrProject: "Ignored String",
      contentRef: ref,
    });
    assert.ok(html.includes("Marina View Villa (Dubai Marina)"), "CMS display name");
    assert.ok(html.includes("AED 4,500,000"), "price row");
    assert.ok(html.includes(`${CLIENT}/#/properties/demo-2`), "detail page row");
    assert.ok(!html.includes("Ignored String"), "form string ignored when ref exists");
  });

  await test("resolveContentRef returns null (never throws) while the DB is down", async () => {
    const ref = await resolveContentRef({
      type: "project",
      contentId: "anything",
      propertyOrProject: "Anything (Somewhere)",
      market: "Pune",
      origin: "http://localhost:5095",
    });
    assert.strictEqual(ref, null);
  });

  // ------------------------------------------------------------------- E2E
  const PORT = 5095;
  const child = startServer(PORT);
  let token = "";

  try {
    await waitForServer(PORT);
    token = await login(PORT);
    const customerEmail = `content.email.tester.${Date.now()}@example.com`;
    const regRes = await call(PORT, "POST", "/user-auth/register", {
      body: {
        name: "ContentEmail Tester",
        email: customerEmail,
        countryCode: "+91",
        phone: "9823456781",
        password: "TestUserPass99",
        confirmPassword: "TestUserPass99",
        acceptTerms: true,
      },
    });
    assert.strictEqual(regRes.status, 201, JSON.stringify(regRes.body));
    const userToken = regRes.body.token;

    // ---------------------------------------------------------- CMS creates
    await test("admin creates a new Published project through the CMS", async () => {
      const r = await call(PORT, "POST", "/content/projects", {
        token,
        body: {
          id: PROJECT_ID,
          name: PROJECT_NAME,
          location: "Baner, Pune",
          market: "Pune",
          city: "Pune",
          startingPrice: 15000000,
          currency: "INR",
          type: "Residential",
          category: "Apartment",
          description: "A test project created for email enrichment.",
          image: "/uploads/temp-cover.jpg",
          status: "Published",
        },
      });
      assert.strictEqual(r.status, 201, JSON.stringify(r.body));
      assert.strictEqual(r.body.row.id, PROJECT_ID);
    });

    await test("admin creates a new Published Dubai property through the CMS", async () => {
      const r = await call(PORT, "POST", "/content/properties", {
        token,
        body: {
          id: PROPERTY_ID,
          title: PROPERTY_NAME,
          area: "Jebel Ali, Dubai",
          market: "Dubai",
          city: "Dubai",
          price: 4500000,
          currency: "AED",
          propertyType: "Villa",
          description: "A Dubai test villa created for email enrichment.",
          image: "/uploads/temp-villa.jpg",
          status: "Published",
        },
      });
      assert.strictEqual(r.status, 201, JSON.stringify(r.body));
      assert.strictEqual(r.body.row.id, PROPERTY_ID);
    });

    await test("the new project is visible in the public (website) list", async () => {
      const r = await call(PORT, "GET", "/content/public/projects");
      assert.strictEqual(r.status, 200);
      const row = (r.body.rows || []).find((x) => x.id === PROJECT_ID);
      assert.ok(row, "newly added project must appear on the website");
      assert.strictEqual(row.name, PROJECT_NAME);
    });

    // ---------------------------------------------------- project enquiry
    await test("project enquiry with contentId is accepted", async () => {
      const r = await call(PORT, "POST", "/enquiries", {
        token: userToken,
        body: {
          type: "project",
          market: "Pune",
          country: "India",
          propertyOrProject: `${PROJECT_NAME} (Baner, Pune)`,
          contentId: PROJECT_ID,
          "First name": "Aarav",
          "Last name": "Mehta",
          Email: PROJECT_CUSTOMER,
          Mobile: "+91 98765 43210",
          Message: "Please send the project brochure.",
        },
      });
      assert.strictEqual(r.status, 200, JSON.stringify(r.body));
      assert.strictEqual(r.body.success, true);
      assert.strictEqual(r.body.email.subject, "New India Project Enquiry – Aurelia Website");
      assert.ok(r.body.email.to, "team recipient expected");
    });

    await test("notification log records customerEmail + propertyOrProject", async () => {
      const row = await findLog(PORT, token, PROJECT_NAME, "notification");
      createdLogIds.add(String(row._id));
      assert.strictEqual(row.customerEmail, PROJECT_CUSTOMER);
      assert.strictEqual(row.propertyOrProject, PROJECT_NAME);
      assert.strictEqual(row.country, "India");
      assert.ok(["pending", "sent"].includes(row.status), `status=${row.status}`);
    });

    await test("project email contains the dynamic CMS details + detail URL", async () => {
      const row = await findLog(PORT, token, PROJECT_NAME, "notification");
      const log = await logDetail(PORT, token, row);
      assert.ok(log.html.includes(PROJECT_NAME), "CMS title");
      assert.ok(log.html.includes("Baner, Pune"), "CMS location");
      assert.ok(log.html.includes("₹15,000,000"), "CMS price");
      assert.ok(log.html.includes("Residential"), "CMS type");
      assert.ok(log.html.includes("A test project created for email enrichment."), "CMS description");
      assert.ok(log.html.includes("Detail Page"), "detail page row present");
      assert.ok(
        log.html.includes(`${CLIENT}/#/exclusive-projects/${PROJECT_ID}`),
        "frontend project URL",
      );
      assert.ok(log.html.includes(`http://localhost:${PORT}/uploads/temp-cover.jpg`), "cover image URL");
    });

    await test("customer confirmation email carries the CMS details too", async () => {
      const row = await findLog(PORT, token, PROJECT_NAME, "confirmation");
      createdLogIds.add(String(row._id));
      assert.strictEqual(row.to, PROJECT_CUSTOMER);
      assert.strictEqual(row.customerEmail, PROJECT_CUSTOMER);
      const log = await logDetail(PORT, token, row);
      assert.ok(log.html.includes("₹15,000,000"), "price in confirmation");
      assert.ok(
        log.html.includes(`${CLIENT}/#/exclusive-projects/${PROJECT_ID}`),
        "detail URL in confirmation",
      );
    });

    // -------------------------------------------------- property enquiry
    await test("Dubai property enquiry with contentId is accepted", async () => {
      const r = await call(PORT, "POST", "/enquiries", {
        token: userToken,
        body: {
          type: "property",
          market: "Dubai",
          country: "Dubai",
          propertyOrProject: `${PROPERTY_NAME} (Jebel Ali, Dubai)`,
          contentId: PROPERTY_ID,
          "Full name": "Sara Al-Maktoum",
          Email: PROPERTY_CUSTOMER,
          Mobile: "+971 50 1234567",
          Message: "Interested in this villa.",
        },
      });
      assert.strictEqual(r.status, 200, JSON.stringify(r.body));
      assert.strictEqual(r.body.success, true);
      assert.strictEqual(r.body.email.subject, "New Dubai Property Enquiry – Aurelia Website");
    });

    await test("property email has AED price, Dubai routing and the property URL", async () => {
      const row = await findLog(PORT, token, PROPERTY_NAME, "notification");
      createdLogIds.add(String(row._id));
      assert.strictEqual(row.country, "Dubai");
      assert.strictEqual(row.customerEmail, PROPERTY_CUSTOMER);
      assert.strictEqual(row.propertyOrProject, PROPERTY_NAME);
      const log = await logDetail(PORT, token, row);
      assert.ok(log.html.includes("AED 4,500,000"), "AED price");
      assert.ok(log.html.includes("Villa"), "property type");
      assert.ok(log.html.includes("A Dubai test villa created for email enrichment."), "description");
      assert.ok(
        log.html.includes(`${CLIENT}/#/properties/${PROPERTY_ID}`),
        "frontend property URL",
      );
    });

    // -------------------------------------------------- name-based lookup
    await test("enquiry without contentId still resolves the CMS record by name", async () => {
      const r = await call(PORT, "POST", "/enquiries", {
        token: userToken,
        body: {
          type: "project",
          market: "Pune",
          country: "India",
          propertyOrProject: `${PROJECT_NAME} (Baner, Pune)`,
          "Full name": "Riya Sharma",
          Email: NAME_CUSTOMER,
          Mobile: "9822012345",
          Message: "Send me the price sheet.",
        },
      });
      assert.strictEqual(r.status, 200, JSON.stringify(r.body));

      const row = await findLog(PORT, token, NAME_CUSTOMER, "notification");
      createdLogIds.add(String(row._id));
      assert.strictEqual(row.propertyOrProject, PROJECT_NAME);
      const log = await logDetail(PORT, token, row);
      assert.ok(log.html.includes("Detail Page"), "detail URL resolved by name");
      assert.ok(log.html.includes(`${CLIENT}/#/exclusive-projects/${PROJECT_ID}`));
      assert.ok(log.html.includes("₹15,000,000"), "price resolved by name");
    });

    // ------------------------------------------------------- back-compat
    await test("enquiry without any reference keeps the classic email", async () => {
      const r = await call(PORT, "POST", "/enquiries", {
        token: userToken,
        body: {
          type: "contact",
          market: "Pune",
          country: "India",
          "First name": "Neha",
          "Last name": "Verma",
          Email: PLAIN_CUSTOMER,
          Mobile: "+91 98600 11224",
          Message: "General question about your services.",
        },
      });
      assert.strictEqual(r.status, 200, JSON.stringify(r.body));
      assert.strictEqual(r.body.email.subject, "New India Contact Enquiry – Aurelia Website");

      const row = await findLog(PORT, token, PLAIN_CUSTOMER, "notification");
      createdLogIds.add(String(row._id));
      const log = await logDetail(PORT, token, row);
      assert.ok(!log.html.includes("Detail Page"), "no detail row without a reference");
      assert.ok(!log.html.includes("₹"), "no price without a reference");
    });

    await test("Email Logs search finds rows by customer email", async () => {
      const r = await call(PORT, "GET", `/email-logs?limit=50&q=${PLAIN_CUSTOMER}`, { token });
      assert.strictEqual(r.status, 200);
      const row = (r.body.logs || []).find((l) => l.scope === "notification");
      assert.ok(row, "search by customerEmail must work");
      assert.strictEqual(row.customerEmail, PLAIN_CUSTOMER);
    });
  } finally {
    // ------------------------------------------------------------- cleanup
    try {
      if (token) {
        for (const logId of createdLogIds) {
          // eslint-disable-next-line no-await-in-loop
          await call(PORT, "DELETE", `/email-logs/${logId}`, { token });
        }
        await call(PORT, "DELETE", `/content/projects/${PROJECT_ID}`, { token });
        await call(PORT, "DELETE", `/content/properties/${PROPERTY_ID}`, { token });
      }
    } catch (e) {
      // best-effort cleanup
    }
    child.kill();
    try {
      const mongoose = require("mongoose");
      const connectDB = require("../src/config/db");
      const User = require("../src/models/User");
      const Enquiry = require("../src/models/Enquiry");
      const EmailLog = require("../src/models/EmailLog");
      const emails = [PROJECT_CUSTOMER, PROPERTY_CUSTOMER, NAME_CUSTOMER, PLAIN_CUSTOMER];
      await connectDB();
      await Enquiry.deleteMany({ email: { $in: emails } });
      await EmailLog.deleteMany({
        $or: [{ customerEmail: { $in: emails } }, { to: { $in: emails } }],
      });
      await User.deleteMany({ email: { $regex: /^content\.email\.tester\./ } });
      await mongoose.disconnect();
    } catch {
      // best-effort cleanup
    }
  }

  console.log(`\n=== Results: ${passed} passed, ${failed} failed ===\n`);
  process.exit(failed > 0 ? 1 : 0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
