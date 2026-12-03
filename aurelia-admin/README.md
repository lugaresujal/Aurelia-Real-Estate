# Aurelia Admin

Admin CMS + CRM for the Aurelia Real Estate website (Pune & Dubai). React + TypeScript + Tailwind + Vite.

## Run
```
npm install
npm run dev
```
Demo login: `admin@aurelia.com` / `admin123` (edit in `src/api/auth.ts`).

## Pune / Dubai switch
The tabs in the top bar switch the whole console between Pune and Dubai without leaving the current page. Every record has a `city` (Pune, Dubai, or Both for shared content like FAQs and social links). New records default to the active market and its currency (INR / AED). Logic: `src/lib/market.tsx` and `inMarket()` in `src/api/store.ts`.

## Folder guide
- `src/pages` – one file per CMS screen (see `dashboard_content.js` for the website ↔ screen map)
- `src/components/CrudPage.tsx` – generic list/add/edit/delete screen; each page only declares its fields
- `src/api/store.ts` – data layer (browser storage now; swap for a real API later)
- `src/data/seed.ts` – starter data
- `public/products` – images

## Deploy
Netlify: build `npm run build`, publish `dist` (already set in `netlify.toml`).
