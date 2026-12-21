import { API_BASE, getToken } from "./auth";

export type VisitStatus = "Pending" | "Accepted" | "Cancelled";

export interface VisitHistoryEntry {
  status: string;
  at?: string | null;
  reason?: string;
}

export interface VisitRequest {
  id: string;
  /** Raw MongoDB id as returned by the API (normalized to `id` below). */
  _id?: string;
  name: string;
  email: string;
  phone: string;
  propertyName: string;
  propertyLocation: string;
  visitDate: string;
  visitTime: string;
  visitMode: string;
  guests: string;
  message: string;
  market: string;
  country: string;
  propertyOrProject: string;
  page: string;
  submittedAt?: string;
  createdAt: string;
  visitStatus: VisitStatus;
  visitCancelReason: string;
  visitActionAt?: string | null;
  visitHistory: VisitHistoryEntry[];
  visitEmailStatus: string;
  visitEmailError: string;
}

export interface VisitRequestStats {
  total: number;
  pending: number;
  accepted: number;
  cancelled: number;
}

export interface VisitRequestsQuery {
  page?: number;
  limit?: number;
  q?: string;
  status?: VisitStatus | "all";
}

export interface VisitRequestsResponse {
  success: boolean;
  rows: VisitRequest[];
  total: number;
  page: number;
  pages: number;
  stats: VisitRequestStats;
}

export interface VisitActionEmail {
  delivered: boolean;
  to: string;
  subject: string;
  status: string;
  error: string;
}

export interface VisitActionResponse {
  success: boolean;
  row: VisitRequest;
  email: VisitActionEmail;
}

export class VisitRequestsApiError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = "VisitRequestsApiError";
    this.status = status;
    this.code = code;
  }
}

async function requestJson<T>(path: string, signal?: AbortSignal): Promise<T> {
  const token = getToken();
  if (!token) {
    throw new VisitRequestsApiError(
      "Authentication required to view site visit requests.",
      401,
      "AUTH_REQUIRED"
    );
  }

  const res = await fetch(`${API_BASE}${path}`, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/json",
    },
    signal,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok || data?.success === false) {
    throw new VisitRequestsApiError(
      data?.message || `Request failed (${res.status})`,
      res.status,
      data?.code
    );
  }
  return data as T;
}

async function mutateJson<T>(
  path: string,
  body?: unknown,
  method: "POST" | "DELETE" = "POST"
): Promise<T> {
  const token = getToken();
  if (!token) {
    throw new VisitRequestsApiError(
      "Authentication required to manage site visit requests.",
      401,
      "AUTH_REQUIRED"
    );
  }

  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/json",
      ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok || data?.success === false) {
    throw new VisitRequestsApiError(
      data?.message || `Request failed (${res.status})`,
      res.status,
      data?.code
    );
  }
  return data as T;
}

function buildQuery(params: VisitRequestsQuery = {}): string {
  const sp = new URLSearchParams();
  if (params.page && params.page > 0) sp.set("page", String(params.page));
  if (params.limit && params.limit > 0) sp.set("limit", String(params.limit));
  if (params.q?.trim()) sp.set("q", params.q.trim());
  if (params.status && params.status !== "all") sp.set("status", params.status);
  const qs = sp.toString();
  return qs ? `?${qs}` : "";
}

/** The API stores MongoDB documents (`_id`); the UI reads `id`. */
function normalizeRow<T extends { id?: string; _id?: string }>(row: T): T & { id: string } {
  return { ...row, id: row.id || String(row._id || "") };
}

/** Loads website visit-form submissions (CMS Site Visit Requests section). */
export function fetchVisitRequests(
  query: VisitRequestsQuery = {},
  signal?: AbortSignal
): Promise<VisitRequestsResponse> {
  return requestJson<VisitRequestsResponse>(
    `/visit-requests${buildQuery(query)}`,
    signal
  ).then((res) => ({
    ...res,
    rows: (res.rows || []).map((row) => normalizeRow(row)),
  }));
}

/** Accepts a request (status -> Accepted) and emails the customer. */
export function acceptVisitRequest(id: string): Promise<VisitActionResponse> {
  return mutateJson<VisitActionResponse>(
    `/visit-requests/${encodeURIComponent(id)}/accept`
  ).then((res) => ({ ...res, row: normalizeRow(res.row) }));
}

/** Cancels a request with a mandatory reason and emails the customer. */
export function cancelVisitRequest(
  id: string,
  reason: string
): Promise<VisitActionResponse> {
  return mutateJson<VisitActionResponse>(
    `/visit-requests/${encodeURIComponent(id)}/cancel`,
    { reason }
  ).then((res) => ({ ...res, row: normalizeRow(res.row) }));
}

/** Deletes a single site visit request. */
export function deleteVisitRequest(id: string): Promise<{ success: boolean }> {
  return mutateJson<{ success: boolean }>(
    `/visit-requests/${encodeURIComponent(id)}`,
    undefined,
    "DELETE"
  );
}

/** Deletes all site visit requests (optionally filtered by status). Super Admin only. */
export function deleteAllVisitRequests(
  status?: VisitStatus | "all"
): Promise<{ success: boolean; deleted: number }> {
  const sp = new URLSearchParams({ all: "true" });
  if (status && status !== "all") sp.set("status", status);
  return mutateJson<{ success: boolean; deleted: number }>(
    `/visit-requests?${sp.toString()}`,
    undefined,
    "DELETE"
  );
}
