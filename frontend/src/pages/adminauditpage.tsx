/* ==========================================================================
 * SHOPFLOW POS - REACT ADMIN SERVER & USER MANAGEMENT PAGE (FILE THÊM MỚI)
 * Đặt vào: C:\Users\Hi\OneDrive\shopflos-pos-fullstack\frontend\src\pages\AdminAuditPage.tsx
 * ========================================================================== */
import React, { useEffect, useState } from 'react';
import { apiRequest } from '../api/http';

interface ServerStatus {
  uptimeSeconds: number;
  memoryMB: number;
  nodeVersion: string;
  database: {
    activeProducts: number;
    totalCustomers: number;
    totalOrders: number;
    totalUsers: number;
  };
}

interface UserItem {
  id: string;
  username: string;
  fullName: string;
  role: 'admin' | 'manager' | 'staff' | 'customer';
  isActive: boolean;
}

export const AdminAuditPage: React.FC = () => {
  const [status, setStatus] = useState<ServerStatus | null>(null);
  const [users, setUsers] = useState<UserItem[]>([]);
  const [error, setError] = useState('');

  const load = () => {
    Promise.all([
      apiRequest<ServerStatus>('/admin/server-status'),
      apiRequest<UserItem[]>('/admin/users')
    ])
      .then(([s, u]) => {
        setStatus(s);
        setUsers(u);
        setError('');
      })
      .catch((e) => setError(e.message));
  };

  useEffect(() => {
    load();
  }, []);

  const updateRole = async (id: string, role: string, isActive: boolean) => {
    try {
      await apiRequest(`/admin/users/${id}/role`, {
        method: 'PATCH',
        body: JSON.stringify({ role, isActive })
      });
      load();
    } catch (e: any) {
      setError(e.message);
    }
  };

  return (
    <div className="space-y-5">
      <h2 className="text-lg font-bold text-slate-900">Quản trị hệ thống website & Tài khoản (Admin)</h2>
      {error && <p className="text-sm text-rose-600 bg-rose-50 p-3 rounded-xl">{error}</p>}

      {status && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-2xl border p-4"><p className="text-xs text-slate-500">Node / RAM</p><p className="text-lg font-bold mt-1">{status.nodeVersion} · {status.memoryMB} MB</p></div>
          <div className="bg-white rounded-2xl border p-4"><p className="text-xs text-slate-500">Mặt hàng đang bán</p><p className="text-2xl font-bold text-indigo-600 mt-1">{status.database.activeProducts}</p></div>
          <div className="bg-white rounded-2xl border p-4"><p className="text-xs text-slate-500">Khách hàng / Đơn</p><p className="text-2xl font-bold text-emerald-600 mt-1">{status.database.totalCustomers} / {status.database.totalOrders}</p></div>
          <div className="bg-white rounded-2xl border p-4"><p className="text-xs text-slate-500">Tổng tài khoản</p><p className="text-2xl font-bold text-violet-600 mt-1">{status.database.totalUsers}</p></div>
        </div>
      )}

      <section className="bg-white rounded-2xl border border-slate-200 p-5">
        <h3 className="font-bold text-slate-900 mb-3">Danh sách tài khoản & Phân quyền</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="p-3">Tài khoản</th>
                <th className="p-3">Họ tên</th>
                <th className="p-3">Vai trò</th>
                <th className="p-3 text-center">Trạng thái</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="p-3 font-mono text-xs font-semibold">{u.username}</td>
                  <td className="p-3">{u.fullName}</td>
                  <td className="p-3">
                    <select
                      value={u.role}
                      onChange={(e) => updateRole(u.id, e.target.value, u.isActive)}
                      className="px-2 py-1 border rounded-lg text-xs"
                    >
                      <option value="customer">customer</option>
                      <option value="staff">staff</option>
                      <option value="manager">manager</option>
                      <option value="admin">admin</option>
                    </select>
                  </td>
                  <td className="p-3 text-center">
                    <button
                      onClick={() => updateRole(u.id, u.role, !u.isActive)}
                      className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                        u.isActive ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'
                      }`}
                    >
                      {u.isActive ? 'Hoạt động' : 'Đã khóa'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};