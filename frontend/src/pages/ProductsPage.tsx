import React, { useEffect, useState } from 'react';
import { apiRequest, formatVND, getSession } from '../api/http';

interface Product {
  id: string;
  sku: string;
  name: string;
  category: string;
  price: number;
  cost: number;
  stock: number;
  unit: string;
}

export const ProductsPage: React.FC = () => {
  const [products, setProducts] = useState<Product[]>([]);
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');

  const canEdit = ['admin', 'manager'].includes(getSession()?.user.role || '');
  const [form, setForm] = useState<any>(null);
  const run = async (path: string, method: string, body?: object) => {
    try {
      await apiRequest(path, { method, body: body && JSON.stringify(body) });
      setForm(null);
      await load(search);
    } catch (err: any) {
      setError(err.message);
    }
  };

  const load = async (q = '') => {
    try {
      setError('');
      const data = await apiRequest<Product[]>(`/products?search=${encodeURIComponent(q)}`);
      setProducts(data);
    } catch (err: any) {
      setError(err.message);
    }
  };

  useEffect(() => {
    load(search);
  }, [search]);

  return (
    <section className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-bold">Danh sách mặt hàng & Tồn kho</h2>
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Tìm tên hoặc mã SKU..."
          className="px-3.5 py-2 border border-slate-300 rounded-xl text-sm w-64"
        />
      </div>
      {canEdit && !form && (
        <button className="px-3 py-2 rounded-xl bg-indigo-600 text-white text-sm"
          onClick={() => setForm({ sku: '', name: '', category: 'Khác', cost: 0, price: 0, stock: 0, unit: 'Cái' })}>+ Thêm mặt hàng</button>
      )}
      {form && (
        <div className="flex flex-wrap gap-2 items-end">
          {Object.entries({ sku: 'SKU', name: 'Tên', category: 'Danh mục', cost: 'Giá vốn', price: 'Giá bán', stock: 'Tồn', unit: 'Đơn vị' }).map(([k, label]) => (
            <label key={k} className="text-xs">{label}
              <input className="block border rounded-lg px-2 py-1 w-32" value={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })} />
            </label>
          ))}
          <button className="px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-sm"
            onClick={() => run(form.id ? `/products/${form.id}` : '/products', form.id ? 'PUT' : 'POST', form)}>Lưu</button>
          <button className="text-sm" onClick={() => setForm(null)}>Hủy</button>
        </div>
      )}
      {error && <p className="text-sm text-rose-600">Lỗi API: {error}</p>}
      <div className="overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 text-slate-500 text-xs uppercase">
            <tr>
              <th className="p-3">SKU</th>
              <th className="p-3">Tên mặt hàng</th>
              <th className="p-3">Danh mục</th>
              <th className="p-3 text-right">Giá bán</th>
              <th className="p-3 text-center">Tồn kho</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {products.map((p) => (
              <tr key={p.id}>
                <td className="p-3 font-mono text-xs">{p.sku}</td>
                <td className="p-3 font-semibold">{p.name}</td>
                <td className="p-3">{p.category}</td>
                <td className="p-3 text-right font-bold text-indigo-600">{formatVND(p.price)}</td>
                <td className="p-3 text-center">
                  <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${p.stock <= 5 ? 'bg-rose-100 text-rose-700' : 'bg-emerald-50 text-emerald-700'}`}>
                    {p.stock} {p.unit}
                  </span>
                </td>
                {canEdit && (
                  <td className="p-3 whitespace-nowrap">
                    <button className="text-indigo-600 mr-3" onClick={() => setForm({ ...p })}>Sửa</button>
                    <button className="text-rose-600" onClick={() => window.confirm(`Xóa ${p.name}?`) && run(`/products/${p.id}`, 'DELETE')}>Xóa</button>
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
