import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  AlertTriangle,
  Ban,
  CalendarCheck,
  Check,
  CheckCircle2,
  Clock,
  Eye,
  FilterX,
  Lock,
  Mail,
  MapPin,
  RefreshCw,
  Search,
  Trash2,
  User,
  X,
  XCircle,
} from "lucide-react";
import { canEdit, canManageUsers, getToken, login, session } from "../api/auth";
import {
  VisitRequest,
  VisitRequestStats,
  VisitRequestsApiError,
  VisitStatus,
  acceptVisitRequest,
  cancelVisitRequest,
  deleteAllVisitRequests,
  deleteVisitRequest,
  fetchVisitRequests,
} from "../api/visitRequests";
import { cmsLogActivity } from "../api/cms";
import { Badge, Button, Card, Confirm, Drawer, Empty, inputCls, PageHeader } from "../components/ui";
import { fmtDateTime, timeAgo } from "../lib/utils";

const STATUS_FILTERS: Array<{ value: VisitStatus | "all"; label: string }> = [
  { value: "all", label: "All" },
  { value: "Pending", label: "Pending" },
  { value: "Accepted", label: "Accepted" },
  { value: "Cancelled", label: "Cancelled" },
];

const EMPTY_STATS: VisitRequestStats = { total: 0, pending: 0, accepted: 0, cancelled: 0 };

const statusTone: Record<VisitStatus, "green" | "gold" | "red"> = {
  Pending: "gold",
  Accepted: "green",
  Cancelled: "red",
};

function marketLabel(country?: string, market?: string): string {
  const val = (country || market || "").trim();
  if (!val) return "";
  if (val.toLowerCase() === "india" || val.toLowerCase() === "pune") return "India (Pune)";
  if (val.toLowerCase() === "dubai" || val.toLowerCase() === "uae") return "Dubai";
  return val;
}

function emailOutcomeText(row: VisitRequest): { kind: "ok" | "warn" | "err"; text: string } | null {
  if (!row.visitEmailStatus) return null;
  if (row.visitEmailStatus === "sent") {
    return { kind: "ok", text: `Customer email sent to ${row.email}.` };
  }
  if (row.visitEmailStatus === "dev") {
    return {
      kind: "warn",
      text: "SMTP is not configured — the customer email was generated with the dev transport but NOT delivered.",
    };
  }
  return {
    kind: "err",
    text: `Customer email failed: ${row.visitEmailError || "unknown error"}`,
  };
}

export default function SiteVisits() {
  const [hasAuth, setHasAuth] = useState<boolean>(() => Boolean(getToken()));
  const [authEmail, setAuthEmail] = useState<string>(() => session()?.email || "");
  const [authPw, setAuthPw] = useState("");
  const [authErr, setAuthErr] = useState("");
  const [authBusy, setAuthBusy] = useState(false);

  const [qInput, setQInput] = useState("");
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<VisitStatus | "all">("all");
  const [page, setPage] = useState(1);
  const limit = 15;

  const [rows, setRows] = useState<VisitRequest[]>([]);
  const [stats, setStats] = useState<VisitRequestStats>(EMPTY_STATS);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(1);

  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const [selected, setSelected] = useState<VisitRequest | null>(null);
  const [confirmTarget, setConfirmTarget] = useState<VisitRequest | null>(null);
  const [cancelTarget, setCancelTarget] = useState<VisitRequest | null>(null);
  const [cancelReason, setCancelReason] = useState("");
  const [cancelErr, setCancelErr] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<VisitRequest | null>(null);
  const [confirmDeleteAll, setConfirmDeleteAll] = useState(false);
  const [deletingAll, setDeletingAll] = useState(false);
  const [actingId, setActingId] = useState<string | null>(null);
  const [searchParams, setSearchParams] = useSearchParams();
  const openParam = searchParams.get("open") || "";
  const [flash, setFlash] = useState<{ kind: "ok" | "warn" | "err"; text: string } | null>(null);

  const flashTimerRef = useRef<number | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setQ(qInput);
      setPage(1);
    }, 250);
    return () => window.clearTimeout(timer);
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
        const res = await fetchVisitRequests({ page, limit, q, status }, ctrl.signal);
        setRows(res.rows);
        setStats(res.stats || EMPTY_STATS);
        setTotal(res.total);
        setPages(Math.max(1, res.pages || 1));
        setHasAuth(true);
      } catch (err) {
        if ((err as Error)?.name === "AbortError") return;
        if (err instanceof VisitRequestsApiError && err.status === 401) {
          setHasAuth(false);
          setError("");
          return;
        }
        setError(err instanceof Error ? err.message : "Failed to load site visit requests.");
      } finally {
        if (abortRef.current === ctrl) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [page, limit, q, status]
  );

  useEffect(() => {
    if (!hasAuth) return;
    loadRows(false);
    return () => abortRef.current?.abort();
  }, [hasAuth, loadRows]);

  useEffect(() => {
    if (!openParam || !rows.length) return;
    const match = rows.find((r) => r.id === openParam);
    if (match) setSelected(match);
    const next = new URLSearchParams(searchParams);
    next.delete("open");
    setSearchParams(next, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openParam, rows]);

  const showFlash = (kind: "ok" | "warn" | "err", text: string) => {
    if (flashTimerRef.current) window.clearTimeout(flashTimerRef.current);
    setFlash({ kind, text });
    flashTimerRef.current = window.setTimeout(() => setFlash(null), 7000);
  };

  useEffect(() => {
    return () => {
      if (flashTimerRef.current) window.clearTimeout(flashTimerRef.current);
    };
  }, []);

  const handleAuthError = (err: unknown) => {
    if (err instanceof VisitRequestsApiError && err.status === 401) {
      setHasAuth(false);
      return true;
    }
    return false;
  };

  /** Applies an accept/cancel result to the drawer, the list and the flash. */
  const applyActionResult = (
    kind: "accepted" | "cancelled",
    row: VisitRequest,
    email: { delivered: boolean; to: string; status: string; error: string }
  ) => {
    setSelected((prev) => (prev && prev.id === row.id ? row : prev));
    setRows((prev) => prev.map((r) => (r.id === row.id ? row : r)));

    const emailNote = email.error
      ? ` Customer email failed: ${email.error}`
      : email.status === "dev"
        ? " SMTP is not configured — the email was generated but NOT delivered."
        : email.to
          ? ` Customer email sent to ${email.to}.`
          : "";

    showFlash(
      email.error || email.status === "failed" ? "warn" : "ok",
      kind === "accepted"
        ? `Request accepted.${emailNote}`
        : `Request cancelled.${emailNote}`
    );

    // Re-sync stats/pagination with the server (the row may leave this filter).
    void loadRows(true);
  };

  const performAccept = async () => {
    const target = confirmTarget;
    if (!target || actingId) return;
    setActingId(target.id);
    try {
      const res = await acceptVisitRequest(target.id);
      setConfirmTarget(null);
      applyActionResult("accepted", res.row, res.email);
    } catch (err) {
      setConfirmTarget(null);
      if (handleAuthError(err)) return;
      if (err instanceof VisitRequestsApiError && err.code === "ALREADY_PROCESSED") {
        showFlash("err", err.message);
        void loadRows(true);
        return;
      }
      showFlash("err", err instanceof Error ? err.message : "Could not accept this request.");
    } finally {
      setActingId(null);
    }
  };

  const openCancel = (row: VisitRequest) => {
    setCancelTarget(row);
    setCancelReason("");
    setCancelErr("");
  };

  const performCancel = async () => {
    const target = cancelTarget;
    if (!target || actingId) return;
    const reason = cancelReason.trim();
    if (!reason) {
      setCancelErr("A cancellation reason is required.");
      return;
    }
    if (reason.length > 500) {
      setCancelErr("The reason must be 500 characters or fewer.");
      return;
    }
    setActingId(target.id);
    setCancelErr("");
    try {
      const res = await cancelVisitRequest(target.id, reason);
      setCancelTarget(null);
      setCancelReason("");
      applyActionResult("cancelled", res.row, res.email);
    } catch (err) {
      setCancelTarget(null);
      if (handleAuthError(err)) return;
      if (err instanceof VisitRequestsApiError && err.code === "ALREADY_PROCESSED") {
        showFlash("err", err.message);
        void loadRows(true);
        return;
      }
      showFlash("err", err instanceof Error ? err.message : "Could not cancel this request.");
    } finally {
      setActingId(null);
    }
  };

  const performDeleteOne = async () => {
    const target = deleteTarget;
    if (!target || actingId) return;
    setActingId(target.id);
    try {
      await deleteVisitRequest(target.id);
      setDeleteTarget(null);
      if (selected?.id === target.id) setSelected(null);
      cmsLogActivity("deleted", target.name || target.propertyName || target.id, "visit");
      showFlash("ok", "Site visit request deleted.");
      void loadRows(true);
    } catch (err) {
      setDeleteTarget(null);
      if (handleAuthError(err)) return;
      showFlash("err", err instanceof Error ? err.message : "Could not delete this request.");
    } finally {
      setActingId(null);
    }
  };

  const performDeleteAll = async () => {
    if (deletingAll) return;
    setDeletingAll(true);
    try {
      const res = await deleteAllVisitRequests(status);
      setConfirmDeleteAll(false);
      setSelected(null);
      cmsLogActivity("deleted", `${res.deleted} site visit requests`, "visit");
      showFlash("ok", `Deleted ${res.deleted} site visit request${res.deleted === 1 ? "" : "s"}.`);
      void loadRows(true);
    } catch (err) {
      setConfirmDeleteAll(false);
      if (handleAuthError(err)) return;
      showFlash("err", err instanceof Error ? err.message : "Could not delete site visit requests.");
    } finally {
      setDeletingAll(false);
    }
  };

  const handleReauth = async (e: FormEvent) => {
    e.preventDefault();
    if (authBusy) return;
    setAuthBusy(true);
    setAuthErr("");
    try {
      const ok = await login(authEmail.trim(), authPw);
      if (!ok || !getToken()) {
        setAuthErr("Invalid credentials or backend unavailable.");
        return;
      }
      setAuthPw("");
      setHasAuth(true);
    } finally {
      setAuthBusy(false);
    }
  };

  const hasActiveFilters = Boolean(qInput.trim()) || status !== "all";

  const clearFilters = () => {
    setQInput("");
    setQ("");
    setStatus("all");
    setPage(1);
  };

  const editable = canEdit();
  const openRow = selected;
  const openOutcome = openRow ? emailOutcomeText(openRow) : null;

  if (!hasAuth) {
    return (
      <div>
        <PageHeader
          title="Site Visit Requests"
          subtitle="Customer visit-form submissions from the property pages of the India (Pune) and Dubai websites."
        />
        <Card className="mx-auto max-w-md p-6">
          <div className="flex items-start gap-3">
            <div className="rounded-xl bg-gold/15 p-2.5 text-gold-dark dark:text-gold-light">
              <Lock size={20} />
            </div>
            <div>
              <h2 className="font-display text-2xl font-semibold text-slate-900 dark:text-slate-50">
                Verify Admin Session
              </h2>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                Sign in with your Aurelia backend admin credentials to view live MongoDB site visit requests.
              </p>
            </div>
          </div>

          <form onSubmit={handleReauth} className="mt-5 space-y-4">
            <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200">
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
            <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200">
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
              {authBusy ? "Authenticating…" : "Connect Site Visits"}
            </Button>
          </form>
        </Card>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="Site Visit Requests"
        subtitle="Review visit-form submissions, accept them, or cancel them with a reason — customers are emailed on every decision."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {editable && canManageUsers() && total > 0 && (
              <Button
                variant="danger"
                onClick={() => setConfirmDeleteAll(true)}
                disabled={loading || refreshing || deletingAll}
              >
                <Trash2 size={15} />
                Delete All
              </Button>
            )}
            <Button variant="outline" onClick={() => loadRows(true)} disabled={loading || refreshing}>
              <RefreshCw size={16} className={refreshing ? "animate-spin" : ""} />
              {refreshing ? "Refreshing…" : "Refresh"}
            </Button>
          </div>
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
          className={`mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-sm ${
            flash.kind === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200"
              : flash.kind === "warn"
                ? "border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200"
                : "border-red-200 bg-red-50 text-red-800 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-200"
          }`}
        >
          <div className="flex items-center gap-2">
            {flash.kind === "ok" ? (
              <CheckCircle2 size={18} className="shrink-0" />
            ) : flash.kind === "warn" ? (
              <AlertTriangle size={18} className="shrink-0" />
            ) : (
              <XCircle size={18} className="shrink-0" />
            )}
            <span>{flash.text}</span>
          </div>
          <button
            type="button"
            aria-label="Dismiss message"
            onClick={() => setFlash(null)}
            className="rounded-lg p-1 transition-colors hover:bg-black/5 dark:hover:bg-white/10"
          >
            <X size={15} />
          </button>
        </div>
      )}

      {/* Summary Statistics */}
      <div className="mb-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Total Requests
            </span>
            <span className="rounded-xl bg-slate-100 p-2 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
              <CalendarCheck size={16} />
            </span>
          </div>
          <p className="mt-2 font-display text-3xl font-semibold text-slate-900 dark:text-slate-50">
            {stats.total}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            All visit-form submissions
          </p>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Pending
            </span>
            <span className="rounded-xl bg-gold/15 p-2 text-gold-dark dark:text-gold-light">
              <Clock size={16} />
            </span>
          </div>
          <p className="mt-2 font-display text-3xl font-semibold text-slate-900 dark:text-slate-50">
            {stats.pending}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Awaiting your decision
          </p>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Accepted
            </span>
            <span className="rounded-xl bg-emerald-50 p-2 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
              <CheckCircle2 size={16} />
            </span>
          </div>
          <p className="mt-2 font-display text-3xl font-semibold text-slate-900 dark:text-slate-50">
            {stats.accepted}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Confirmation emailed
          </p>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Cancelled
            </span>
            <span className="rounded-xl bg-red-50 p-2 text-red-700 dark:bg-red-500/15 dark:text-red-300">
              <XCircle size={16} />
            </span>
          </div>
          <p className="mt-2 font-display text-3xl font-semibold text-slate-900 dark:text-slate-50">
            {stats.cancelled}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Reason emailed to customer
          </p>
        </Card>
      </div>

      {/* Filters & Search */}
      <Card className="mb-5 p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
          <label className="block flex-1 text-xs font-semibold text-slate-600 dark:text-slate-400">
            Search Customer or Property
            <div className="relative mt-1">
              <Search
                size={15}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type="text"
                value={qInput}
                onChange={(e) => setQInput(e.target.value)}
                placeholder="Name, email, phone, property…"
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

        <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-3 dark:border-slate-800">
          <span className="mr-1 text-xs font-semibold text-slate-500 dark:text-slate-400">
            Status:
          </span>
          {STATUS_FILTERS.map((opt) => {
            const active = status === opt.value;
            const count =
              opt.value === "all"
                ? stats.total
                : opt.value === "Pending"
                  ? stats.pending
                  : opt.value === "Accepted"
                    ? stats.accepted
                    : stats.cancelled;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => {
                  setStatus(opt.value);
                  setPage(1);
                }}
                className={
                  active
                    ? "rounded-full bg-ink px-3 py-1 text-xs font-semibold text-white shadow-sm dark:bg-gold dark:text-ink"
                    : "rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                }
              >
                {opt.label} ({count})
              </button>
            );
          })}
        </div>
      </Card>

      {/* Requests Table */}
      <Card className="overflow-hidden">
        {loading && rows.length === 0 ? (
          <div className="px-6 py-14 text-center text-sm text-slate-500 dark:text-slate-400">
            Loading site visit requests…
          </div>
        ) : rows.length === 0 ? (
          <Empty
            title="No site visit requests found"
            text={
              hasActiveFilters
                ? "Try adjusting your search query or status filter."
                : "Visit requests from the property pages will appear here automatically."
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
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200/80 bg-slate-50/70 text-xs uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-400">
                  <tr>
                    <th className="px-4 py-3">Customer</th>
                    <th className="px-4 py-3">Mobile</th>
                    <th className="px-4 py-3">Property</th>
                    <th className="px-4 py-3">Preferred Visit</th>
                    <th className="px-4 py-3">Submitted</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {rows.map((row) => {
                    const busy = actingId === row.id;
                    const pending = row.visitStatus === "Pending";
                    return (
                      <tr
                        key={row.id}
                        onClick={() => setSelected(row)}
                        className="cursor-pointer transition-colors hover:bg-sand/60 dark:hover:bg-slate-800/40"
                      >
                        <td className="px-4 py-3">
                          <div className="max-w-[200px] truncate font-medium text-slate-900 dark:text-slate-100" title={row.name}>
                            {row.name || "—"}
                          </div>
                          <div
                            className="max-w-[200px] truncate text-xs text-slate-500 dark:text-slate-400"
                            title={row.email}
                          >
                            {row.email || "—"}
                          </div>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-slate-700 dark:text-slate-300">
                          {row.phone || "—"}
                        </td>
                        <td className="px-4 py-3">
                          <div
                            className="max-w-[220px] truncate font-medium text-slate-800 dark:text-slate-200"
                            title={row.propertyName || row.propertyOrProject}
                          >
                            {row.propertyName || row.propertyOrProject || "—"}
                          </div>
                          {row.propertyLocation && (
                            <div
                              className="flex max-w-[220px] items-center gap-1 truncate text-xs text-slate-500 dark:text-slate-400"
                              title={row.propertyLocation}
                            >
                              <MapPin size={11} className="shrink-0" />
                              {row.propertyLocation}
                              {marketLabel(row.country, row.market) && (
                                <span>· {marketLabel(row.country, row.market)}</span>
                              )}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-xs text-slate-600 dark:text-slate-400">
                          <div className="font-medium text-slate-800 dark:text-slate-200">
                            {row.visitDate || "—"}
                            {row.visitTime ? ` · ${row.visitTime}` : ""}
                          </div>
                          <div>
                            {row.visitMode || "—"}
                            {row.guests ? ` · ${row.guests} visitor${row.guests === "1" ? "" : "s"}` : ""}
                          </div>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-xs text-slate-600 dark:text-slate-400">
                          <div>{fmtDateTime(row.submittedAt || row.createdAt)}</div>
                          <div className="text-[11px] text-slate-400 dark:text-slate-500">
                            {timeAgo(row.submittedAt || row.createdAt)}
                          </div>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <Badge tone={statusTone[row.visitStatus] ?? "gray"}>
                            {row.visitStatus}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="flex items-center justify-end gap-1.5 whitespace-nowrap">
                            <Button
                              variant="outline"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelected(row);
                              }}
                              className="px-3 py-1.5 text-xs"
                            >
                              <Eye size={14} />
                              View
                            </Button>
                            {editable && pending && (
                              <>
                                <Button
                                  variant="outline"
                                  disabled={Boolean(actingId)}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setConfirmTarget(row);
                                  }}
                                  className="px-3 py-1.5 text-xs"
                                >
                                  <Check size={14} />
                                  Accept
                                </Button>
                                <Button
                                  variant="danger"
                                  disabled={Boolean(actingId)}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    openCancel(row);
                                  }}
                                  className="px-3 py-1.5 text-xs"
                                >
                                  <Ban size={14} />
                                  Cancel
                                </Button>
                              </>
                            )}
                            {editable && (
                              <Button
                                variant="ghost"
                                aria-label="Delete visit request"
                                disabled={Boolean(actingId)}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setDeleteTarget(row);
                                }}
                                className="px-2 py-1.5 text-xs text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/10"
                              >
                                <Trash2 size={14} />
                              </Button>
                            )}
                            {busy && (
                              <span className="text-[11px] text-slate-400">Working…</span>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200/80 px-4 py-3 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-400">
              <span>
                Showing <strong>{rows.length}</strong> of <strong>{total}</strong> visit{" "}
                {total === 1 ? "request" : "requests"} · Page <strong>{page}</strong> of{" "}
                <strong>{pages}</strong>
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

      {/* Request Details Drawer */}
      <Drawer
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title="Site Visit Request"
        footer={
          <>
            <Button variant="outline" onClick={() => setSelected(null)}>
              Close
            </Button>
            {editable && openRow && (
              <Button
                variant="danger"
                disabled={Boolean(actingId)}
                onClick={() => setDeleteTarget(openRow)}
              >
                <Trash2 size={15} />
                Delete
              </Button>
            )}
            {editable && openRow && openRow.visitStatus === "Pending" && (
              <>
                <Button
                  variant="danger"
                  disabled={Boolean(actingId)}
                  onClick={() => openCancel(openRow)}
                >
                  <Ban size={15} />
                  Cancel Request
                </Button>
                <Button
                  disabled={Boolean(actingId)}
                  onClick={() => setConfirmTarget(openRow)}
                >
                  <Check size={15} />
                  Accept Request
                </Button>
              </>
            )}
          </>
        }
      >
        {openRow && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={statusTone[openRow.visitStatus] ?? "gray"}>
                {openRow.visitStatus}
              </Badge>
              {marketLabel(openRow.country, openRow.market) && (
                <Badge tone={(openRow.country || "").toLowerCase() === "dubai" ? "teal" : "gold"}>
                  {marketLabel(openRow.country, openRow.market)}
                </Badge>
              )}
              <Badge tone="gray">schedule-visit</Badge>
            </div>

            <div>
              <h3 className="font-display text-2xl font-semibold text-slate-900 dark:text-slate-50">
                {openRow.name || "Unnamed customer"}
              </h3>
              <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-600 dark:text-slate-400">
                <Mail size={14} />
                {openRow.email || "—"}
              </p>
              <p className="mt-0.5 flex items-center gap-1.5 text-sm text-slate-600 dark:text-slate-400">
                <User size={14} />
                {openRow.phone || "—"}
              </p>
            </div>

            <div className="grid gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 text-xs dark:border-slate-800 dark:bg-slate-900">
              <div className="grid grid-cols-[110px_1fr] gap-2">
                <span className="font-semibold text-slate-500 dark:text-slate-400">Property</span>
                <span className="text-slate-800 dark:text-slate-200">
                  {openRow.propertyName || openRow.propertyOrProject || "—"}
                  {openRow.propertyLocation ? ` (${openRow.propertyLocation})` : ""}
                </span>
              </div>
              <div className="grid grid-cols-[110px_1fr] gap-2">
                <span className="font-semibold text-slate-500 dark:text-slate-400">Preferred</span>
                <span className="text-slate-800 dark:text-slate-200">
                  {openRow.visitDate || "—"}
                  {openRow.visitTime ? ` · ${openRow.visitTime}` : ""}
                </span>
              </div>
              <div className="grid grid-cols-[110px_1fr] gap-2">
                <span className="font-semibold text-slate-500 dark:text-slate-400">Visit Mode</span>
                <span className="text-slate-800 dark:text-slate-200">
                  {openRow.visitMode || "—"}
                  {openRow.guests
                    ? ` · ${openRow.guests} visitor${openRow.guests === "1" ? "" : "s"}`
                    : ""}
                </span>
              </div>
              <div className="grid grid-cols-[110px_1fr] gap-2">
                <span className="font-semibold text-slate-500 dark:text-slate-400">Market</span>
                <span className="text-slate-800 dark:text-slate-200">
                  {marketLabel(openRow.country, openRow.market) || "—"}
                </span>
              </div>
              <div className="grid grid-cols-[110px_1fr] gap-2">
                <span className="font-semibold text-slate-500 dark:text-slate-400">Source Page</span>
                <span className="break-all text-slate-800 dark:text-slate-200">
                  {openRow.page || "—"}
                </span>
              </div>
              <div className="grid grid-cols-[110px_1fr] gap-2">
                <span className="font-semibold text-slate-500 dark:text-slate-400">Submitted</span>
                <span className="text-slate-800 dark:text-slate-200">
                  {fmtDateTime(openRow.submittedAt || openRow.createdAt)}
                </span>
              </div>
              {openRow.visitActionAt && (
                <div className="grid grid-cols-[110px_1fr] gap-2">
                  <span className="font-semibold text-slate-500 dark:text-slate-400">Decided</span>
                  <span className="text-slate-800 dark:text-slate-200">
                    {fmtDateTime(openRow.visitActionAt)}
                  </span>
                </div>
              )}
              <div className="grid grid-cols-[110px_1fr] gap-2">
                <span className="font-semibold text-slate-500 dark:text-slate-400">Request ID</span>
                <span className="break-all font-mono text-[11px] text-slate-700 dark:text-slate-300">
                  {openRow.id}
                </span>
              </div>
            </div>

            {openRow.message && (
              <div>
                <div className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Customer Message
                </div>
                <p className="whitespace-pre-wrap rounded-2xl border border-slate-200/80 bg-white p-4 text-sm leading-relaxed text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
                  {openRow.message}
                </p>
              </div>
            )}

            {openRow.visitStatus === "Cancelled" && openRow.visitCancelReason && (
              <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-xs text-red-800 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-200">
                <div className="font-semibold uppercase tracking-wider">Cancellation Reason</div>
                <p className="mt-1.5 whitespace-pre-wrap leading-relaxed">
                  {openRow.visitCancelReason}
                </p>
              </div>
            )}

            {openOutcome && (
              <div
                className={`rounded-2xl border p-4 text-xs ${
                  openOutcome.kind === "ok"
                    ? "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200"
                    : openOutcome.kind === "warn"
                      ? "border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200"
                      : "border-red-200 bg-red-50 text-red-800 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-200"
                }`}
              >
                <div className="font-semibold uppercase tracking-wider">Customer Email</div>
                <p className="mt-1.5 leading-relaxed">{openOutcome.text}</p>
              </div>
            )}

            {openRow.visitHistory.length > 0 && (
              <div>
                <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  History
                </div>
                <ol className="space-y-2">
                  {openRow.visitHistory.map((entry, i) => (
                    <li
                      key={`${entry.status}-${i}`}
                      className="flex items-start gap-2.5 rounded-xl border border-slate-200/80 bg-white px-3 py-2 text-xs dark:border-slate-800 dark:bg-slate-900"
                    >
                      <Badge tone={statusTone[entry.status as VisitStatus] ?? "gray"}>
                        {entry.status}
                      </Badge>
                      <span className="text-slate-600 dark:text-slate-400">
                        {fmtDateTime(entry.at || undefined)}
                      </span>
                      {entry.reason && (
                        <span className="ml-auto max-w-[55%] truncate text-slate-500 dark:text-slate-400" title={entry.reason}>
                          {entry.reason}
                        </span>
                      )}
                    </li>
                  ))}
                </ol>
              </div>
            )}
          </div>
        )}
      </Drawer>

      {/* Accept confirmation */}
      <Confirm
        open={Boolean(confirmTarget)}
        title="Accept this visit request?"
        text={
          confirmTarget
            ? `Accept the visit request from ${confirmTarget.name || "this customer"} for ${confirmTarget.propertyName || confirmTarget.propertyOrProject || "the property"}? An acceptance email will be sent to ${confirmTarget.email || "the customer"}.`
            : ""
        }
        confirmLabel={actingId ? "Accepting…" : "Accept & Email"}
        onConfirm={performAccept}
        onCancel={() => {
          if (!actingId) setConfirmTarget(null);
        }}
      />

      {/* Cancel modal with mandatory reason */}
      {cancelTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Cancel site visit request"
        >
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-700 dark:bg-slate-900">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-xl font-semibold text-slate-900 dark:text-slate-50">
                  Cancel visit request?
                </h3>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                  {cancelTarget.name || "This customer"} ·{" "}
                  {cancelTarget.propertyName || cancelTarget.propertyOrProject || "the property"}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close"
                disabled={Boolean(actingId)}
                onClick={() => setCancelTarget(null)}
                className="rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-black/5 dark:hover:bg-white/10"
              >
                <X size={17} />
              </button>
            </div>

            <label className="mt-4 block text-xs font-semibold text-slate-600 dark:text-slate-400">
              Cancellation Reason <span className="text-red-600 dark:text-red-400">*</span>
              <textarea
                rows={4}
                maxLength={500}
                required
                value={cancelReason}
                onChange={(e) => {
                  setCancelReason(e.target.value);
                  setCancelErr("");
                }}
                placeholder="Explain why this visit request is being cancelled — the customer will receive this reason by email."
                className={`${inputCls} mt-1 resize-y`}
              />
            </label>
            <div className="mt-1 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
              <span>{cancelErr ? <span className="text-red-600 dark:text-red-400">{cancelErr}</span> : "Required — sent to the customer."}</span>
              <span>{cancelReason.length}/500</span>
            </div>

            <p className="mt-3 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] leading-relaxed text-slate-500 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-400">
              The status changes to Cancelled immediately and the reason is emailed to{" "}
              {cancelTarget.email || "the customer"}. This action cannot be undone.
            </p>

            <div className="mt-4 flex justify-end gap-2">
              <Button
                variant="outline"
                disabled={Boolean(actingId)}
                onClick={() => setCancelTarget(null)}
              >
                Keep Request
              </Button>
              <Button variant="danger" disabled={Boolean(actingId)} onClick={performCancel}>
                <Ban size={15} />
                {actingId ? "Cancelling…" : "Cancel & Email Reason"}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Single delete confirmation */}
      <Confirm
        open={Boolean(deleteTarget)}
        title="Delete this site visit request?"
        text={
          deleteTarget
            ? `Permanently delete the visit request from ${deleteTarget.name || deleteTarget.email || "this customer"}?`
            : ""
        }
        confirmLabel={actingId ? "Deleting…" : "Delete"}
        onConfirm={performDeleteOne}
        onCancel={() => {
          if (!actingId) setDeleteTarget(null);
        }}
      />

      {/* Delete all confirmation */}
      <Confirm
        open={confirmDeleteAll}
        title="Delete all site visit requests?"
        text={
          status !== "all"
            ? `This will permanently delete all ${status} site visit requests from MongoDB. This cannot be undone.`
            : "This will permanently delete ALL site visit requests from MongoDB. This cannot be undone."
        }
        confirmLabel={deletingAll ? "Deleting…" : "Delete All"}
        onConfirm={performDeleteAll}
        onCancel={() => {
          if (!deletingAll) setConfirmDeleteAll(false);
        }}
      />
    </div>
  );
}
