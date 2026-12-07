import { API_BASE, getToken } from "./auth";

export type Row = { id: string; [k: string]: any };

// In-memory runtime cache synced from MongoDB APIs (never used as primary persistence).
const MEM_LISTS = new Map<string, Row[]>();
let MEM_ACTIVITIES: Row[] = [];

const changed = () => window.dispatchEvent(new Event("aurelia-data"));

// Purge any legacy browser localStorage CMS seed data from prior versions cleanly.
const LEGACY_KEYS = [
  "aurelia_banners",
  "aurelia_projects",
  "aurelia_properties",
  "aurelia_enquiries",
  "aurelia_siteVisits",
  "aurelia_clients",
  "aurelia_team",
  "aurelia_services",
  "aurelia_stats",
  "aurelia_offices",
  "aurelia_socials",
  "aurelia_seo",
  "aurelia_testimonials",
  "aurelia_blog",
  "aurelia_faqs",
  "aurelia_tasks",
  "aurelia_subscribers",
  "aurelia_media",
  "aurelia_adminUsers",
  "aurelia_activityLog",
  "aurelia_seed_v",
];
try {
  LEGACY_KEYS.forEach((key) => localStorage.removeItem(key));
} catch {
  /* ignore */
}

export function cacheList(key: string, rows?: Row[]): Row[] {
  if (rows !== undefined) {
    MEM_LISTS.set(key, rows);
    changed();
    return rows;
  }
  return MEM_LISTS.get(key) ?? [];
}

export function list(key: string): Row[] {
  return MEM_LISTS.get(key) ?? [];
}

export function inMarket(rows: Row[], market: string): Row[] {
  return rows.filter((r) => {
    const m = r.city ?? r.market;
    return !m || m === market || m === "Both";
  });
}

export function cacheActivities(): Row[] {
  return MEM_ACTIVITIES;
}

export function setCachedActivities(rows: Row[]): void {
  MEM_ACTIVITIES = rows;
  changed();
}

export function listActivities(): Row[] {
  return MEM_ACTIVITIES;
}

export function logActivity(
  action: "created" | "updated" | "deleted" | "duplicated" | "toggled" | "reset" | "login",
  target: string,
  type: string
): void {
  const token = getToken();
  if (!token) return;
  fetch(`${API_BASE}/activities`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ action, target, type }),
  })
    .then((r) => r.json())
    .then((res) => {
      if (res?.row) {
        MEM_ACTIVITIES = [res.row, ...MEM_ACTIVITIES].slice(0, 150);
        changed();
      }
    })
    .catch(() => {});
}

export const resetAll = () => {
  MEM_LISTS.clear();
  MEM_ACTIVITIES = [];
  changed();
};

export const exportAll = () => {
  const out: Record<string, Row[]> = {};
  MEM_LISTS.forEach((v, k) => {
    out[k] = v;
  });
  return JSON.stringify(out, null, 2);
};
