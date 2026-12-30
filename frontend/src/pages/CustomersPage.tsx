import React, { useEffect, useState } from 'react';
import { apiRequest, formatVND } from '../api/http';

interface Customer {
  id: string;
  name: string;
  phone: string;
  address?: string;
  points: number;
  totalSpent: number;
}

export const CustomersPage: React.FC = () => {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    apiRequest<Customer[]>('/customers')
      .then(setCustomers)
      .catch((e) => setError(e.message));
  }, []);

  return (
    <section className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
      <h2 className="text-base font-bold">Khách hàng</h2>
      {error && <p className="text-sm text-rose-600">Cần đăng nhập quyền admin/staff: {error}</p>}
      <div className="overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 text-slate-500 text-xs uppercase">
            <tr>
              <th className="p-3">Họ tên</th>
              <th className="p-3">SĐT</th>
              <th className="p-3">Địa chỉ</th>
              <th className="p-3 text-center">Điểm</th>
              <th className="p-3 text-right">Tổng chi tiêu</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {customers.map((c) => (
              <tr key={c.id}>
                <td className="p-3 font-semibold">{c.name}</td>
                <td className="p-3 font-mono text-xs">{c.phone}</td>
                <td className="p-3">{c.address || ''}</td>
                <td className="p-3 text-center">{c.points}</td>
                <td className="p-3 text-right font-bold">{formatVND(c.totalSpent)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
};
