/**
 * CMS content API tests — run with: npm test
 *
 * Covers:
 *  - auth-gated content CRUD (401 without a token)
 *  - public published-only listing
 *  - natural id handling + uniqueness
 *  - uploads auth gating
 *  - activities feed
 *  - enquiries/subscribers CMS reads require auth
 *
 * Created rows are cleaned up so the shared database stays untouched.
 */

require("dotenv").config();

const assert = require("assert");
const path = require("path");
const { spawn } = require("child_process");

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
  console.log("\n=== Aurelia CMS content tests ===\n");

  const PORT = 5111;
  const child = startServer(PORT);
  let token = "";

  try {
    await waitForServer(PORT);

    // ---------------------------------------------------------------- auth
    await test("login returns a JWT for the bootstrap admin", async () => {
      const email = (process.env.ADMIN_EMAIL || "admin@aurelia.com").trim().toLowerCase();
      const password = process.env.ADMIN_PASSWORD || "admin123";
      const r = await call(PORT, "POST", "/auth/login", { body: { email, password } });
      assert.strictEqual(r.status, 200, JSON.stringify(r.body));
      assert.ok(r.body.token, "token expected");
      token = r.body.token;
    });

    // ------------------------------------------------------------- gating
    await test("GET /content/projects requires a session", async () => {
      const r = await call(PORT, "GET", "/content/projects");
      assert.strictEqual(r.status, 401);
    });

    await test("GET /content/public/projects works without a session", async () => {
      const r = await call(PORT, "GET", "/content/public/projects");
      assert.strictEqual(r.status, 200);
      assert.ok(Array.isArray(r.body.rows));
    });

    await test("unknown content type returns 404", async () => {
      const r = await call(PORT, "GET", "/content/nope", { token });
      assert.strictEqual(r.status, 404);
    });

    // -------------------------------------------------------------- CRUD
    const created = [];

    await test("POST /content/testimonials creates a row with a natural id", async () => {
      const r = await call(PORT, "POST", "/content/testimonials", {
        token,
        body: {
          id: "tmp-cms-test",
          name: "CMS Test",
          role: "Tester",
          quote: "Temporary row created by the test suite.",
          rating: 5,
          market: "Pune",
          status: "Draft",
        },
      });
      assert.strictEqual(r.status, 201, JSON.stringify(r.body));
      assert.strictEqual(r.body.row.id, "tmp-cms-test");
      assert.strictEqual(r.body.row.status, "Draft");
      created.push("tmp-cms-test");
    });

    await test("duplicate id is rejected with 409", async () => {
      const r = await call(PORT, "POST", "/content/testimonials", {
        token,
        body: { id: "tmp-cms-test", name: "Dupe" },
      });
      assert.strictEqual(r.status, 409);
    });

    await test("draft rows are excluded from the public list", async () => {
      const r = await call(PORT, "GET", "/content/public/testimonials", { token });
      assert.strictEqual(r.status, 200);
      assert.ok(!r.body.rows.some((row) => row.id === "tmp-cms-test"));
    });

    await test("PUT /content/testimonials/:id publishes the row", async () => {
      const r = await call(PORT, "PUT", "/content/testimonials/tmp-cms-test", {
        token,
        body: { status: "Published", role: "Updated Tester" },
      });
      assert.strictEqual(r.status, 200, JSON.stringify(r.body));
      assert.strictEqual(r.body.row.status, "Published");
      assert.strictEqual(r.body.row.role, "Updated Tester");
    });

    await test("published rows appear in the public list", async () => {
      const r = await call(PORT, "GET", "/content/public/testimonials", { token });
      assert.strictEqual(r.status, 200);
      const row = r.body.rows.find((x) => x.id === "tmp-cms-test");
      assert.ok(row, "published row should be publicly visible");
      assert.strictEqual(row.name, "CMS Test");
    });

    await test("active:false rows are excluded from the public list", async () => {
      await call(PORT, "PUT", "/content/testimonials/tmp-cms-test", {
        token,
        body: { active: false },
      });
      const r = await call(PORT, "GET", "/content/public/testimonials", { token });
      assert.ok(!r.body.rows.some((x) => x.id === "tmp-cms-test"));
      await call(PORT, "PUT", "/content/testimonials/tmp-cms-test", {
        token,
        body: { active: true, status: "Draft" },
      });
    });

    await test("server generates an id when none is supplied", async () => {
      const r = await call(PORT, "POST", "/content/testimonials", {
        token,
        body: { name: "Auto ID Row", quote: "x", market: "Dubai" },
      });
      assert.strictEqual(r.status, 201, JSON.stringify(r.body));
      assert.ok(r.body.row.id && r.body.row.id.length > 0);
      created.push(r.body.row.id);
    });

    await test("DELETE /content/testimonials/:id removes the row", async () => {
      const r = await call(PORT, "DELETE", `/content/testimonials/${created[0]}`, { token });
      assert.strictEqual(r.status, 200);
      const list = await call(PORT, "GET", "/content/testimonials", { token });
      assert.ok(!list.body.rows.some((x) => x.id === created[0]));
    });

    await test("bulk DELETE removes remaining test rows", async () => {
      const ids = created.slice(1).join(",");
      const r = await call(PORT, "DELETE", `/content/testimonials?ids=${ids}`, { token });
      assert.strictEqual(r.status, 200);
      assert.ok(r.body.deleted >= 1);
    });

    // ------------------------------------------------------ side endpoints
    await test("POST /activities records and GET /activities lists them", async () => {
      const post = await call(PORT, "POST", "/activities", {
        token,
        body: { action: "created", target: "tmp-cms-test", type: "testimonial" },
      });
      assert.strictEqual(post.status, 201, JSON.stringify(post.body));
      const list = await call(PORT, "GET", "/activities", { token });
      assert.strictEqual(list.status, 200);
      assert.ok(list.body.rows.some((a) => a.target === "tmp-cms-test"));
    });

    await test("GET /activities requires a session", async () => {
      const r = await call(PORT, "GET", "/activities");
      assert.strictEqual(r.status, 401);
    });

    await test("POST /uploads requires a session", async () => {
      const r = await call(PORT, "POST", "/uploads", {
        body: { data: "data:image/png;base64,iVBORw0KGgo=" },
      });
      assert.strictEqual(r.status, 401);
    });

    await test("GET /enquiries requires a session (CMS read)", async () => {
      const r = await call(PORT, "GET", "/enquiries");
      assert.strictEqual(r.status, 401);
      const authed = await call(PORT, "GET", "/enquiries", { token });
      assert.strictEqual(authed.status, 200);
      assert.ok(Array.isArray(authed.body.rows));
    });

    await test("GET /subscribe requires a session (CMS read)", async () => {
      const r = await call(PORT, "GET", "/subscribe");
      assert.strictEqual(r.status, 401);
      const authed = await call(PORT, "GET", "/subscribe", { token });
      assert.strictEqual(authed.status, 200);
      assert.ok(Array.isArray(authed.body.rows));
    });

    await test("GET /admins requires a Super Admin session", async () => {
      const r = await call(PORT, "GET", "/admins");
      assert.strictEqual(r.status, 401);
      const authed = await call(PORT, "GET", "/admins", { token });
      assert.strictEqual(authed.status, 200);
      assert.ok(Array.isArray(authed.body.rows));
      assert.ok(
        authed.body.rows.every((row) => row.passwordHash === undefined),
        "password hashes must never be returned"
      );
    });

    await test("static /uploads serving does not break the API", async () => {
      const r = await fetch(`http://localhost:${PORT}/uploads/does-not-exist.png`);
      assert.ok(r.status === 404 || r.status === 200);
    });

    await test("GET /settings/public works without auth and exposes no secrets", async () => {
      const r = await call(PORT, "GET", "/settings/public");
      assert.strictEqual(r.status, 200);
      assert.strictEqual(r.body.success, true);
      if (r.body.settings) {
        assert.strictEqual(r.body.settings.email, undefined);
      }
    });

    await test("GET /content/public/projects supports market filtering", async () => {
      const puneRes = await call(PORT, "GET", "/content/public/projects?market=Pune");
      assert.strictEqual(puneRes.status, 200);
      assert.ok(puneRes.body.rows.length > 0, "expected seeded Pune projects");
      assert.ok(puneRes.body.rows.every((p) => (p.city ?? p.market) === "Pune" || (p.city ?? p.market) === "Both"));
      const dubaiRes = await call(PORT, "GET", "/content/public/projects?market=Dubai");
      assert.strictEqual(dubaiRes.status, 200);
      assert.ok(dubaiRes.body.rows.length > 0, "expected seeded Dubai projects");
      assert.ok(dubaiRes.body.rows.every((p) => (p.city ?? p.market) === "Dubai" || (p.city ?? p.market) === "Both"));
    });

    await test("GET /content/public/projects/:id returns single published project", async () => {
      const r = await call(PORT, "GET", "/content/public/projects/rohan-ekam");
      assert.strictEqual(r.status, 200);
      assert.strictEqual(r.body.row.id, "rohan-ekam");
      assert.strictEqual(r.body.row.name, "Rohan Ekam");
    });

    await test("genuine website collections have zero Sample Developer or example.com records", async () => {
      for (const t of ["projects", "properties", "banners", "developers", "team", "testimonials", "blog", "services", "stats", "offices", "socials", "seo", "pages"]) {
        // eslint-disable-next-line no-await-in-loop
        const r = await call(PORT, "GET", `/content/${t}`, { token });
        assert.strictEqual(r.status, 200, `Expected 200 for /content/${t}`);
        const bad = r.body.rows.filter(
          (row) =>
            row.developer === "Sample Developer" ||
            /@example\.com$/i.test(String(row.email || "")) ||
            /^data:image\/svg\+xml/i.test(String(row.image || ""))
        );
        assert.strictEqual(bad.length, 0, `Found dummy rows in ${t}: ${JSON.stringify(bad)}`);
      }
      const devs = await call(PORT, "GET", "/content/developers", { token });
      assert.strictEqual(devs.body.rows.length, 16);
      assert.ok(devs.body.rows.every((d) => Boolean(d.logo)), "all 16 developers must have real logos");
      const bans = await call(PORT, "GET", "/content/banners", { token });
      assert.ok(bans.body.rows.length >= 35, "expected homepage and inner-page banners");
      const med = await call(PORT, "GET", "/content/media", { token });
      assert.ok(med.body.rows.length >= 400, "expected genuine website media assets in Media Library");
    });
  } finally {
    child.kill();
  }

  try {
    const mongoose = require("mongoose");
    const connectDB = require("../src/config/db");
    await connectDB();
    await mongoose.connection.collection("activities").deleteMany({ target: "tmp-cms-test" });
    await mongoose.disconnect();
  } catch {
    // best-effort cleanup
  }

  console.log(`\n=== Results: ${passed} passed, ${failed} failed ===\n`);
  process.exit(failed ? 1 : 0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
