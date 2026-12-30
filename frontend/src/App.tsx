import React, { useEffect, useState } from 'react';
import { API_BASE, AuthSession, getSession, setSession } from './api/http';
import { Navbar, TabKey } from './components/Navbar';
import { LoginPage } from './pages/loginpage';
import { ShopPage } from './pages/ShopPage';
import { UsersPage } from './pages/UsersPage';
import { ReportsPage } from './pages/reportspage';
import { ProductsPage } from './pages/ProductsPage';
import { CustomersPage } from './pages/CustomersPage';
import { OrdersPage } from './pages/OrdersPage';
import { AdminAuditPage } from './pages/adminauditpage';

export default function App() {
  const [session, setAuthSession] = useState<AuthSession | null>(() => getSession());
  const [tab, setTab] = useState<TabKey>('products');
  const [apiStatus, setApiStatus] = useState('đang kiểm tra...');

  useEffect(() => {
    fetch(`${API_BASE}/health`)
      .then((r) => r.json())
      .then((d) => setApiStatus(d.status === 'ok' ? 'Đã kết nối' : 'Lỗi DB'))
      .catch(() => setApiStatus('Chưa bật API'));
  }, []);

  useEffect(() => {
    if (session?.user.role === 'customer') {
      setTab('shop');
    } else if (session) {
      setTab('products');
    }
  }, [session?.user.role]);

  if (!session) {
    return <LoginPage onSuccess={(s) => setAuthSession(s)} />;
  }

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
        onLogout={handleLogout}
      />
      <main className="max-w-6xl w-full mx-auto p-6 flex-1">
        {tab === 'shop' && <ShopPage />}
        {tab === 'products' && session.user.role !== 'customer' && <ProductsPage />}
        {tab === 'reports' && ['admin', 'manager'].includes(session.user.role) && <ReportsPage />}
        {tab === 'users' && ['admin', 'manager'].includes(session.user.role) && <UsersPage />}
        {tab === 'customers' && session.user.role !== 'customer' && <CustomersPage />}
        {tab === 'orders' && session.user.role !== 'customer' && <OrdersPage />}
        {tab === 'audit' && session.user.role === 'admin' && <AdminAuditPage />}
      </main>
    </div>
  );
}
