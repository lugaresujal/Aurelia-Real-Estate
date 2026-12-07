import { API_BASE, getToken } from "./auth";
import { fileToDataUrl } from "../lib/utils";
import { cacheList, cacheActivities, setCachedActivities, type Row } from "./store";

export class CmsApiError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = "CmsApiError";
    this.status = status;
    this.code = code;
  }
}

export function resolveAssetUrl(
  value?: string | null,
  kind: "image" | "developer" = "image"
): string {
  const raw = String(value || "").trim();
  if (!raw) return "";
  if (/^(https?:)?\/\//i.test(raw) || raw.startsWith("data:") || raw.startsWith("blob:")) {
    return raw;
  }
  if (raw.startsWith("/uploads/") || raw.startsWith("/site-assets/")) {
    return `${API_BASE}${raw}`;
  }
  if (raw.startsWith("/")) {
    return raw;
  }
  const dir = kind === "developer" ? "developer-partners" : "images";
  return `${API_BASE}/site-assets/${dir}/${encodeURIComponent(raw).replace(/%20/g, " ")}`;
}

async function apiFetch<T>(
  path: string,
  init: RequestInit = {}
): Promise<T> {
  const token = getToken();
  if (!token) {
    throw new CmsApiError("Sign in with your backend admin session to load CMS data.", 401, "AUTH_REQUIRED");
  }
  const headers: Record<string, string> = {
    Accept: "application/json",
    Authorization: `Bearer ${token}`,
    ...(init.headers as Record<string, string> | undefined),
  };
  if (init.body && !headers["Content-Type"]) {
    headers["Content-Type"] = "application/json";
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data?.success === false) {
    throw new CmsApiError(
      data?.message || `Request failed (${res.status})`,
      res.status,
      data?.code
    );
  }
  return data as T;
}

function endpointFor(storeKey: string): string {
  if (storeKey === "enquiries") return "/enquiries";
  if (storeKey === "subscribers") return "/subscribe";
  if (storeKey === "adminUsers") return "/admins";
  return `/content/${storeKey}`;
}

export async function cmsList(storeKey: string): Promise<Row[]> {
  const res = await apiFetch<{ success: boolean; rows: Row[] }>(endpointFor(storeKey));
  const rows = Array.isArray(res.rows) ? res.rows : [];
  cacheList(storeKey, rows);
  return rows;
}

export async function cmsCreate(storeKey: string, data: Omit<Row, "id">): Promise<Row> {
  const path =
    storeKey === "enquiries"
      ? "/enquiries/cms"
      : storeKey === "subscribers"
      ? "/subscribe/cms"
      : endpointFor(storeKey);

  const payload = { ...data };
  if (payload.city && !payload.market) payload.market = payload.city;
  if (payload.market && !payload.city) payload.city = payload.market;

  const res = await apiFetch<{ success: boolean; row: Row }>(path, {
    method: "POST",
    body: JSON.stringify(payload),
  });
  const prev = cacheList(storeKey, undefined);
  if (res.row) cacheList(storeKey, [res.row, ...prev.filter((r) => r.id !== res.row.id)]);
  return res.row;
}

export async function cmsUpdate(
  storeKey: string,
  id: string,
  data: Partial<Row>
): Promise<Row> {
  const payload = { ...data };
  if (payload.city && !payload.market) payload.market = payload.city;
  if (payload.market && !payload.city) payload.city = payload.market;

  const res = await apiFetch<{ success: boolean; row: Row }>(
    `${endpointFor(storeKey)}/${encodeURIComponent(id)}`,
    {
      method: "PUT",
      body: JSON.stringify(payload),
    }
  );
  const prev = cacheList(storeKey, undefined);
  if (res.row) {
    cacheList(
      storeKey,
      prev.map((r) => (r.id === id || r.id === res.row.id ? res.row : r))
    );
  }
  return res.row;
}

export async function cmsRemove(storeKey: string, id: string): Promise<void> {
  await apiFetch(`${endpointFor(storeKey)}/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
  const prev = cacheList(storeKey, undefined);
  cacheList(
    storeKey,
    prev.filter((r) => r.id !== id)
  );
}

export async function cmsRemoveMany(storeKey: string, ids: string[]): Promise<number> {
  if (!ids.length) return 0;
  const qs = new URLSearchParams({ ids: ids.join(",") }).toString();
  const res = await apiFetch<{ success: boolean; deleted?: number }>(
    `${endpointFor(storeKey)}?${qs}`,
    { method: "DELETE" }
  );
  const idSet = new Set(ids);
  const prev = cacheList(storeKey, undefined);
  cacheList(
    storeKey,
    prev.filter((r) => !idSet.has(r.id))
  );
  return res.deleted ?? ids.length;
}

export async function cmsRemoveAllEnquiries(market?: string): Promise<number> {
  const params = new URLSearchParams({ all: "true" });
  if (market) params.set("market", market);
  const res = await apiFetch<{ success: boolean; deleted?: number }>(
    `/enquiries?${params.toString()}`,
    { method: "DELETE" }
  );
  const prev = cacheList("enquiries", undefined);
  cacheList(
    "enquiries",
    market ? prev.filter((r) => r.city !== market && r.market !== market) : []
  );
  return res.deleted ?? 0;
}

export async function cmsUploadImage(
  file: File,
  meta: { tag?: string; alt?: string; registerMedia?: boolean } = {}
): Promise<{ url: string; name: string }> {
  const dataUrl = await fileToDataUrl(file);
  const res = await apiFetch<{ success: boolean; url: string; name: string }>("/uploads", {
    method: "POST",
    body: JSON.stringify({
      data: dataUrl,
      name: file.name,
      tag: meta.tag || "Other",
      alt: meta.alt || "",
      registerMedia: meta.registerMedia !== false,
    }),
  });
  return { url: res.url, name: res.name };
}

export async function cmsDeleteUpload(nameOrUrl: string): Promise<void> {
  const filename = nameOrUrl.split("/").pop() || "";
  if (!filename) return;
  await apiFetch(`/uploads/${encodeURIComponent(filename)}`, { method: "DELETE" });
}

export async function cmsListActivities(): Promise<Row[]> {
  try {
    const res = await apiFetch<{ success: boolean; rows: Row[] }>("/activities");
    const rows = Array.isArray(res.rows) ? res.rows : [];
    setCachedActivities(rows);
    return rows;
  } catch {
    return cacheActivities();
  }
}

export async function cmsLogActivity(
  action: "created" | "updated" | "deleted" | "duplicated" | "toggled" | "published" | "unpublished" | "reset" | "login",
  target: string,
  type: string
): Promise<void> {
  if (!getToken()) return;
  try {
    const res = await apiFetch<{ success: boolean; row: Row }>("/activities", {
      method: "POST",
      body: JSON.stringify({ action, target, type }),
    });
    if (res.row) {
      setCachedActivities([res.row, ...cacheActivities()].slice(0, 150));
    }
  } catch {
    /* best-effort activity logging */
  }
}
