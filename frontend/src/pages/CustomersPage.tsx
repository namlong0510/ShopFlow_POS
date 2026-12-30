import React, { useEffect, useState } from 'react';
import { formatVND, getSession } from '../api/http';
import { api } from '../api/endpoints';

interface Customer {
  id: string;
  name: string;
  phone: string;
  address?: string;
  points: number;
  totalSpent: number;
}

interface CustomerForm {
  id?: string;
  name: string;
  phone: string;
  address: string;
}

export const CustomersPage: React.FC = () => {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [search, setSearch] = useState('');
  const [form, setForm] = useState<CustomerForm | null>(null);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');

  const role = getSession()?.user.role || '';
  const canEdit = role === 'admin';
  const canDelete = role === 'admin';

  const load = async (q = '') => {
    try {
      setError('');
      const data = await api.customers.list(q);
      setCustomers(data);
    } catch (e: any) {
      setError(e.message);
    }
  };

  useEffect(() => {
    load(search);
  }, [search]);

  const handleSave = async () => {
    if (!form) return;
    try {
      setError('');
      setMsg('');
      const payload = {
        name: form.name.trim(),
        phone: form.phone.trim(),
        address: form.address.trim()
      };
      if (form.id) {
        await api.customers.update(form.id, payload);
        setMsg(`Đã cập nhật khách hàng "${payload.name}"`);
      } else {
        await api.customers.create(payload);
        setMsg(`Đã thêm khách hàng "${payload.name}"`);
      }
      setForm(null);
      await load(search);
    } catch (e: any) {
      setError(e.message);
    }
  };

  const handleDelete = async (c: Customer) => {
    if (!window.confirm(`Xóa khách hàng "${c.name}"?`)) return;
    try {
      setError('');
      setMsg('');
      await api.customers.remove(c.id);
      setMsg(`Đã xóa khách hàng "${c.name}"`);
      await load(search);
    } catch (e: any) {
      setError(e.message);
    }
  };

  return (
    <section className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-bold">Khách hàng</h2>
        <div className="flex flex-wrap items-center gap-2">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm tên hoặc SĐT..."
            className="px-3.5 py-2 border border-slate-300 rounded-xl text-sm w-60"
          />
          {canEdit && !form && (
            <button
              className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold"
              onClick={() => setForm({ name: '', phone: '', address: '' })}
            >
              + Thêm khách hàng
            </button>
          )}
        </div>
      </div>

      {form && (
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex flex-wrap gap-3 items-end">
          <label className="text-xs font-medium text-slate-600">
            Họ tên
            <input
              className="block mt-1 border border-slate-300 rounded-lg px-3 py-1.5 text-sm w-52 bg-white"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </label>
          <label className="text-xs font-medium text-slate-600">
            Số điện thoại
            <input
              className="block mt-1 border border-slate-300 rounded-lg px-3 py-1.5 text-sm w-40 bg-white"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
            />
          </label>
          <label className="text-xs font-medium text-slate-600">
            Địa chỉ
            <input
              className="block mt-1 border border-slate-300 rounded-lg px-3 py-1.5 text-sm w-64 bg-white"
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
            />
          </label>
          <button
            className="px-4 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold"
            onClick={handleSave}
          >
            {form.id ? 'Cập nhật' : 'Lưu'}
          </button>
          <button className="px-3 py-1.5 text-sm text-slate-600 hover:text-slate-900" onClick={() => setForm(null)}>
            Hủy
          </button>
        </div>
      )}

      {msg && <p className="text-sm text-emerald-700 bg-emerald-50 px-3 py-2 rounded-xl">{msg}</p>}
      {error && <p className="text-sm text-rose-600 bg-rose-50 px-3 py-2 rounded-xl">{error}</p>}

      <div className="overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 text-slate-500 text-xs uppercase">
            <tr>
              <th className="p-3">Họ tên</th>
              <th className="p-3">SĐT</th>
              <th className="p-3">Địa chỉ</th>
              <th className="p-3 text-center">Điểm</th>
              <th className="p-3 text-right">Tổng chi tiêu</th>
              {canEdit && <th className="p-3 text-right">Thao tác</th>}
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
                {canEdit && (
                  <td className="p-3 text-right whitespace-nowrap">
                    <button
                      className="text-indigo-600 hover:underline mr-3 text-xs font-semibold"
                      onClick={() => setForm({ id: c.id, name: c.name, phone: c.phone, address: c.address || '' })}
                    >
                      Sửa
                    </button>
                    {canDelete && (
                      <button
                        className="text-rose-600 hover:underline text-xs font-semibold"
                        onClick={() => handleDelete(c)}
                      >
                        Xóa
                      </button>
                    )}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
};
