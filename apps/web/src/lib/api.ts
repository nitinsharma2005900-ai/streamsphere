export const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';

export class ApiError extends Error {
  public readonly status: number;
  public readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function getAccessToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('ss_access_token');
}

export function setTokens(accessToken: string, refreshToken?: string): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem('ss_access_token', accessToken);
  if (refreshToken) {
    localStorage.setItem('ss_refresh_token', refreshToken);
  }
}

export function clearTokens(): void {
  if (typeof window === 'undefined') return;
  localStorage.removeItem('ss_access_token');
  localStorage.removeItem('ss_refresh_token');
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit & { auth?: boolean } = {}
): Promise<T> {
  const headers = new Headers(options.headers);
  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;
  const requestBase = process.env.NEXT_PUBLIC_USE_API_PROXY === 'true' && typeof window !== 'undefined' && !isFormData ? '/api/v1' : API_BASE;
  if (!isFormData && options.body != null && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  if (options.auth !== false) {
    const token = getAccessToken();
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }
  }

  let res: Response;
  try {
    res = await fetch(`${requestBase}${path}`, { ...options, headers });
  } catch {
    throw new ApiError(0, 'NETWORK_ERROR', 'Cannot reach StreamSphere services. Please retry shortly.');
  }

  if (res.status === 401 && options.auth !== false && typeof window !== 'undefined') {
    const refreshToken = localStorage.getItem('ss_refresh_token');
    if (refreshToken) {
      const refRes = await fetch(`${requestBase}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken }),
      });
      if (refRes.ok) {
        const refData = await refRes.json();
        setTokens(refData.data.accessToken, refData.data.refreshToken);
        headers.set('Authorization', `Bearer ${refData.data.accessToken}`);
        res = await fetch(`${requestBase}${path}`, { ...options, headers });
      } else {
        clearTokens();
      }
    }
  }

  const json = await res.json().catch(() => null);
  if (!res.ok || !json || json.success === false) {
    throw new ApiError(
      res.status,
      json?.error?.code ?? 'REQUEST_FAILED',
      json?.error?.message ?? (json ? `Request failed with status ${res.status}` : 'The server did not return application data. Please retry shortly.')
    );
  }

  return json as T;
}

export function formatDuration(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}

export function formatINR(paise: number): string {
  const rupees = Math.round(paise / 100);
  return `₹${new Intl.NumberFormat('en-IN').format(rupees)}`;
}
