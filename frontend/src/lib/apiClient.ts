import { ApiClientError } from './errors';

const API_BASE = '/api/v1';

let csrfTokenMemory: string | null = null;
let refreshPromise: Promise<boolean> | null = null;
let unauthorizedHandler: (() => void) | null = null;

export function setCsrfToken(token: string | null): void {
  csrfTokenMemory = token;
}

export function setUnauthorizedHandler(fn: (() => void) | null): void {
  unauthorizedHandler = fn;
}

function readCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const match = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : null;
}

function getCsrfHeader(): string | null {
  return readCookie('finora_csrf') || csrfTokenMemory;
}

async function tryRefreshSession(): Promise<boolean> {
  if (refreshPromise) return refreshPromise;
  refreshPromise = (async () => {
    try {
      const csrf = getCsrfHeader();
      const res = await fetch(`${API_BASE}/auth/refresh`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...(csrf ? { 'X-CSRF-Token': csrf } : {})
        }
      });
      if (!res.ok) return false;
      const body = await res.json();
      if (body?.data?.csrfToken) {
        csrfTokenMemory = body.data.csrfToken;
      }
      return true;
    } catch {
      return false;
    } finally {
      refreshPromise = null;
    }
  })();
  return refreshPromise;
}

export interface RequestOptions extends Omit<RequestInit, 'body'> {
  body?: unknown;
  idempotencyKey?: string;
  skipAuthRefresh?: boolean;
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { body, idempotencyKey, skipAuthRefresh, headers: customHeaders, ...rest } = options;
  const method = (rest.method || 'GET').toUpperCase();
  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;

  const buildHeaders = (): Record<string, string> => {
    const h: Record<string, string> = {};
    if (!isFormData && body !== undefined) {
      h['Content-Type'] = 'application/json';
    }
    if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) {
      const csrf = getCsrfHeader();
      if (csrf) h['X-CSRF-Token'] = csrf;
    }
    if (idempotencyKey) {
      h['Idempotency-Key'] = idempotencyKey;
    }
    if (customHeaders && typeof customHeaders === 'object' && !Array.isArray(customHeaders)) {
      Object.assign(h, customHeaders as Record<string, string>);
    }
    return h;
  };

  const execute = () =>
    fetch(`${API_BASE}${path}`, {
      ...rest,
      method,
      credentials: 'include',
      headers: buildHeaders(),
      body: body === undefined ? undefined : isFormData ? (body as FormData) : JSON.stringify(body)
    });

  let response: Response;
  try {
    response = await execute();
  } catch {
    throw new ApiClientError({
      status: 0,
      code: 'NETWORK_ERROR',
      message: 'Network error. Your changes were not saved — check your connection and try again.'
    });
  }

  // Handle 401 with single refresh attempt (avoid infinite loops!)
  if (response.status === 401 && !skipAuthRefresh && !path.startsWith('/auth/')) {
    const refreshed = await tryRefreshSession();
    if (refreshed) {
      response = await execute();
    } else {
      unauthorizedHandler?.();
    }
  }

  const json = await response.json().catch(() => null);

  if (!response.ok || !json?.success) {
    throw new ApiClientError({
      status: response.status,
      code: json?.error?.code || 'REQUEST_FAILED',
      message: json?.error?.message || `Request failed (${response.status})`,
      requestId: json?.meta?.requestId,
      details: json?.error?.details
    });
  }

  if (json?.data?.csrfToken) {
    csrfTokenMemory = json.data.csrfToken;
  }

  return json.data as T;
}
