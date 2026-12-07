import { API_BASE, getToken, updateSession } from "./auth";

export class ApiError extends Error {
  status: number;
  code?: string;
  constructor(message: string, status = 500, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export interface AdminProfile {
  email: string;
  username: string;
  role: "Super Admin" | "Editor" | "Viewer";
  createdAt: string;
  lastLogin: string | null;
  tokenVersion: number;
}

export interface FailedLoginEntry {
  at: string;
  ip: string;
}

export interface LoginActivity {
  lastLogin: string | null;
  failedLogins: FailedLoginEntry[];
}

export interface MarketConfig {
  contactEmail: string;
  whatsapp: string;
  phone: string;
  address: string;
  displayName: string;
  tagline: string;
}

export interface SocialOtherLink {
  label: string;
  url: string;
}

export interface SettingsData {
  website: {
    name: string;
    logoUrl: string;
    faviconUrl: string;
    contactEmail: string;
    contactPhone: string;
    defaultMarket: "Pune" | "Dubai";
    maintenanceMode: boolean;
    footerCopyright: string;
  };
  markets: {
    india: MarketConfig;
    dubai: MarketConfig;
  };
  email: {
    host: string;
    port: number;
    secure: boolean;
    user: string;
    fromEmail: string;
    fromName: string;
    indiaRecipient: string;
    dubaiRecipient: string;
    smtpPassSet?: boolean;
    smtpPassSource?: "settings" | "env" | "none";
    smtpUserSet?: boolean;
  };
  notifications: {
    newEnquiryEmail: boolean;
    newsletterEmail: boolean;
    customerConfirmation: boolean;
  };
  social: {
    instagram: string;
    facebook: string;
    linkedin: string;
    youtube: string;
    others: SocialOtherLink[];
  };
  contact: {
    supportEmail: string;
    supportPhone: string;
    businessName: string;
    businessHours: string;
    indiaAddress: string;
    dubaiAddress: string;
  };
  seo: {
    metaTitle: string;
    metaDescription: string;
    keywords: string;
    ogImage: string;
    favicon: string;
    gaId: string;
    searchConsole: string;
  };
  lastBackupAt?: string | null;
  updatedBy?: string;
  updatedAt?: string;
}

export type SettingsSectionKey =
  | "website"
  | "markets"
  | "email"
  | "notifications"
  | "social"
  | "contact"
  | "seo";

export interface ActivityLogRow {
  _id: string;
  adminEmail: string;
  adminName: string;
  action: string;
  section: string;
  detail: string;
  createdAt: string;
}

export interface SystemStatus {
  database: "connected" | "disconnected";
  databaseName: string;
  smtpConfigured: boolean;
  smtpSource: "settings" | "env";
  settingsSaved: boolean;
  settingsUpdatedBy: string;
  settingsUpdatedAt: string | null;
  counts: { enquiries: number; subscribers: number } | null;
  backups: string;
  lastBackup: string | null;
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...((init.headers as Record<string, string>) || {}),
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, { ...init, headers });
  } catch {
    throw new ApiError(
      "Could not reach the Aurelia backend server. Make sure the backend is running.",
      0,
      "network_error",
    );
  }

  const json = await res.json().catch(() => null);
  if (!res.ok) {
    throw new ApiError(
      (json && json.message) || `Request failed (${res.status})`,
      res.status,
      json && json.code,
    );
  }
  return json as T;
}

export async function fetchMe(): Promise<{ admin: AdminProfile; loginActivity: LoginActivity }> {
  return request("/auth/me");
}

export async function updateProfile(payload: {
  currentPassword: string;
  username?: string;
  email?: string;
}): Promise<{ admin: AdminProfile; message: string }> {
  const res = await request<{ success: boolean; admin: AdminProfile; message: string }>(
    "/auth/profile",
    { method: "POST", body: JSON.stringify(payload) },
  );
  updateSession({
    email: res.admin.email,
    name: res.admin.username,
    username: res.admin.username,
  });
  return res;
}

export async function changePassword(payload: {
  currentPassword: string;
  newPassword: string;
}): Promise<{ token: string; admin: AdminProfile; message: string }> {
  const res = await request<{
    success: boolean;
    token: string;
    admin: AdminProfile;
    message: string;
  }>("/auth/password", { method: "POST", body: JSON.stringify(payload) });
  if (res.token) {
    updateSession({ token: res.token });
  }
  return res;
}

export async function logoutAllSessions(): Promise<{ token: string; message: string }> {
  const res = await request<{ success: boolean; token: string; message: string }>(
    "/auth/logout-all",
    { method: "POST" },
  );
  if (res.token) {
    updateSession({ token: res.token });
  }
  return res;
}

export async function fetchSettings(): Promise<{ settings: SettingsData }> {
  return request("/settings");
}

export async function saveSettingsSection<K extends SettingsSectionKey>(
  section: K,
  data: Record<string, unknown>,
): Promise<{ settings: SettingsData; message: string }> {
  return request("/settings", {
    method: "PUT",
    body: JSON.stringify({ section, data }),
  });
}

export async function sendTestEmail(to: string): Promise<{
  success: boolean;
  dev: boolean;
  to: string;
  smtpSource: string;
  message: string;
}> {
  return request("/settings/email/test", {
    method: "POST",
    body: JSON.stringify({ to }),
  });
}

export async function fetchSettingsActivity(): Promise<{
  activities: ActivityLogRow[];
  database: "connected" | "disconnected";
}> {
  return request("/settings/activity");
}

export async function fetchSettingsStatus(): Promise<{ status: SystemStatus }> {
  return request("/settings/status");
}

export async function exportSettingsBackup(): Promise<{
  exportedAt: string;
  settings: SettingsData;
}> {
  return request("/settings/export");
}

export async function exportEnquiriesBackup(): Promise<{
  exportedAt: string;
  count: number;
  enquiries: Record<string, unknown>[];
}> {
  return request("/settings/export/enquiries");
}

export async function exportSubscribersBackup(): Promise<{
  exportedAt: string;
  count: number;
  subscribers: Record<string, unknown>[];
}> {
  return request("/settings/export/subscribers");
}
