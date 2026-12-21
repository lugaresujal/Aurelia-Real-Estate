import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import {
  CalendarCheck,
  Eye,
  FilterX,
  Inbox,
  Lock,
  Mail,
  Pencil,
  Phone,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  UserCheck,
  Users,
  UserX,
  X,
  XCircle,
} from "lucide-react";
import { canEdit, getToken, login, session } from "../api/auth";
import {
  CustomerDetailResponse,
  CustomerItem,
  CustomersApiError,
  CustomerStats,
  deleteCustomer,
  fetchCustomerDetail,
  fetchCustomers,
  updateCustomer,
  updateCustomerStatus,
} from "../api/customers";
import { cmsLogActivity } from "../api/cms";
import { Badge, Button, Card, Confirm, Drawer, Empty, inputCls, PageHeader, Toggle } from "../components/ui";
import { fmtDateTime, timeAgo } from "../lib/utils";

const EMPTY_STATS: CustomerStats = {
  total: 0,
  active: 0,
  inactive: 0,
  googleUsers: 0,
  localUsers: 0,
};

function providerLabel(p: CustomerItem["authProvider"]) {
  if (p === "both") return "Email & Google";
  if (p === "google") return "Google";
  return "Email";
}

function splitPhoneInput(rawPhone: string, rawCode: string): { countryCode: string; phone: string } {
  const code = (rawCode || "").trim();
  const full = (rawPhone || "").trim();
  if (!full) return { countryCode: code, phone: "" };
  if (code && full.startsWith(code)) {
    return { countryCode: code, phone: full.slice(code.length).trim() };
  }
  const match = full.match(/^(\+\d{1,4})\s+(.+)$/);
  if (match) {
    return { countryCode: code || match[1], phone: match[2].trim() };
  }
  return { countryCode: code, phone: full };
}

export default function Customers() {
  const [hasAuth, setHasAuth] = useState<boolean>(() => Boolean(getToken()));
  const [authEmail, setAuthEmail] = useState<string>(() => session()?.email || "");
  const [authPw, setAuthPw] = useState("");
  const [authErr, setAuthErr] = useState("");
  const [authBusy, setAuthBusy] = useState(false);

  const [qInput, setQInput] = useState("");
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<"all" | "active" | "inactive">("all");
  const [provider, setProvider] = useState<"all" | "local" | "google" | "both">("all");
  const [marketFilter, setMarketFilter] = useState<"all" | "Pune" | "Dubai">("all");
  const [page, setPage] = useState(1);
  const limit = 15;

  const [rows, setRows] = useState<CustomerItem[]>([]);
  const [stats, setStats] = useState<CustomerStats>(EMPTY_STATS);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const [detail, setDetail] = useState<CustomerDetailResponse | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const [toggleTarget, setToggleTarget] = useState<CustomerItem | null>(null);
  const [actingId, setActingId] = useState<string | null>(null);
  const [editTarget, setEditTarget] = useState<CustomerItem | null>(null);
  const [editName, setEditName] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editCountryCode, setEditCountryCode] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editMarket, setEditMarket] = useState<"Pune" | "Dubai" | "">("");
  const [editActive, setEditActive] = useState(true);
  const [editSaving, setEditSaving] = useState(false);
  const [editError, setEditError] = useState("");
  const [editFieldErrors, setEditFieldErrors] = useState<Record<string, string>>({});
  const [deleteTarget, setDeleteTarget] = useState<CustomerItem | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [flash, setFlash] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const editable = canEdit();

  useEffect(() => {
    const t = window.setTimeout(() => {
      setQ(qInput);
      setPage(1);
    }, 250);
    return () => window.clearTimeout(t);
  }, [qInput]);

  const loadRows = useCallback(
    async (isManualRefresh = false) => {
      if (!getToken()) {
        setHasAuth(false);
        return;
      }

      abortRef.current?.abort();
      const ctrl = new AbortController();
      abortRef.current = ctrl;

      if (isManualRefresh) setRefreshing(true);
      else setLoading(true);
      setError("");

      try {
        const res = await fetchCustomers(
          { page, limit, q, status, provider, market: marketFilter },
          ctrl.signal
        );
        setRows(res.rows || []);
        setStats(res.stats || EMPTY_STATS);
        setTotal(res.total || 0);
        setPages(Math.max(1, res.pages || 1));
        setHasAuth(true);
      } catch (err) {
        if ((err as Error)?.name === "AbortError") return;
        if (err instanceof CustomersApiError && err.status === 401) {
          setHasAuth(false);
          setError("");
          return;
        }
        setError(err instanceof Error ? err.message : "Could not load registered customers.");
      } finally {
        if (abortRef.current === ctrl) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [page, limit, q, status, provider, marketFilter]
  );

  useEffect(() => {
    if (hasAuth) loadRows(false);
    return () => abortRef.current?.abort();
  }, [hasAuth, loadRows]);

  const handleAuth = async (e: FormEvent) => {
    e.preventDefault();
    if (authBusy) return;
    setAuthBusy(true);
    setAuthErr("");
    try {
      const ok = await login(authEmail.trim(), authPw);
      if (!ok || !getToken()) {
        setAuthErr("Invalid admin credentials or backend unreachable.");
        return;
      }
      setAuthPw("");
      setHasAuth(true);
    } finally {
      setAuthBusy(false);
    }
  };

  const openDetail = async (row: CustomerItem) => {
    setSelectedId(row.id);
    setDetail(null);
    setDetailError("");
    setDetailLoading(true);
    try {
      const res = await fetchCustomerDetail(row.id);
      setDetail(res);
    } catch (err) {
      setDetailError(err instanceof Error ? err.message : "Could not load customer history.");
    } finally {
      setDetailLoading(false);
    }
  };

  const confirmStatusToggle = async () => {
    if (!toggleTarget || actingId) return;
    const nextActive = !toggleTarget.active;
    setActingId(toggleTarget.id);
    try {
      const res = await updateCustomerStatus(toggleTarget.id, nextActive);
      setRows((prev) =>
        prev.map((r) => (r.id === toggleTarget.id ? { ...r, active: nextActive } : r))
      );
      if (detail && detail.customer.id === toggleTarget.id) {
        setDetail({ ...detail, customer: { ...detail.customer, active: nextActive } });
      }
      setFlash({ kind: "ok", text: res.message });
      cmsLogActivity("toggled", `${toggleTarget.name || toggleTarget.email}`, "customer");
      loadRows(false);
    } catch (err) {
      setFlash({
        kind: "err",
        text: err instanceof Error ? err.message : "Could not update customer status.",
      });
    } finally {
      setActingId(null);
      setToggleTarget(null);
    }
  };

  const openEdit = (row: CustomerItem) => {
    const parsedPhone = splitPhoneInput(row.phone, row.countryCode);
    setEditTarget(row);
    setEditName(row.name || "");
    setEditEmail(row.email || "");
    setEditCountryCode(parsedPhone.countryCode);
    setEditPhone(parsedPhone.phone);
    setEditMarket(
      row.marketPreference === "Pune" || row.marketPreference === "Dubai"
        ? row.marketPreference
        : ""
    );
    setEditActive(row.active !== false);
    setEditError("");
    setEditFieldErrors({});
  };

  const closeEdit = () => {
    if (editSaving) return;
    setEditTarget(null);
    setEditError("");
    setEditFieldErrors({});
  };

  const handleSaveEdit = async (e: FormEvent) => {
    e.preventDefault();
    if (!editTarget || editSaving) return;

    const trimmedName = editName.trim();
    const trimmedEmail = editEmail.trim();
    const clientErrors: Record<string, string> = {};
    if (!trimmedName) clientErrors.name = "Customer name is required.";
    if (!trimmedEmail) clientErrors.email = "Email address is required.";

    if (Object.keys(clientErrors).length > 0) {
      setEditFieldErrors(clientErrors);
      setEditError(Object.values(clientErrors)[0]);
      return;
    }

    setEditSaving(true);
    setEditError("");
    setEditFieldErrors({});
    try {
      const res = await updateCustomer(editTarget.id, {
        name: trimmedName,
        email: trimmedEmail,
        countryCode: editCountryCode.trim(),
        phone: editPhone.trim(),
        marketPreference: editMarket,
        active: editActive,
      });

      setRows((prev) =>
        prev.map((r) => (r.id === res.customer.id ? { ...r, ...res.customer } : r))
      );
      if (detail && detail.customer.id === res.customer.id) {
        setDetail({ ...detail, customer: { ...detail.customer, ...res.customer } });
      }
      setFlash({ kind: "ok", text: res.message || "Customer details updated." });
      cmsLogActivity("updated", `${res.customer.name || res.customer.email}`, "customer");
      setEditTarget(null);
      loadRows(false);
    } catch (err) {
      if (err instanceof CustomersApiError && err.fieldErrors) {
        setEditFieldErrors(err.fieldErrors);
      }
      setEditError(err instanceof Error ? err.message : "Could not update customer details.");
    } finally {
      setEditSaving(false);
    }
  };

  const confirmDeleteCustomer = async () => {
    if (!deleteTarget || deletingId) return;
    const target = deleteTarget;
    setDeletingId(target.id);
    try {
      const res = await deleteCustomer(target.id);
      setRows((prev) => prev.filter((r) => r.id !== target.id));
      setTotal((t) => Math.max(0, t - 1));
      if (selectedId === target.id) {
        setSelectedId(null);
        setDetail(null);
        setDetailError("");
      }
      if (editTarget?.id === target.id) {
        setEditTarget(null);
      }
      setFlash({ kind: "ok", text: res.message || "Customer permanently deleted." });
      cmsLogActivity("deleted", `${target.name || target.email}`, "customer");
      loadRows(false);
    } catch (err) {
      setFlash({
        kind: "err",
        text: err instanceof Error ? err.message : "Could not delete customer.",
      });
    } finally {
      setDeletingId(null);
      setDeleteTarget(null);
    }
  };

  const hasActiveFilters =
    Boolean(qInput.trim()) || status !== "all" || provider !== "all" || marketFilter !== "all";

  const clearFilters = () => {
    setQInput("");
    setQ("");
    setStatus("all");
    setProvider("all");
    setMarketFilter("all");
    setPage(1);
  };

  if (!hasAuth) {
    return (
      <div className="rise">
        <PageHeader
          title="Registered Customers"
          subtitle="Sign in with your admin account to view customer profiles and enquiry history."
        />
        <Card className="mx-auto max-w-md p-6">
          <div className="flex items-center gap-3">
            <div className="grid h-11 w-11 place-items-center rounded-2xl bg-gold/15 text-gold-dark dark:text-gold-light">
              <Lock size={20} />
            </div>
            <div>
              <h2 className="font-display text-xl font-semibold">Verify Admin Session</h2>
              <p className="text-xs text-ink/60 dark:text-slate-400">
                Sign in with your Aurelia backend admin credentials to view registered website customers.
              </p>
            </div>
          </div>
          <form onSubmit={handleAuth} className="mt-5 space-y-4">
            <label className="block text-sm font-semibold">
              Admin Email
              <input
                type="email"
                required
                className={`${inputCls} mt-1`}
                value={authEmail}
                onChange={(e) => {
                  setAuthEmail(e.target.value);
                  setAuthErr("");
                }}
              />
            </label>
            <label className="block text-sm font-semibold">
              Password
              <input
                type="password"
                required
                className={`${inputCls} mt-1`}
                value={authPw}
                onChange={(e) => {
                  setAuthPw(e.target.value);
                  setAuthErr("");
                }}
              />
            </label>
            {authErr && (
              <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-500/15 dark:text-red-300">
                {authErr}
              </p>
            )}
            <Button type="submit" className="w-full" disabled={authBusy}>
              {authBusy ? "Authenticating…" : "Connect Customers"}
            </Button>
          </form>
        </Card>
      </div>
    );
  }

  return (
    <div className="rise">
      <PageHeader
        title="Registered Customers"
        subtitle="Real website member accounts from MongoDB with linked enquiry and site visit history."
        actions={
          <Button variant="outline" onClick={() => loadRows(true)} disabled={loading || refreshing}>
            <RefreshCw size={16} className={refreshing ? "animate-spin" : ""} />
            {refreshing ? "Refreshing…" : "Refresh"}
          </Button>
        }
      />

      {error && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-200">
          <div className="flex items-center gap-2">
            <XCircle size={18} className="shrink-0" />
            <span>{error}</span>
          </div>
          <Button variant="outline" onClick={() => loadRows(true)}>
            Retry
          </Button>
        </div>
      )}

      {flash && (
        <div
          className={`mb-5 flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-sm ${
            flash.kind === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200"
              : "border-red-200 bg-red-50 text-red-800 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-200"
          }`}
        >
          <span>{flash.text}</span>
          <button type="button" onClick={() => setFlash(null)} aria-label="Dismiss">
            <X size={15} />
          </button>
        </div>
      )}

      {/* Summary Statistics */}
      <div className="mb-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Total Customers
            </span>
            <span className="rounded-xl bg-slate-100 p-2 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
              <Users size={16} />
            </span>
          </div>
          <p className="mt-2 font-display text-3xl font-semibold text-slate-900 dark:text-slate-50">
            {stats.total}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Registered Aurelia members
          </p>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Active Accounts
            </span>
            <span className="rounded-xl bg-emerald-50 p-2 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
              <UserCheck size={16} />
            </span>
          </div>
          <p className="mt-2 font-display text-3xl font-semibold text-slate-900 dark:text-slate-50">
            {stats.active}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Authorized to sign in &amp; enquire
          </p>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Google Sign-In
            </span>
            <span className="rounded-xl bg-gold/15 p-2 text-gold-dark dark:text-gold-light">
              <ShieldCheck size={16} />
            </span>
          </div>
          <p className="mt-2 font-display text-3xl font-semibold text-slate-900 dark:text-slate-50">
            {stats.googleUsers}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Google / Linked accounts
          </p>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Inactive Accounts
            </span>
            <span className="rounded-xl bg-red-50 p-2 text-red-700 dark:bg-red-500/15 dark:text-red-300">
              <UserX size={16} />
            </span>
          </div>
          <p className="mt-2 font-display text-3xl font-semibold text-slate-900 dark:text-slate-50">
            {stats.inactive}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Deactivated customer accounts
          </p>
        </Card>
      </div>

      {/* Filters */}
      <Card className="mb-5 p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
          <label className="block flex-1 text-xs font-semibold text-slate-600 dark:text-slate-400">
            Search Customer
            <div className="relative mt-1">
              <Search
                size={15}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type="text"
                value={qInput}
                onChange={(e) => setQInput(e.target.value)}
                placeholder="Name, email, phone…"
                className={`${inputCls} pl-9`}
              />
            </div>
          </label>

          {hasActiveFilters && (
            <Button variant="ghost" onClick={clearFilters} className="shrink-0">
              <FilterX size={15} />
              Clear Filters
            </Button>
          )}
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-4 border-t border-slate-100 pt-3 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-xs font-semibold text-slate-500 dark:text-slate-400">
              Status:
            </span>
            {(["all", "active", "inactive"] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => {
                  setStatus(s);
                  setPage(1);
                }}
                className={
                  status === s
                    ? "rounded-full bg-ink px-3 py-1 text-xs font-semibold text-white shadow-sm dark:bg-gold dark:text-ink"
                    : "rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
                }
              >
                {s === "all" ? "All" : s === "active" ? "Active" : "Inactive"}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-xs font-semibold text-slate-500 dark:text-slate-400">
              Auth:
            </span>
            {(["all", "local", "google", "both"] as const).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => {
                  setProvider(p);
                  setPage(1);
                }}
                className={
                  provider === p
                    ? "rounded-full bg-ink px-3 py-1 text-xs font-semibold text-white shadow-sm dark:bg-gold dark:text-ink"
                    : "rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
                }
              >
                {p === "all" ? "All" : p === "both" ? "Email & Google" : p === "google" ? "Google" : "Email"}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-xs font-semibold text-slate-500 dark:text-slate-400">
              Market:
            </span>
            {(["all", "Pune", "Dubai"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => {
                  setMarketFilter(m);
                  setPage(1);
                }}
                className={
                  marketFilter === m
                    ? "rounded-full bg-ink px-3 py-1 text-xs font-semibold text-white shadow-sm dark:bg-gold dark:text-ink"
                    : "rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
                }
              >
                {m === "all" ? "All Markets" : m === "Pune" ? "India (Pune)" : "Dubai"}
              </button>
            ))}
          </div>
        </div>
      </Card>

      {/* Table */}
      <Card className="overflow-hidden">
        {loading && rows.length === 0 ? (
          <div className="px-6 py-14 text-center text-sm text-slate-500 dark:text-slate-400">
            Loading registered customers…
          </div>
        ) : rows.length === 0 ? (
          <Empty
            title="No registered customers found"
            text={
              hasActiveFilters
                ? "Try adjusting your search query or filters."
                : "Customers who sign up or sign in with Google on the website will appear here."
            }
            action={
              hasActiveFilters ? (
                <Button variant="outline" onClick={clearFilters}>
                  Reset Filters
                </Button>
              ) : undefined
            }
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[920px] text-left text-sm">
                <thead className="border-b border-slate-200/80 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-900/50 dark:text-slate-400">
                  <tr>
                    <th className="px-4 py-3">Customer</th>
                    <th className="px-4 py-3">Contact</th>
                    <th className="px-4 py-3">Sign-In Method</th>
                    <th className="px-4 py-3">Market</th>
                    <th className="px-4 py-3">Enquiries / Visits</th>
                    <th className="px-4 py-3">Registered</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {rows.map((r) => (
                    <tr
                      key={r.id}
                      onClick={() => openDetail(r)}
                      className="cursor-pointer transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                    >
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-3">
                          {r.avatar ? (
                            <img
                              src={r.avatar}
                              alt=""
                              className="h-9 w-9 shrink-0 rounded-full object-cover ring-1 ring-gold/40"
                            />
                          ) : (
                            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-gold/15 text-xs font-bold text-gold-dark dark:text-gold-light">
                              {(r.name || r.email || "?").charAt(0).toUpperCase()}
                            </span>
                          )}
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-slate-900 dark:text-slate-100">
                              {r.name || "—"}
                            </p>
                            <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                              {r.email}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-600 dark:text-slate-300">
                        {r.phone || "—"}
                      </td>
                      <td className="px-4 py-3.5">
                        <Badge tone={r.authProvider === "local" ? "blue" : "gold"}>
                          {providerLabel(r.authProvider)}
                        </Badge>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-600 dark:text-slate-300">
                        {r.marketPreference === "Dubai"
                          ? "Dubai"
                          : r.marketPreference === "Pune"
                            ? "India (Pune)"
                            : "—"}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-700 dark:text-slate-200">
                        <span className="inline-flex items-center gap-1 font-semibold">
                          <Inbox size={13} className="text-gold-dark dark:text-gold-light" />
                          {r.enquiryCount}
                        </span>
                        <span className="mx-2 text-slate-300 dark:text-slate-600">·</span>
                        <span className="inline-flex items-center gap-1 font-semibold">
                          <CalendarCheck size={13} className="text-gold-dark dark:text-gold-light" />
                          {r.visitCount}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-600 dark:text-slate-400">
                        <div>{r.createdAt ? fmtDateTime(r.createdAt) : "—"}</div>
                        {r.lastLogin && (
                          <div className="text-[11px] text-slate-400">
                            Last seen {timeAgo(r.lastLogin)}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <Badge tone={r.active ? "green" : "red"}>
                          {r.active ? "Active" : "Inactive"}
                        </Badge>
                      </td>
                      <td
                        className="px-4 py-3.5 text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center gap-1.5">
                          <Button
                            variant="outline"
                            onClick={() => openDetail(r)}
                            className="px-2.5 py-1.5 text-xs"
                          >
                            <Eye size={14} /> View
                          </Button>
                          {editable && (
                            <>
                              <Button
                                variant="outline"
                                onClick={() => openEdit(r)}
                                className="px-2.5 py-1.5 text-xs"
                              >
                                <Pencil size={14} /> Edit
                              </Button>
                              <Button
                                variant="outline"
                                disabled={actingId === r.id}
                                onClick={() => setToggleTarget(r)}
                                className="px-2.5 py-1.5 text-xs"
                              >
                                {r.active ? "Deactivate" : "Activate"}
                              </Button>
                              <Button
                                variant="danger"
                                disabled={deletingId === r.id}
                                onClick={() => setDeleteTarget(r)}
                                className="px-2.5 py-1.5 text-xs"
                              >
                                <Trash2 size={14} /> Delete
                              </Button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200/80 px-4 py-3 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-400">
              <span>
                Showing <strong>{rows.length}</strong> of <strong>{total}</strong> customers · Page{" "}
                <strong>{page}</strong> of <strong>{pages}</strong>
              </span>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  disabled={page <= 1 || loading}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="px-3 py-1.5 text-xs"
                >
                  Previous
                </Button>
                <Button
                  variant="outline"
                  disabled={page >= pages || loading}
                  onClick={() => setPage((p) => Math.min(pages, p + 1))}
                  className="px-3 py-1.5 text-xs"
                >
                  Next
                </Button>
              </div>
            </div>
          </>
        )}
      </Card>

      {/* Customer Details Drawer */}
      <Drawer
        open={Boolean(selectedId)}
        onClose={() => {
          setSelectedId(null);
          setDetail(null);
          setDetailError("");
        }}
        title="Customer Profile & Activity"
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => {
                setSelectedId(null);
                setDetail(null);
              }}
            >
              Close
            </Button>
            {editable && detail && (
              <>
                <Button
                  variant="outline"
                  onClick={() => openEdit(detail.customer)}
                >
                  <Pencil size={14} /> Edit
                </Button>
                <Button
                  variant={detail.customer.active ? "outline" : "primary"}
                  disabled={actingId === detail.customer.id}
                  onClick={() => setToggleTarget(detail.customer)}
                >
                  {detail.customer.active ? "Deactivate" : "Activate"}
                </Button>
                <Button
                  variant="danger"
                  disabled={deletingId === detail.customer.id}
                  onClick={() => setDeleteTarget(detail.customer)}
                >
                  <Trash2 size={14} /> Delete
                </Button>
              </>
            )}
          </>
        }
      >
        {detailLoading ? (
          <div className="py-10 text-center text-sm text-slate-500">
            Loading customer details &amp; history…
          </div>
        ) : detailError ? (
          <div className="rounded-xl bg-red-50 p-4 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-300">
            {detailError}
          </div>
        ) : detail ? (
          <div className="space-y-6">
            <div className="flex items-center gap-4 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-900/50">
              {detail.customer.avatar ? (
                <img
                  src={detail.customer.avatar}
                  alt=""
                  className="h-14 w-14 rounded-full object-cover ring-2 ring-gold/50"
                />
              ) : (
                <span className="grid h-14 w-14 place-items-center rounded-full bg-gold/20 text-lg font-bold text-gold-dark dark:text-gold-light">
                  {(detail.customer.name || detail.customer.email || "?").charAt(0).toUpperCase()}
                </span>
              )}
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-display text-xl font-semibold text-slate-900 dark:text-slate-50">
                    {detail.customer.name}
                  </h3>
                  <Badge tone={detail.customer.active ? "green" : "red"}>
                    {detail.customer.active ? "Active" : "Inactive"}
                  </Badge>
                  <Badge tone="gold">{providerLabel(detail.customer.authProvider)}</Badge>
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-4 text-xs text-slate-600 dark:text-slate-400">
                  <span className="inline-flex items-center gap-1">
                    <Mail size={13} /> {detail.customer.email}
                  </span>
                  {detail.customer.phone && (
                    <span className="inline-flex items-center gap-1">
                      <Phone size={13} /> {detail.customer.phone}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 text-xs dark:border-slate-800 dark:bg-slate-900">
              <div>
                <span className="text-slate-400">Registered</span>
                <p className="mt-0.5 font-semibold text-slate-800 dark:text-slate-200">
                  {detail.customer.createdAt ? fmtDateTime(detail.customer.createdAt) : "—"}
                </p>
              </div>
              <div>
                <span className="text-slate-400">Last Login</span>
                <p className="mt-0.5 font-semibold text-slate-800 dark:text-slate-200">
                  {detail.customer.lastLogin ? fmtDateTime(detail.customer.lastLogin) : "—"}
                </p>
              </div>
              <div>
                <span className="text-slate-400">Email Verified</span>
                <p className="mt-0.5 font-semibold text-slate-800 dark:text-slate-200">
                  {detail.customer.emailVerified ? "Verified" : "Standard"}
                </p>
              </div>
              <div>
                <span className="text-slate-400">Market Preference</span>
                <p className="mt-0.5 font-semibold text-slate-800 dark:text-slate-200">
                  {detail.customer.marketPreference || "—"}
                </p>
              </div>
            </div>

            <div>
              <h4 className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
                <Inbox size={14} /> Enquiries ({detail.enquiries.length})
              </h4>
              {detail.enquiries.length === 0 ? (
                <p className="rounded-xl border border-slate-200/80 p-3 text-xs text-slate-500 dark:border-slate-800">
                  No enquiries submitted yet.
                </p>
              ) : (
                <div className="space-y-2">
                  {detail.enquiries.map((e) => (
                    <div
                      key={e.id}
                      className="rounded-xl border border-slate-200/80 bg-white p-3 text-xs dark:border-slate-800 dark:bg-slate-900"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-slate-800 dark:text-slate-100">
                          {e.type || "Enquiry"} {e.propertyOrProject ? `· ${e.propertyOrProject}` : ""}
                        </span>
                        <Badge tone="blue">{e.status}</Badge>
                      </div>
                      {e.message && (
                        <p className="mt-1 line-clamp-2 text-slate-600 dark:text-slate-400">{e.message}</p>
                      )}
                      <p className="mt-1 text-[11px] text-slate-400">
                        {e.country || e.market} · {fmtDateTime(e.submittedAt)}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <h4 className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
                <CalendarCheck size={14} /> Site Visit Requests ({detail.siteVisits.length})
              </h4>
              {detail.siteVisits.length === 0 ? (
                <p className="rounded-xl border border-slate-200/80 p-3 text-xs text-slate-500 dark:border-slate-800">
                  No site visit requests yet.
                </p>
              ) : (
                <div className="space-y-2">
                  {detail.siteVisits.map((v) => (
                    <div
                      key={v.id}
                      className="rounded-xl border border-slate-200/80 bg-white p-3 text-xs dark:border-slate-800 dark:bg-slate-900"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-slate-800 dark:text-slate-100">
                          {v.propertyOrProject || "Property Visit"}
                        </span>
                        <Badge
                          tone={
                            v.visitStatus === "Accepted"
                              ? "green"
                              : v.visitStatus === "Cancelled"
                                ? "red"
                                : "gold"
                          }
                        >
                          {v.visitStatus}
                        </Badge>
                      </div>
                      <p className="mt-1 text-slate-600 dark:text-slate-400">
                        {v.visitDate || "—"} {v.visitTime ? `at ${v.visitTime}` : ""} ({v.visitMode || "In-person"})
                      </p>
                      <p className="mt-1 text-[11px] text-slate-400">
                        {v.country || v.market} · Submitted {fmtDateTime(v.submittedAt)}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : null}
      </Drawer>

      {/* Edit Customer Drawer */}
      <Drawer
        open={Boolean(editTarget)}
        onClose={closeEdit}
        title="Edit Registered Customer"
        footer={
          <>
            <Button type="button" variant="outline" onClick={closeEdit} disabled={editSaving}>
              Cancel
            </Button>
            <Button type="submit" form="edit-customer-form" disabled={editSaving}>
              {editSaving ? "Saving…" : "Save Changes"}
            </Button>
          </>
        }
      >
        {editTarget && (
          <form id="edit-customer-form" onSubmit={handleSaveEdit} className="space-y-4">
            {editError && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
                {editError}
              </div>
            )}

            <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200">
              Full Name *
              <input
                type="text"
                required
                value={editName}
                onChange={(e) => {
                  setEditName(e.target.value);
                  setEditFieldErrors((prev) => ({ ...prev, name: "" }));
                }}
                placeholder="Customer full name"
                className={`${inputCls} mt-1`}
              />
              {editFieldErrors.name && (
                <p className="mt-1 text-xs font-medium text-red-600 dark:text-red-400">
                  {editFieldErrors.name}
                </p>
              )}
            </label>

            <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200">
              Email Address *
              <input
                type="email"
                required
                value={editEmail}
                onChange={(e) => {
                  setEditEmail(e.target.value);
                  setEditFieldErrors((prev) => ({ ...prev, email: "" }));
                }}
                placeholder="customer@domain.com"
                className={`${inputCls} mt-1`}
              />
              {editFieldErrors.email && (
                <p className="mt-1 text-xs font-medium text-red-600 dark:text-red-400">
                  {editFieldErrors.email}
                </p>
              )}
            </label>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200">
                Country Code
                <input
                  type="text"
                  value={editCountryCode}
                  onChange={(e) => {
                    setEditCountryCode(e.target.value);
                    setEditFieldErrors((prev) => ({ ...prev, countryCode: "" }));
                  }}
                  placeholder="+91"
                  className={`${inputCls} mt-1`}
                />
                {editFieldErrors.countryCode && (
                  <p className="mt-1 text-xs font-medium text-red-600 dark:text-red-400">
                    {editFieldErrors.countryCode}
                  </p>
                )}
              </label>

              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200 sm:col-span-2">
                Phone Number
                <input
                  type="text"
                  value={editPhone}
                  onChange={(e) => {
                    setEditPhone(e.target.value);
                    setEditFieldErrors((prev) => ({ ...prev, phone: "" }));
                  }}
                  placeholder="Optional for Google Sign-In accounts"
                  className={`${inputCls} mt-1`}
                />
                {editFieldErrors.phone && (
                  <p className="mt-1 text-xs font-medium text-red-600 dark:text-red-400">
                    {editFieldErrors.phone}
                  </p>
                )}
              </label>
            </div>

            <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200">
              Market Preference
              <select
                value={editMarket}
                onChange={(e) => {
                  setEditMarket(e.target.value as "Pune" | "Dubai" | "");
                  setEditFieldErrors((prev) => ({ ...prev, marketPreference: "" }));
                }}
                className={`${inputCls} mt-1`}
              >
                <option value="">Not specified</option>
                <option value="Pune">India (Pune)</option>
                <option value="Dubai">Dubai</option>
              </select>
              {editFieldErrors.marketPreference && (
                <p className="mt-1 text-xs font-medium text-red-600 dark:text-red-400">
                  {editFieldErrors.marketPreference}
                </p>
              )}
            </label>

            <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-900/50">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                    Account Status
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {editActive
                      ? "Customer can sign in and submit enquiries."
                      : "Deactivating immediately signs the customer out."}
                  </p>
                </div>
                <Toggle
                  checked={editActive}
                  onChange={setEditActive}
                  label={editActive ? "Active" : "Inactive"}
                />
              </div>
            </div>
          </form>
        )}
      </Drawer>

      <Confirm
        open={Boolean(toggleTarget)}
        title={toggleTarget?.active ? "Deactivate customer account?" : "Activate customer account?"}
        text={
          toggleTarget
            ? toggleTarget.active
              ? `${toggleTarget.name || toggleTarget.email} will be signed out and blocked from logging in or submitting forms until reactivated.`
              : `Allow ${toggleTarget.name || toggleTarget.email} to sign in and submit enquiries again.`
            : ""
        }
        confirmLabel={
          actingId
            ? "Saving…"
            : toggleTarget?.active
              ? "Deactivate"
              : "Activate"
        }
        onConfirm={confirmStatusToggle}
        onCancel={() => {
          if (!actingId) setToggleTarget(null);
        }}
      />

      <Confirm
        open={Boolean(deleteTarget)}
        title="Delete customer permanently?"
        text={
          deleteTarget
            ? `Permanently delete ${deleteTarget.name || deleteTarget.email} (${deleteTarget.email}) from MongoDB? This cannot be undone.`
            : ""
        }
        confirmLabel={deletingId ? "Deleting…" : "Delete Customer"}
        onConfirm={confirmDeleteCustomer}
        onCancel={() => {
          if (!deletingId) setDeleteTarget(null);
        }}
      />
    </div>
  );
}
