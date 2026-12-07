import { ReactNode } from "react";
import { AlertCircle, CheckCircle2, Info, RotateCcw, Save } from "lucide-react";
import { Badge, Button, Card, inputCls } from "../ui";
import { cn } from "../../lib/utils";

export const LABEL_CLS = "mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300";
export const HINT_CLS = "mt-1 block text-xs text-slate-500 dark:text-slate-400";

export function SectionCard({
  icon,
  title,
  subtitle,
  dirty,
  readOnly,
  badge,
  children,
}: {
  icon: ReactNode;
  title: string;
  subtitle?: string;
  dirty?: boolean;
  readOnly?: boolean;
  badge?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Card className="relative overflow-hidden p-5 sm:p-6">
      <span className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-gold via-gold-light to-gold-dark opacity-80" />
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
        <div className="flex items-start gap-3">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-gold to-gold-dark text-white shadow-md">
            {icon}
          </span>
          <div>
            <h2 className="font-display text-2xl font-semibold text-slate-900 dark:text-slate-50">
              {title}
            </h2>
            {subtitle && (
              <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-400">{subtitle}</p>
            )}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {badge}
          {dirty && <Badge tone="gold">Unsaved changes</Badge>}
          {readOnly && <Badge tone="gray">Read-only</Badge>}
        </div>
      </div>
      {children}
    </Card>
  );
}

export function StatusNotice({
  tone,
  message,
}: {
  tone: "success" | "error" | "info";
  message: string;
}) {
  if (!message) return null;
  const styles = {
    success:
      "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200",
    error:
      "border-red-200 bg-red-50 text-red-800 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-200",
    info:
      "border-amber-200 bg-amber-50/70 text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200",
  }[tone];
  const Icon = tone === "success" ? CheckCircle2 : tone === "error" ? AlertCircle : Info;
  return (
    <div className={cn("flex items-start gap-2.5 rounded-2xl border px-4 py-3 text-sm", styles)}>
      <Icon size={17} className="mt-0.5 shrink-0" />
      <span className="leading-relaxed">{message}</span>
    </div>
  );
}

export function Field({
  label,
  hint,
  span2,
  children,
}: {
  label: string;
  hint?: string;
  span2?: boolean;
  children: ReactNode;
}) {
  return (
    <label className={cn("block", span2 && "sm:col-span-2")}>
      <span className={LABEL_CLS}>{label}</span>
      {children}
      {hint && <span className={HINT_CLS}>{hint}</span>}
    </label>
  );
}

export function SectionFooter({
  dirty,
  saving,
  disabled,
  onCancel,
  onSave,
  saveLabel = "Save changes",
}: {
  dirty: boolean;
  saving: boolean;
  disabled?: boolean;
  onCancel: () => void;
  onSave: () => void;
  saveLabel?: string;
}) {
  return (
    <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
      <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
        {disabled
          ? "Only Super Admins can modify global CMS settings."
          : dirty
            ? "You have unsaved changes in this section."
            : "All changes in this section are saved."}
      </span>
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="outline"
          disabled={!dirty || saving || disabled}
          onClick={onCancel}
        >
          <RotateCcw size={15} /> Reset
        </Button>
        <Button
          type="button"
          disabled={!dirty || saving || disabled}
          onClick={onSave}
        >
          <Save size={15} /> {saving ? "Saving…" : saveLabel}
        </Button>
      </div>
    </div>
  );
}

export function passwordStrength(pw: string): {
  score: number;
  label: string;
  tone: string;
  valid: boolean;
  hint: string;
} {
  if (!pw) return { score: 0, label: "", tone: "bg-slate-200", valid: false, hint: "" };
  let score = 0;
  if (pw.length >= 8) score += 1;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) score += 1;
  if (/[0-9]/.test(pw)) score += 1;
  if (/[^A-Za-z0-9]/.test(pw) || pw.length >= 12) score += 1;

  const valid = pw.length >= 8 && /[a-zA-Z]/.test(pw) && /[0-9]/.test(pw);
  const label = score <= 1 ? "Weak" : score === 2 ? "Fair" : score === 3 ? "Good" : "Strong";
  const tone =
    score <= 1
      ? "bg-red-500"
      : score === 2
        ? "bg-amber-500"
        : score === 3
          ? "bg-sky-500"
          : "bg-emerald-500";
  const hint = valid
    ? "Meets security requirements."
    : "Use at least 8 characters with both letters and numbers.";
  return { score, label, tone, valid, hint };
}

export function downloadFile(content: string, filename: string, mime = "application/json") {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function rowsToCsv(rows: Record<string, unknown>[]): string {
  if (!rows.length) return "";
  const keys = Array.from(
    rows.reduce((set, row) => {
      Object.keys(row).forEach((k) => set.add(k));
      return set;
    }, new Set<string>()),
  );
  const esc = (v: unknown) => {
    const raw =
      v === null || v === undefined
        ? ""
        : typeof v === "object"
          ? JSON.stringify(v)
          : String(v);
    return `"${raw.replace(/"/g, '""')}"`;
  };
  return [
    keys.map(esc).join(","),
    ...rows.map((r) => keys.map((k) => esc(r[k])).join(",")),
  ].join("\n");
}

export { inputCls };
