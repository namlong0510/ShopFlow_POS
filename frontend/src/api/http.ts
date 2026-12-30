const API_BASE = '/api';
const AUTH_KEY = 'shopflow_auth_v1';

export type UserRole = 'admin' | 'manager' | 'staff' | 'customer';

export interface AuthUser {
  id: string;
  username: string;
  fullName: string;
  role: UserRole;
  customerId?: string | null;
}

export interface AuthSession {
  token: string;
  user: AuthUser;
}

export function getSession(): AuthSession | null {
  try {
    const raw = localStorage.getItem(AUTH_KEY);
    return raw ? (JSON.parse(raw) as AuthSession) : null;
  } catch {
    return null;
  }
}

export function setSession(session: AuthSession | null): void {
  if (session) {
    localStorage.setItem(AUTH_KEY, JSON.stringify(session));
    localStorage.setItem('shopflow_token', session.token);
  } else {
    localStorage.removeItem(AUTH_KEY);
    localStorage.removeItem('shopflow_token');
  }
}

export async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const session = getSession();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined)
  };
  if (session?.token) {
    headers['Authorization'] = `Bearer ${session.token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  const json = await res.json();
  if (!res.ok) {
    throw new Error(json.error || `HTTP ${res.status}`);
  }
  return (json.data !== undefined ? json.data : json) as T;
}

export const formatVND = (amount: number) =>
  new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(Math.round(amount || 0));