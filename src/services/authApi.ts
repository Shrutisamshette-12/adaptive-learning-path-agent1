import { API_BASE_URL } from '@/services/api';

export type AuthUser = { id: string; name: string; email: string };
export type AuthResult = {
  access_token: string;
  user: AuthUser;
  state: Record<string, any> | null;
};

const TIMEOUT_MS = 30000;

async function request<T>(path: string, init: RequestInit = {}, token?: string): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    });
  } catch {
    throw new Error('Cannot reach the server right now. Please check your connection or try again in a few seconds.');
  } finally {
    clearTimeout(timer);
  }

  if (!res.ok) {
    let message = `Request failed (${res.status}).`;
    try {
      const data = await res.json();
      if (typeof data?.detail === 'string') message = data.detail;
      else if (Array.isArray(data?.detail)) message = 'Please check your details: use a valid email and a password of at least 8 characters.';
    } catch {
      /* keep default message */
    }
    const err = new Error(message) as Error & { status?: number };
    err.status = res.status;
    throw err;
  }
  return (await res.json()) as T;
}

export const registerApi = (name: string, email: string, password: string) =>
  request<AuthResult>('/auth/register', { method: 'POST', body: JSON.stringify({ name, email, password }) });

export const loginApi = (email: string, password: string) =>
  request<AuthResult>('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) });

export const getMeApi = (token: string) => request<AuthResult>('/auth/me', {}, token);

export const saveStateApi = (token: string, state: Record<string, unknown>) =>
  request<{ saved: boolean }>('/auth/me/state', { method: 'PUT', body: JSON.stringify({ state }) }, token);
