const BASE = (
  (import.meta.env.VITE_API_URL as string | undefined) || ''
).replace(/\/$/, '');

const USER_TOKEN_KEY = 'aurelia_user_token';
const USER_PROFILE_KEY = 'aurelia_user_profile';

export class ApiRequestError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = 'ApiRequestError';
    this.status = status;
    this.code = code;
  }
}

function readUserToken(): string | null {
  try {
    return (
      localStorage.getItem(USER_TOKEN_KEY) ||
      sessionStorage.getItem(USER_TOKEN_KEY)
    );
  } catch {
    return null;
  }
}

function clearExpiredUserSession(): void {
  try {
    localStorage.removeItem(USER_TOKEN_KEY);
    localStorage.removeItem(USER_PROFILE_KEY);
    sessionStorage.removeItem(USER_TOKEN_KEY);
    sessionStorage.removeItem(USER_PROFILE_KEY);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('aurelia:auth-expired'));
    }
  } catch {
    // ignore
  }
}

/**
 * POSTs JSON to VITE_API_URL, forwarding the authenticated user's Bearer token
 * when signed in. With no backend configured it simulates a successful call.
 */
export async function post<T = unknown>(
  path: string,
  body: unknown,
): Promise<T> {
  if (!BASE) {
    await new Promise((r) => setTimeout(r, 500));
    return { ok: true } as T;
  }

  const token = readUserToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let res: Response;
  try {
    res = await fetch(BASE + path, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error(
      'Unable to reach our enquiry server right now. Please try again in a moment or reach us on WhatsApp.',
    );
  }

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    let code: string | undefined;
    try {
      const payload = (await res.json()) as { message?: string; code?: string };
      if (payload && typeof payload.message === 'string' && payload.message) {
        message = payload.message;
      }
      if (payload && typeof payload.code === 'string') {
        code = payload.code;
      }
    } catch {
      // Non-JSON error body — keep the status message.
    }

    if (res.status === 401) {
      clearExpiredUserSession();
    }

    throw new ApiRequestError(message, res.status, code);
  }

  return res.json() as Promise<T>;
}