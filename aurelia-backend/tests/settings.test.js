/**
 * Settings module tests — run with: npm test
 *
 * Covers:
 *  - secret encryption round-trip (SMTP passwords are never plain text)
 *  - server-side validation for every settings section
 *  - API payload sanitisation (no password/hash ever returned)
 *  - auth-gated settings endpoints (401 without a valid token)
 *  - login → load → save → reload persistence (when a database is reachable)
 *
 * NOTE: SMTP credential verification is expected to FAIL for fake
 * credentials — that is asserted as the correct "reject before apply"
 * behaviour. No real SMTP credentials are used here.
 */

require("dotenv").config();

const assert = require("assert");
const path = require("path");
const { spawn } = require("child_process");

const { encryptSecret, decryptSecret } = require("../src/lib/secrets");
const { validateSection } = require("../src/lib/validateSettings");
const { sanitizeSettings } = require("../src/services/appSettings");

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
      // Settings tests intentionally run WITH settings enabled.
      AURELIA_SETTINGS_DISABLE: "",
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
  console.log("\n=== Aurelia Settings module tests ===\n");

  // ------------------------------------------------------- secret storage
  await test("encryptSecret/decryptSecret round-trips a password", () => {
    const stored = encryptSecret("my-smtp-password-123");
    assert.ok(stored.length > 0);
    assert.ok(!stored.includes("my-smtp-password-123"), "cipher must not contain the plain text");
    assert.strictEqual(decryptSecret(stored), "my-smtp-password-123");
  });

  await test("empty and corrupted secrets decrypt to an empty string", () => {
    assert.strictEqual(encryptSecret(""), "");
    assert.strictEqual(decryptSecret(""), "");
    assert.strictEqual(decryptSecret("not-a-valid-cipher"), "");
    assert.strictEqual(decryptSecret("a.b"), "");
  });

  // ----------------------------------------------------------- validators
  await test("website validation rejects an empty name", () => {
    const r = validateSection("website", { name: "   " });
    assert.ok(r.error);
  });

  await test("website validation produces a whitelist patch", () => {
    const r = validateSection("website", {
      name: "Aurelia",
      logoUrl: "https://example.com/logo.png",
      faviconUrl: "https://example.com/favicon.ico",
      contactEmail: "info@aurelia.com",
      contactPhone: "+91 86239 80239",
      defaultMarket: "Dubai",
      maintenanceMode: true,
      footerCopyright: "© Aurelia",
    });
    assert.ok(!r.error);
    assert.strictEqual(r.data["website.name"], "Aurelia");
    assert.strictEqual(r.data["website.contactEmail"], "info@aurelia.com");
    assert.strictEqual(r.data["website.contactPhone"], "+91 86239 80239");
    assert.strictEqual(r.data["website.defaultMarket"], "Dubai");
    assert.strictEqual(r.data["website.maintenanceMode"], true);
    assert.strictEqual(Object.keys(r.data).every((k) => k.startsWith("website.")), true);
  });

  await test("website validation rejects invalid contact email, phone, or favicon URL", () => {
    assert.ok(validateSection("website", { name: "Aurelia", contactEmail: "bad" }).error);
    assert.ok(validateSection("website", { name: "Aurelia", contactPhone: "not-a-phone" }).error);
    assert.ok(validateSection("website", { name: "Aurelia", faviconUrl: "not-a-url" }).error);
  });

  await test("market validation rejects a bad contact email", () => {
    const r = validateSection("markets", {
      india: { contactEmail: "not-an-email" },
      dubai: {},
    });
    assert.ok(r.error);
    assert.ok(/india/i.test(r.error));
  });

  await test("email validation rejects a bad port and bad recipient", () => {
    assert.ok(validateSection("email", { port: 99999 }).error);
    assert.ok(validateSection("email", { port: 587, indiaRecipient: "nope" }).error);
    assert.ok(validateSection("email", { port: 587, password: "123" }).error);
  });

  await test("email validation keeps the stored password when none is sent", () => {
    const r = validateSection("email", {
      host: "smtp.gmail.com",
      port: 587,
      user: "sender@example.com",
      password: "",
    });
    assert.ok(!r.error);
    assert.strictEqual(r.password, null);
  });

  await test("notification toggles default to enabled", () => {
    const r = validateSection("notifications", {});
    assert.strictEqual(r.data["notifications.newEnquiryEmail"], true);
    assert.strictEqual(r.data["notifications.newsletterEmail"], true);
    assert.strictEqual(r.data["notifications.customerConfirmation"], true);
  });

  await test("social validation rejects non-http URLs", () => {
    assert.ok(validateSection("social", { instagram: "javascript:alert(1)" }).error);
    const r = validateSection("social", {
      instagram: "https://instagram.com/aurelia",
      facebook: "",
      linkedin: "",
      youtube: "",
      others: [{ label: "X", url: "https://x.com/aurelia" }],
    });
    assert.ok(!r.error);
    assert.strictEqual(r.data["social.others"].length, 1);
  });

  await test("contact and SEO validation", () => {
    assert.ok(validateSection("contact", { supportEmail: "bad" }).error);
    const okContact = validateSection("contact", {
      supportEmail: "help@aurelia.com",
      supportPhone: "+91 86239 80239",
      indiaAddress: "Camp, Pune",
      dubaiAddress: "Business Bay, Dubai",
    });
    assert.ok(!okContact.error);
    assert.strictEqual(okContact.data["contact.indiaAddress"], "Camp, Pune");
    assert.strictEqual(okContact.data["contact.dubaiAddress"], "Business Bay, Dubai");
    assert.ok(validateSection("seo", { gaId: "NOT-A-GA-ID" }).error);
    assert.ok(!validateSection("seo", { gaId: "G-ABC12345" }).error);
  });

  await test("unknown sections are rejected", () => {
    assert.ok(validateSection("payments", {}).error);
  });

  // ------------------------------------------------------- sanitisation
  await test("sanitizeSettings strips the SMTP password", () => {
    const fake = {
      key: "global",
      website: { name: "Aurelia" },
      email: {
        host: "smtp.gmail.com",
        user: "sender@example.com",
        passEnc: encryptSecret("super-secret"),
      },
    };
    const out = sanitizeSettings(fake);
    assert.strictEqual(out.email.passEnc, undefined);
    assert.strictEqual(out.email.smtpPassSet, true);
    assert.strictEqual(JSON.stringify(out).includes("super-secret"), false);
    assert.strictEqual(JSON.stringify(out).includes(fake.email.passEnc), false);
  });

  // ------------------------------------------------------------ HTTP tests
  const port = 5095;
  const server = startServer(port);
  await waitForServer(port);

  try {
    await test("GET /settings requires a session (401)", async () => {
      const { status } = await call(port, "GET", "/settings");
      assert.strictEqual(status, 401);
    });

    await test("PUT /settings requires a session (401)", async () => {
      const { status } = await call(port, "PUT", "/settings", {
        body: { section: "website", data: { name: "Hacked" } },
      });
      assert.strictEqual(status, 401);
    });

    await test("a garbage bearer token is rejected (401)", async () => {
      const { status } = await call(port, "GET", "/settings", {
        token: "not.a.jwt",
      });
      assert.strictEqual(status, 401);
    });

    await test("POST /settings/email/test requires a session (401)", async () => {
      const { status } = await call(port, "POST", "/settings/email/test", {
        body: { to: "someone@example.com" },
      });
      assert.strictEqual(status, 401);
    });

    await test("export endpoints require a session (401)", async () => {
      for (const p of ["/settings/export", "/settings/export/enquiries", "/settings/export/subscribers"]) {
        // eslint-disable-next-line no-await-in-loop
        const { status } = await call(port, "GET", p);
        assert.strictEqual(status, 401);
      }
    });

    // Database-dependent flows — only when MongoDB is reachable.
    const health = await (await fetch(`http://localhost:${port}/health`)).json();
    const dbUp = health.database === "connected";

    if (!dbUp) {
      console.log("  (skipping database-backed flows — MongoDB not connected)\n");
    } else {
      const adminEmail =
        (process.env.AURELIA_ADMIN_EMAIL || "").trim() || "admin@aurelia.com";
      const adminPassword = process.env.AURELIA_ADMIN_PASSWORD || "admin123";
      let token = "";

      await test("wrong password is rejected with a generic 401", async () => {
        const { status, body } = await call(port, "POST", "/auth/login", {
          body: { email: adminEmail, password: "definitely-wrong-1" },
        });
        assert.strictEqual(status, 401);
        assert.ok(/incorrect/i.test(body.message));
        assert.strictEqual(body.token, undefined);
      });

      await test("correct credentials return a JWT (no hash exposed)", async () => {
        const { status, body } = await call(port, "POST", "/auth/login", {
          body: { email: adminEmail, password: adminPassword },
        });
        assert.strictEqual(status, 200, JSON.stringify(body));
        assert.ok(body.token && body.token.split(".").length === 3);
        assert.strictEqual(body.admin.email, adminEmail.toLowerCase());
        assert.strictEqual(body.admin.passwordHash, undefined);
        assert.strictEqual(body.admin.password, undefined);
        token = body.token;
      });

      await test("GET /auth/me returns the signed-in profile", async () => {
        const { status, body } = await call(port, "GET", "/auth/me", { token });
        assert.strictEqual(status, 200);
        assert.strictEqual(body.admin.email, adminEmail.toLowerCase());
        assert.ok(body.admin.createdAt);
        assert.ok(Array.isArray(body.loginActivity.failedLogins));
      });

      await test("GET /settings loads with a session and hides secrets", async () => {
        const { status, body } = await call(port, "GET", "/settings", { token });
        assert.strictEqual(status, 200, JSON.stringify(body));
        assert.strictEqual(body.settings.email.passEnc, undefined);
        assert.strictEqual(typeof body.settings.email.smtpPassSet, "boolean");
        assert.strictEqual(JSON.stringify(body).includes("passwordHash"), false);
      });

      await test("website settings save and persist after reload", async () => {
        const save = await call(port, "PUT", "/settings", {
          token,
          body: {
            section: "website",
            data: {
              name: "Aurelia Real Estate",
              logoUrl: "",
              faviconUrl: "",
              defaultMarket: "Pune",
              maintenanceMode: false,
              footerCopyright: "© Aurelia Real Estate. All rights reserved.",
            },
          },
        });
        assert.strictEqual(save.status, 200, JSON.stringify(save.body));

        const reload = await call(port, "GET", "/settings", { token });
        assert.strictEqual(reload.status, 200);
        assert.strictEqual(reload.body.settings.website.name, "Aurelia Real Estate");
        assert.strictEqual(reload.body.settings.updatedBy, adminEmail.toLowerCase());
      });

      await test("invalid section data is rejected (400)", async () => {
        const { status, body } = await call(port, "PUT", "/settings", {
          token,
          body: { section: "website", data: { name: "" } },
        });
        assert.strictEqual(status, 400);
        assert.ok(body.message);
      });

      await test("unknown section is rejected (400)", async () => {
        const { status } = await call(port, "PUT", "/settings", {
          token,
          body: { section: "payments", data: {} },
        });
        assert.strictEqual(status, 400);
      });

      await test("fake SMTP credentials are rejected before they are saved", async () => {
        const { status, body } = await call(port, "PUT", "/settings", {
          token,
          body: {
            section: "email",
            data: {
              host: "smtp.gmail.com",
              port: 587,
              secure: false,
              user: "fake-user@example.com",
              password: "fake-pass-123",
              fromEmail: "no-reply@example.com",
              fromName: "Aurelia",
              indiaRecipient: "india@example.com",
              dubaiRecipient: "dubai@example.com",
            },
          },
        });
        assert.strictEqual(status, 400, JSON.stringify(body));
        assert.ok(/SMTP/i.test(body.message));
      });

      await test("India & Dubai market settings save", async () => {
        const { status } = await call(port, "PUT", "/settings", {
          token,
          body: {
            section: "markets",
            data: {
              india: {
                contactEmail: "india@example.com",
                whatsapp: "+91 90000 00000",
                phone: "+91 20 4000 0000",
                address: "Baner, Pune",
                displayName: "Aurelia India — Pune",
                tagline: "",
              },
              dubai: {
                contactEmail: "dubai@example.com",
                whatsapp: "+971 50 000 0000",
                phone: "+971 4 000 0000",
                address: "Business Bay, Dubai",
                displayName: "Aurelia Dubai — UAE",
                tagline: "",
              },
            },
          },
        });
        assert.strictEqual(status, 200);
      });

      await test("social links save and reload", async () => {
        const save = await call(port, "PUT", "/settings", {
          token,
          body: {
            section: "social",
            data: {
              instagram: "https://instagram.com/aurelia",
              facebook: "https://facebook.com/aurelia",
              linkedin: "",
              youtube: "",
              others: [],
            },
          },
        });
        assert.strictEqual(save.status, 200, JSON.stringify(save.body));
        const reload = await call(port, "GET", "/settings", { token });
        assert.strictEqual(
          reload.body.settings.social.instagram,
          "https://instagram.com/aurelia"
        );
      });

      await test("settings activity log records the changes", async () => {
        const { status, body } = await call(port, "GET", "/settings/activity", {
          token,
        });
        assert.strictEqual(status, 200);
        assert.ok(Array.isArray(body.activities));
        assert.ok(body.activities.length > 0);
        const entry = body.activities[0];
        assert.ok(entry.adminEmail);
        assert.ok(entry.action);
        assert.ok(entry.createdAt);
        const dump = JSON.stringify(body.activities);
        assert.strictEqual(dump.includes("fake-pass-123"), false, "secrets must never be logged");
      });

      await test("settings status reports the database and SMTP", async () => {
        const { status, body } = await call(port, "GET", "/settings/status", {
          token,
        });
        assert.strictEqual(status, 200);
        assert.strictEqual(body.status.database, "connected");
        assert.strictEqual(typeof body.status.smtpConfigured, "boolean");
        assert.ok(body.status.counts && typeof body.status.counts.enquiries === "number");
      });

      await test("profile update requires the current password", async () => {
        const bad = await call(port, "POST", "/auth/profile", {
          token,
          body: { currentPassword: "wrong-password-1", username: "Aurelia Admin" },
        });
        assert.strictEqual(bad.status, 401);

        const good = await call(port, "POST", "/auth/profile", {
          token,
          body: { currentPassword: adminPassword, username: "Aurelia Admin" },
        });
        assert.strictEqual(good.status, 200, JSON.stringify(good.body));
        assert.strictEqual(good.body.admin.username, "Aurelia Admin");
      });

      await test("password change enforces strength and current password", async () => {
        const weak = await call(port, "POST", "/auth/password", {
          token,
          body: { currentPassword: adminPassword, newPassword: "short" },
        });
        assert.strictEqual(weak.status, 400);

        const wrong = await call(port, "POST", "/auth/password", {
          token,
          body: { currentPassword: "wrong-password-1", newPassword: "NewPassw0rd!" },
        });
        assert.strictEqual(wrong.status, 401);
      });

      await test("export endpoints return sanitized data with a Super Admin session", async () => {
        const expSettings = await call(port, "GET", "/settings/export", { token });
        assert.strictEqual(expSettings.status, 200);
        assert.strictEqual(expSettings.body.settings.email.passEnc, undefined);

        const expEnquiries = await call(port, "GET", "/settings/export/enquiries", { token });
        assert.strictEqual(expEnquiries.status, 200);
        assert.ok(Array.isArray(expEnquiries.body.enquiries));

        const expSubs = await call(port, "GET", "/settings/export/subscribers", { token });
        assert.strictEqual(expSubs.status, 200);
        assert.ok(Array.isArray(expSubs.body.subscribers));
      });

      await test("logout-all invalidates the old token while returning a working fresh token", async () => {
        const oldToken = token;
        const res = await call(port, "POST", "/auth/logout-all", { token: oldToken });
        assert.strictEqual(res.status, 200);
        assert.ok(res.body.token);

        const rejected = await call(port, "GET", "/settings", { token: oldToken });
        assert.strictEqual(rejected.status, 401);

        token = res.body.token;
        const accepted = await call(port, "GET", "/settings", { token });
        assert.strictEqual(accepted.status, 200);
      });
    }
  } finally {
    server.kill();
  }

  console.log(`\n=== Results: ${passed} passed, ${failed} failed ===\n`);
  process.exit(failed > 0 ? 1 : 0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
