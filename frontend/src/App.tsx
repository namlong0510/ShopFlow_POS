import React, { useEffect, useState } from 'react';
import { API_BASE, apiRequest, AuthSession, AuthUser, getSession, hasPermission, setSession } from './api/http';
import { Navbar, TabKey } from './components/Navbar';
import { LoginPage } from './pages/loginpage';
import { ShopPage } from './pages/ShopPage';
import { UsersPage } from './pages/UsersPage';
import { ReportsPage } from './pages/reportspage';
import { ProductsPage } from './pages/ProductsPage';
import { CustomersPage } from './pages/CustomersPage';
import { OrdersPage } from './pages/OrdersPage';
import { AdminAuditPage } from './pages/adminauditpage';
import { ChangePasswordModal } from './components/ChangePasswordModal';

export default function App() {
  const [session, setAuthSession] = useState<AuthSession | null>(() => getSession());
  const [tab, setTab] = useState<TabKey>('products');
  const [apiStatus, setApiStatus] = useState('đang kiểm tra...');
  const [showPwModal, setShowPwModal] = useState(false);

  useEffect(() => {
    fetch(`${API_BASE}/health`)
      .then((r) => r.json())
      .then((d) => setApiStatus(d.status === 'ok' ? 'Đã kết nối' : 'Lỗi DB'))
      .catch(() => setApiStatus('Chưa bật API'));
  }, []);

  // Listen for 401 session expiry from apiRequest
  useEffect(() => {
    const onExpired = () => {
      setSession(null);
      setAuthSession(null);
    };
    window.addEventListener('shopflow:auth-expired', onExpired);
    return () => window.removeEventListener('shopflow:auth-expired', onExpired);
  }, []);

  // Refresh live user role & permissions from /api/auth/me on session mount
  useEffect(() => {
    if (!session?.token) return;
    let active = true;
    apiRequest<{ user: AuthUser; permissions: string[] }>('/auth/me')
      .then((data) => {
        if (!active) return;
        const updated: AuthSession = {
          token: session.token,
          user: data.user,
          permissions: data.permissions || []
        };
        setSession(updated);
        setAuthSession(updated);
      })
      .catch(() => {
        // 401 is handled automatically by the auth-expired event
      });
    return () => {
      active = false;
    };
  }, [session?.token]);

  useEffect(() => {
    if (!session) return;
    const perms = session.permissions || [];
    if (perms.includes('orders:create:self') && !perms.includes('inventory:read')) {
      setTab('shop');
    } else if (perms.includes('inventory:read')) {
      setTab('products');
    }
  }, [session?.user.id, session?.user.role]);

  if (!session) {
    return <LoginPage onSuccess={(s) => setAuthSession(s)} />;
  }

  const permissions = session.permissions || [];

  const handleLogout = () => {
    setSession(null);
    setAuthSession(null);
  };

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar
        activeTab={tab}
        onChangeTab={setTab}
        apiStatus={apiStatus}
        user={session.user}
        permissions={permissions}
        onLogout={handleLogout}
        onChangePassword={() => setShowPwModal(true)}
      />
      <main className="max-w-6xl w-full mx-auto p-6 flex-1">
        {tab === 'shop' && hasPermission(session, 'orders:create:self') && <ShopPage />}
        {tab === 'products' && hasPermission(session, 'inventory:read') && <ProductsPage />}
        {tab === 'reports' && hasPermission(session, 'reports:read') && <ReportsPage />}
        {tab === 'users' && hasPermission(session, 'users:read') && <UsersPage />}
        {tab === 'customers' && hasPermission(session, 'customers:read') && <CustomersPage />}
        {tab === 'orders' && hasPermission(session, 'orders:read') && <OrdersPage />}
        {tab === 'audit' && hasPermission(session, 'audit:read') && <AdminAuditPage />}
      </main>
      {showPwModal && (
        <ChangePasswordModal
          onClose={() => setShowPwModal(false)}
          onSuccess={(s) => setAuthSession(s)}
        />
      )}
    </div>
  );
}
