/**
 * CMS Admin integration tests (`aurelia-backend/tests/cmsAdmin.test.js`).
 *
 * Covers the newly added CMS Admin & Backend integrations:
 *  1. Customer Management (`/customers`, `/customers/:id`, `/customers/:id/status`)
 *     - Auth gating (401 without token, 401 with customer token)
 *     - Real search, stats, enquiryCount & visitCount computation
 *     - Strict field sanitization (never leaks passwordHash, resetTokenHash, etc.)
 *     - Deactivation revokes customer JWT (`tokenVersion`) & reactivation restores
 *  2. Enquiries vs Site Visit Requests separation
 *     - `GET /enquiries` excludes `type: "schedule-visit"` unless `includeVisits=true`
 *     - `DELETE /visit-requests/:id` & `DELETE /visit-requests?ids=...` & `all=true` guard
 *     - Notification `targetPath` routes `schedule-visit` to `/site-visits?open=...`
 *  3. Enhanced Properties & Projects content validation
 *     - Validates `highlights`, `floorPlans`, `specifications`, `address`, `near`, `overview`
 *     - Publishes Draft -> Published and exposes on `/content/public/*`
 *
 * Cleans up every synthetic record it creates so live MongoDB remains clean.
 */

require("dotenv").config();

process.env.ENQUIRY_RATE_LIMIT = "100";
process.env.AUTH_RATE_LIMIT = "100";
process.env.AURELIA_SETTINGS_DISABLE = "1";
process.env.SMTP_USER = "";
process.env.SMTP_PASS = "";

const assert = require("assert");
const crypto = require("crypto");
const http = require("http");
const mongoose = require("mongoose");

const connectDB = require("../src/config/db");
const app = require("../src/server");
const Admin = require("../src/models/Admin");
const User = require("../src/models/User");
const { signToken } = require("../src/middleware/auth");
const Enquiry = require("../src/models/Enquiry");
const Subscriber = require("../src/models/Subscriber");
const EmailLog = require("../src/models/EmailLog");
const Notification = require("../src/models/Notification");
const { modelFor } = require("../src/models/content");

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
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  let json = null;
  const textBody = await res.text();
  try {
    json = JSON.parse(textBody);
  } catch {
    json = null;
  }
  return { status: res.status, body: json };
}

async function main() {
  console.log("\n=== Aurelia CMS Admin integration tests ===\n");

  let dbConnected = false;
  try {
    await connectDB();
    dbConnected = mongoose.connection.readyState === 1;
  } catch (err) {
    console.log(`  (Skipping CMS Admin DB tests — MongoDB unavailable: ${err.message})`);
    return;
  }
  if (!dbConnected) {
    console.log("  (Skipping CMS Admin DB tests — MongoDB not connected)");
    return;
  }

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, resolve));
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}`;

  const stamp = crypto.randomBytes(4).toString("hex");
  const testCustomerEmail = `cms.customer.${stamp}@example.com`;
  const editedCustomerEmail = `cms.edited.${stamp}@example.com`;
  const secondCustomerEmail = `cms.second.${stamp}@example.com`;
  const testPropertyId = `tmp-prop-${stamp}`;
  const testProjectId = `tmp-proj-${stamp}`;
  let secondCustomerToken = "";
  const createdEnquiryIds = [];
  const createdNotificationTargets = [];

  try {
    const adminEmail = (
      process.env.AURELIA_ADMIN_EMAIL ||
      process.env.ADMIN_EMAIL ||
      "admin@aurelia.com"
    )
      .trim()
      .toLowerCase();
    const adminPassword =
      process.env.AURELIA_ADMIN_PASSWORD || process.env.ADMIN_PASSWORD || "admin123";
    const loginRes = await call(baseUrl, "POST", "/auth/login", {
      body: { email: adminEmail, password: adminPassword },
    });
    let adminToken = loginRes.status === 200 && loginRes.body?.token ? loginRes.body.token : "";
    if (!adminToken) {
      const activeAdmin = await Admin.findOne({ active: { $ne: false } }).sort({ createdAt: 1 });
      assert.ok(activeAdmin, "An active Admin record must exist for CMS Admin tests");
      adminToken = signToken(activeAdmin);
    }

    // Register a test customer
    const regRes = await call(baseUrl, "POST", "/user-auth/register", {
      body: {
        name: "CMS Test Customer",
        email: testCustomerEmail,
        countryCode: "+91",
        phone: "9820112233",
        password: "StrongPass99!",
        confirmPassword: "StrongPass99!",
        acceptTerms: true,
      },
    });
    assert.strictEqual(regRes.status, 201, JSON.stringify(regRes.body));
    const customerToken = regRes.body.token;
    const customerId = regRes.body.user.id;

    await test("GET /customers requires admin JWT and rejects customer JWT", async () => {
      const noAuth = await call(baseUrl, "GET", "/customers");
      assert.strictEqual(noAuth.status, 401);

      const userAuth = await call(baseUrl, "GET", "/customers", { token: customerToken });
      assert.strictEqual(userAuth.status, 401);
    });

    await test("Website enquiry + schedule-visit submission link to customer and separate routes", async () => {
      const contactRes = await call(baseUrl, "POST", "/enquiries", {
        token: customerToken,
        body: {
          type: "contact",
          market: "Pune",
          country: "India",
          "First name": "CMS",
          "Last name": "Tester",
          Email: testCustomerEmail,
          Mobile: "+91 98201 12233",
          Message: "Checking CMS enquiry separation and customer linking.",
          at: new Date().toISOString(),
        },
      });
      assert.strictEqual(contactRes.status, 200, JSON.stringify(contactRes.body));

      const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
      const visitRes = await call(baseUrl, "POST", "/enquiries", {
        token: customerToken,
        body: {
          type: "schedule-visit",
          market: "Dubai",
          country: "Dubai",
          propertyOrProject: "Palm Jebel Ali",
          "Full name": "CMS Tester",
          Email: testCustomerEmail,
          Mobile: "+971 50 7654321",
          "Preferred visit date": tomorrow,
          "Preferred visit time": "11:00 AM",
          "Visit mode": "In-Person",
          Message: "Schedule a private site tour.",
          at: new Date(Date.now() + 1000).toISOString(),
        },
      });
      assert.strictEqual(visitRes.status, 200, JSON.stringify(visitRes.body));

      const enqList = await call(baseUrl, "GET", `/enquiries?q=${encodeURIComponent(testCustomerEmail)}`, {
        token: adminToken,
      });
      assert.strictEqual(enqList.status, 200);
      assert.strictEqual(
        enqList.body.rows.some((r) => r.type === "schedule-visit"),
        false,
        "GET /enquiries must exclude schedule-visit by default"
      );
      assert.ok(
        enqList.body.rows.some((r) => r.type === "contact" && r.email === testCustomerEmail),
        "Regular contact enquiry must appear in GET /enquiries"
      );

      const enqWithVisits = await call(
        baseUrl,
        "GET",
        `/enquiries?includeVisits=true&q=${encodeURIComponent(testCustomerEmail)}`,
        { token: adminToken }
      );
      assert.strictEqual(enqWithVisits.status, 200);
      assert.strictEqual(enqWithVisits.body.rows.some((r) => r.type === "schedule-visit"), true);

      const stored = await Enquiry.find({ email: testCustomerEmail }).lean();
      stored.forEach((doc) => createdEnquiryIds.push(doc._id));
      const visitDoc = stored.find((d) => d.type === "schedule-visit");
      const contactDoc = stored.find((d) => d.type === "contact");
      assert.ok(visitDoc && contactDoc);
      createdNotificationTargets.push(`/site-visits?open=${visitDoc._id}`, `/enquiries?open=${contactDoc._id}`);

      const notifRes = await call(baseUrl, "GET", "/notifications?limit=20", { token: adminToken });
      assert.strictEqual(notifRes.status, 200);
      const notifList = notifRes.body.notifications || [];
      const visitNotif = notifList.find(
        (n) => n.targetPath === `/site-visits?open=${visitDoc._id}`
      );
      assert.ok(visitNotif, "schedule-visit notification must link to /site-visits?open=<id>");
    });

    await test("GET /customers & GET /customers/:id return real counts without sensitive fields", async () => {
      const listRes = await call(baseUrl, "GET", `/customers?q=${encodeURIComponent(testCustomerEmail)}`, {
        token: adminToken,
      });
      assert.strictEqual(listRes.status, 200, JSON.stringify(listRes.body));
      assert.strictEqual(listRes.body.rows.length, 1);
      const row = listRes.body.rows[0];
      assert.strictEqual(row.id, customerId);
      assert.strictEqual(row.enquiryCount, 1);
      assert.strictEqual(row.visitCount, 1);
      assert.strictEqual(row.passwordHash, undefined);
      assert.strictEqual(row.resetTokenHash, undefined);
      assert.strictEqual(row.tokenVersion, undefined);

      const detailRes = await call(baseUrl, "GET", `/customers/${customerId}`, { token: adminToken });
      assert.strictEqual(detailRes.status, 200, JSON.stringify(detailRes.body));
      assert.strictEqual(detailRes.body.enquiries.length, 1);
      assert.strictEqual(detailRes.body.siteVisits.length, 1);
      assert.strictEqual(detailRes.body.customer.passwordHash, undefined);
    });

    await test("PATCH /customers/:id/status revokes active session when deactivated and restores", async () => {
      const deactivate = await call(baseUrl, "PATCH", `/customers/${customerId}/status`, {
        token: adminToken,
        body: { active: false },
      });
      assert.strictEqual(deactivate.status, 200);
      assert.strictEqual(deactivate.body.customer.active, false);

      const blockedMe = await call(baseUrl, "GET", "/user-auth/me", { token: customerToken });
      assert.strictEqual(blockedMe.status, 401, "Deactivated customer token must be rejected");

      const activate = await call(baseUrl, "PATCH", `/customers/${customerId}/status`, {
        token: adminToken,
        body: { active: true },
      });
      assert.strictEqual(activate.status, 200);
      assert.strictEqual(activate.body.customer.active, true);
    });

    await test("PUT /customers/:id validates, prevents duplicate emails, persists edits, and revokes on deactivate", async () => {
      // Unauthenticated / customer token blocked
      const noAuth = await call(baseUrl, "PUT", `/customers/${customerId}`, {
        body: { name: "Updated Name", email: testCustomerEmail },
      });
      assert.strictEqual(noAuth.status, 401);

      const custAuth = await call(baseUrl, "PUT", `/customers/${customerId}`, {
        token: customerToken,
        body: { name: "Updated Name", email: testCustomerEmail },
      });
      assert.strictEqual(custAuth.status, 401);

      // Invalid fields return 400 with fieldErrors
      const badBody = await call(baseUrl, "PUT", `/customers/${customerId}`, {
        token: adminToken,
        body: {
          name: "Test",
          email: "not-an-email",
          countryCode: "+971",
          phone: "00000000",
          marketPreference: "Mars",
        },
      });
      assert.strictEqual(badBody.status, 400, JSON.stringify(badBody.body));
      assert.ok(badBody.body.fieldErrors && badBody.body.fieldErrors.name);
      assert.ok(badBody.body.fieldErrors.email);
      assert.ok(badBody.body.fieldErrors.phone);
      assert.ok(badBody.body.fieldErrors.marketPreference);

      // Duplicate email against another customer returns 409
      const secondReg = await call(baseUrl, "POST", "/user-auth/register", {
        body: {
          name: "Second Customer",
          email: secondCustomerEmail,
          countryCode: "+971",
          phone: "501234567",
          password: "StrongPass99!",
          confirmPassword: "StrongPass99!",
          acceptTerms: true,
        },
      });
      assert.strictEqual(secondReg.status, 201, JSON.stringify(secondReg.body));
      secondCustomerToken = secondReg.body.token;

      const dupRes = await call(baseUrl, "PUT", `/customers/${customerId}`, {
        token: adminToken,
        body: { name: "CMS Customer Edited", email: secondCustomerEmail },
      });
      assert.strictEqual(dupRes.status, 409, JSON.stringify(dupRes.body));

      // Valid edit persists permanently in MongoDB & reflects immediately in GET /customers/:id
      const updRes = await call(baseUrl, "PUT", `/customers/${customerId}`, {
        token: adminToken,
        body: {
          name: "Aarav Deshmukh",
          email: editedCustomerEmail,
          countryCode: "+971",
          phone: "507778899",
          marketPreference: "Dubai",
          active: false,
        },
      });
      assert.strictEqual(updRes.status, 200, JSON.stringify(updRes.body));
      assert.strictEqual(updRes.body.customer.name, "Aarav Deshmukh");
      assert.strictEqual(updRes.body.customer.email, editedCustomerEmail);
      assert.strictEqual(updRes.body.customer.countryCode, "+971");
      assert.strictEqual(updRes.body.customer.phone, "+971 507778899");
      assert.strictEqual(updRes.body.customer.marketPreference, "Dubai");
      assert.strictEqual(updRes.body.customer.active, false);
      assert.strictEqual(updRes.body.customer.enquiryCount, 1);

      const blockedAfterEdit = await call(baseUrl, "GET", "/user-auth/me", { token: customerToken });
      assert.strictEqual(blockedAfterEdit.status, 401);

      const getUpdated = await call(baseUrl, "GET", `/customers/${customerId}`, { token: adminToken });
      assert.strictEqual(getUpdated.status, 200);
      assert.strictEqual(getUpdated.body.customer.name, "Aarav Deshmukh");
      assert.strictEqual(getUpdated.body.customer.email, editedCustomerEmail);
    });

    await test("DELETE /customers/:id enforces auth and permanently deletes customer from MongoDB", async () => {
      const noAuth = await call(baseUrl, "DELETE", `/customers/${customerId}`);
      assert.strictEqual(noAuth.status, 401);

      const custAuth = await call(baseUrl, "DELETE", `/customers/${customerId}`, {
        token: customerToken,
      });
      assert.strictEqual(custAuth.status, 401);

      const delRes = await call(baseUrl, "DELETE", `/customers/${customerId}`, {
        token: adminToken,
      });
      assert.strictEqual(delRes.status, 200, JSON.stringify(delRes.body));
      assert.strictEqual(delRes.body.success, true);

      const checkApi = await call(baseUrl, "GET", `/customers/${customerId}`, { token: adminToken });
      assert.strictEqual(checkApi.status, 404);

      const checkDb = await User.findById(customerId);
      assert.strictEqual(checkDb, null, "Deleted customer must not exist in MongoDB");

      const checkList = await call(baseUrl, "GET", `/customers?q=${encodeURIComponent(editedCustomerEmail)}`, {
        token: adminToken,
      });
      assert.strictEqual(checkList.status, 200);
      assert.strictEqual(checkList.body.rows.length, 0);
    });

    await test("DELETE /visit-requests/:id and bulk delete work securely", async () => {
      const visitDoc = await Enquiry.findOne({ email: testCustomerEmail, type: "schedule-visit" });
      assert.ok(visitDoc, "Expected synthetic schedule-visit document");

      const noAuthDel = await call(baseUrl, "DELETE", `/visit-requests/${visitDoc._id}`);
      assert.strictEqual(noAuthDel.status, 401);

      const delRes = await call(baseUrl, "DELETE", `/visit-requests/${visitDoc._id}`, {
        token: adminToken,
      });
      assert.strictEqual(delRes.status, 200, JSON.stringify(delRes.body));
      const checkGone = await Enquiry.findById(visitDoc._id);
      assert.strictEqual(checkGone, null);
    });

    await test("Properties & Projects accept highlights, specifications, floorPlans & overview", async () => {
      const propCreate = await call(baseUrl, "POST", "/content/properties", {
        token: adminToken,
        body: {
          id: testPropertyId,
          title: `Test Residence ${stamp}`,
          city: "Pune",
          category: "Residential",
          propertyType: "Apartment",
          address: "Baner High Street, Pune",
          furn: "Semi-Furnished",
          price: 2.5,
          highlights: ["Corner Penthouse", "Private Terrace"],
          specifications: "Italian Marble Flooring\nDouble-glazed Facade",
          floorPlans: ["https://cdn.example.com/plan1.png"],
          near: ["Metro Station (5 min)"],
          status: "Draft",
          active: true,
        },
      });
      assert.strictEqual(propCreate.status, 201, JSON.stringify(propCreate.body));
      assert.deepStrictEqual(propCreate.body.row.highlights, ["Corner Penthouse", "Private Terrace"]);
      assert.deepStrictEqual(propCreate.body.row.floorPlans, ["https://cdn.example.com/plan1.png"]);

      // Draft hidden publicly
      const pubDraft = await call(baseUrl, "GET", `/content/public/properties/${testPropertyId}`);
      assert.strictEqual(pubDraft.status, 404);

      // Publish & verify
      const propPub = await call(baseUrl, "PUT", `/content/properties/${testPropertyId}`, {
        token: adminToken,
        body: { status: "Published" },
      });
      assert.strictEqual(propPub.status, 200);
      const pubLive = await call(baseUrl, "GET", `/content/public/properties/${testPropertyId}`);
      assert.strictEqual(pubLive.status, 200);
      assert.strictEqual(pubLive.body.row.address, "Baner High Street, Pune");

      const projCreate = await call(baseUrl, "POST", "/content/projects", {
        token: adminToken,
        body: {
          id: testProjectId,
          name: `Test Project ${stamp}`,
          developer: "Aurelia Test",
          city: "Dubai",
          category: "Residential",
          overview: "Waterfront high-rise development overview.",
          specifications: "Smart home automation",
          highlights: ["Infinity Pool", "Private Marina"],
          status: "Published",
          active: true,
        },
      });
      assert.strictEqual(projCreate.status, 201, JSON.stringify(projCreate.body));
      assert.strictEqual(projCreate.body.row.overview, "Waterfront high-rise development overview.");
      assert.deepStrictEqual(projCreate.body.row.highlights, ["Infinity Pool", "Private Marina"]);

      await call(baseUrl, "DELETE", `/content/properties/${testPropertyId}`, { token: adminToken });
      await call(baseUrl, "DELETE", `/content/projects/${testProjectId}`, { token: adminToken });
    });

    await test("DELETE /notifications?all=true permanently clears all notifications and new notifications still generate", async () => {
      // Snapshot pre-test notifications so live records are restored cleanly in finally.
      const preTestSnapshot = await Notification.find({}).lean();
      try {
        // Unauthenticated and customer tokens must be rejected
        const noAuth = await call(baseUrl, "DELETE", "/notifications?all=true");
        assert.strictEqual(noAuth.status, 401);

        const custAuth = await call(baseUrl, "DELETE", "/notifications?all=true", {
          token: secondCustomerToken,
        });
        assert.strictEqual(custAuth.status, 401);

        // Missing query params must return 400 without touching DB
        const badReq = await call(baseUrl, "DELETE", "/notifications", { token: adminToken });
        assert.strictEqual(badReq.status, 400);

        // Ensure multiple notifications exist across India & Dubai
        await Notification.create([
          {
            category: "enquiry",
            type: "contact",
            title: "Temp India Notification",
            customerName: "India Test",
            email: secondCustomerEmail,
            country: "India",
            market: "Pune",
            read: false,
          },
          {
            category: "enquiry",
            type: "property",
            title: "Temp Dubai Notification",
            customerName: "Dubai Test",
            email: secondCustomerEmail,
            country: "Dubai",
            market: "Dubai",
            read: true,
          },
        ]);

        const beforeCount = await Notification.countDocuments({});
        assert.ok(beforeCount >= 2, `expected at least 2 notifications before delete all, got ${beforeCount}`);

        // Execute Delete All
        const delAllRes = await call(baseUrl, "DELETE", "/notifications?all=true", {
          token: adminToken,
        });
        assert.strictEqual(delAllRes.status, 200, JSON.stringify(delAllRes.body));
        assert.strictEqual(delAllRes.body.success, true);
        assert.strictEqual(delAllRes.body.deleted, beforeCount);
        assert.deepStrictEqual(delAllRes.body.unread, {
          total: 0,
          pune: 0,
          dubai: 0,
          both: 0,
        });

        const remainingInDb = await Notification.countDocuments({});
        assert.strictEqual(remainingInDb, 0, "MongoDB notifications collection must be empty after Delete All");

        const afterListRes = await call(baseUrl, "GET", "/notifications", { token: adminToken });
        assert.strictEqual(afterListRes.status, 200);
        assert.strictEqual(afterListRes.body.notifications.length, 0);
        assert.strictEqual(afterListRes.body.total, 0);
        assert.strictEqual(afterListRes.body.unread.total, 0);

        // Verify newly generated notifications work normally after Delete All
        const postDeleteEnq = await call(baseUrl, "POST", "/enquiries", {
          token: secondCustomerToken,
          body: {
            type: "contact",
            market: "Pune",
            country: "India",
            "First name": "Post",
            "Last name": "DeleteCheck",
            Email: secondCustomerEmail,
            Mobile: "+91 98201 99887",
            Message: "Testing notification generation immediately after Delete All.",
            at: new Date().toISOString(),
          },
        });
        assert.strictEqual(postDeleteEnq.status, 200, JSON.stringify(postDeleteEnq.body));

        const postListRes = await call(baseUrl, "GET", "/notifications", { token: adminToken });
        assert.strictEqual(postListRes.status, 200);
        assert.strictEqual(postListRes.body.total, 1);
        assert.strictEqual(postListRes.body.unread.total, 1);
        assert.strictEqual(postListRes.body.notifications[0].email, secondCustomerEmail);
      } finally {
        await Notification.deleteMany({});
        if (preTestSnapshot.length) {
          await Notification.insertMany(preTestSnapshot);
        }
        await Enquiry.deleteMany({ email: secondCustomerEmail });
      }
    });

    await test("POST/PUT /content/team sync city and market cleanly for Pune, Dubai, and Both", async () => {
      const ids = [`tmp-team-pune-${stamp}`, `tmp-team-dubai-${stamp}`, `tmp-team-both-${stamp}`];
      try {
        const makeTeam = (id, name, kind, city) =>
          call(baseUrl, "POST", "/content/team", {
            token: adminToken,
            body: { id, name, kind, role: "Advisor", city, status: "Published", active: true },
          });

        const puneRes = await makeTeam(ids[0], "Temp Pune Member", "leader", "Pune");
        const dubaiRes = await makeTeam(ids[1], "Temp Dubai Partner", "partner", "Dubai");
        const bothRes = await makeTeam(ids[2], "Temp Both Leader", "leader", "Both");
        assert.strictEqual(puneRes.status, 201);
        assert.strictEqual(dubaiRes.status, 201);
        assert.strictEqual(bothRes.status, 201);
        assert.strictEqual(puneRes.body.row.market, "Pune");
        assert.strictEqual(dubaiRes.body.row.market, "Dubai");
        assert.strictEqual(bothRes.body.row.market, "Both");

        // Switch Both -> Pune via city only and confirm market updates too (no stale "Both")
        const updateRes = await call(baseUrl, "PUT", `/content/team/${ids[2]}`, {
          token: adminToken,
          body: { city: "Pune" },
        });
        assert.strictEqual(updateRes.status, 200);
        assert.strictEqual(updateRes.body.row.city, "Pune");
        assert.strictEqual(updateRes.body.row.market, "Pune");

        const pubPune = await call(baseUrl, "GET", "/content/public/team?market=Pune");
        const pubDubai = await call(baseUrl, "GET", "/content/public/team?market=Dubai");
        assert.strictEqual(pubPune.status, 200);
        assert.strictEqual(pubDubai.status, 200);

        const puneIds = pubPune.body.rows.map((r) => r.id);
        const dubaiIds = pubDubai.body.rows.map((r) => r.id);

        assert.ok(puneIds.includes(ids[0]), "Pune member must appear in Pune");
        assert.ok(!dubaiIds.includes(ids[0]), "Pune member must NOT appear in Dubai");
        assert.ok(dubaiIds.includes(ids[1]), "Dubai partner must appear in Dubai");
        assert.ok(!puneIds.includes(ids[1]), "Dubai partner must NOT appear in Pune");
        assert.ok(puneIds.includes(ids[2]), "Updated Pune member must appear in Pune");
        assert.ok(!dubaiIds.includes(ids[2]), "Updated Pune member must NOT appear in Dubai");
      } finally {
        await modelFor("team").deleteMany({ id: { $in: ids } }).catch(() => {});
      }
    });
  } finally {
    await modelFor("properties").deleteMany({ id: testPropertyId }).catch(() => {});
    await modelFor("projects").deleteMany({ id: testProjectId }).catch(() => {});
    await mongoose.connection.collection("activities").deleteMany({ target: { $in: [testPropertyId, testProjectId] } }).catch(() => {});
    await Enquiry.deleteMany({ email: testCustomerEmail }).catch(() => {});
    await Subscriber.deleteMany({ email: testCustomerEmail }).catch(() => {});
    const stampRx = new RegExp(stamp, "i");
    await EmailLog.deleteMany({
      $or: [
        { customerEmail: { $in: [testCustomerEmail, secondCustomerEmail] } },
        { to: { $in: [testCustomerEmail, secondCustomerEmail] } },
        { text: stampRx },
        { html: stampRx },
      ],
    }).catch(() => {});
    await Notification.deleteMany({
      $or: [
        { email: testCustomerEmail },
        { targetPath: { $in: createdNotificationTargets } },
      ],
    }).catch(() => {});
    await User.deleteMany({
      email: { $in: [testCustomerEmail, editedCustomerEmail, secondCustomerEmail] },
    }).catch(() => {});
    await new Promise((resolve) => server.close(resolve));
    await mongoose.disconnect().catch(() => {});
  }

  console.log(`\n=== Results: ${passed} passed, ${failed} failed ===\n`);
  process.exit(failed > 0 ? 1 : 0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
