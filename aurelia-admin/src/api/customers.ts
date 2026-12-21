import { API_BASE, getToken } from "./auth";

export interface CustomerItem {
  id: string;
  name: string;
  email: string;
  phone: string;
  countryCode: string;
  avatar: string;
  authProvider: "local" | "google" | "both";
  emailVerified: boolean;
  marketPreference: string;
  active: boolean;
  createdAt?: string | null;
  lastLogin?: string | null;
  enquiryCount: number;
  visitCount: number;
}

export interface CustomerStats {
  total: number;
  active: number;
  inactive: number;
  googleUsers: number;
  localUsers: number;
}

export interface CustomerEnquiryHistory {
  id: string;
  type: string;
  market: string;
  country: string;
  propertyOrProject: string;
  name: string;
  email: string;
  phone: string;
  message: string;
  status: string;
  visitStatus: string;
  visitDate: string;
  visitTime: string;
  visitMode: string;
  submittedAt: string;
}

export interface CustomerSubscriptionHistory {
  id: string;
  email: string;
  market: string;
  country: string;
  status: string;
  subscribedAt: string;
}

export interface CustomersListResponse {
  success: boolean;
  rows: CustomerItem[];
  total: number;
  page: number;
  pages: number;
  stats: CustomerStats;
}

export interface CustomerDetailResponse {
  success: boolean;
  customer: CustomerItem;
  enquiries: CustomerEnquiryHistory[];
  siteVisits: CustomerEnquiryHistory[];
  subscriptions: CustomerSubscriptionHistory[];
}

export interface CustomerUpdatePayload {
  name: string;
  email: string;
  phone?: string;
  countryCode?: string;
  marketPreference?: "Pune" | "Dubai" | "";
  active?: boolean;
}

export class CustomersApiError extends Error {
  status: number;
  code?: string;
  fieldErrors?: Record<string, string>;

  constructor(
    message: string,
    status: number,
    code?: string,
    fieldErrors?: Record<string, string>
  ) {
    super(message);
    this.name = "CustomersApiError";
    this.status = status;
    this.code = code;
    this.fieldErrors = fieldErrors;
  }
}

async function requestJson<T>(
  path: string,
  init: RequestInit = {},
  signal?: AbortSignal
): Promise<T> {
  const token = getToken();
  if (!token) {
    throw new CustomersApiError(
      "Authentication required to view registered customers.",
      401,
      "AUTH_REQUIRED"
    );
  }

  const headers: Record<string, string> = {
    Authorization: `Bearer ${token}`,
    Accept: "application/json",
    ...(init.headers as Record<string, string> | undefined),
  };
  if (init.body && !headers["Content-Type"]) {
    headers["Content-Type"] = "application/json";
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers,
    signal,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok || data?.success === false) {
    throw new CustomersApiError(
      data?.message || `Request failed (${res.status})`,
      res.status,
      data?.code,
      data?.fieldErrors
    );
  }
  return data as T;
}

export function fetchCustomers(
  query: {
    page?: number;
    limit?: number;
    q?: string;
    status?: "all" | "active" | "inactive";
    provider?: "all" | "local" | "google" | "both";
    market?: "all" | "Pune" | "Dubai";
  } = {},
  signal?: AbortSignal
): Promise<CustomersListResponse> {
  const sp = new URLSearchParams();
  if (query.page && query.page > 0) sp.set("page", String(query.page));
  if (query.limit && query.limit > 0) sp.set("limit", String(query.limit));
  if (query.q?.trim()) sp.set("q", query.q.trim());
  if (query.status && query.status !== "all") sp.set("status", query.status);
  if (query.provider && query.provider !== "all") sp.set("provider", query.provider);
  if (query.market && query.market !== "all") sp.set("market", query.market);
  const qs = sp.toString();
  return requestJson<CustomersListResponse>(`/customers${qs ? `?${qs}` : ""}`, {}, signal);
}

export function fetchCustomerDetail(id: string): Promise<CustomerDetailResponse> {
  return requestJson<CustomerDetailResponse>(`/customers/${encodeURIComponent(id)}`);
}

export function updateCustomerStatus(
  id: string,
  active: boolean
): Promise<{ success: boolean; customer: CustomerItem; message: string }> {
  return requestJson(`/customers/${encodeURIComponent(id)}/status`, {
    method: "PATCH",
    body: JSON.stringify({ active }),
  });
}

export function updateCustomer(
  id: string,
  payload: CustomerUpdatePayload
): Promise<{ success: boolean; customer: CustomerItem; message: string }> {
  return requestJson(`/customers/${encodeURIComponent(id)}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export function deleteCustomer(
  id: string
): Promise<{ success: boolean; id: string; message: string }> {
  return requestJson(`/customers/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}
