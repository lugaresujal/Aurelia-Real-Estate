import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Plus,
  Pencil,
  Trash2,
  Search,
  Shield,
  Eye,
  EyeOff,
  ChevronLeft,
  ChevronRight,
  Lock,
  RefreshCw,
} from "lucide-react";
import { canManageUsers, getToken, ROLES, Role, session } from "../api/auth";
import { CmsApiError, cmsCreate, cmsList, cmsLogActivity, cmsRemove, cmsUpdate } from "../api/cms";
import { type Row } from "../api/store";
import { fmtDateTime, cn } from "../lib/utils";
import { Badge, Button, Card, Confirm, Drawer, Empty, PageHeader, inputCls } from "../components/ui";

const PER = 10;

const ROLE_TONES: Record<string, string> = { "Super Admin": "gold", Editor: "blue", Viewer: "gray" };

const ROLE_TILES: Record<string, string> = {
  "Super Admin": "bg-gradient-to-br from-gold to-gold-dark text-white",
  Editor: "bg-gradient-to-br from-lagoon to-lagoon/70 text-white",
  Viewer: "bg-gradient-to-br from-ink to-ink-2 text-gold-light",
};

const LABEL = "mb-1 block text-sm font-semibold text-slate-800 dark:text-slate-100";
const HINT = "mt-1 block text-xs text-slate-500 dark:text-slate-400";
const ICON_BTN =
  "rounded-lg p-2 text-slate-600 transition-all duration-200 hover:scale-110 hover:bg-gold/15 hover:text-gold-dark dark:text-slate-300 dark:hover:text-gold-light";
const ICON_BTN_DANGER =
  "rounded-lg p-2 text-red-600 transition-all duration-200 hover:scale-110 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/10";

export default function AdminUsers() {
  const managed = canManageUsers();
  const me = session();
  const [all, setAll] = useState<Row[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadErr, setLoadErr] = useState("");
  const [saving, setSaving] = useState(false);
  const [q, setQ] = useState("");
  const [roleFilter, setRoleFilter] = useState("All");
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<Row | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [err, setErr] = useState("");
  const [del, setDel] = useState<Row | null>(null);
  const [showPw, setShowPw] = useState(false);

  const refresh = useCallback(async () => {
    if (!managed || !getToken()) return;
    setLoading(true);
    setLoadErr("");
    try {
      const rows = await cmsList("adminUsers");
      setAll(rows);
    } catch (e) {
      setLoadErr(
        e instanceof CmsApiError ? e.message : "Could not load admin users from MongoDB."
      );
    } finally {
      setLoading(false);
    }
  }, [managed]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const rows = useMemo(() => {
    return all.filter((r) => {
      if (roleFilter !== "All" && r.role !== roleFilter) return false;
      if (!q.trim()) return true;
      const s = q.toLowerCase();
      return [r.name, r.username, r.email, r.role].some((v) =>
        String(v ?? "").toLowerCase().includes(s)
      );
    });
  }, [all, q, roleFilter]);

  const pages = Math.max(1, Math.ceil(rows.length / PER));
  const cur = Math.min(page, pages);
  const pageRows = rows.slice((cur - 1) * PER, cur * PER);

  const openNew = () => {
    setEditing({ id: "", name: "", email: "", role: "Editor", active: true, password: "" });
    setIsNew(true);
    setErr("");
    setShowPw(false);
  };

  const openEdit = (r: Row) => {
    setEditing({ ...r, name: r.name || r.username, password: "" });
    setIsNew(false);
    setErr("");
    setShowPw(false);
  };

  const submit = async () => {
    if (!editing || saving) return;
    const name = String(editing.name || "").trim();
    const email = String(editing.email || "").trim().toLowerCase();
    const role = String(editing.role || "Editor") as Role;
    const password = String(editing.password || "");
    if (!name) return setErr("Name is required.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return setErr("Enter a valid email address.");
    if (isNew && password.length < 8) return setErr("Password must be at least 8 characters.");
    if (!isNew && password && password.length < 8)
      return setErr("New password must be at least 8 characters.");

    setSaving(true);
    setErr("");
    try {
      if (isNew) {
        await cmsCreate("adminUsers", {
          name,
          username: name,
          email,
          role,
          password,
          active: editing.active !== false,
        });
        cmsLogActivity("created", `${name} (${role})`, "system");
      } else {
        const patch: Partial<Row> = {
          name,
          username: name,
          email,
          role,
          active: editing.active !== false,
        };
        if (password) patch.password = password;
        await cmsUpdate("adminUsers", editing.id, patch);
        cmsLogActivity("updated", `${name} (${role})`, "system");
      }
      setEditing(null);
      await refresh();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Could not save admin user.");
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!del) return;
    try {
      await cmsRemove("adminUsers", del.id);
      cmsLogActivity("deleted", `${del.name || del.username} (${del.role})`, "system");
      setDel(null);
      await refresh();
    } catch (e) {
      setLoadErr(e instanceof Error ? e.message : "Could not delete admin user.");
      setDel(null);
    }
  };

  if (!managed) {
    return (
      <div className="rise">
        <PageHeader title="Admin Users & Roles" />
        <Card className="relative overflow-hidden p-8 text-center">
          <span className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-gold via-gold-light to-gold-dark" />
          <span className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full bg-gold/15 blur-3xl" />
          <span className="relative mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br from-gold to-gold-dark text-white shadow-lg">
            <Lock size={26} />
          </span>
          <p className="relative mt-3 font-display text-2xl font-semibold text-slate-900 dark:text-slate-50">
            Restricted area
          </p>
          <p className="relative mx-auto mt-1 max-w-md text-sm text-slate-600 dark:text-slate-300">
            Only Super Admins can manage user accounts and roles. Your current role is{" "}
            <strong className="text-slate-900 dark:text-white">{me?.role}</strong>.
          </p>
        </Card>
      </div>
    );
  }

  return (
    <div className="rise">
      <PageHeader
        title="Admin Users & Roles"
        subtitle="MongoDB-backed admin accounts and permissions."
        actions={
          <>
            <Button variant="outline" onClick={refresh} disabled={loading}>
              <RefreshCw size={16} className={loading ? "animate-spin" : ""} /> Refresh
            </Button>
            <Button onClick={openNew}>
              <Plus size={16} /> Add user
            </Button>
          </>
        }
      />

      {loadErr && (
        <div className="mb-4 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-500/30 dark:bg-red-500/15 dark:text-red-200">
          {loadErr}
        </div>
      )}

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        {[
          { role: "Super Admin", desc: "Everything, including users and data reset.", icon: Shield },
          { role: "Editor", desc: "Manage content, listings and enquiries.", icon: Pencil },
          { role: "Viewer", desc: "Read-only access — no edits or deletes.", icon: Eye },
        ].map(({ role, desc, icon: Icon }) => (
          <div
            key={role}
            className="group relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-4 shadow-card transition-all duration-300 hover:-translate-y-1 hover:border-gold/50 hover:shadow-lg dark:border-slate-800 dark:bg-slate-900 dark:hover:border-gold/40"
          >
            <span className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-gold via-gold-light to-gold-dark opacity-70 transition-opacity group-hover:opacity-100" />
            <span className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-gold/10 blur-2xl transition-all duration-500 group-hover:scale-150 group-hover:bg-gold/20" />
            <div className="relative flex items-center gap-2.5">
              <span
                className={`grid h-9 w-9 place-items-center rounded-xl shadow-md transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-3 ${ROLE_TILES[role]}`}
              >
                <Icon size={16} />
              </span>
              <span className="text-sm font-bold text-slate-800 dark:text-slate-100">{role}</span>
            </div>
            <p className="relative mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              {desc}
            </p>
          </div>
        ))}
      </div>

      <Card className="relative overflow-hidden border border-slate-200/80 shadow-card dark:border-slate-800 dark:bg-slate-900">
        <span className="pointer-events-none absolute inset-x-0 top-0 z-10 h-1 bg-gradient-to-r from-gold via-gold-light to-lagoon" />
        <div className="flex flex-wrap items-center gap-3 border-b border-slate-200 bg-gradient-to-b from-white to-sand/60 p-4 pt-5 dark:border-slate-800 dark:from-slate-900 dark:to-slate-900/60">
          <div className="relative min-w-[220px] flex-1">
            <Search
              size={16}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500"
            />
            <input
              className={cn(inputCls, "pl-9")}
              placeholder="Search users…"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {["All", ...ROLES].map((o) => (
              <button
                key={o}
                onClick={() => {
                  setRoleFilter(o);
                  setPage(1);
                }}
                className={cn(
                  "rounded-full px-3.5 py-1 text-xs font-semibold ring-1 transition-all duration-200 hover:-translate-y-0.5",
                  roleFilter === o
                    ? "bg-ink text-white shadow-md ring-ink dark:bg-gold dark:text-ink dark:ring-gold"
                    : "bg-white text-slate-700 ring-slate-200 hover:ring-gold dark:bg-slate-800 dark:text-slate-200 dark:ring-slate-700 dark:hover:ring-gold"
                )}
              >
                {o}
              </button>
            ))}
          </div>
        </div>

        {loading && all.length === 0 ? (
          <div className="px-6 py-14 text-center text-sm text-slate-500">Loading users…</div>
        ) : rows.length === 0 ? (
          <Empty title="No users match" text="Try a different search or role filter." />
        ) : (
          <div className="scroll-thin overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm text-slate-700 dark:text-slate-200">
              <thead className="bg-sand-2/60 text-xs font-bold uppercase tracking-wider text-slate-600 dark:bg-slate-800/70 dark:text-slate-300">
                <tr>
                  <th className="px-4 py-3.5">Name</th>
                  <th className="px-4 py-3.5">Email</th>
                  <th className="px-4 py-3.5">Role</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5">Last login</th>
                  <th className="px-4 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {pageRows.map((r) => {
                  const displayName = String(r.name || r.username || "Admin");
                  const isMe = String(r.email || "").toLowerCase() === String(me?.email || "").toLowerCase();
                  return (
                    <tr key={r.id} className="transition-colors hover:bg-gold/5 dark:hover:bg-gold/10">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-ink to-ink-2 text-[11px] font-bold text-gold-light shadow-sm ring-1 ring-gold/20">
                            {displayName
                              .split(" ")
                              .map((w: string) => w[0])
                              .slice(0, 2)
                              .join("")
                              .toUpperCase()}
                          </span>
                          <div>
                            <p className="font-semibold text-slate-900 dark:text-slate-50">
                              {displayName}
                            </p>
                            {isMe && <span className="text-[11px] font-semibold text-leaf">You</span>}
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">{r.email}</td>
                      <td className="px-4 py-3">
                        <Badge tone={ROLE_TONES[r.role] ?? "gray"}>{r.role}</Badge>
                      </td>
                      <td className="px-4 py-3">
                        <Badge tone={r.active === false ? "red" : "green"}>
                          {r.active === false ? "Disabled" : "Active"}
                        </Badge>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-600 dark:text-slate-400">
                        {r.lastLogin ? fmtDateTime(r.lastLogin) : "Never"}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex gap-0.5">
                          <button
                            aria-label="Edit"
                            title="Edit"
                            onClick={() => openEdit(r)}
                            className={ICON_BTN}
                          >
                            <Pencil size={16} />
                          </button>
                          {!isMe && (
                            <button
                              aria-label="Delete"
                              title="Delete"
                              onClick={() => setDel(r)}
                              className={ICON_BTN_DANGER}
                            >
                              <Trash2 size={16} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50/60 px-4 py-3 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
          <span>
            Showing {pageRows.length} of {rows.length}
          </span>
          {pages > 1 && (
            <div className="flex items-center gap-1">
              <button
                aria-label="Previous page"
                disabled={cur === 1}
                onClick={() => setPage(cur - 1)}
                className="rounded-md p-1.5 text-slate-700 transition-colors hover:bg-gold/15 disabled:opacity-30 dark:text-slate-200"
              >
                <ChevronLeft size={16} />
              </button>
              <span className="rounded-full bg-gold/15 px-3 py-0.5 font-bold text-gold-dark dark:bg-gold/20 dark:text-gold-light">
                {cur} / {pages}
              </span>
              <button
                aria-label="Next page"
                disabled={cur === pages}
                onClick={() => setPage(cur + 1)}
                className="rounded-md p-1.5 text-slate-700 transition-colors hover:bg-gold/15 disabled:opacity-30 dark:text-slate-200"
              >
                <ChevronRight size={16} />
              </button>
            </div>
          )}
        </div>
      </Card>

      <Drawer
        open={!!editing}
        onClose={() => !saving && setEditing(null)}
        title={`${isNew ? "Add" : "Edit"} user`}
        footer={
          <>
            <Button variant="outline" disabled={saving} onClick={() => setEditing(null)}>
              Cancel
            </Button>
            <Button disabled={saving} onClick={submit}>
              {saving ? "Saving…" : isNew ? "Add user" : "Save changes"}
            </Button>
          </>
        }
      >
        {editing && (
          <div className="grid grid-cols-2 gap-x-4 gap-y-4">
            <label className="col-span-2 block">
              <span className={LABEL}>
                Full name<span className="text-red-600 dark:text-red-400"> *</span>
              </span>
              <input
                className={inputCls}
                value={editing.name ?? ""}
                onChange={(e) => setEditing({ ...editing, name: e.target.value })}
              />
            </label>
            <label className="col-span-2 block">
              <span className={LABEL}>
                Email<span className="text-red-600 dark:text-red-400"> *</span>
              </span>
              <input
                type="email"
                className={inputCls}
                value={editing.email ?? ""}
                onChange={(e) => setEditing({ ...editing, email: e.target.value })}
              />
            </label>
            <label className="col-span-1 block">
              <span className={LABEL}>Role</span>
              <select
                className={inputCls}
                value={editing.role ?? "Editor"}
                onChange={(e) => setEditing({ ...editing, role: e.target.value })}
              >
                {ROLES.map((r) => (
                  <option key={r}>{r}</option>
                ))}
              </select>
            </label>
            <div className="col-span-1 flex items-end pb-1">
              <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold text-slate-800 dark:text-slate-100">
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-[#B8903A]"
                  checked={editing.active !== false}
                  onChange={(e) => setEditing({ ...editing, active: e.target.checked })}
                />
                Account active
              </label>
            </div>
            <label className="col-span-2 block">
              <span className={LABEL}>
                {isNew ? "Password" : "New password (leave blank to keep)"}
                {isNew && <span className="text-red-600 dark:text-red-400"> *</span>}
              </span>
              <div className="relative">
                <input
                  type={showPw ? "text" : "password"}
                  className={`${inputCls} pr-10`}
                  placeholder={isNew ? "At least 8 characters" : "••••••••"}
                  value={editing.password ?? ""}
                  onChange={(e) => setEditing({ ...editing, password: e.target.value })}
                />
                <button
                  type="button"
                  aria-label={showPw ? "Hide password" : "Show password"}
                  onClick={() => setShowPw(!showPw)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-slate-500 transition-colors hover:text-gold-dark dark:text-slate-400 dark:hover:text-gold-light"
                >
                  {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
              <span className={HINT}>Passwords are hashed with bcrypt and stored securely in MongoDB.</span>
            </label>
            {err && (
              <p className="col-span-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-300">
                {err}
              </p>
            )}
          </div>
        )}
      </Drawer>

      <Confirm
        open={!!del}
        title={`Delete ${del?.name || del?.username}?`}
        text="They will no longer be able to sign in. This cannot be undone."
        confirmLabel="Delete user"
        onCancel={() => setDel(null)}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
