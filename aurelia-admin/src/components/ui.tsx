import { ReactNode, useEffect } from "react";
import { X } from "lucide-react";
import { useMarket } from "../lib/market";
import { cn } from "../lib/utils";

export const inputCls =
  "w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-800 placeholder:text-slate-400 transition-colors focus:border-gold focus:outline-none focus:ring-2 focus:ring-gold/25 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500";

export function Button({ variant = "primary", className, ...p }: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "ghost" | "danger" | "outline" }) {
  const v = {
    primary: "bg-gradient-to-r from-ink to-ink-2 text-white shadow-md hover:-translate-y-0.5 hover:shadow-lg focus:ring-2 focus:ring-gold/40 dark:from-gold dark:to-gold-light dark:text-ink",
    outline: "border border-slate-200 bg-white text-slate-700 hover:-translate-y-0.5 hover:border-gold hover:text-gold-dark dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-gold dark:hover:text-gold-light",
    ghost: "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800",
    danger: "bg-red-600 text-white shadow-md hover:-translate-y-0.5 hover:bg-red-700 hover:shadow-lg",
  }[variant];
  return <button {...p} className={cn("inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-all duration-200 active:scale-[0.98] disabled:opacity-50 disabled:hover:translate-y-0", v, className)} />;
}

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn("rounded-3xl border border-slate-200/80 bg-white text-slate-800 shadow-card transition-colors dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100", className)}>{children}</div>;
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  const { market } = useMarket();
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="flex flex-wrap items-center gap-3 font-display text-4xl font-semibold leading-none text-slate-900 dark:text-slate-50">
          {title}
          <span className={cn("rounded-full px-3 py-1 font-sans text-xs font-bold text-white shadow-md", market === "Dubai" ? "bg-gradient-to-r from-lagoon to-lagoon/70" : "bg-gradient-to-r from-gold to-gold-dark")}>{market}</span>
        </h1>
        {subtitle && <p className="mt-2 max-w-xl text-sm text-slate-600 dark:text-slate-400">{subtitle}</p>}
      </div>
      <div className="flex flex-wrap gap-2">{actions}</div>
    </div>
  );
}

const tones: Record<string, string> = {
  green: "bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-500/30",
  teal: "bg-teal-50 text-teal-700 ring-teal-200 dark:bg-teal-500/15 dark:text-teal-300 dark:ring-teal-500/30",
  gold: "bg-gold/10 text-gold-dark ring-gold/30 dark:bg-gold/20 dark:text-gold-light dark:ring-gold/40",
  red: "bg-red-50 text-red-700 ring-red-200 dark:bg-red-500/15 dark:text-red-300 dark:ring-red-500/30",
  blue: "bg-sky-50 text-sky-700 ring-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:ring-sky-500/30",
  gray: "bg-slate-100 text-slate-700 ring-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-700",
};
export function Badge({ children, tone = "gray" }: { children: ReactNode; tone?: keyof typeof tones | string }) {
  return <span className={cn("inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1", tones[tone] ?? tones.gray)}>{children}</span>;
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label?: string }) {
  return (
    <button type="button" role="switch" aria-checked={checked} onClick={() => onChange(!checked)} className="inline-flex items-center gap-2 text-sm font-medium text-slate-700 dark:text-slate-200">
      <span className={cn("relative h-6 w-11 rounded-full shadow-inner transition-colors", checked ? "bg-gradient-to-r from-gold to-gold-dark" : "bg-slate-300 dark:bg-slate-600")}>
        <span className={cn("absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all", checked ? "left-[22px]" : "left-0.5")} />
      </span>
      {label}
    </button>
  );
}

export function Drawer({ open, onClose, title, children, footer }: { open: boolean; onClose: () => void; title: string; children: ReactNode; footer?: ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const h = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="absolute inset-0 bg-ink/50 backdrop-blur-sm" onClick={onClose} />
      <aside className="relative flex h-full w-full max-w-xl flex-col bg-sand text-slate-800 shadow-2xl dark:bg-slate-950 dark:text-slate-100">
        <span className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-gold via-gold-light to-lagoon" />
        <header className="flex items-center justify-between border-b border-slate-200 bg-white px-5 py-4 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="font-display text-2xl font-semibold text-slate-900 dark:text-slate-50">{title}</h2>
          <button onClick={onClose} aria-label="Close" className="rounded-lg p-1.5 text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"><X size={20} /></button>
        </header>
        <div className="scroll-thin flex-1 overflow-y-auto p-5">{children}</div>
        {footer && <footer className="flex justify-end gap-2 border-t border-slate-200 bg-white px-5 py-3 dark:border-slate-800 dark:bg-slate-900">{footer}</footer>}
      </aside>
    </div>
  );
}

export function Confirm({ open, title, text, confirmLabel, onConfirm, onCancel }: { open: boolean; title: string; text: string; confirmLabel: string; onConfirm: () => void; onCancel: () => void }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-ink/60 backdrop-blur-sm" onClick={onCancel} />
      <div className="relative w-full max-w-sm overflow-hidden rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        <span className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-red-500 to-red-400" />
        <h3 className="font-display text-2xl font-semibold text-slate-900 dark:text-slate-50">{title}</h3>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">{text}</p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="outline" onClick={onCancel}>Cancel</Button>
          <Button variant="danger" onClick={onConfirm}>{confirmLabel}</Button>
        </div>
      </div>
    </div>
  );
}

export function Empty({ title, text, action }: { title: string; text: string; action?: ReactNode }) {
  return (
    <div className="px-6 py-14 text-center">
      <p className="font-display text-2xl font-semibold text-slate-900 dark:text-slate-50">{title}</p>
      <p className="mx-auto mt-1 max-w-sm text-sm text-slate-600 dark:text-slate-400">{text}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}