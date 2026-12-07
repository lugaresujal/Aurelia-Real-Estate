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

export function fetchEmailLogs(
  query: EmailLogsQuery = {},
  signal?: AbortSignal
): Promise<EmailLogsResponse> {
  return requestJson<EmailLogsResponse>(`/email-logs${buildQuery(query)}`, signal);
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
  return requestJson<EmailLogDetailResponse>(`/email-logs/${encodeURIComponent(id)}`, signal);
}
