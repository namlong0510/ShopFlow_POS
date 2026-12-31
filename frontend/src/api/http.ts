export const API_BASE = (import.meta.env.VITE_API_BASE as string | undefined)?.replace(/\/+$/, '') || '/api';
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
  permissions?: string[];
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

export function hasPermission(session: AuthSession | null, code: string): boolean {
  if (!session) return false;
  if (Array.isArray(session.permissions) && session.permissions.length > 0) {
    return session.permissions.includes(code);
  }
  return false;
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
  const text = await res.text();
  let json: any = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }

  if (res.status === 401 && path !== '/auth/login' && path !== '/auth/register') {
    setSession(null);
    window.dispatchEvent(new CustomEvent('shopflow:auth-expired'));
    throw new Error(json?.error || 'Phiên đăng nhập đã hết hạn hoặc tài khoản đã bị khóa.');
  }

  if (res.status === 403) {
    throw new Error(json?.error || 'Bạn không có quyền thực hiện thao tác này.');
  }

  if (!res.ok) {
    throw new Error(json?.error || `HTTP ${res.status}: Không kết nối được API (${API_BASE})`);
  }
  if (json === null) {
    throw new Error(`API trả về dữ liệu rỗng (${API_BASE}${path}). Hãy kiểm tra Backend đã chạy và biến VITE_API_BASE.`);
  }
  return (json.data !== undefined ? json.data : json) as T;
}

export const formatVND = (amount: number) =>
  new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(Math.round(amount || 0));
