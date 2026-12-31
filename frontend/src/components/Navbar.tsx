import React from 'react';
import { AuthUser, UserRole } from '../api/http';

export type TabKey = 'products' | 'customers' | 'orders' | 'shop' | 'reports' | 'users' | 'audit';

interface NavbarProps {
  activeTab: TabKey;
  onChangeTab: (tab: TabKey) => void;
  apiStatus: string;
  user: AuthUser;
  permissions: string[];
  onLogout: () => void;
  onChangePassword: () => void;
}

const ROLE_LABELS: Record<UserRole, { label: string; color: string }> = {
  admin: { label: 'Admin', color: 'bg-indigo-100 text-indigo-700' },
  manager: { label: 'Quản lý', color: 'bg-sky-100 text-sky-700' },
  staff: { label: 'Nhân viên', color: 'bg-amber-100 text-amber-700' },
  customer: { label: 'Khách hàng', color: 'bg-emerald-100 text-emerald-700' }
};

const TABS: Array<{ key: TabKey; label: string; requiredPermission: string }> = [
  { key: 'shop', label: 'Mua hàng', requiredPermission: 'orders:create:self' },
  { key: 'products', label: 'Mặt hàng & Kho', requiredPermission: 'inventory:read' },
  { key: 'customers', label: 'Khách hàng', requiredPermission: 'customers:read' },
  { key: 'orders', label: 'Đơn hàng', requiredPermission: 'orders:read' },
  { key: 'reports', label: 'Báo cáo', requiredPermission: 'reports:read' },
  { key: 'users', label: 'Nhân viên', requiredPermission: 'users:read' },
  { key: 'audit', label: 'Hệ thống', requiredPermission: 'audit:read' }
];

export const Navbar: React.FC<NavbarProps> = ({ activeTab, onChangeTab, apiStatus, user, permissions, onLogout, onChangePassword }) => {
  const allowedTabs = TABS.filter((t) => permissions.includes(t.requiredPermission));
  const roleMeta = ROLE_LABELS[user.role];

  return (
    <header className="bg-white border-b border-slate-200 px-6 py-4 flex flex-wrap items-center justify-between gap-4">
      <div>
        <div className="flex items-center gap-2">
          <h1 className="text-lg font-bold text-slate-900">ShopFlow POS</h1>
          <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${roleMeta.color}`}>
            {roleMeta.label}
          </span>
        </div>
        <p className="text-xs text-slate-500">
          Xin chào <b>{user.fullName}</b> · SQL Server: {apiStatus}
        </p>
      </div>
      <nav className="flex flex-wrap items-center gap-2">
        {allowedTabs.map((t) => (
          <button
            key={t.key}
            onClick={() => onChangeTab(t.key)}
            className={`px-3.5 py-2 rounded-xl text-sm font-semibold transition ${
              activeTab === t.key
                ? 'bg-indigo-600 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            {t.label}
          </button>
        ))}
        <button
          onClick={onChangePassword}
          className="px-3.5 py-2 rounded-xl text-sm font-semibold bg-amber-50 text-amber-700 hover:bg-amber-100 border border-amber-200"
        >
          Đổi mật khẩu
        </button>
        <button
          onClick={onLogout}
          className="px-3.5 py-2 rounded-xl text-sm font-semibold bg-rose-50 text-rose-600 hover:bg-rose-100 border border-rose-200"
        >
          Đăng xuất
        </button>
      </nav>
    </header>
  );
};
