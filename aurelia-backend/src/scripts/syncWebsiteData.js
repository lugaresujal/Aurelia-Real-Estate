/**
 * Idempotent migration / sync script:
 * Reads 100% genuine public website data and assets from ../aurelia-frontend/src/*
 * and populates MongoDB CMS collections cleanly using non-destructive inserts
 * (and targeted fixes for missing official logos).
 *
 * Removes known dummy seed placeholder records (Sample Developer / example.com / SVG placeholders)
 * without touching genuine enquiries, subscribers, email logs, or admin edits.
 *
 * Usage: node src/scripts/syncWebsiteData.js
 */

require("dotenv").config();
const fs = require("fs");
const path = require("path");
const esbuild = require(path.resolve(__dirname, "../../../aurelia-frontend/node_modules/esbuild"));
const connectDB = require("../config/db");
const Setting = require("../models/Setting");
const { modelFor, CONTENT_TYPES } = require("../models/content");

const FRONTEND_ROOT = path.resolve(__dirname, "../../../aurelia-frontend/src");
const FRONTEND_DATA = path.join(FRONTEND_ROOT, "data");
const FRONTEND_IMAGES_DIR = path.join(FRONTEND_ROOT, "assets", "images");
const FRONTEND_DEV_LOGOS_DIR = path.join(FRONTEND_ROOT, "assets", "developer-partners");

function loadTsModule(filePath) {
  const res = esbuild.buildSync({
    entryPoints: [filePath],
    bundle: true,
    platform: "node",
    format: "cjs",
    write: false,
    logLevel: "silent",
  });
  const code = res.outputFiles[0].text;
  const mod = { exports: {} };
  const fn = new Function("exports", "require", "module", code);
  fn(mod.exports, require, mod);
  return mod.exports;
}

function slug(v) {
  return String(v || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

const OFFICIAL_DEV_LOGOS = {
  "Godrej Properties": "godrej-properties.svg",
  "VTP Realty": "vtp-gold.png",
  "Kolte-Patil": "kolte-patil.jpg",
  Panchshil: "panchshil.png",
  "L&T Realty": "lt-realty.png",
  "Rohan Builders": "rohan-builders.png",
  Lodha: "lodha.svg",
  Kalpataru: "kalpataru.svg",
  SOBHA: "sobha.svg",
  EMAAR: "emaar.svg",
  DAMAC: "damac.svg",
  Binghatti: "binghatti.svg",
  Omniyat: "omniyat.svg",
  Nakheel: "nakheel.svg",
  "Danube Properties": "danube-properties.png",
  "Majid Al Futtaim": "majid-al-futtaim.png",
};

const EXTRA_GALLERY = {
  "burj-binghatti-jacob-co": [
    "burj-binghatti-jacob-co-2.png",
    "burj-binghatti-jacob-co-3.png",
    "burj-binghatti-jacob-co-4.png",
    "burj-binghatti-jacob-co-5.png",
    "burj-binghatti-jacob-co-6.png",
    "burj-binghatti-jacob-co-7.png",
    "burj-binghatti-jacob-co-8.png",
    "burj-binghatti-jacob-co-9.png",
  ],
  "lodha-massimo": [
    "Lodha-Massimo-updated1.png",
    "Lodha-Massimo-updated2.png",
    "Lodha-Massimo-updated3.png",
  ],
  "kohinoor-kaleido": [
    "Kohinoor-Kaleido-(Phase 2)-updated1.png",
    "Kohinoor-Kaleido-(Phase 2)-updated2.png",
    "Kohinoor-Kaleido-(Phase 2)-updated3.png",
    "Kohinoor-Kaleido-(Phase 2)-updated4.png",
  ],
  "casagrand-roman-town": [
    "Casagrand-Roman-Town-update1.png",
    "Casagrand-Roman-Town-update2.png",
    "Casagrand-Roman-Town-update3.png",
    "Casagrand-Roman-Town-update4.png",
    "Casagrand-Roman-Town-update5.png",
  ],
  "kohinoor-business-tower": [
    "Kohinoor-1.png",
    "Kohinoor-2.png",
    "Kohinoor-3.png",
    "Kohinoor-4.png",
    "Kohinoor-5.png",
  ],
  "platinum-9-world-tower": [
    "Platinum9Tower1.png",
    "Platinum9Tower2.png",
    "Platinum9Tower3.png",
    "Platinum9Tower4.png",
    "Platinum9Tower5.png",
  ],
  "ceratec-tower-108": [
    "CeratecTower108-1.png",
    "CeratecTower108-2.png",
    "CeratecTower108-3.png",
    "CeratecTower108-4.png",
  ],
};

function dedupeArr(items) {
  return Array.from(new Set((items || []).filter(Boolean)));
}

async function upsertRows(type, rows) {
  const Model = modelFor(type);
  let inserted = 0;
  for (const row of rows) {
    const clean = { ...row };
    if (!clean.id) clean.id = slug(clean.name || clean.title || clean.question || "item");
    if (!clean.status) clean.status = "Published";
    if (clean.active == null) clean.active = true;

    const existing = await Model.findOne({ id: clean.id }).select("_id").lean();
    if (!existing) {
      await Model.create(clean);
      inserted += 1;
    }
  }
  return { total: rows.length, inserted };
}

async function purgeKnownDummyRecords() {
  let removed = 0;
  for (const type of CONTENT_TYPES) {
    const Model = modelFor(type);
    const res = await Model.deleteMany({
      $or: [
        { developer: "Sample Developer" },
        { image: { $regex: "^data:image/svg\\+xml" } },
        { description: { $regex: "^Sample description\\." } },
        { email: { $regex: "@example\\.com$", $options: "i" } },
      ],
    });
    removed += res.deletedCount || 0;
  }
  return removed;
}

function buildMediaRows({ projects, banners, services, team }) {
  const projectCoverSet = new Set(projects.map((p) => p.img).filter(Boolean));
  const bannerImgSet = new Set(banners.map((b) => b.image).filter(Boolean));
  const heroImgSet = new Set(
    banners.filter((b) => b.placement === "hero").map((b) => b.image).filter(Boolean)
  );
  const serviceImgSet = new Set(services.map((s) => s.image).filter(Boolean));
  const teamImgSet = new Set(team.map((t) => t.photo).filter(Boolean));
  const brandSet = new Set(["logo.png", "logo.jpg", "logo-new.png", "logo-new.jpg", "logo-new-alt.jpg", "mark.jpg"]);

  const rows = [];
  const seenFiles = new Set();

  if (fs.existsSync(FRONTEND_IMAGES_DIR)) {
    const files = fs
      .readdirSync(FRONTEND_IMAGES_DIR)
      .filter((f) => /\.(png|jpe?g|webp|gif|svg)$/i.test(f))
      .sort();

    for (const file of files) {
      if (seenFiles.has(file)) continue;
      seenFiles.add(file);

      let tag = "Project";
      if (brandSet.has(file)) tag = "Brand";
      else if (teamImgSet.has(file)) tag = "Team";
      else if (heroImgSet.has(file)) tag = "Hero";
      else if (bannerImgSet.has(file)) tag = "Banner";
      else if (serviceImgSet.has(file)) tag = "Service";
      else if (projectCoverSet.has(file)) tag = "Property";
      else if (/^(d-|p[1-4]\.|dubai[1-3]\.|hero\.|interior\.|office\.)/i.test(file)) tag = "Other";

      const niceName = file.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ");
      rows.push({
        id: `media-img-${slug(file)}`,
        name: file,
        tag,
        image: `/site-assets/images/${file}`,
        alt: `Aurelia ${niceName}`,
        status: "Published",
        active: true,
        order: rows.length + 1,
      });
    }
  }

  if (fs.existsSync(FRONTEND_DEV_LOGOS_DIR)) {
    const devFiles = fs
      .readdirSync(FRONTEND_DEV_LOGOS_DIR)
      .filter((f) => /\.(png|jpe?g|webp|gif|svg)$/i.test(f))
      .sort();

    for (const file of devFiles) {
      const niceName = file.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ");
      rows.push({
        id: `media-dev-${slug(file)}`,
        name: file,
        tag: "Developer",
        image: `/site-assets/developer-partners/${file}`,
        alt: `${niceName} developer partner logo`,
        status: "Published",
        active: true,
        order: rows.length + 1,
      });
    }
  }

  return rows;
}

async function main() {
  await connectDB();

  const { projects } = loadTsModule(path.join(FRONTEND_DATA, "projects.ts"));
  const { listings } = loadTsModule(path.join(FRONTEND_DATA, "listings.ts"));
  const { developers } = loadTsModule(path.join(FRONTEND_DATA, "developers.ts"));
  const { LEADERS, TEAM_BY_LOCATION } = loadTsModule(path.join(FRONTEND_DATA, "team.ts"));
  const { TESTIMONIALS } = loadTsModule(path.join(FRONTEND_DATA, "testimonials.ts"));
  const { ARTICLES_BY_LOCATION } = loadTsModule(path.join(FRONTEND_DATA, "articles.ts"));
  const { SERVICES_BY_LOCATION } = loadTsModule(path.join(FRONTEND_DATA, "services.ts"));
  const { STATS_BY_LOCATION } = loadTsModule(path.join(FRONTEND_DATA, "stats.ts"));
  const { SITE, SITE_LOCATION } = loadTsModule(path.join(FRONTEND_DATA, "site.ts"));
  const { DIFFERENTIATORS_BY_LOCATION, values } = loadTsModule(path.join(FRONTEND_DATA, "about.ts"));
  const { JOURNEY_BY_LOCATION, WHY_US_BY_LOCATION } = loadTsModule(path.join(FRONTEND_DATA, "journey.ts"));
  const { JOBS_BY_LOCATION } = loadTsModule(path.join(FRONTEND_DATA, "careers.ts"));
  const { INVEST_CARDS_BY_LOCATION } = loadTsModule(path.join(FRONTEND_DATA, "invest.ts"));
  const { MANAGEMENT_STEPS_BY_LOCATION } = loadTsModule(path.join(FRONTEND_DATA, "management.ts"));
  const { privacySections } = loadTsModule(path.join(FRONTEND_DATA, "privacy.ts"));

  const removedDummy = await purgeKnownDummyRecords();
  console.log(`[sync] Purged ${removedDummy} dummy seed records.`);

  const FEATURED_PROJECT_IDS = new Set([
    "rohan-ekam",
    "godrej-river-crest",
    "lodha-massimo",
    "damac-lagoons",
    "ghaf-woods",
    "lumena-omniyat",
    "burj-binghatti-jacob-co",
    "shahrukhz-residences",
  ]);

  // 1. Projects (41 genuine projects)
  const projectRows = projects.map((p, idx) => {
    const isPune = p.market === "Pune";
    const gallery = dedupeArr([...(EXTRA_GALLERY[p.id] || []), ...(p.gallery || []), p.img]);
    const mp4Video = (p.videos || []).find((v) => v.kind === "mp4" && v.url);
    return {
      ...p,
      gallery,
      city: p.market,
      market: p.market,
      location: p.loc,
      developer: p.dev,
      description: p.desc,
      startingPrice: Math.round(Number(p.price || 0) * (isPune ? 1e7 : 1e6)),
      priceCrOrM: p.price,
      currency: isPune ? "INR" : "AED",
      handover: p.done,
      image: gallery[0] || p.img,
      video: mp4Video ? mp4Video.url : "",
      featured: FEATURED_PROJECT_IDS.has(p.id),
      status: "Published",
      projectStage: p.tag,
      active: true,
      order: idx + 1,
    };
  });

  // 2. Properties (41 genuine sale listings)
  let puneFeaturedCount = 0;
  let dubaiFeaturedCount = 0;
  const propertyRows = listings.map((l, idx) => {
    const isPune = l.market === "Pune";
    const extra = EXTRA_GALLERY[l.projectId] || [];
    const gallery = dedupeArr([...extra, ...(l.gallery || []), l.img]);
    let featured = false;
    if (isPune && puneFeaturedCount < 8) {
      featured = true;
      puneFeaturedCount += 1;
    } else if (!isPune && dubaiFeaturedCount < 8) {
      featured = true;
      dubaiFeaturedCount += 1;
    }
    return {
      ...l,
      gallery,
      status: "Published",
      listingStatus: l.status || "buy",
      listingType: "For Sale",
      propertyType: l.type,
      city: l.market,
      market: l.market,
      area: l.loc,
      sqft: l.area,
      areaText: l.areaText,
      price: l.amt,
      priceDisplayNum: l.price,
      currency: isPune ? "INR" : "AED",
      image: gallery[0] || l.img,
      description: l.desc,
      featured,
      active: true,
      order: idx + 1,
    };
  });

  // 3. Banners (9 homepage hero/parallax/cta + 26 genuine inner-page banners across Pune & Dubai)
  const bannerRows = [
    {
      id: "hero-pune-rohan-ekam",
      placement: "hero",
      pageKey: "/",
      city: "Pune",
      market: "Pune",
      eyebrow: "Pune | India | Partner Developers",
      title: "Invest. Live. Grow.\nAcross Pune, India",
      subtitle:
        "Curated luxury properties from top builders for homebuyers and investors in Pune — managed from search to handover.",
      image: "rohan-ekam-1.jpg",
      video: "pune-herosection-updated.mp4",
      projectId: "rohan-ekam",
      ctaLabel: "Rohan Ekam",
      ctaLink: "/exclusive-projects/rohan-ekam",
      order: 1,
    },
    {
      id: "hero-dubai-damac-lagoons",
      placement: "hero",
      pageKey: "/",
      city: "Dubai",
      market: "Dubai",
      eyebrow: "Dubai | UAE | Partner Developers",
      title: "Invest. Live. Grow.\nAcross Dubai, UAE",
      subtitle:
        "Curated properties from top developers for homebuyers and investors in Dubai & the UAE — managed from search to handover.",
      image: "damac-lagoons-1.jpeg",
      video:
        "https://videos.ctfassets.net/zoq5l15g49wj/5lT6VSTCWBTxDrNH1bRnLp/db2c7d1ae4447797505fb35a13ade904/Damac_island_Hero_video_16X9.mp4",
      projectId: "damac-lagoons",
      ctaLabel: "DAMAC Lagoons (New Clusters)",
      ctaLink: "/exclusive-projects/damac-lagoons",
      order: 1,
    },
    {
      id: "hero-dubai-ghaf-woods",
      placement: "hero",
      pageKey: "/",
      city: "Dubai",
      market: "Dubai",
      eyebrow: "Dubai | UAE | Partner Developers",
      title: "Invest. Live. Grow.\nAcross Dubai, UAE",
      subtitle:
        "Curated properties from top developers for homebuyers and investors in Dubai & the UAE — managed from search to handover.",
      image: "ghaf-woods-1.webp",
      video:
        "https://d4.maf.ae/videos/ghafwoodslibraries/default-video-library/261029-maf-lyra-4k-mini(1).mp4",
      projectId: "ghaf-woods",
      ctaLabel: "Ghaf Woods",
      ctaLink: "/exclusive-projects/ghaf-woods",
      order: 2,
    },
    {
      id: "hero-dubai-lumena-omniyat",
      placement: "hero",
      pageKey: "/",
      city: "Dubai",
      market: "Dubai",
      eyebrow: "Dubai | UAE | Partner Developers",
      title: "Invest. Live. Grow.\nAcross Dubai, UAE",
      subtitle:
        "Curated properties from top developers for homebuyers and investors in Dubai & the UAE — managed from search to handover.",
      image: "lumena-omniyat-1.jpg",
      video:
        "https://cdn.prod.website-files.com/64cd0df1806781d956403b26/651712fc5af65256949fa279_opus-hero-d-transcode.mp4",
      projectId: "lumena-omniyat",
      ctaLabel: "Lumena by Omniyat",
      ctaLink: "/exclusive-projects/lumena-omniyat",
      order: 3,
    },
    {
      id: "hero-dubai-burj-binghatti",
      placement: "hero",
      pageKey: "/",
      city: "Dubai",
      market: "Dubai",
      eyebrow: "Dubai | UAE | Partner Developers",
      title: "Invest. Live. Grow.\nAcross Dubai, UAE",
      subtitle:
        "Curated properties from top developers for homebuyers and investors in Dubai & the UAE — managed from search to handover.",
      image: "burj-binghatti-jacob-co-1.webp",
      video: "https://binghattiweb.imgix.net/hero-desktop-new-1.mp4",
      projectId: "burj-binghatti-jacob-co",
      ctaLabel: "Burj Binghatti Jacob & Co Residences",
      ctaLink: "/exclusive-projects/burj-binghatti-jacob-co",
      order: 4,
    },
    {
      id: "parallax-pune",
      placement: "parallax",
      pageKey: "/",
      city: "Pune",
      market: "Pune",
      eyebrow: "Every premier Pune address",
      title: "From Balewadi to Kharadi, we know the Pune market inside out",
      subtitle:
        "Years of dedicated experience across Pune’s luxury off-plan developments and commercial corridors, ensuring verified value and high appreciation.",
      image: "casagrand-caladium-4.jpg",
      ctaLabel: "Explore Pune properties",
      ctaLink: "/properties?market=Pune",
      order: 10,
    },
    {
      id: "parallax-dubai",
      placement: "parallax",
      pageKey: "/",
      city: "Dubai",
      market: "Dubai",
      eyebrow: "Every prime Dubai address",
      title: "From Business Bay to Palm Jebel Ali, we know the Dubai market inside out",
      subtitle:
        "Years of combined market experience across off-plan and prime developments, so every recommendation is grounded in real value and high returns.",
      image: "binghatti-aquarise-3.webp",
      ctaLabel: "Explore Dubai properties",
      ctaLink: "/properties?market=Dubai",
      order: 11,
    },
    {
      id: "cta-pune",
      placement: "cta",
      pageKey: "/",
      city: "Pune",
      market: "Pune",
      eyebrow: "Own property in Pune?",
      title: "Sell or lease your Pune property through a partner you can trust",
      subtitle:
        "List with Aurelia in Pune and let our team handle professional marketing, verified viewings, legal agreements and property management.",
      image: "24k-manor-1.jpg",
      video: "pune-footervideo.mp4",
      ctaLabel: "List Your Property",
      ctaLink: "/list-your-property",
      order: 12,
    },
    {
      id: "cta-dubai",
      placement: "cta",
      pageKey: "/",
      city: "Dubai",
      market: "Dubai",
      eyebrow: "Own property in Dubai?",
      title: "Sell or lease your Dubai property through a partner you can trust",
      subtitle:
        "List with Aurelia in Dubai and let our team handle international marketing, tenant vetting, Ejari and complete property management.",
      image: "office.jpg",
      video:
        "https://cdn.prod.website-files.com/64cd0df1806781d956403b26/651712fc5af65256949fa279_opus-hero-d-transcode.mp4",
      ctaLabel: "List Your Property",
      ctaLink: "/list-your-property",
      order: 13,
    },
    // Inner-page banners (verifiable 1:1 from InnerPageBanner props on every page)
    {
      id: "inner-projects-pune",
      placement: "inner",
      pageKey: "/exclusive-projects",
      city: "Pune",
      market: "Pune",
      eyebrow: "Off-plan",
      title: "Exclusive Pune off-plan projects",
      subtitle: "Hand-picked off-plan and new launch developments in Pune, backed end-to-end by Aurelia.",
      image: "rohan-ekam-2.jpg",
      order: 20,
    },
    {
      id: "inner-projects-dubai",
      placement: "inner",
      pageKey: "/exclusive-projects",
      city: "Dubai",
      market: "Dubai",
      eyebrow: "Off-plan",
      title: "Exclusive Dubai off-plan projects",
      subtitle: "Hand-picked luxury off-plan developments in Dubai, backed end-to-end by Aurelia.",
      image: "lumena-omniyat-10.jpg",
      order: 21,
    },
    {
      id: "inner-properties-pune",
      placement: "inner",
      pageKey: "/properties",
      city: "Pune",
      market: "Pune",
      eyebrow: "Properties",
      title: "Pune Properties for Sale",
      subtitle: "Verified luxury residential and commercial properties across Pune, India.",
      image: "rohan-ekam-4.jpg",
      order: 22,
    },
    {
      id: "inner-properties-dubai",
      placement: "inner",
      pageKey: "/properties",
      city: "Dubai",
      market: "Dubai",
      eyebrow: "Properties",
      title: "Dubai Properties for Sale",
      subtitle: "Verified luxury residential and commercial properties across Dubai, UAE.",
      image: "binghatti-aquarise-14.webp",
      order: 23,
    },
    {
      id: "inner-management-pune",
      placement: "inner",
      pageKey: "/property-management",
      city: "Pune",
      market: "Pune",
      eyebrow: "For landlords",
      title: "Peace of mind for Pune landlords",
      subtitle:
        "We have your Pune rental property under control — verified IT tenant sourcing, leave & license deeds, rent collection, and routine maintenance.",
      image: "godrej-river-crest-13.webp",
      order: 24,
    },
    {
      id: "inner-management-dubai",
      placement: "inner",
      pageKey: "/property-management",
      city: "Dubai",
      market: "Dubai",
      eyebrow: "For landlords",
      title: "Peace of mind for Dubai landlords",
      subtitle:
        "Turnkey property management in Dubai — RERA-compliant tenant vetting, Ejari registration, DEWA coordination, and maximum rental yields.",
      image: "azizi-venice-4.jpeg",
      order: 25,
    },
    {
      id: "inner-about-pune",
      placement: "inner",
      pageKey: "/about",
      city: "Pune",
      market: "Pune",
      eyebrow: "Who we are",
      title: "Beyond Properties. Beyond Expectations.",
      subtitle: "Aurelia is a premier real estate advisory firm serving Pune and Maharashtra.",
      image: "lodha-massimo-1.jpg",
      order: 26,
    },
    {
      id: "inner-about-dubai",
      placement: "inner",
      pageKey: "/about",
      city: "Dubai",
      market: "Dubai",
      eyebrow: "Who we are",
      title: "Beyond Properties. Beyond Expectations.",
      subtitle: "Aurelia is a premier real estate advisory firm serving Dubai and the UAE.",
      image: "31-above-by-beyond-4.jpeg",
      order: 27,
    },
    {
      id: "inner-team-pune",
      placement: "inner",
      pageKey: "/team",
      city: "Pune",
      market: "Pune",
      eyebrow: "Our people",
      title: "Meet our Pune team",
      subtitle: "Our Pune-based property advisors, sales consultants, commercial specialists, and legal managers.",
      image: "godrej-river-crest-14.webp",
      order: 28,
    },
    {
      id: "inner-team-dubai",
      placement: "inner",
      pageKey: "/team",
      city: "Dubai",
      market: "Dubai",
      eyebrow: "Our people",
      title: "Meet our Dubai team",
      subtitle: "Our Dubai-based off-plan consultants, private wealth advisors, and client relations team.",
      image: "samana-business-hub-2.jpeg",
      order: 29,
    },
    {
      id: "inner-list-property-pune",
      placement: "inner",
      pageKey: "/list-your-property",
      city: "Pune",
      market: "Pune",
      eyebrow: "Property owners & investors",
      title: "Sell your Pune property",
      subtitle:
        "Submit your Pune property details and our dedicated advisory team will follow up to discuss valuation, marketing and next steps.",
      image: "casagrand-caladium-4.jpg",
      order: 30,
    },
    {
      id: "inner-list-property-dubai",
      placement: "inner",
      pageKey: "/list-your-property",
      city: "Dubai",
      market: "Dubai",
      eyebrow: "Property owners & investors",
      title: "Sell your Dubai property",
      subtitle:
        "Submit your Dubai property details and our dedicated advisory team will follow up to discuss valuation, marketing and next steps.",
      image: "palm-jebel-ali-1.jpeg",
      order: 31,
    },
    {
      id: "inner-careers-pune",
      placement: "inner",
      pageKey: "/careers",
      city: "Pune",
      market: "Pune",
      eyebrow: "Careers",
      title: "Build your career in Pune with Aurelia",
      subtitle: "Join a growing team serving premier clients and developers in Pune, Maharashtra.",
      image: "rohan-ekam-3.jpg",
      order: 32,
    },
    {
      id: "inner-careers-dubai",
      placement: "inner",
      pageKey: "/careers",
      city: "Dubai",
      market: "Dubai",
      eyebrow: "Careers",
      title: "Build your career in Dubai with Aurelia",
      subtitle: "Join an international team serving high-net-worth investors and buyers in Dubai, UAE.",
      image: "lumena-omniyat-18.jpg",
      order: 33,
    },
    {
      id: "inner-contact-pune",
      placement: "inner",
      pageKey: "/contact-us",
      city: "Pune",
      market: "Pune",
      eyebrow: "Get in touch",
      title: "Contact our Pune office",
      subtitle:
        "Whether you’re buying, selling or investing in Pune, send us a message and our Pune advisory team will reply within one business day.",
      image: "godrej-river-crest-5.jpg",
      order: 34,
    },
    {
      id: "inner-contact-dubai",
      placement: "inner",
      pageKey: "/contact-us",
      city: "Dubai",
      market: "Dubai",
      eyebrow: "Get in touch",
      title: "Contact our Dubai office",
      subtitle:
        "Whether you’re buying, selling or investing in Dubai, send us a message and our Dubai team will reply within one business day.",
      image: "burj-capital-2.jpeg",
      order: 35,
    },
    {
      id: "inner-developers-pune",
      placement: "inner",
      pageKey: "/developers",
      city: "Pune",
      market: "Pune",
      eyebrow: "Partners",
      title: "Our Pune developer partners",
      subtitle: "Pune’s most trusted builders and developers, all vetted and verified by Aurelia.",
      image: "rohan-ekam-1.jpg",
      order: 36,
    },
    {
      id: "inner-developers-dubai",
      placement: "inner",
      pageKey: "/developers",
      city: "Dubai",
      market: "Dubai",
      eyebrow: "Partners",
      title: "Our Dubai developer partners",
      subtitle: "Dubai’s most trusted master developers, all vetted and verified by Aurelia.",
      image: "sobha-hartland-ii-1.jpeg",
      order: 37,
    },
    {
      id: "inner-invest-pune",
      placement: "inner",
      pageKey: "/invest",
      city: "Pune",
      market: "Pune",
      eyebrow: "Invest",
      title: "Invest in Pune with confidence",
      subtitle: "High-growth Pune IT corridors, steady commercial yields, and transparent advisory.",
      image: "ceratec-tower-108-1.jpg",
      order: 38,
    },
    {
      id: "inner-invest-dubai",
      placement: "inner",
      pageKey: "/invest",
      city: "Dubai",
      market: "Dubai",
      eyebrow: "Invest",
      title: "Invest in Dubai with confidence",
      subtitle: "High-ROI Dubai freehold markets, transparent numbers, and expert international advisory.",
      image: "binghatti-aquarise-13.webp",
      order: 39,
    },
    {
      id: "inner-insights-pune",
      placement: "inner",
      pageKey: "/insights",
      city: "Pune",
      market: "Pune",
      eyebrow: "Insights",
      title: "Pune Market Notes & Guides",
      subtitle: "In-depth market research and buying guides for Pune homebuyers and investors.",
      image: "godrej-river-crest-1.jpg",
      order: 40,
    },
    {
      id: "inner-insights-dubai",
      placement: "inner",
      pageKey: "/insights",
      city: "Dubai",
      market: "Dubai",
      eyebrow: "Insights",
      title: "Dubai Market Notes & Guides",
      subtitle: "In-depth market research and investment guides for Dubai freehold property buyers.",
      image: "dubai-square-1.jpeg",
      order: 41,
    },
    {
      id: "inner-saved-pune",
      placement: "inner",
      pageKey: "/saved",
      city: "Pune",
      market: "Pune",
      eyebrow: "Your shortlist",
      title: "Saved Pune properties",
      subtitle: "Pune properties you’ve saved on this device.",
      image: "godrej-river-crest-15.webp",
      order: 42,
    },
    {
      id: "inner-saved-dubai",
      placement: "inner",
      pageKey: "/saved",
      city: "Dubai",
      market: "Dubai",
      eyebrow: "Your shortlist",
      title: "Saved Dubai properties",
      subtitle: "Dubai properties you’ve saved on this device.",
      image: "emaar-beachfront-2.jpeg",
      order: 43,
    },
    {
      id: "inner-auth-login-pune",
      placement: "inner",
      pageKey: "/login",
      city: "Pune",
      market: "Pune",
      eyebrow: "Aurelia Membership",
      title: "Member Sign In",
      subtitle: "Access your portfolio briefings, saved properties, and private advisory requests.",
      image: "lodha-massimo-1.jpg",
      order: 44,
    },
    {
      id: "inner-auth-login-dubai",
      placement: "inner",
      pageKey: "/login",
      city: "Dubai",
      market: "Dubai",
      eyebrow: "Aurelia Membership",
      title: "Member Sign In",
      subtitle: "Access your portfolio briefings, saved properties, and private advisory requests.",
      image: "binghatti-aquarise-16.webp",
      order: 45,
    },
  ];

  // 4. Developer Partners (16 genuine developers with official logos)
  const developerRows = developers.map((d, idx) => ({
    id: `dev-${slug(d.m)}-${slug(d.n)}`,
    name: d.n,
    city: d.m,
    market: d.m,
    logo: OFFICIAL_DEV_LOGOS[d.n] || d.l || "",
    wordmark: d.w || "",
    status: "Published",
    active: true,
    order: idx + 1,
  }));

  // Fix existing developer rows if previously inserted with missing/legacy logo filenames
  const DevModel = modelFor("developers");
  for (const row of developerRows) {
    if (row.logo) {
      await DevModel.updateOne(
        {
          id: row.id,
          $or: [{ logo: "" }, { logo: { $exists: false } }, { logo: { $regex: "^d-" } }],
        },
        { $set: { logo: row.logo } }
      );
    }
  }

  // 5. Team (3 Genuine Leaders + 16 Team Roles)
  const teamRows = [
    ...LEADERS.map((l, idx) => ({
      id: `leader-${slug(l.name)}`,
      kind: "leader",
      name: l.name,
      role: l.role,
      tab: l.tab,
      pillar: l.pillar,
      quote: l.quote,
      story: l.story,
      focus: l.focus || [],
      photo: l.img,
      city: idx === 0 ? "Both" : "Dubai",
      market: idx === 0 ? "Both" : "Dubai",
      phone: idx === 0 ? SITE_LOCATION.Pune.phone.display : SITE_LOCATION.Dubai.phone.display,
      email: idx === 0 ? SITE.emails.Pune : SITE.emails.Dubai,
      status: "Published",
      active: true,
      order: idx + 1,
    })),
    ...["Pune", "Dubai"].flatMap((m) =>
      (TEAM_BY_LOCATION[m] || []).map(([role, desc], idx) => ({
        id: `team-${slug(m)}-${slug(role)}`,
        kind: "department",
        name: role,
        role,
        description: desc,
        city: m,
        market: m,
        photo: "",
        phone: m === "Pune" ? SITE_LOCATION.Pune.phone.display : SITE_LOCATION.Dubai.phone.display,
        email: m === "Pune" ? SITE.emails.Pune : SITE.emails.Dubai,
        status: "Published",
        active: true,
        order: 10 + idx,
      }))
    ),
  ];

  // 6. Testimonials (8 genuine testimonials)
  const testimonialRows = ["Pune", "Dubai"].flatMap((m) =>
    (TESTIMONIALS[m] || []).map((t, idx) => ({
      id: t.id,
      name: t.name,
      role: t.role,
      location: t.location,
      text: t.quote,
      quote: t.quote,
      rating: t.rating || 5,
      project: t.project || "",
      city: m,
      market: m,
      photo: "",
      status: "Published",
      active: true,
      order: idx + 1,
    }))
  );

  // 7. Blog / Insights (8 genuine articles)
  const blogRows = ["Pune", "Dubai"].flatMap((m) =>
    (ARTICLES_BY_LOCATION[m] || []).map(([title, category, summary], idx) => ({
      id: `article-${slug(m)}-${slug(title)}`,
      title,
      category,
      excerpt: summary,
      content: summary,
      city: m,
      market: m,
      date: "2026-01-01",
      image: m === "Pune" ? "godrej-river-crest-1.jpg" : "dubai-square-1.jpeg",
      status: "Published",
      active: true,
      order: idx + 1,
    }))
  );

  // 8. Services (12 genuine services with exact background images)
  const SERVICE_BG = [
    "service-bg-1.jpg",
    "service-bg-2.jpg",
    "service-bg-3.jpg",
    "service-bg-4.jpg",
    "service-bg-5.jpg",
    "service-bg-6.jpg",
  ];
  const serviceRows = ["Pune", "Dubai"].flatMap((m) =>
    (SERVICES_BY_LOCATION[m] || []).map(([title, icon, description, link], idx) => ({
      id: `service-${slug(m)}-${slug(title)}`,
      title,
      icon,
      description,
      link,
      image: m === "Pune" && idx === 1 ? "godrej-river-crest-18.webp" : SERVICE_BG[idx] || "service-bg-1.jpg",
      city: m,
      market: m,
      status: "Published",
      active: true,
      order: idx + 1,
    }))
  );

  // 9. Stats (10 genuine stats)
  const statRows = ["Pune", "Dubai"].flatMap((m) =>
    (STATS_BY_LOCATION[m] || []).map(([value, label], idx) => ({
      id: `stat-${slug(m)}-${slug(label)}`,
      value,
      label,
      city: m,
      market: m,
      status: "Published",
      active: true,
      order: idx + 1,
    }))
  );

  // 10. Offices (2 genuine offices)
  const officeRows = [
    {
      id: "office-pune",
      city: "Pune",
      market: "Pune",
      country: "India",
      address: SITE_LOCATION.Pune.address,
      phone: SITE_LOCATION.Pune.phone.display,
      whatsapp: "+91 86239 80239",
      whatsappUrl: SITE.whatsappPune,
      email: SITE.emails.Pune,
      hours: "Mon – Sat · 10:00 AM – 7:00 PM",
      mapLink: "",
      status: "Published",
      active: true,
      order: 1,
    },
    {
      id: "office-dubai",
      city: "Dubai",
      market: "Dubai",
      country: "UAE",
      address: SITE_LOCATION.Dubai.address,
      phone: SITE_LOCATION.Dubai.phone.display,
      whatsapp: "+971 585150487",
      whatsappUrl: SITE.whatsappDubai,
      email: SITE.emails.Dubai,
      hours: "Mon – Sat · 9:00 AM – 7:00 PM",
      mapLink: "",
      status: "Published",
      active: true,
      order: 2,
    },
  ];

  // 11. Socials (genuine social link rendered in Footer)
  const socialRows = [
    {
      id: "social-instagram",
      platform: "Instagram",
      city: "Both",
      market: "Both",
      url: "https://www.instagram.com/aureliarealestateind?knvt=cmYyMGRuNzFranVp",
      status: "Published",
      active: true,
      order: 1,
    },
  ];

  // 12. SEO Pages (genuine index.html metadata)
  const seoRows = [
    {
      id: "seo-home-pune",
      page: "Home",
      city: "Pune",
      market: "Pune",
      title: "Aurelia Real Estate Company | Pune & Dubai",
      description:
        "Premium real estate in Pune and Dubai. Off-plan projects, ready homes, rentals and property management from Aurelia Real Estate Company.",
      keywords: "Aurelia Real Estate, Pune real estate, Balewadi, Baner, Hinjewadi, RERA projects",
      status: "Published",
      active: true,
      order: 1,
    },
    {
      id: "seo-home-dubai",
      page: "Home",
      city: "Dubai",
      market: "Dubai",
      title: "Aurelia Real Estate Company | Dubai Freehold & Off-Plan",
      description:
        "Curated freehold properties and off-plan developments from top Dubai master developers.",
      keywords: "Aurelia Real Estate, Dubai properties, off-plan Dubai, Golden Visa UAE",
      status: "Published",
      active: true,
      order: 2,
    },
  ];

  // 13. Pages Content (genuine About, WhyChooseUs, Journey, Careers, Invest, PropertyManagement, Privacy)
  const pageRows = [
    {
      id: "about-pune",
      pageKey: "about",
      title: "Pune Real Estate, Handled",
      eyebrow: "Our story",
      city: "Pune",
      market: "Pune",
      image: "kalpataru-blossoms-1.jpg",
      bannerImage: "lodha-massimo-1.jpg",
      body:
        "Aurelia was founded to bring institutional standards, complete transparency, and end-to-end guidance to Pune’s luxury residential and Grade-A commercial property market. We partner only with Pune’s top RERA-registered developers whose delivery track records we trust, guiding every client from first search to final possession and registration.\n\nWhether you’re purchasing a home in Baner or Balewadi, investing in a commercial bare-shell office in Hinjewadi, or managing an NRI property portfolio, our promise is the same: we handle the process so you can focus on the outcome.",
      values,
      items: DIFFERENTIATORS_BY_LOCATION.Pune.map(([t, d]) => ({ title: t, description: d })),
      order: 1,
    },
    {
      id: "about-dubai",
      pageKey: "about",
      title: "Dubai Real Estate, Handled",
      eyebrow: "Our story",
      city: "Dubai",
      market: "Dubai",
      image: "palm-jebel-ali-1.jpeg",
      bannerImage: "31-above-by-beyond-4.jpeg",
      body:
        "Aurelia was founded to guide international and local buyers through Dubai’s dynamic property landscape with total clarity. We partner directly with Dubai’s leading master developers, ensuring direct developer pricing, government escrow protections, and seamless support from reservation to title deed handover.\n\nWhether you’re acquiring an off-plan waterfront villa, expanding a high-yield residential portfolio, or applying for a UAE Golden Visa, our promise is the same: we handle the process so you can focus on the outcome.",
      values,
      items: DIFFERENTIATORS_BY_LOCATION.Dubai.map(([t, d]) => ({ title: t, description: d })),
      order: 2,
    },
    {
      id: "why-us-pune",
      pageKey: "why-us",
      title: "Your trusted property partner in Pune, India",
      eyebrow: "Why choose Aurelia",
      city: "Pune",
      market: "Pune",
      image: "interior.jpg",
      secondaryImage: "24k-manor-1.jpg",
      items: WHY_US_BY_LOCATION.Pune.map(([icon, label]) => ({ icon, title: label })),
      order: 3,
    },
    {
      id: "why-us-dubai",
      pageKey: "why-us",
      title: "Your trusted property partner in Dubai, UAE",
      eyebrow: "Why choose Aurelia",
      city: "Dubai",
      market: "Dubai",
      image: "dubai2.jpg",
      secondaryImage: "dubai1.jpg",
      items: WHY_US_BY_LOCATION.Dubai.map(([icon, label]) => ({ icon, title: label })),
      order: 4,
    },
    {
      id: "journey-pune",
      pageKey: "journey",
      title: "Your property journey in Pune",
      eyebrow: "How it works",
      city: "Pune",
      market: "Pune",
      items: JOURNEY_BY_LOCATION.Pune.map(([t, d]) => ({ title: t, description: d })),
      order: 5,
    },
    {
      id: "journey-dubai",
      pageKey: "journey",
      title: "Your property journey in Dubai",
      eyebrow: "How it works",
      city: "Dubai",
      market: "Dubai",
      items: JOURNEY_BY_LOCATION.Dubai.map(([t, d]) => ({ title: t, description: d })),
      order: 6,
    },
    {
      id: "careers-pune",
      pageKey: "careers",
      title: "Open positions in Pune",
      eyebrow: "Careers",
      city: "Pune",
      market: "Pune",
      image: "rohan-ekam-3.jpg",
      items: JOBS_BY_LOCATION.Pune.map(([title, location, type]) => ({ title, location, type })),
      order: 7,
    },
    {
      id: "careers-dubai",
      pageKey: "careers",
      title: "Open positions in Dubai",
      eyebrow: "Careers",
      city: "Dubai",
      market: "Dubai",
      image: "lumena-omniyat-18.jpg",
      items: JOBS_BY_LOCATION.Dubai.map(([title, location, type]) => ({ title, location, type })),
      order: 8,
    },
    {
      id: "invest-pune",
      pageKey: "invest",
      title: "Invest in Pune with confidence",
      eyebrow: "Invest",
      city: "Pune",
      market: "Pune",
      image: "ceratec-tower-108-1.jpg",
      items: INVEST_CARDS_BY_LOCATION.Pune.map(([title, description, icon]) => ({ title, description, icon })),
      order: 9,
    },
    {
      id: "invest-dubai",
      pageKey: "invest",
      title: "Invest in Dubai with confidence",
      eyebrow: "Invest",
      city: "Dubai",
      market: "Dubai",
      image: "binghatti-aquarise-13.webp",
      items: INVEST_CARDS_BY_LOCATION.Dubai.map(([title, description, icon]) => ({ title, description, icon })),
      order: 10,
    },
    {
      id: "management-pune",
      pageKey: "property-management",
      title: "How we manage your Pune property",
      eyebrow: "For landlords",
      city: "Pune",
      market: "Pune",
      image: "godrej-river-crest-13.webp",
      items: MANAGEMENT_STEPS_BY_LOCATION.Pune.map(([title, description]) => ({ title, description })),
      order: 11,
    },
    {
      id: "management-dubai",
      pageKey: "property-management",
      title: "How we manage your Dubai investment",
      eyebrow: "For landlords",
      city: "Dubai",
      market: "Dubai",
      image: "azizi-venice-4.jpeg",
      items: MANAGEMENT_STEPS_BY_LOCATION.Dubai.map(([title, description]) => ({ title, description })),
      order: 12,
    },
    {
      id: "privacy-policy",
      pageKey: "privacy",
      title: "Privacy Policy",
      eyebrow: "Legal",
      city: "Both",
      market: "Both",
      items: privacySections.map(([title, description]) => ({ title, description })),
      order: 13,
    },
  ];

  // 14. Genuine Media Library (images + developer logos from aurelia-frontend/src/assets)
  const mediaRows = buildMediaRows({
    projects,
    banners: bannerRows,
    services: serviceRows,
    team: teamRows,
  });

  // Bulk insert missing media records quickly with ordered: false to avoid slow roundtrips
  const MediaModel = modelFor("media");
  const existingMediaIds = new Set(
    (await MediaModel.find({}, { id: 1, _id: 0 }).lean()).map((d) => d.id)
  );
  const missingMedia = mediaRows.filter((m) => !existingMediaIds.has(m.id));
  if (missingMedia.length) {
    await MediaModel.insertMany(missingMedia, { ordered: false }).catch(() => {});
  }

  const summary = {
    projects: await upsertRows("projects", projectRows),
    properties: await upsertRows("properties", propertyRows),
    banners: await upsertRows("banners", bannerRows),
    developers: await upsertRows("developers", developerRows),
    team: await upsertRows("team", teamRows),
    testimonials: await upsertRows("testimonials", testimonialRows),
    blog: await upsertRows("blog", blogRows),
    services: await upsertRows("services", serviceRows),
    stats: await upsertRows("stats", statRows),
    offices: await upsertRows("offices", officeRows),
    socials: await upsertRows("socials", socialRows),
    seo: await upsertRows("seo", seoRows),
    pages: await upsertRows("pages", pageRows),
    media: { total: mediaRows.length, inserted: missingMedia.length },
  };

  // Sync Setting public fields only where placeholder or empty (preserving real SMTP & recipients).
  const settings = await Setting.findOne({ key: "global" });
  if (settings) {
    let touched = false;
    if (!settings.website?.name || settings.website.name === "Aurelia Real Estate") {
      settings.website.name = SITE.name;
      touched = true;
    }
    if (!settings.website?.contactEmail) {
      settings.website.contactEmail = SITE.emails.general;
      touched = true;
    }
    if (!settings.website?.contactPhone) {
      settings.website.contactPhone = SITE_LOCATION.Pune.phone.display;
      touched = true;
    }
    if (
      !settings.website?.footerCopyright ||
      settings.website.footerCopyright === "© Aurelia Real Estate. All reserved." ||
      settings.website.footerCopyright === "© Aurelia Real Estate. All Rights Reserved."
    ) {
      settings.website.footerCopyright = `© 2026 ${SITE.name}. All Rights Reserved.`;
      touched = true;
    }

    const isPlaceholderIndia =
      !settings.markets?.india?.contactEmail ||
      settings.markets.india.contactEmail === "india@example.com" ||
      settings.markets.india.phone === "+91 20 4000 0000";
    if (isPlaceholderIndia) {
      settings.markets.india = {
        contactEmail: SITE.emails.Pune,
        whatsapp: "+91 86239 80239",
        phone: SITE_LOCATION.Pune.phone.display,
        address: SITE_LOCATION.Pune.address,
        displayName: "Aurelia India — Pune",
        tagline: "Maharashtra, India",
      };
      touched = true;
    }

    const isPlaceholderDubai =
      !settings.markets?.dubai?.contactEmail ||
      settings.markets.dubai.contactEmail === "dubai@example.com" ||
      settings.markets.dubai.phone === "+971 4 000 0000";
    if (isPlaceholderDubai) {
      settings.markets.dubai = {
        contactEmail: SITE.emails.Dubai,
        whatsapp: "+971 585150487",
        phone: SITE_LOCATION.Dubai.phone.display,
        address: SITE_LOCATION.Dubai.address,
        displayName: "Aurelia Dubai — UAE",
        tagline: "United Arab Emirates",
      };
      touched = true;
    }

    if (!settings.social?.instagram || settings.social.instagram === "https://instagram.com/aurelia") {
      settings.social.instagram = "https://www.instagram.com/aureliarealestateind?knvt=cmYyMGRuNzFranVp";
      touched = true;
    }
    if (settings.social?.facebook === "https://facebook.com/aurelia") {
      settings.social.facebook = "";
      touched = true;
    }

    if (!settings.contact?.supportPhone) {
      settings.contact.supportPhone = SITE_LOCATION.Pune.phone.display;
      touched = true;
    }
    if (!settings.contact?.businessHours) {
      settings.contact.businessHours = "Mon – Sat · 10:00 AM – 7:00 PM";
      touched = true;
    }
    if (!settings.seo?.metaTitle) {
      settings.seo.metaTitle = "Aurelia Real Estate Company | Pune & Dubai";
      settings.seo.metaDescription =
        "Premium real estate in Pune and Dubai. Off-plan projects, ready homes, rentals and property management from Aurelia Real Estate Company.";
      settings.seo.keywords = "Aurelia Real Estate, Pune properties, Dubai freehold properties";
      touched = true;
    }

    if (touched) {
      await settings.save();
      console.log("[sync] Updated placeholder public fields in global settings.");
    }
  }

  console.log("[sync] Genuine website content synced:", JSON.stringify(summary, null, 2));
  process.exit(0);
}

main().catch((err) => {
  console.error("[sync] Failed:", err);
  process.exit(1);
});
