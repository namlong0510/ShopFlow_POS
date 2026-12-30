import React, { useEffect, useState } from 'react';
import { AuthSession, getSession, setSession } from './api/http';
import { Navbar, TabKey } from './components/Navbar';
import { LoginPage } from './pages/LoginPage';
import { PosPage } from './pages/PosPage';
import { ProductsPage } from './pages/ProductsPage';
import { CustomersPage } from './pages/CustomersPage';
import { OrdersPage } from './pages/OrdersPage';

export default function App() {
  const [session, setAuthSession] = useState<AuthSession | null>(() => getSession());
  const [tab, setTab] = useState<TabKey>('products');
  const [apiStatus, setApiStatus] = useState('đang kiểm tra...');

  useEffect(() => {
    fetch('/api/health')
      .then((r) => r.json())
      .then((d) => setApiStatus(d.status === 'ok' ? 'Đã kết nối' : 'Lỗi DB'))
      .catch(() => setApiStatus('Chưa bật API'));
  }, []);

  useEffect(() => {
    if (session?.user.role === 'customer') {
      setTab('products');
    } else if (session) {
      setTab('pos');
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
        {tab === 'pos' && session.user.role !== 'customer' && <PosPage />}
        {tab === 'products' && <ProductsPage />}
        {tab === 'customers' && session.user.role !== 'customer' && <CustomersPage />}
        {tab === 'orders' && session.user.role !== 'customer' && <OrdersPage />}
      </main>
    </div>
  );
}