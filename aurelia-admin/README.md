# Aurelia Admin

Admin CMS + CRM for the Aurelia Real Estate website (Pune & Dubai). React + TypeScript + Tailwind + Vite.

## Run
```
npm install
npm run dev
```
Demo login: `admin@aurelia.com` / `admin123` (edit in `src/api/auth.ts`).

## Sidebar (sections)
- **Main** — Dashboard
- **Property Management** — Properties, Projects, Locations & Markets
- **Customer Management** — Enquiries, Leads & Customers, Site Visit Requests, Newsletter Subscribers
- **Website Management** — Media Library, Homepage & Banners, Pages & Content, Team & Partners
- **System** — Email Logs, Admin Users & Roles, Settings, Logout

## Roles
| Role | Access |
|---|---|
| Super Admin | Everything, incl. Admin Users & Roles and data reset |
| Editor | Content, listings, enquiries (no user management) |
| Viewer | Read-only — add/edit/delete controls are hidden |

Roles are enforced by `canEdit()` / `canManageUsers()` in `src/api/auth.ts`. Demo login accounts are hashed with `hashPassword()` (browser-only; real credentials need a backend).

## Data & activity log
- Everything lives in browser storage (`src/api/store.ts`); `aurelia-data` events keep the Dashboard/Topbar live.
- `logActivity()` records create/update/delete actions → dashboard "Recent activities" (`aurelia_activityLog`, capped at 150).
- `SEED_VERSION = 4`: properties are sale-only (For Sale), enquiries use the 4-stage pipeline **New → Contacted → Qualified → Closed**. Resetting data from Settings restores this seed.

## Honest scope (needs a future backend API)
- **Email Logs** — UI reads `aurelia_emailLogs`; the backend sends SMTP mail but has no listing endpoint yet, so the screen shows a notice and no fake rows.
- **Newsletter Subscribers / Media Library** — functional local CRUD; website→admin syncing needs a backend.
- **Locations & Markets** — derived from real records + `offices`; adding a third market needs website + backend changes.

## Pune / Dubai switch
The tabs in the top bar switch the whole console between Pune and Dubai without leaving the current page. Every record has a `city` (Pune, Dubai, or Both for shared content like FAQs and social links). New records default to the active market and its currency (INR / AED). Logic: `src/lib/market.tsx` and `inMarket()` in `src/api/store.ts`.

## Folder guide
- `src/pages` – one file per CMS screen (see `dashboard_content.js` for the website ↔ screen map)
- `src/components/CrudPage.tsx` – generic list/add/edit/delete screen; each page only declares its fields (supports `video`, `displayOnly`, activity logging, read-only mode)
- `src/api/store.ts` – data layer (browser storage now; swap for a real API later)
- `src/api/auth.ts` – session, roles, password hashing
- `src/data/seed.ts` – starter data
- `public/` – images (e.g. `hero-fallback.jpg`)

## Deploy
Netlify: build `npm run build`, publish `dist` (already set in `netlify.toml`).
