import { SEED } from "../data/seed";
import { uid } from "../lib/utils";

export type Row = { id: string; [k: string]: any };
const k = (key: string) => `aurelia_${key}`;
const SEED_VERSION = "3";
const KEEP = ["aurelia_admin_session", "aurelia_lang", "aurelia_market", "aurelia_seed_v"];
const mine = () => Object.keys(localStorage).filter((x) => x.startsWith("aurelia_") && !KEEP.includes(x));

// New starter data version → clear old demo data once
if (localStorage.getItem("aurelia_seed_v") !== SEED_VERSION) {
  mine().forEach((x) => localStorage.removeItem(x));
  localStorage.setItem("aurelia_seed_v", SEED_VERSION);
}

const changed = () => window.dispatchEvent(new Event("aurelia-data"));
const save = (key: string, rows: Row[]) => { localStorage.setItem(k(key), JSON.stringify(rows)); changed(); };

export function list(key: string): Row[] {
  const raw = localStorage.getItem(k(key));
  if (raw) { try { return JSON.parse(raw); } catch { /* fall through */ } }
  const seeded = (SEED.lists[key] ?? []).map((r) => ({ ...r }));
  localStorage.setItem(k(key), JSON.stringify(seeded));
  return seeded;
}
// Rows that belong to a market ("Both" and rows without a city show in every market)
export const inMarket = (rows: Row[], market: string) => rows.filter((r) => !r.city || r.city === market || r.city === "Both");

export const create = (key: string, data: Omit<Row, "id">) => {
  const row = { ...data, id: uid(), createdAt: new Date().toISOString() } as Row;
  save(key, [row, ...list(key)]);
  return row;
};
export const update = (key: string, id: string, data: Partial<Row>) =>
  save(key, list(key).map((r) => (r.id === id ? { ...r, ...data } : r)));
export const remove = (key: string, id: string) => save(key, list(key).filter((r) => r.id !== id));
export const removeMany = (key: string, ids: string[]) => save(key, list(key).filter((r) => !ids.includes(r.id)));

export const resetAll = () => { mine().forEach((x) => localStorage.removeItem(x)); changed(); };
export const exportAll = () => {
  const out: Record<string, string | null> = {};
  mine().forEach((x) => (out[x] = localStorage.getItem(x)));
  return JSON.stringify(out, null, 2);
};
