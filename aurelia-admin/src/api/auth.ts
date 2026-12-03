// Frontend-only auth. Replace with a real API later.
const KEY = "aurelia_admin_session";
export const ADMIN = { email: "admin@aurelia.com", password: "admin123", name: "Aurelia Admin" };

export const login = (email: string, password: string) => {
  if (email.trim().toLowerCase() === ADMIN.email && password === ADMIN.password) {
    localStorage.setItem(KEY, JSON.stringify({ email, name: ADMIN.name }));
    return true;
  }
  return false;
};
export const logout = () => localStorage.removeItem(KEY);
export const session = (): { email: string; name: string } | null => {
  try { return JSON.parse(localStorage.getItem(KEY) || "null"); } catch { return null; }
};
