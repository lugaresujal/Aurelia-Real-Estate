import { API_BASE, getToken } from "./auth";

export type EmailLogStatus = "pending" | "sent" | "delivered" | "failed" | "skipped";

export interface EmailLogStats {
  total: number;
  sent: number;
  delivered: number;
  pending: number;
  failed: number;
  skipped: number;
}

export interface EmailLogItem {
  id: string;
  /** Raw MongoDB id as returned by the API (normalized to `id` below). */
  _id?: string;
  attemptKey?: string;
  enquiryId?: string | null;
  type: string;
  typeLabel?: string;
  scope?: string;
  country?: string;
  market?: string;
  to: string;
  from: string;
  replyTo?: string;
  subject: string;
  status: EmailLogStatus;
  provider?: string;
  messageId?: string;
  error?: string;
  note?: string;
  /** Customer who submitted the enquiry (notification scope). */
  customerEmail?: string;
  /** Project / property the enquiry refers to (CMS title). */
  propertyOrProject?: string;
  attemptedAt?: string;
  completedAt?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface EmailLogDetail extends EmailLogItem {
  html?: string;
  text?: string;
}

export interface EmailLogsQuery {
  page?: number;
  limit?: number;
  q?: string;
  status?: EmailLogStatus | "all";
  country?: "all" | "India" | "Dubai";
  from?: string;
  to?: string;
  since?: string;
}

export interface EmailLogsResponse {
  success: boolean;
  logs: EmailLogItem[];
  total: number;
  page: number;
  pages: number;
  limit: number;
  stats: EmailLogStats;
  database: "connected" | "disconnected";
  generatedAt: string;
}

export interface EmailLogDetailResponse {
  success: boolean;
  log: EmailLogDetail;
  database?: "connected" | "disconnected";
}

/** Only these fields may be edited — system fields are rejected by the API. */
export interface EmailLogUpdatePayload {
  to?: string;
  from?: string;
  subject?: string;
  status?: EmailLogStatus;
  note?: string;
  typeLabel?: string;
}

export interface EmailLogUpdateResponse {
  success: boolean;
  log: EmailLogDetail;
}

export interface EmailLogDeleteResponse {
  success: boolean;
  id?: string;
  message?: string;
}

export interface EmailLogDeleteAllResponse {
  success: boolean;
  deletedCount?: number;
  message?: string;
}

export interface EmailLogStatsResponse {
  success: boolean;
  stats: EmailLogStats;
  database: "connected" | "disconnected";
  generatedAt: string;
}

export class EmailLogsApiError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = "EmailLogsApiError";
    this.status = status;
    this.code = code;
  }
}

async function requestJson<T>(path: string, signal?: AbortSignal): Promise<T> {
  const token = getToken();
  if (!token) {
    throw new EmailLogsApiError("Authentication required to view email logs.", 401, "AUTH_REQUIRED");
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
    throw new EmailLogsApiError(
      data?.message || `Request failed (${res.status})`,
      res.status,
      data?.code
    );
  }
  return data as T;
}

function buildQuery(params: EmailLogsQuery = {}): string {
  const sp = new URLSearchParams();
  if (params.page && params.page > 0) sp.set("page", String(params.page));
  if (params.limit && params.limit > 0) sp.set("limit", String(params.limit));
  if (params.q?.trim()) sp.set("q", params.q.trim());
  if (params.status && params.status !== "all") sp.set("status", params.status);
  if (params.country && params.country !== "all") sp.set("country", params.country);
  if (params.from?.trim()) sp.set("from", params.from.trim());
  if (params.to?.trim()) sp.set("to", params.to.trim());
  if (params.since?.trim()) sp.set("since", params.since.trim());
  const qs = sp.toString();
  return qs ? `?${qs}` : "";
}

/** The API stores MongoDB documents (`_id`); the UI reads `id`. */
function normalizeLog<T extends { id?: string; _id?: string }>(log: T): T & { id: string } {
  return { ...log, id: log.id || String(log._id || "") };
}

async function mutateJson<T>(
  path: string,
  method: "PATCH" | "DELETE",
  body?: unknown
): Promise<T> {
  const token = getToken();
  if (!token) {
    throw new EmailLogsApiError("Authentication required to manage email logs.", 401, "AUTH_REQUIRED");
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
    throw new EmailLogsApiError(
      data?.message || `Request failed (${res.status})`,
      res.status,
      data?.code
    );
  }
  return data as T;
}

export function fetchEmailLogs(
  query: EmailLogsQuery = {},
  signal?: AbortSignal
): Promise<EmailLogsResponse> {
  return requestJson<EmailLogsResponse>(`/email-logs${buildQuery(query)}`, signal).then((res) => ({
    ...res,
    logs: (res.logs || []).map((log) => normalizeLog(log)),
  }));
}

export function fetchEmailLogStats(
  query: Pick<EmailLogsQuery, "q" | "country" | "from" | "to" | "since"> = {},
  signal?: AbortSignal
): Promise<EmailLogStatsResponse> {
  return requestJson<EmailLogStatsResponse>(`/email-logs/stats${buildQuery(query)}`, signal);
}

export function fetchEmailLogDetail(
  id: string,
  signal?: AbortSignal
): Promise<EmailLogDetailResponse> {
  return requestJson<EmailLogDetailResponse>(
    `/email-logs/${encodeURIComponent(id)}`,
    signal
  ).then((res) => ({ ...res, log: normalizeLog(res.log) }));
}

/** Saves operator edits to an existing email log record. */
export function updateEmailLog(
  id: string,
  patch: EmailLogUpdatePayload
): Promise<EmailLogUpdateResponse> {
  return mutateJson<EmailLogUpdateResponse>(
    `/email-logs/${encodeURIComponent(id)}`,
    "PATCH",
    patch
  ).then((res) => ({ ...res, log: normalizeLog(res.log) }));
}

/** Permanently deletes one email log record. */
export function deleteEmailLog(id: string): Promise<EmailLogDeleteResponse> {
  return mutateJson<EmailLogDeleteResponse>(
    `/email-logs/${encodeURIComponent(id)}`,
    "DELETE"
  );
}

/** Permanently deletes every email log record in the database. */
export function deleteAllEmailLogs(): Promise<EmailLogDeleteAllResponse> {
  return mutateJson<EmailLogDeleteAllResponse>(`/email-logs`, "DELETE");
}
