// Admin authentication connected to the Aurelia backend (/auth/*).

const KEY = "aurelia_admin_session";
export const ADMIN = { email: "admin@aurelia.com", password: "admin123", name: "Aurelia Admin" };

export const API_BASE = (
  (import.meta.env.VITE_API_URL as string | undefined) || "http://localhost:5000"
).replace(/\/$/, "");

export type Role = "Super Admin" | "Editor" | "Viewer";
export const ROLES: Role[] = ["Super Admin", "Editor", "Viewer"];

export type Session = {
  email: string;
  name: string;
  username?: string;
  role: Role;
  token?: string;
};

// Demo-grade hash (djb2) kept for AdminUsers local store compatibility.
export const hashPassword = (pw: string) => {
  let h = 5381;
  for (let i = 0; i < pw.length; i += 1) h = ((h << 5) + h + pw.charCodeAt(i)) >>> 0;
  return `djb2-${h.toString(16).padStart(8, "0")}`;
};

const saveSession = (s: Session) => {
  localStorage.setItem(KEY, JSON.stringify(s));
  window.dispatchEvent(new Event("aurelia-data"));
};

export const updateSession = (patch: Partial<Session>) => {
  const cur = session();
  if (!cur) return;
  saveSession({ ...cur, ...patch });
};

export const getToken = (): string => session()?.token || "";

export const login = async (email: string, password: string): Promise<boolean> => {
  const e = email.trim().toLowerCase();
  try {
    const res = await fetch(`${API_BASE}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: e, password }),
    });
    const data = await res.json().catch(() => null);
    if (res.ok && data && data.success && data.token && data.admin) {
      saveSession({
        email: data.admin.email,
        name: data.admin.username || data.admin.email,
        username: data.admin.username,
        role: (data.admin.role as Role) || "Super Admin",
        token: data.token,
      });
      return true;
    }
    // Backend responded explicitly (e.g. 401 wrong credentials) — do not bypass with demo creds.
    return false;
  } catch {
    return false;
  }
};

export const logout = () => {
  localStorage.removeItem(KEY);
  window.dispatchEvent(new Event("aurelia-data"));
};

export const session = (): Session | null => {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || "null");
    if (!s) return null;
    if (!s.role) s.role = "Super Admin";
    return s as Session;
  } catch {
    return null;
  }
};

/** Viewers can look but not change anything. */
export const canEdit = () => (session()?.role ?? "Super Admin") !== "Viewer";
/** Only Super Admins manage admin users, settings and reset data. */
export const canManageUsers = () => (session()?.role ?? "Super Admin") === "Super Admin";
