/**
 * Preserves the exact route, section anchor, and any typed form values when an
 * unauthenticated visitor is redirected to Login / Create Account before using
 * a form. Restores the context once they return, without auto-submitting.
 */

const STORAGE_KEY = 'aurelia_pending_form_context';
const CONTEXT_TTL_MS = 30 * 60 * 1000;

export const AUTH_REQUIRED_MESSAGE =
  'Please log in or create an account to continue with your request.';

export interface PendingVisitState {
  mode?: 'In-person' | 'Video tour';
  date?: string;
  time?: string;
  guests?: number;
  iso?: string;
  phone?: string;
  name?: string;
  email?: string;
  message?: string;
}

export interface PendingFormContext {
  formKey: string;
  returnTo: string;
  sectionId?: string;
  values?: Record<string, string>;
  phoneCountry?: { dialCode: string; iso: string };
  visitState?: PendingVisitState;
  createdAt: number;
}

export function buildAuthRequiredUrl(returnTo: string): string {
  const safeReturn =
    returnTo && returnTo.startsWith('/') && !returnTo.startsWith('//')
      ? returnTo
      : '/';
  return `/login?reason=auth_required&next=${encodeURIComponent(safeReturn)}`;
}

export function savePendingFormContext(
  ctx: Omit<PendingFormContext, 'createdAt'>,
): void {
  try {
    const payload: PendingFormContext = {
      ...ctx,
      createdAt: Date.now(),
    };
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage unavailability
  }
}

export function peekPendingFormContext(): PendingFormContext | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PendingFormContext;
    if (!parsed || typeof parsed.formKey !== 'string') {
      sessionStorage.removeItem(STORAGE_KEY);
      return null;
    }
    if (Date.now() - (parsed.createdAt || 0) > CONTEXT_TTL_MS) {
      sessionStorage.removeItem(STORAGE_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function consumePendingFormContext(
  formKey: string,
): PendingFormContext | null {
  const pending = peekPendingFormContext();
  if (!pending || pending.formKey !== formKey) return null;
  try {
    sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
  return pending;
}

export function clearPendingFormContext(): void {
  try {
    sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}
