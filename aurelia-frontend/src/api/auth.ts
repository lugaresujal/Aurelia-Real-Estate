export interface AuthUser {
  id: string;
  name: string;
  email: string;
  phone: string;
  countryCode: string;
  avatar: string;
  authProvider: 'local' | 'google' | 'both';
  emailVerified: boolean;
  marketPreference: 'Pune' | 'Dubai' | '';
  createdAt?: string;
  lastLogin?: string | null;
}

export interface AuthResponse {
  success: boolean;
  token: string;
  user: AuthUser;
  message?: string;
  isNewUser?: boolean;
  next?: string;
}

export interface ApiMessageResponse {
  success: boolean;
  message: string;
  valid?: boolean;
  email?: string;
  code?: string;
}

export class AuthApiError extends Error {
  status: number;
  code?: string;
  fieldErrors?: Record<string, string>;

  constructor(
    message: string,
    status: number,
    code?: string,
    fieldErrors?: Record<string, string>,
  ) {
    super(message);
    this.name = 'AuthApiError';
    this.status = status;
    this.code = code;
    this.fieldErrors = fieldErrors;
  }
}

export function getApiBaseUrl(): string {
  return ((import.meta.env.VITE_API_URL as string | undefined) || '').replace(/\/$/, '');
}

async function requestAuth<T>(
  path: string,
  options: {
    method?: 'GET' | 'POST';
    body?: unknown;
    token?: string;
  } = {},
): Promise<T> {
  const base = getApiBaseUrl();
  if (!base) {
    throw new AuthApiError(
      'Authentication server URL (VITE_API_URL) is not configured.',
      503,
      'missing_api_url',
    );
  }

  const headers: Record<string, string> = {};
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }

  let res: Response;
  try {
    res = await fetch(`${base}${path}`, {
      method: options.method || 'GET',
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
  } catch {
    throw new AuthApiError(
      'Unable to connect to the Aurelia authentication server right now. Please try again in a moment.',
      0,
      'network_error',
    );
  }

  const payload = (await res.json().catch(() => ({}))) as {
    success?: boolean;
    message?: string;
    code?: string;
    fieldErrors?: Record<string, string>;
  };

  if (!res.ok) {
    throw new AuthApiError(
      payload.message || `Authentication request failed (${res.status}).`,
      res.status,
      payload.code,
      payload.fieldErrors,
    );
  }

  return payload as T;
}

export function registerAccount(input: {
  name: string;
  email: string;
  phone: string;
  countryCode: string;
  password: string;
  confirmPassword: string;
  acceptTerms: boolean;
  market?: string;
}): Promise<AuthResponse> {
  return requestAuth<AuthResponse>('/user-auth/register', {
    method: 'POST',
    body: input,
  });
}

export function loginAccount(input: {
  email: string;
  password: string;
  remember?: boolean;
}): Promise<AuthResponse> {
  return requestAuth<AuthResponse>('/user-auth/login', {
    method: 'POST',
    body: input,
  });
}

export function fetchCurrentUser(token: string): Promise<{ success: boolean; user: AuthUser }> {
  return requestAuth<{ success: boolean; user: AuthUser }>('/user-auth/me', {
    method: 'GET',
    token,
  });
}

export function logoutAccount(token: string | null): Promise<ApiMessageResponse> {
  return requestAuth<ApiMessageResponse>('/user-auth/logout', {
    method: 'POST',
    token: token || undefined,
  });
}

export function requestPasswordReset(email: string): Promise<ApiMessageResponse> {
  return requestAuth<ApiMessageResponse>('/user-auth/forgot-password', {
    method: 'POST',
    body: {
      email,
      origin: typeof window !== 'undefined' ? window.location.origin : '',
    },
  });
}

export function verifyResetToken(token: string): Promise<ApiMessageResponse> {
  return requestAuth<ApiMessageResponse>(
    `/user-auth/reset-password/verify?token=${encodeURIComponent(token)}`,
    { method: 'GET' },
  );
}

export function confirmPasswordReset(input: {
  token: string;
  password: string;
  confirmPassword: string;
}): Promise<ApiMessageResponse> {
  return requestAuth<ApiMessageResponse>('/user-auth/reset-password', {
    method: 'POST',
    body: input,
  });
}

export function exchangeGoogleCode(code: string): Promise<AuthResponse> {
  return requestAuth<AuthResponse>('/user-auth/google/exchange', {
    method: 'POST',
    body: { code },
  });
}

export function fetchGoogleOAuthConfig(): Promise<{
  success: boolean;
  enabled: boolean;
  clientId: string;
  callbackUrl: string;
}> {
  return requestAuth('/user-auth/google/config', { method: 'GET' });
}

export function getGoogleAuthStartUrl(params: {
  mode: 'login' | 'register';
  next?: string;
  market?: string;
}): string {
  const base = getApiBaseUrl();
  if (!base) {
    throw new AuthApiError(
      'Authentication server URL (VITE_API_URL) is not configured.',
      503,
      'missing_api_url',
    );
  }
  const qs = new URLSearchParams({
    mode: params.mode,
    origin: typeof window !== 'undefined' ? window.location.origin : '',
  });
  if (params.next) qs.set('next', params.next);
  if (params.market) qs.set('market', params.market);
  return `${base}/user-auth/google?${qs.toString()}`;
}
