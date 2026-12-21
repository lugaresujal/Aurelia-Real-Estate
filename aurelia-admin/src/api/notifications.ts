// CMS bell notifications — connected to the backend /notifications API.
// Real-time via SSE (`GET /notifications/stream`), with polling handled by the caller
// whenever the stream is unavailable.

import { API_BASE, getToken } from "./auth";

export type NotificationMarket = "Pune" | "Dubai" | "Both";

export interface NotificationRow {
  id: string;
  category?: "enquiry" | "visit" | "newsletter" | "activity";
  type?: string;
  title: string;
  customerName?: string;
  phone?: string;
  email?: string;
  enquiryType?: string;
  propertyOrProject?: string;
  country?: string;
  market?: NotificationMarket;
  message?: string;
  fields?: Record<string, string>;
  source?: string;
  page?: string;
  targetPath?: string;
  refId?: string;
  refCollection?: string;
  read?: boolean;
  readAt?: string | null;
  submittedAt?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface UnreadCounts {
  total: number;
  pune: number;
  dubai: number;
  both?: number;
}

export interface NotificationListResponse {
  success: boolean;
  notifications: NotificationRow[];
  total: number;
  page: number;
  pages: number;
  limit: number;
  unread: UnreadCounts;
  database?: string;
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getToken();
  if (!token) throw new Error("Sign in with your backend admin session to load notifications.");

  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      Accept: "application/json",
      ...(init.body ? { "Content-Type": "application/json" } : {}),
      Authorization: `Bearer ${token}`,
      ...(init.headers as Record<string, string> | undefined),
    },
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok || data?.success === false) {
    throw new Error(data?.message || `Request failed (${res.status})`);
  }
  return data as T;
}

export const listNotifications = (opts: {
  market?: string;
  status?: "all" | "read" | "unread";
  category?: string;
  q?: string;
  page?: number;
  limit?: number;
} = {}): Promise<NotificationListResponse> => {
  const params = new URLSearchParams();
  if (opts.market && opts.market !== "all") params.set("market", opts.market);
  if (opts.status && opts.status !== "all") params.set("status", opts.status);
  if (opts.category && opts.category !== "all") params.set("category", opts.category);
  if (opts.q) params.set("q", opts.q);
  if (opts.page) params.set("page", String(opts.page));
  params.set("limit", String(opts.limit ?? 30));
  return request<NotificationListResponse>(`/notifications?${params.toString()}`);
};

export const fetchUnreadCount = (): Promise<{ success: boolean; unread: UnreadCounts }> =>
  request<{ success: boolean; unread: UnreadCounts }>("/notifications/unread-count");

export const markNotificationRead = (
  id: string,
  read = true
): Promise<{ success: boolean; notification: NotificationRow; unread: UnreadCounts }> =>
  request(`/notifications/${encodeURIComponent(id)}/read`, {
    method: "PATCH",
    body: JSON.stringify({ read }),
  });

export const markAllNotificationsRead = (
  market?: string
): Promise<{ success: boolean; modified: number; unread: UnreadCounts }> =>
  request("/notifications/read-all", {
    method: "PATCH",
    body: JSON.stringify(market && market !== "all" ? { market } : {}),
  });

export const deleteNotification = (
  id: string
): Promise<{ success: boolean; unread: UnreadCounts }> =>
  request(`/notifications/${encodeURIComponent(id)}`, { method: "DELETE" });

export const deleteAllNotifications = (): Promise<{
  success: boolean;
  deleted: number;
  unread: UnreadCounts;
  message?: string;
}> => request("/notifications?all=true", { method: "DELETE" });

export interface NotificationStreamHandlers {
  /** SSE connection established (or re-established). */
  onOpen?: () => void;
  /** Stream dropped — caller should start its polling fallback. */
  onError?: () => void;
  /** A brand new notification was created. */
  onNotification?: (notification: NotificationRow, unread?: UnreadCounts | null) => void;
  /** A notification was read/deleted elsewhere (or another admin acted). */
  onRefresh?: (payload: {
    action?: string;
    id?: string;
    read?: boolean;
    unread?: UnreadCounts;
  }) => void;
}

/**
 * Opens the backend SSE stream. Returns a cleanup function.
 * EventSource authenticates with `?token=` because it cannot set headers.
 */
export function openNotificationStream(handlers: NotificationStreamHandlers): () => void {
  const token = getToken();
  if (!token || typeof EventSource === "undefined") {
    handlers.onError?.();
    return () => {};
  }

  const source = new EventSource(
    `${API_BASE}/notifications/stream?token=${encodeURIComponent(token)}`
  );

  const parse = (e: Event): any => {
    try {
      return JSON.parse((e as MessageEvent).data);
    } catch {
      return null;
    }
  };

  source.onopen = () => handlers.onOpen?.();
  source.onerror = () => handlers.onError?.();

  source.addEventListener("connected", (e) => {
    const data = parse(e);
    if (data?.unread) handlers.onOpen?.();
  });
  source.addEventListener("notification", (e) => {
    const data = parse(e);
    if (data?.notification) handlers.onNotification?.(data.notification, data.unread);
  });
  source.addEventListener("refresh", (e) => {
    const data = parse(e);
    if (data) handlers.onRefresh?.(data);
  });

  return () => {
    source.onopen = null;
    source.onerror = null;
    source.close();
  };
}
