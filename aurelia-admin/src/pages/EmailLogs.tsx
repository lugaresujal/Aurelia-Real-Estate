import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Eye,
  FilterX,
  Lock,
  Mail,
  Pencil,
  RefreshCw,
  Search,
  Send,
  Trash2,
  X,
  XCircle,
} from "lucide-react";
import { getToken, login, session } from "../api/auth";
import {
  EmailLogDetail,
  EmailLogItem,
  EmailLogsApiError,
  EmailLogStats,
  EmailLogStatus,
  deleteAllEmailLogs,
  deleteEmailLog,
  fetchEmailLogDetail,
  fetchEmailLogs,
  updateEmailLog,
} from "../api/emailLogs";
import { Badge, Button, Card, Confirm, Drawer, Empty, inputCls, PageHeader } from "../components/ui";
import { fmtDateTime, timeAgo } from "../lib/utils";

const STATUS_FILTERS: Array<{ value: EmailLogStatus | "all"; label: string }> = [
  { value: "all", label: "All" },
  { value: "sent", label: "Sent" },
  { value: "delivered", label: "Delivered" },
  { value: "pending", label: "Pending" },
  { value: "failed", label: "Failed" },
  { value: "skipped", label: "Skipped" },
];

const COUNTRY_FILTERS: Array<{ value: "all" | "India" | "Dubai"; label: string }> = [
  { value: "all", label: "All Markets" },
  { value: "India", label: "India (Pune)" },
  { value: "Dubai", label: "Dubai" },
];

const EMPTY_STATS: EmailLogStats = {
  total: 0,
  sent: 0,
  delivered: 0,
  pending: 0,
  failed: 0,
  skipped: 0,
};

const statusTone: Record<EmailLogStatus, "green" | "teal" | "gold" | "red" | "blue" | "gray"> = {
  delivered: "green",
  sent: "blue",
  pending: "gold",
  failed: "red",
  skipped: "gray",
};

const statusLabel: Record<EmailLogStatus, string> = {
  delivered: "Delivered",
  sent: "Sent",
  pending: "Pending",
  failed: "Failed",
  skipped: "Skipped",
};

function marketLabel(country?: string, market?: string): string {
  const val = (country || market || "").trim();
  if (!val) return "General";
  if (val.toLowerCase() === "india" || val.toLowerCase() === "pune") return "India (Pune)";
  if (val.toLowerCase() === "dubai" || val.toLowerCase() === "uae") return "Dubai";
  return val;
}

export default function EmailLogs() {
  const [hasAuth, setHasAuth] = useState<boolean>(() => Boolean(getToken()));
  const [authEmail, setAuthEmail] = useState<string>(() => session()?.email || "");
  const [authPw, setAuthPw] = useState("");
  const [authErr, setAuthErr] = useState("");
  const [authBusy, setAuthBusy] = useState(false);

  const [qInput, setQInput] = useState("");
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<EmailLogStatus | "all">("all");
  const [country, setCountry] = useState<"all" | "India" | "Dubai">("all");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [page, setPage] = useState(1);
  const limit = 15;

  const [logs, setLogs] = useState<EmailLogItem[]>([]);
  const [stats, setStats] = useState<EmailLogStats>(EMPTY_STATS);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(1);
  const [database, setDatabase] = useState<"connected" | "disconnected">("connected");
  const [generatedAt, setGeneratedAt] = useState<string>("");

  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedSummary, setSelectedSummary] = useState<EmailLogItem | null>(null);
  const [detail, setDetail] = useState<EmailLogDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState("");
  const [bodyTab, setBodyTab] = useState<"html" | "text">("html");

  // Edit mode + delete confirmation for the Email Logs actions
  const [mode, setMode] = useState<"view" | "edit">("view");
  const [editForm, setEditForm] = useState({
    to: "",
    from: "",
    subject: "",
    status: "pending" as EmailLogStatus,
    note: "",
    typeLabel: "",
  });
  const [saving, setSaving] = useState(false);
  const [editError, setEditError] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<EmailLogItem | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [confirmDeleteAll, setConfirmDeleteAll] = useState(false);
  const [deletingAll, setDeletingAll] = useState(false);
  const [flash, setFlash] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  const selectedIdRef = useRef<string | null>(null);
  const flashTimerRef = useRef<number | null>(null);

  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setQ(qInput);
      setPage(1);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [qInput]);

  const loadLogs = useCallback(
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
        const res = await fetchEmailLogs(
          {
            page,
            limit,
            q,
            status,
            country,
            from: fromDate,
            to: toDate,
          },
          ctrl.signal
        );
        setLogs(res.logs);
        setStats(res.stats || EMPTY_STATS);
        setTotal(res.total);
        setPages(Math.max(1, res.pages || 1));
        setDatabase(res.database);
        setGeneratedAt(res.generatedAt);
        setHasAuth(true);
      } catch (err) {
        if ((err as Error)?.name === "AbortError") return;
        if (err instanceof EmailLogsApiError && err.status === 401) {
          setHasAuth(false);
          setError("");
          return;
        }
        setError(err instanceof Error ? err.message : "Failed to load email logs.");
      } finally {
        if (abortRef.current === ctrl) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [page, limit, q, status, country, fromDate, toDate]
  );

  useEffect(() => {
    if (!hasAuth) return;
    loadLogs(false);
    return () => abortRef.current?.abort();
  }, [hasAuth, loadLogs]);

  const showFlash = (kind: "ok" | "err", text: string) => {
    if (flashTimerRef.current) window.clearTimeout(flashTimerRef.current);
    setFlash({ kind, text });
    flashTimerRef.current = window.setTimeout(() => setFlash(null), 5000);
  };

  useEffect(() => {
    return () => {
      if (flashTimerRef.current) window.clearTimeout(flashTimerRef.current);
    };
  }, []);

  const openDetails = async (item: EmailLogItem) => {
    selectedIdRef.current = item.id;
    setSelectedId(item.id);
    setSelectedSummary(item);
    setDetail(null);
    setDetailError("");
    setDetailLoading(true);
    setMode("view");
    setEditError("");
    setBodyTab("html");

    try {
      const res = await fetchEmailLogDetail(item.id);
      if (selectedIdRef.current !== item.id) return;
      setDetail(res.log);
      if (!res.log.html && res.log.text) {
        setBodyTab("text");
      }
    } catch (err) {
      if (selectedIdRef.current !== item.id) return;
      if (err instanceof EmailLogsApiError && err.status === 401) {
        setHasAuth(false);
        setSelectedId(null);
        selectedIdRef.current = null;
        return;
      }
      setDetailError(err instanceof Error ? err.message : "Unable to load email details.");
    } finally {
      if (selectedIdRef.current === item.id) setDetailLoading(false);
    }
  };

  /** Opens the drawer directly in edit mode with the record's editable fields. */
  const startEdit = (item: EmailLogItem) => {
    selectedIdRef.current = item.id;
    setSelectedId(item.id);
    setSelectedSummary(item);
    setEditForm({
      to: item.to || "",
      from: item.from || "",
      subject: item.subject || "",
      status: item.status,
      note: item.note || "",
      typeLabel: item.typeLabel || "",
    });
    setEditError("");
    setSaving(false);
    setMode("edit");
    setBodyTab("html");
    setDetailError("");

    // Keep the full body available when switching back to View.
    if (!detail || detail.id !== item.id) {
      setDetail(null);
      fetchEmailLogDetail(item.id)
        .then((res) => {
          if (selectedIdRef.current !== item.id) return;
          setDetail(res.log);
          if (!res.log.html && res.log.text) setBodyTab("text");
        })
        .catch(() => {
          /* summary already covers the editable fields */
        });
    }
  };

  const saveEdit = async () => {
    if (saving || !selectedId) return;
    const to = editForm.to.trim();
    const subject = editForm.subject.trim();
    if (!to) {
      setEditError("Recipient email is required.");
      return;
    }
    if (!subject) {
      setEditError("Subject is required.");
      return;
    }

    setSaving(true);
    setEditError("");
    try {
      const res = await updateEmailLog(selectedId, {
        to,
        from: editForm.from.trim(),
        subject,
        status: editForm.status,
        note: editForm.note.trim(),
        typeLabel: editForm.typeLabel.trim(),
      });
      const updated = res.log;

      // Show the saved record immediately in the drawer and the table.
      setDetail(updated);
      setSelectedSummary(updated);
      setLogs((prev) => prev.map((row) => (row.id === updated.id ? { ...row, ...updated } : row)));
      setMode("view");
      showFlash("ok", "Email log updated.");
      // Re-sync stats/pagination with the server.
      void loadLogs(true);
    } catch (err) {
      if (err instanceof EmailLogsApiError && err.status === 401) {
        setHasAuth(false);
        return;
      }
      setEditError(err instanceof Error ? err.message : "Could not save the changes.");
    } finally {
      setSaving(false);
    }
  };

  const performDelete = async () => {
    if (!deleteTarget || deleting) return;
    const target = deleteTarget;
    setDeleting(true);
    try {
      await deleteEmailLog(target.id);

      // Remove from the list + stats immediately, then re-sync with the server.
      setLogs((prev) => prev.filter((row) => row.id !== target.id));
      setTotal((t) => Math.max(0, t - 1));
      setStats((s) => ({
        ...s,
        total: Math.max(0, s.total - 1),
        [target.status]: Math.max(0, s[target.status] - 1),
      }));
      if (selectedId === target.id) closeDetails();
      setDeleteTarget(null);
      showFlash("ok", "Email log permanently deleted.");

      if (logs.length <= 1 && page > 1) {
        setPage((p) => Math.max(1, p - 1)); // list effect reloads this page
      } else {
        void loadLogs(true);
      }
    } catch (err) {
      setDeleteTarget(null);
      if (err instanceof EmailLogsApiError && err.status === 401) {
        setHasAuth(false);
        return;
      }
      showFlash("err", err instanceof Error ? err.message : "Could not delete the email log.");
    } finally {
      setDeleting(false);
    }
  };

  /** Permanently deletes EVERY email log record (server-wide, not just this page). */
  const performDeleteAll = async () => {
    if (deletingAll) return; // block duplicate requests while processing
    setDeletingAll(true);
    try {
      const res = await deleteAllEmailLogs();

      // Immediately reflect the empty state in the list, stats and pagination.
      setLogs([]);
      setStats(EMPTY_STATS);
      setTotal(0);
      setPages(1);
      if (selectedId) closeDetails();
      setConfirmDeleteAll(false);
      showFlash(
        "ok",
        (res.deletedCount || 0) > 0
          ? `All email logs deleted (${res.deletedCount} records).`
          : "No email logs found to delete."
      );

      if (page !== 1) setPage(1); // page effect reloads from the (now empty) server list
      else void loadLogs(true);
    } catch (err) {
      setConfirmDeleteAll(false);
      if (err instanceof EmailLogsApiError && err.status === 401) {
        setHasAuth(false);
        return;
      }
      showFlash(
        "err",
        err instanceof Error ? err.message : "Could not delete the email logs."
      );
    } finally {
      setDeletingAll(false);
    }
  };

  const closeDetails = () => {
    selectedIdRef.current = null;
    setSelectedId(null);
    setSelectedSummary(null);
    setDetail(null);
    setDetailError("");
    setMode("view");
    setEditError("");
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

  const hasActiveFilters =
    Boolean(qInput.trim()) ||
    status !== "all" ||
    country !== "all" ||
    Boolean(fromDate) ||
    Boolean(toDate);

  const clearFilters = () => {
    setQInput("");
    setQ("");
    setStatus("all");
    setCountry("all");
    setFromDate("");
    setToDate("");
    setPage(1);
  };

  const activeDetail = detail || selectedSummary;

  if (!hasAuth) {
    return (
      <div>
        <PageHeader
          title="Email Logs"
          subtitle="Real-time audit trail for India (Pune) and Dubai website enquiry and confirmation emails."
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
                Sign in with your Aurelia backend admin credentials to view live MongoDB email delivery logs.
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
              {authBusy ? "Authenticating…" : "Connect Email Logs"}
            </Button>
          </form>
        </Card>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="Email Logs"
        subtitle="Audit every outbound enquiry notification and customer confirmation from India (Pune) and Dubai."
        actions={
          <>
            <Button
              variant="danger"
              onClick={() => setConfirmDeleteAll(true)}
              disabled={deletingAll}
              title="Delete all email logs"
            >
              <Trash2 size={16} />
              {deletingAll ? "Deleting…" : "Delete All"}
            </Button>
            <Button
              variant="outline"
              onClick={() => loadLogs(true)}
              disabled={loading || refreshing}
            >
              <RefreshCw size={16} className={refreshing ? "animate-spin" : ""} />
              {refreshing ? "Refreshing…" : "Refresh"}
            </Button>
          </>
        }
      />

      {database === "disconnected" && (
        <div className="mb-5 flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
          <AlertTriangle size={18} className="mt-0.5 shrink-0" />
          <div>
            <strong>MongoDB is currently disconnected on the backend.</strong> Live email logs cannot be queried or persisted until the database connection is restored.
          </div>
        </div>
      )}

      {error && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-200">
          <div className="flex items-center gap-2">
            <XCircle size={18} className="shrink-0" />
            <span>{error}</span>
          </div>
          <Button variant="outline" onClick={() => loadLogs(true)}>
            Retry
          </Button>
        </div>
      )}

      {flash && (
        <div
          className={`mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-sm ${
            flash.kind === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200"
              : "border-red-200 bg-red-50 text-red-800 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-200"
          }`}
        >
          <div className="flex items-center gap-2">
            {flash.kind === "ok" ? (
              <CheckCircle2 size={18} className="shrink-0" />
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
              Total Emails
            </span>
            <span className="rounded-xl bg-slate-100 p-2 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
              <Mail size={16} />
            </span>
          </div>
          <p className="mt-2 font-display text-3xl font-semibold text-slate-900 dark:text-slate-50">
            {stats.total}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {generatedAt ? `Updated ${timeAgo(generatedAt)}` : "Matching current filters"}
          </p>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Sent / Accepted
            </span>
            <span className="rounded-xl bg-sky-50 p-2 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300">
              <Send size={16} />
            </span>
          </div>
          <p className="mt-2 font-display text-3xl font-semibold text-slate-900 dark:text-slate-50">
            {stats.sent + stats.delivered}
          </p>
          <p className="mt-1 flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
            <CheckCircle2 size={12} className="text-emerald-600 dark:text-emerald-400" />
            {stats.delivered > 0
              ? `${stats.sent} SMTP sent · ${stats.delivered} delivered`
              : `${stats.sent} SMTP accepted`}
          </p>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Failed Emails
            </span>
            <span className="rounded-xl bg-red-50 p-2 text-red-700 dark:bg-red-500/15 dark:text-red-300">
              <XCircle size={16} />
            </span>
          </div>
          <p className="mt-2 font-display text-3xl font-semibold text-red-700 dark:text-red-300">
            {stats.failed}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            SMTP or configuration errors
          </p>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Pending / Other
            </span>
            <span className="rounded-xl bg-gold/15 p-2 text-gold-dark dark:text-gold-light">
              <Clock size={16} />
            </span>
          </div>
          <p className="mt-2 font-display text-3xl font-semibold text-slate-900 dark:text-slate-50">
            {stats.pending}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {stats.skipped > 0 ? `${stats.skipped} skipped by settings` : "Dev capture or queued"}
          </p>
        </Card>
      </div>

      {/* Filters & Search */}
      <Card className="mb-5 p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
          <div className="grid flex-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
              Search Recipient or Subject
              <div className="relative mt-1">
                <Search
                  size={15}
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  type="text"
                  value={qInput}
                  onChange={(e) => setQInput(e.target.value)}
                  placeholder="Email, subject, enquiry type…"
                  className={`${inputCls} pl-9`}
                />
              </div>
            </label>

            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
              Country / Market
              <select
                value={country}
                onChange={(e) => {
                  setCountry(e.target.value as "all" | "India" | "Dubai");
                  setPage(1);
                }}
                className={`${inputCls} mt-1`}
              >
                {COUNTRY_FILTERS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
              From Date
              <input
                type="date"
                value={fromDate}
                max={toDate || undefined}
                onChange={(e) => {
                  setFromDate(e.target.value);
                  setPage(1);
                }}
                className={`${inputCls} mt-1`}
              />
            </label>

            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
              To Date
              <input
                type="date"
                value={toDate}
                min={fromDate || undefined}
                onChange={(e) => {
                  setToDate(e.target.value);
                  setPage(1);
                }}
                className={`${inputCls} mt-1`}
              />
            </label>
          </div>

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
                {opt.label}
              </button>
            );
          })}
        </div>
      </Card>

      {/* Logs Table */}
      <Card className="overflow-hidden">
        {loading && logs.length === 0 ? (
          <div className="px-6 py-14 text-center text-sm text-slate-500 dark:text-slate-400">
            Loading email logs…
          </div>
        ) : logs.length === 0 ? (
          <Empty
            title="No email logs found"
            text={
              hasActiveFilters
                ? "Try adjusting your search query, market, status, or date range."
                : "Email records will appear automatically as enquiries and confirmations are sent."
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
                    <th className="px-4 py-3">Recipient</th>
                    <th className="px-4 py-3">Subject &amp; Sender</th>
                    <th className="px-4 py-3">Type</th>
                    <th className="px-4 py-3">Market</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Timestamp</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {logs.map((row) => (
                    <tr
                      key={row.id}
                      onClick={() => openDetails(row)}
                      className="cursor-pointer transition-colors hover:bg-sand/60 dark:hover:bg-slate-800/40"
                    >
                      <td className="px-4 py-3 font-medium text-slate-900 dark:text-slate-100">
                        <div className="max-w-[210px] truncate" title={row.to}>
                          {row.to}
                        </div>
                        {row.customerEmail &&
                          row.customerEmail.toLowerCase() !== row.to.toLowerCase() && (
                            <div
                              className="max-w-[210px] truncate text-[11px] text-slate-500 dark:text-slate-400"
                              title={row.customerEmail}
                            >
                              Customer: {row.customerEmail}
                            </div>
                          )}
                      </td>
                      <td className="px-4 py-3">
                        <div
                          className="max-w-[280px] truncate font-medium text-slate-800 dark:text-slate-200"
                          title={row.subject}
                        >
                          {row.subject}
                        </div>
                        <div
                          className="max-w-[280px] truncate text-xs text-slate-500 dark:text-slate-400"
                          title={row.from}
                        >
                          From: {row.from || "—"}
                        </div>
                        {row.propertyOrProject && (
                          <div
                            className="max-w-[280px] truncate text-[11px] text-gold-dark dark:text-gold"
                            title={row.propertyOrProject}
                          >
                            {row.propertyOrProject}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                          {row.typeLabel || row.type}
                        </div>
                        {row.scope && (
                          <div className="text-[11px] capitalize text-slate-500 dark:text-slate-400">
                            {row.scope}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <Badge
                          tone={
                            (row.country || row.market || "").toLowerCase() === "dubai"
                              ? "teal"
                              : "gold"
                          }
                        >
                          {marketLabel(row.country, row.market)}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <Badge tone={statusTone[row.status] ?? "gray"}>
                          {statusLabel[row.status] ?? row.status}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-xs text-slate-600 dark:text-slate-400">
                        <div>{fmtDateTime(row.attemptedAt || row.createdAt)}</div>
                        <div className="text-[11px] text-slate-400 dark:text-slate-500">
                          {timeAgo(row.attemptedAt || row.createdAt)}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center justify-end gap-1.5 whitespace-nowrap">
                          <Button
                            variant="outline"
                            onClick={(e) => {
                              e.stopPropagation();
                              openDetails(row);
                            }}
                            className="px-3 py-1.5 text-xs"
                          >
                            <Eye size={14} />
                            View
                          </Button>
                          <Button
                            variant="outline"
                            onClick={(e) => {
                              e.stopPropagation();
                              startEdit(row);
                            }}
                            className="px-3 py-1.5 text-xs"
                          >
                            <Pencil size={14} />
                            Edit
                          </Button>
                          <Button
                            variant="danger"
                            title="Delete email log"
                            aria-label="Delete email log"
                            onClick={(e) => {
                              e.stopPropagation();
                              setDeleteTarget(row);
                            }}
                            className="px-2.5 py-1.5 text-xs"
                          >
                            <Trash2 size={14} />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200/80 px-4 py-3 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-400">
              <span>
                Showing <strong>{logs.length}</strong> of <strong>{total}</strong> email{" "}
                {total === 1 ? "record" : "records"} · Page <strong>{page}</strong> of{" "}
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

      {/* Email Details Drawer (View + Edit) */}
      <Drawer
        open={Boolean(selectedId)}
        onClose={closeDetails}
        title={mode === "edit" ? "Edit Email Log" : "Email Details"}
        footer={
          mode === "edit" ? (
            <>
              <Button
                variant="outline"
                disabled={saving}
                onClick={() => {
                  setMode("view");
                  setEditError("");
                }}
              >
                Cancel
              </Button>
              <Button disabled={saving} onClick={saveEdit}>
                {saving ? "Saving…" : "Save Changes"}
              </Button>
            </>
          ) : (
            <>
              <Button variant="outline" onClick={closeDetails}>
                Close
              </Button>
              {activeDetail && (
                <Button onClick={() => startEdit(activeDetail)}>
                  <Pencil size={15} />
                  Edit
                </Button>
              )}
            </>
          )
        }
      >
        {activeDetail && mode === "edit" ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              saveEdit();
            }}
            className="space-y-4"
          >
            {editError && (
              <div className="flex items-start gap-2 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-200">
                <XCircle size={15} className="mt-0.5 shrink-0" />
                <span>{editError}</span>
              </div>
            )}

            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
              Recipient Email
              <input
                type="email"
                required
                value={editForm.to}
                onChange={(e) => setEditForm((f) => ({ ...f, to: e.target.value }))}
                className={`${inputCls} mt-1`}
                placeholder="name@example.com"
              />
            </label>

            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
              Sender
              <input
                type="text"
                value={editForm.from}
                onChange={(e) => setEditForm((f) => ({ ...f, from: e.target.value }))}
                className={`${inputCls} mt-1`}
                placeholder="Aurelia <notify@example.com>"
              />
            </label>

            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
              Subject
              <input
                type="text"
                required
                value={editForm.subject}
                onChange={(e) => setEditForm((f) => ({ ...f, subject: e.target.value }))}
                className={`${inputCls} mt-1`}
              />
            </label>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
                Status
                <select
                  value={editForm.status}
                  onChange={(e) =>
                    setEditForm((f) => ({ ...f, status: e.target.value as EmailLogStatus }))
                  }
                  className={`${inputCls} mt-1`}
                >
                  {STATUS_FILTERS.filter((opt) => opt.value !== "all").map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
                Type Label
                <input
                  type="text"
                  value={editForm.typeLabel}
                  onChange={(e) => setEditForm((f) => ({ ...f, typeLabel: e.target.value }))}
                  className={`${inputCls} mt-1`}
                  placeholder="Property Enquiry"
                />
              </label>
            </div>

            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
              Note
              <textarea
                rows={4}
                value={editForm.note}
                onChange={(e) => setEditForm((f) => ({ ...f, note: e.target.value }))}
                className={`${inputCls} mt-1 resize-y`}
                placeholder="Internal note about this delivery…"
              />
            </label>

            <p className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-[11px] leading-relaxed text-slate-500 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-400">
              Log ID, timestamps, message ID, email bodies and delivery history are
              system-generated and cannot be edited.
            </p>

            <button type="submit" className="hidden" aria-hidden="true" tabIndex={-1} />
          </form>
        ) : (
          activeDetail && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={statusTone[activeDetail.status] ?? "gray"}>
                {statusLabel[activeDetail.status] ?? activeDetail.status}
              </Badge>
              <Badge
                tone={
                  (activeDetail.country || activeDetail.market || "").toLowerCase() === "dubai"
                    ? "teal"
                    : "gold"
                }
              >
                {marketLabel(activeDetail.country, activeDetail.market)}
              </Badge>
              {activeDetail.scope && (
                <Badge tone="gray">{activeDetail.scope}</Badge>
              )}
            </div>

            <div>
              <h3 className="font-display text-2xl font-semibold text-slate-900 dark:text-slate-50">
                {activeDetail.subject}
              </h3>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {activeDetail.typeLabel || activeDetail.type}
              </p>
            </div>

            <div className="grid gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 text-xs dark:border-slate-800 dark:bg-slate-900">
              <div className="grid grid-cols-[110px_1fr] gap-2">
                <span className="font-semibold text-slate-500 dark:text-slate-400">Recipient</span>
                <span className="break-all font-medium text-slate-900 dark:text-slate-100">
                  {activeDetail.to}
                </span>
              </div>
              {activeDetail.customerEmail && (
                <div className="grid grid-cols-[110px_1fr] gap-2">
                  <span className="font-semibold text-slate-500 dark:text-slate-400">
                    Customer
                  </span>
                  <span className="break-all text-slate-800 dark:text-slate-200">
                    {activeDetail.customerEmail}
                  </span>
                </div>
              )}
              {activeDetail.propertyOrProject && (
                <div className="grid grid-cols-[110px_1fr] gap-2">
                  <span className="font-semibold text-slate-500 dark:text-slate-400">
                    Property / Project
                  </span>
                  <span className="break-words text-slate-800 dark:text-slate-200">
                    {activeDetail.propertyOrProject}
                  </span>
                </div>
              )}
              <div className="grid grid-cols-[110px_1fr] gap-2">
                <span className="font-semibold text-slate-500 dark:text-slate-400">Sender</span>
                <span className="break-all text-slate-800 dark:text-slate-200">
                  {activeDetail.from || "—"}
                </span>
              </div>
              {activeDetail.replyTo && (
                <div className="grid grid-cols-[110px_1fr] gap-2">
                  <span className="font-semibold text-slate-500 dark:text-slate-400">Reply-To</span>
                  <span className="break-all text-slate-800 dark:text-slate-200">
                    {activeDetail.replyTo}
                  </span>
                </div>
              )}
              <div className="grid grid-cols-[110px_1fr] gap-2">
                <span className="font-semibold text-slate-500 dark:text-slate-400">Attempted</span>
                <span className="text-slate-800 dark:text-slate-200">
                  {fmtDateTime(activeDetail.attemptedAt || activeDetail.createdAt)}
                </span>
              </div>
              {activeDetail.completedAt && (
                <div className="grid grid-cols-[110px_1fr] gap-2">
                  <span className="font-semibold text-slate-500 dark:text-slate-400">Completed</span>
                  <span className="text-slate-800 dark:text-slate-200">
                    {fmtDateTime(activeDetail.completedAt)}
                  </span>
                </div>
              )}
              <div className="grid grid-cols-[110px_1fr] gap-2">
                <span className="font-semibold text-slate-500 dark:text-slate-400">Provider</span>
                <span className="text-slate-800 dark:text-slate-200">
                  {activeDetail.provider || "smtp"}
                </span>
              </div>
              <div className="grid grid-cols-[110px_1fr] gap-2">
                <span className="font-semibold text-slate-500 dark:text-slate-400">Message ID</span>
                <span className="break-all font-mono text-[11px] text-slate-700 dark:text-slate-300">
                  {activeDetail.messageId || "—"}
                </span>
              </div>
              {activeDetail.note && (
                <div className="grid grid-cols-[110px_1fr] gap-2">
                  <span className="font-semibold text-slate-500 dark:text-slate-400">Note</span>
                  <span className="text-slate-700 dark:text-slate-300">{activeDetail.note}</span>
                </div>
              )}
              <div className="grid grid-cols-[110px_1fr] gap-2">
                <span className="font-semibold text-slate-500 dark:text-slate-400">Log ID</span>
                <span className="break-all font-mono text-[11px] text-slate-700 dark:text-slate-300">
                  {activeDetail.id}
                </span>
              </div>
              <div className="grid grid-cols-[110px_1fr] gap-2">
                <span className="font-semibold text-slate-500 dark:text-slate-400">Created</span>
                <span className="text-slate-800 dark:text-slate-200">
                  {fmtDateTime(activeDetail.createdAt)}
                </span>
              </div>
              {activeDetail.updatedAt && (
                <div className="grid grid-cols-[110px_1fr] gap-2">
                  <span className="font-semibold text-slate-500 dark:text-slate-400">Updated</span>
                  <span className="text-slate-800 dark:text-slate-200">
                    {fmtDateTime(activeDetail.updatedAt)}
                  </span>
                </div>
              )}
            </div>

            {activeDetail.error && (
              <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-xs text-red-800 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-200">
                <div className="font-semibold uppercase tracking-wider">Error Details</div>
                <pre className="mt-1.5 whitespace-pre-wrap break-words font-mono text-[11px]">
                  {activeDetail.error}
                </pre>
              </div>
            )}

            <div>
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Email Content
                </span>
                <div className="inline-flex rounded-xl border border-slate-200 bg-white p-0.5 text-xs dark:border-slate-700 dark:bg-slate-900">
                  <button
                    type="button"
                    onClick={() => setBodyTab("html")}
                    className={
                      bodyTab === "html"
                        ? "rounded-lg bg-ink px-2.5 py-1 font-semibold text-white dark:bg-gold dark:text-ink"
                        : "px-2.5 py-1 text-slate-600 dark:text-slate-300"
                    }
                  >
                    HTML Preview
                  </button>
                  <button
                    type="button"
                    onClick={() => setBodyTab("text")}
                    className={
                      bodyTab === "text"
                        ? "rounded-lg bg-ink px-2.5 py-1 font-semibold text-white dark:bg-gold dark:text-ink"
                        : "px-2.5 py-1 text-slate-600 dark:text-slate-300"
                    }
                  >
                    Plain Text
                  </button>
                </div>
              </div>

              {detailLoading ? (
                <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
                  Loading full email body…
                </div>
              ) : detailError ? (
                <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-xs text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
                  {detailError}
                </div>
              ) : bodyTab === "html" ? (
                detail?.html ? (
                  <iframe
                    title="Email HTML preview"
                    sandbox=""
                    srcDoc={detail.html}
                    className="h-[420px] w-full rounded-2xl border border-slate-200 bg-white dark:border-slate-700"
                  />
                ) : (
                  <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
                    No HTML body stored for this record.
                  </div>
                )
              ) : detail?.text ? (
                <pre className="max-h-[420px] overflow-auto whitespace-pre-wrap break-words rounded-2xl border border-slate-200 bg-white p-4 font-mono text-xs text-slate-800 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200">
                  {detail.text}
                </pre>
              ) : (
                <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
                  No plain-text body stored for this record.
                </div>
              )}
            </div>
          </div>
          )
        )}
      </Drawer>

      {/* Delete confirmation */}
      <Confirm
        open={Boolean(deleteTarget)}
        title="Delete email log?"
        text={
          deleteTarget
            ? `This will permanently delete the email log for ${deleteTarget.to} — “${deleteTarget.subject}”. This cannot be undone.`
            : ""
        }
        confirmLabel={deleting ? "Deleting…" : "Delete"}
        onConfirm={performDelete}
        onCancel={() => {
          if (!deleting) setDeleteTarget(null);
        }}
      />

      {/* Delete All confirmation */}
      <Confirm
        open={confirmDeleteAll}
        title="Delete all email logs?"
        text="Are you sure you want to permanently delete all email logs? This action cannot be undone."
        confirmLabel={deletingAll ? "Deleting…" : "Confirm Delete"}
        onConfirm={performDeleteAll}
        onCancel={() => {
          if (!deletingAll) setConfirmDeleteAll(false);
        }}
      />
    </div>
  );
}
