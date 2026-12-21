import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import type { Developer, Listing, Market, Project } from '@/data/types';
import { projects as staticProjects } from '@/data/projects';
import { listings as staticListings } from '@/data/listings';
import { developers as staticDevelopers } from '@/data/developers';
import { LEADERS as staticLeaders, TEAM_BY_LOCATION as staticTeamRoles, type Leader } from '@/data/team';
import { TESTIMONIALS as staticTestimonials, type Testimonial } from '@/data/testimonials';
import { ARTICLES_BY_LOCATION as staticArticles } from '@/data/articles';
import { SERVICES_BY_LOCATION as staticServices, type ServiceItem, type IconName } from '@/data/services';
import { STATS_BY_LOCATION as staticStats } from '@/data/stats';
import { AMENITIES } from '@/data/amenities';
import { GEO, NEAR_DEFAULT } from '@/data/locations';
import { SITE, SITE_LOCATION } from '@/data/site';
import { DIFFERENTIATORS_BY_LOCATION, values as staticValues } from '@/data/about';
import { JOURNEY_BY_LOCATION, WHY_US_BY_LOCATION } from '@/data/journey';
import { JOBS_BY_LOCATION } from '@/data/careers';
import { INVEST_CARDS_BY_LOCATION, type InvestCard } from '@/data/invest';
import { MANAGEMENT_STEPS_BY_LOCATION } from '@/data/management';
import { privacySections as staticPrivacy } from '@/data/privacy';
import { RATE } from '@/lib/constants';
import { useLocationContext } from '@/contexts/LocationContext';

const BASE = ((import.meta.env.VITE_API_URL as string | undefined) || '').replace(/\/$/, '');

export interface CmsBanner {
  id: string;
  placement?: string;
  pageKey?: string;
  city?: string;
  market?: Market | 'Both';
  eyebrow?: string;
  title?: string;
  subtitle?: string;
  image?: string;
  video?: string;
  projectId?: string;
  ctaLabel?: string;
  ctaLink?: string;
  order?: number;
}

export interface CmsOffice {
  id: string;
  city: Market;
  country?: string;
  address: string;
  phone: string;
  whatsapp?: string;
  whatsappUrl?: string;
  email: string;
  hours?: string;
  mapLink?: string;
}

export interface CmsSocial {
  id: string;
  platform: string;
  city?: Market | 'Both';
  url: string;
}

export interface CmsSeo {
  id: string;
  page: string;
  city?: Market | 'Both';
  title: string;
  description?: string;
  keywords?: string;
}

export interface CmsFaq {
  id: string;
  question: string;
  answer: string;
  city?: Market | 'Both';
}

export interface CmsPageSection {
  id: string;
  pageKey: string;
  city?: Market | 'Both';
  eyebrow?: string;
  title?: string;
  body?: string;
  image?: string;
  secondaryImage?: string;
  bannerImage?: string;
  values?: string[];
  items?: Array<{ title?: string; description?: string; icon?: string; location?: string; type?: string }>;
}

export interface PublicSettings {
  website?: {
    name?: string;
    logoUrl?: string;
    faviconUrl?: string;
    contactEmail?: string;
    contactPhone?: string;
    defaultMarket?: Market;
    maintenanceMode?: boolean;
    footerCopyright?: string;
  };
  markets?: {
    india?: { contactEmail?: string; whatsapp?: string; phone?: string; address?: string; displayName?: string; tagline?: string };
    dubai?: { contactEmail?: string; whatsapp?: string; phone?: string; address?: string; displayName?: string; tagline?: string };
  };
  social?: { instagram?: string; facebook?: string; linkedin?: string; youtube?: string; others?: Array<{ label: string; url: string }> };
  contact?: { supportEmail?: string; supportPhone?: string; businessName?: string; businessHours?: string; indiaAddress?: string; dubaiAddress?: string };
  seo?: { metaTitle?: string; metaDescription?: string; keywords?: string; ogImage?: string; favicon?: string };
}

interface RawRow {
  id: string;
  [k: string]: any;
}

const VALID_ICONS = new Set<IconName>(['Home', 'KeyRound', 'Layers', 'Building2', 'UserRound', 'Globe']);

function matchesMarket(itemMarket: string | undefined, market: Market): boolean {
  return !itemMarket || itemMarket === market || itemMarket === 'Both';
}

function mapProject(r: RawRow): Project {
  const market: Market = (r.city ?? r.market) === 'Dubai' ? 'Dubai' : 'Pune';
  const isPune = market === 'Pune';
  const loc = String(r.location || r.loc || (isPune ? 'Pune' : 'Dubai'));
  const geo = GEO[loc];
  const img = String(r.image || r.img || '');
  const galleryRaw: string[] = Array.isArray(r.gallery) ? r.gallery.filter(Boolean) : [];
  const gallery = img
    ? [img, ...galleryRaw.filter((g) => g !== img)]
    : galleryRaw.length
    ? galleryRaw
    : [];

  let priceNum = Number(r.priceCrOrM ?? r.price ?? 0);
  if (r.startingPrice != null && r.startingPrice !== '' && !Number.isNaN(Number(r.startingPrice))) {
    const rawStarting = Number(r.startingPrice);
    // If CMS updated startingPrice in full INR/AED units, derive Cr / M scale; otherwise keep priceCrOrM if untouched
    const expectedFromCrOrM = Math.round(Number(r.price ?? 0) * (isPune ? 1e7 : 1e6));
    if (r.priceCrOrM != null && rawStarting === Math.round(Number(r.priceCrOrM) * (isPune ? 1e7 : 1e6))) {
      priceNum = Number(r.priceCrOrM);
    } else if (rawStarting !== expectedFromCrOrM) {
      priceNum = rawStarting / (isPune ? 1e7 : 1e6);
    }
  }

  const videos = Array.isArray(r.videos) ? [...r.videos] : [];
  if (r.video && !videos.some((v: any) => v?.url === r.video)) {
    videos.unshift({ kind: 'mp4', url: String(r.video) });
  }

  // CMS stores coords either as [lat, lng] or as the text "lat, lng".
  let coords: [number, number] | null = null;
  if (Array.isArray(r.coords) && r.coords.length === 2 && r.coords.every((n: any) => Number.isFinite(Number(n)))) {
    coords = [Number(r.coords[0]), Number(r.coords[1])];
  } else if (typeof r.coords === 'string' && r.coords.trim()) {
    const parts = r.coords.split(',').map((s: string) => Number(s.trim()));
    if (parts.length === 2 && parts.every((n: number) => Number.isFinite(n))) {
      coords = [parts[0], parts[1]];
    }
  }

  // Floor-plan tabs: accept numbers or numeric strings from the CMS tags editor.
  const beds = Array.isArray(r.beds) && r.beds.length
    ? r.beds.map((b: any) => Number(b)).filter((n: number) => Number.isFinite(n) && n > 0)
    : [];

  return {
    id: r.id,
    name: String(r.name || 'Untitled Project'),
    dev: String(r.developer || r.dev || 'Aurelia Partner'),
    category: r.category === 'Commercial' || r.type === 'Office' || r.type === 'Commercial' ? 'Commercial' : 'Residential',
    loc,
    market,
    tag: String(r.projectStage || r.tag || 'New Launch'),
    bhk: String(r.bhk || r.type || 'Residences'),
    area: String(r.area || 'Size on request'),
    price: Number.isFinite(priceNum) ? priceNum : 0,
    type: String(r.type || 'Apartment'),
    img,
    logo: r.logo ?? null,
    sold: Number(r.sold || 0),
    done: String(r.handover || r.done || 'TBA'),
    beds: beds.length ? beds : [2, 3],
    coords: coords || geo?.c || (isPune ? [18.5204, 73.8567] : [25.2048, 55.2708]),
    near: Array.isArray(r.near) && r.near.length ? r.near : geo?.n || NEAR_DEFAULT[market],
    amenities: Array.isArray(r.amenities) && r.amenities.length ? r.amenities : AMENITIES[market],
    gallery: gallery.length ? gallery : img ? [img] : [],
    desc: String(r.description || r.desc || ''),
    quote: String(r.quote || ''),
    videos,
  };
}

function mapListing(r: RawRow): Listing {
  const market: Market = (r.city ?? r.market) === 'Dubai' ? 'Dubai' : 'Pune';
  const isPune = market === 'Pune';
  const img = String(r.image || r.img || '');
  const galleryRaw: string[] = Array.isArray(r.gallery) ? r.gallery.filter(Boolean) : [];
  const gallery = img
    ? [img, ...galleryRaw.filter((g) => g !== img)]
    : galleryRaw;

  const rawPrice = Number(r.price ?? r.amt ?? 0);
  const amt = rawPrice > 0 ? Math.round(rawPrice) : Number(r.amt || 0);
  const aed = isPune ? Math.round(amt / RATE) : amt;
  const displayPrice =
    r.priceDisplayNum != null && amt === Number(r.amt)
      ? Number(r.priceDisplayNum)
      : Number((amt / (isPune ? 1e7 : 1e6)).toFixed(2));
  const propertyType = String(r.propertyType || r.type || 'Apartment');
  const category =
    r.category === 'Commercial' || propertyType === 'Office' || propertyType === 'Shop'
      ? 'Commercial'
      : 'Residential';

  const videos = Array.isArray(r.videos) ? [...r.videos] : [];
  if (r.video && !videos.some((v: any) => v?.url === r.video)) {
    videos.unshift({ kind: 'mp4', url: String(r.video) });
  }

  return {
    id: r.id,
    status: r.listingStatus === 'rent' ? 'rent' : 'buy',
    market,
    category,
    loc: String(r.area || r.loc || (isPune ? 'Pune' : 'Dubai')),
    project: String(r.project || r.title || ''),
    projectId: String(r.projectId || r.id),
    title: String(r.title || 'Untitled Property'),
    type: propertyType,
    beds: Number(r.beds ?? 2),
    baths: Number(r.baths ?? 2),
    area: Number(r.sqft ?? (typeof r.area === 'number' ? r.area : 1000)),
    areaText: String(r.areaText || (r.sqft ? `${Number(r.sqft).toLocaleString()} sq.ft.` : '')),
    bhk: r.bhk,
    dev: r.dev,
    done: r.done,
    price: displayPrice,
    img,
    gallery: gallery.length ? gallery : img ? [img] : [],
    furn: String(r.furn || 'Unfurnished'),
    desc: String(r.description || r.desc || ''),
    amenities: Array.isArray(r.amenities) && r.amenities.length ? r.amenities : AMENITIES[market],
    tag: String(r.tag || 'For Sale'),
    amt,
    aed,
    videos,
  };
}

export interface SiteContentValue {
  loaded: Record<string, boolean>;
  getProjects: (market?: Market | 'All') => Project[];
  getProjectById: (id: string) => Project | undefined;
  getListings: (market?: Market | 'All') => Listing[];
  getListingById: (id: string) => Listing | undefined;
  getSimilarListings: (id: string, market: Market, n?: number) => Listing[];
  getDevelopers: (market?: Market) => Developer[];
  getLeaders: (market?: Market) => Leader[];
  getTeamRoles: (market: Market) => [string, string][];
  getTestimonials: (market: Market) => Testimonial[];
  getArticles: (market: Market) => [string, string, string, string?][];
  getServices: (market: Market) => ServiceItem[];
  getStats: (market: Market) => [string, string][];
  getBanners: (market: Market, placement?: string) => CmsBanner[];
  getOffices: (market?: Market) => CmsOffice[];
  getSocials: (market?: Market) => CmsSocial[];
  getFaqs: (market?: Market) => CmsFaq[];
  getPageSection: (pageKey: string, market: Market) => CmsPageSection | undefined;
  settings: PublicSettings | null;
}

const defaultOffice = (m: Market): CmsOffice => ({
  id: `office-${m.toLowerCase()}`,
  city: m,
  country: SITE_LOCATION[m].country,
  address: SITE_LOCATION[m].address,
  phone: SITE_LOCATION[m].phone.display,
  whatsapp: m === 'Pune' ? '+91 86239 80239' : '+971 585150487',
  whatsappUrl: SITE_LOCATION[m].whatsapp,
  email: SITE_LOCATION[m].email,
});

export const FALLBACK_VALUE: SiteContentValue = {
  loaded: {},
  getProjects: (market) =>
    !market || market === 'All'
      ? staticProjects
      : staticProjects.filter((p) => p.market === market),
  getProjectById: (id) => staticProjects.find((p) => p.id === id),
  getListings: (market) =>
    !market || market === 'All'
      ? staticListings
      : staticListings.filter((l) => l.market === market),
  getListingById: (id) => staticListings.find((l) => l.id === id),
  getSimilarListings: (id, market, n = 3) =>
    staticListings.filter((l) => l.id !== id && l.market === market).slice(0, n),
  getDevelopers: (market) =>
    !market ? staticDevelopers : staticDevelopers.filter((d) => d.m === market),
  getLeaders: () => staticLeaders,
  getTeamRoles: (market) => staticTeamRoles[market] || staticTeamRoles.Pune,
  getTestimonials: (market) => staticTestimonials[market] || staticTestimonials.Pune,
  getArticles: (market) => staticArticles[market] || staticArticles.Pune,
  getServices: (market) => staticServices[market] || staticServices.Pune,
  getStats: (market) => staticStats[market] || staticStats.Pune,
  getBanners: () => [],
  getOffices: (market) => (market ? [defaultOffice(market)] : [defaultOffice('Pune'), defaultOffice('Dubai')]),
  getSocials: () => [
    {
      id: 'social-instagram',
      platform: 'Instagram',
      city: 'Both',
      url: 'https://www.instagram.com/aureliarealestateind?knvt=cmYyMGRuNzFranVp',
    },
  ],
  getFaqs: () => [],
  getPageSection: () => undefined,
  settings: null,
};

export function mapService(r: RawRow): ServiceItem {
  const iconName = VALID_ICONS.has(r.icon) ? (r.icon as IconName) : 'Home';
  return [
    String(r.title || ''),
    iconName,
    String(r.description || ''),
    String(r.link || '/contact-us'),
    String(r.image || r.img || ''),
  ];
}

export const SiteContentContext = createContext<SiteContentValue>(FALLBACK_VALUE);

export const useSiteContent = () => useContext(SiteContentContext);

const PUBLIC_TYPES = [
  'projects',
  'properties',
  'banners',
  'developers',
  'team',
  'testimonials',
  'blog',
  'services',
  'stats',
  'offices',
  'socials',
  'seo',
  'faqs',
  'pages',
] as const;

export function SiteContentProvider({ children }: { children: React.ReactNode }) {
  const [raw, setRaw] = useState<Record<string, RawRow[]>>({});
  const [loaded, setLoaded] = useState<Record<string, boolean>>({});
  const [settings, setSettings] = useState<PublicSettings | null>(null);
  const { market } = useLocationContext();
  const { pathname } = useLocation();

  useEffect(() => {
    if (!BASE) return;
    let cancelled = false;

    // Hydrate each public collection as soon as it resolves so critical Hero
    // banners never wait behind slower collections (e.g. full properties/projects).
    const loadAll = () => {
      PUBLIC_TYPES.forEach(async (type) => {
        try {
          const res = await fetch(
            `${BASE}/content/public/${type}`,
            type === 'services' || type === 'banners' || type === 'team'
              ? { cache: 'no-store' }
              : undefined
          );
          if (!res.ok) return;
          const data = await res.json();
          if (!cancelled && data?.success && Array.isArray(data.rows)) {
            setRaw((prev) => ({ ...prev, [type]: data.rows as RawRow[] }));
            setLoaded((prev) => ({ ...prev, [type]: true }));
          }
        } catch {
          /* keep static fallback */
        }
      });
    };

    const loadSettings = async () => {
      try {
        const res = await fetch(`${BASE}/settings/public`);
        if (!res.ok) return;
        const data = await res.json();
        if (!cancelled && data?.success && data.settings) {
          setSettings(data.settings);
        }
      } catch {
        /* ignore */
      }
    };

    loadAll();
    loadSettings();
    return () => {
      cancelled = true;
    };
  }, []);

  // Apply dynamic SEO title and meta description when available in MongoDB
  useEffect(() => {
    const routeToPage: Record<string, string> = {
      '/': 'Home',
      '/exclusive-projects': 'Projects',
      '/properties': 'Properties',
      '/about': 'About',
      '/property-management': 'Services',
      '/insights': 'Blog',
      '/contact-us': 'Contact',
    };
    const pageName = routeToPage[pathname];
    const seoRows = loaded.seo ? raw.seo : [];
    const match = seoRows.find(
      (s) => s.page === pageName && (s.city === market || s.city === 'Both' || !s.city)
    );
    if (match?.title) {
      document.title = match.title;
    } else if (settings?.seo?.metaTitle && pathname === '/') {
      document.title = settings.seo.metaTitle;
    }
    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc && (match?.description || (pathname === '/' && settings?.seo?.metaDescription))) {
      metaDesc.setAttribute('content', match?.description || settings?.seo?.metaDescription || '');
    }
  }, [pathname, market, loaded.seo, raw.seo, settings]);

  const value = useMemo<SiteContentValue>(() => {
    const mappedProjects = loaded.projects ? raw.projects.map(mapProject) : staticProjects;
    const mappedListings = loaded.properties ? raw.properties.map(mapListing) : staticListings;

    return {
      loaded,
      settings,
      getProjects: (m) =>
        !m || m === 'All' ? mappedProjects : mappedProjects.filter((p) => p.market === m),
      getProjectById: (id) => mappedProjects.find((p) => p.id === id),
      getListings: (m) =>
        !m || m === 'All' ? mappedListings : mappedListings.filter((l) => l.market === m),
      getListingById: (id) => mappedListings.find((l) => l.id === id),
      getSimilarListings: (id, m, n = 3) =>
        mappedListings.filter((l) => l.id !== id && l.market === m).slice(0, n),

      getDevelopers: (m) => {
        if (!loaded.developers) {
          return !m ? staticDevelopers : staticDevelopers.filter((d) => d.m === m);
        }
        const devs: Developer[] = raw.developers.map((r) => ({
          n: String(r.name || ''),
          m: (r.city ?? r.market) === 'Dubai' ? 'Dubai' : 'Pune',
          l: r.logo ? String(r.logo) : undefined,
          w: r.wordmark ? String(r.wordmark) : undefined,
        }));
        return !m ? devs : devs.filter((d) => d.m === m);
      },

      getLeaders: (m) => {
        if (!loaded.team) return staticLeaders;
        const leaders = raw.team.filter((r) => {
          const isLeaderOrPartner =
            r.kind === 'leader' || r.kind === 'partner' || Boolean(r.quote && r.story);
          if (!isLeaderOrPartner) return false;
          if (!m) return true;
          return matchesMarket(r.city || r.market, m);
        });
        if (!leaders.length) return [];
        return leaders.map((r) => ({
          name: String(r.name || ''),
          role: String(r.role || ''),
          tab: String(r.tab || r.role || ''),
          pillar: String(r.pillar || ''),
          quote: String(r.quote || ''),
          story: String(r.story || r.description || ''),
          focus: Array.isArray(r.focus) ? r.focus : undefined,
          img: String(r.photo || ''),
        }));
      },

      getTeamRoles: (m) => {
        if (!loaded.team) return staticTeamRoles[m] || staticTeamRoles.Pune;
        return raw.team
          .filter((r) => r.kind !== 'leader' && !(r.quote && r.story) && matchesMarket(r.city ?? r.market, m))
          .map((r) => [String(r.role || r.name || ''), String(r.description || r.story || '')] as [string, string]);
      },

      getTestimonials: (m) => {
        if (!loaded.testimonials) return staticTestimonials[m] || staticTestimonials.Pune;
        return raw.testimonials
          .filter((r) => matchesMarket(r.city ?? r.market, m))
          .map((r) => ({
            id: r.id,
            name: String(r.name || ''),
            role: String(r.role || ''),
            location: String(r.location || (m === 'Pune' ? 'Pune' : 'Dubai')),
            quote: String(r.quote || r.text || ''),
            rating: Number(r.rating || 5),
            project: r.project ? String(r.project) : undefined,
            market: m,
          }));
      },

      getArticles: (m) => {
        if (!loaded.blog) return staticArticles[m] || staticArticles.Pune;
        return raw.blog
          .filter((r) => matchesMarket(r.city ?? r.market, m))
          .map(
            (r) =>
              [
                String(r.title || ''),
                String(r.category || 'Market'),
                String(r.excerpt || r.content || ''),
                r.image ? String(r.image) : undefined,
              ] as [string, string, string, string?]
          );
      },

      getServices: (m) => {
        if (!loaded.services) return staticServices[m] || staticServices.Pune;
        return raw.services
          .filter((r) => matchesMarket(r.city ?? r.market, m))
          .map(mapService);
      },

      getStats: (m) => {
        if (!loaded.stats) return staticStats[m] || staticStats.Pune;
        return raw.stats
          .filter((r) => matchesMarket(r.city ?? r.market, m))
          .map((r) => [String(r.value || ''), String(r.label || '')] as [string, string]);
      },

      getBanners: (m, placement) => {
        if (!loaded.banners) return [];
        return raw.banners
          .filter(
            (r) =>
              matchesMarket(r.city ?? r.market, m) &&
              (!placement || r.placement === placement)
          )
          .map((r) => ({ ...r } as CmsBanner));
      },

      getOffices: (m) => {
        if (!loaded.offices) return FALLBACK_VALUE.getOffices(m);
        const list = raw.offices as unknown as CmsOffice[];
        return m ? list.filter((o) => matchesMarket(o.city, m)) : list;
      },

      getSocials: (m) => {
        if (!loaded.socials) return FALLBACK_VALUE.getSocials(m);
        const list = raw.socials as unknown as CmsSocial[];
        return m ? list.filter((s) => matchesMarket(s.city, m)) : list;
      },

      getFaqs: (m) => {
        if (!loaded.faqs) return [];
        const list = raw.faqs as unknown as CmsFaq[];
        return m ? list.filter((f) => matchesMarket(f.city, m)) : list;
      },

      getPageSection: (pageKey, m) => {
        if (!loaded.pages) return undefined;
        return (raw.pages as CmsPageSection[]).find(
          (p) => p.pageKey === pageKey && matchesMarket(p.city, m)
        );
      },
    };
  }, [raw, loaded, settings]);

  return <SiteContentContext.Provider value={value}>{children}</SiteContentContext.Provider>;
}

// Re-export static helper fallbacks for non-component callers
export {
  SITE,
  SITE_LOCATION,
  staticValues,
  DIFFERENTIATORS_BY_LOCATION,
  JOURNEY_BY_LOCATION,
  WHY_US_BY_LOCATION,
  JOBS_BY_LOCATION,
  INVEST_CARDS_BY_LOCATION,
  MANAGEMENT_STEPS_BY_LOCATION,
  staticPrivacy,
};
