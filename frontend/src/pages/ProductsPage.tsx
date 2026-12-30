import React, { useEffect, useState } from 'react';
import { formatVND, getSession } from '../api/http';
import { api } from '../api/endpoints';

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

interface Category {
  id: number;
  name: string;
  description?: string;
}

export const ProductsPage: React.FC = () => {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [lowStock, setLowStock] = useState<Product[]>([]);
  const [showLowStock, setShowLowStock] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState('');
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');

  const role = getSession()?.user.role || '';
  const canEdit = ['admin', 'manager'].includes(role);
  const [form, setForm] = useState<any>(null);
  const [catForm, setCatForm] = useState<{ name: string; description: string } | null>(null);
  const [adjusting, setAdjusting] = useState<{ product: Product; delta: string } | null>(null);

  const loadCategories = async () => {
    try {
      const data = await api.categories.list();
      setCategories(data);
    } catch {
      // Bỏ qua nếu chưa có quyền hoặc bảng trống
    }
  };

  const load = async (q = '', cat = '') => {
    try {
      setError('');
      const data = await api.products.list(q, cat);
      setProducts(data);
    } catch (err: any) {
      setError(err.message);
    }
  };

  const loadLowStock = async () => {
    try {
      setError('');
      const data = await api.inventory.lowStock(5);
      setLowStock(data);
      setShowLowStock(true);
    } catch (err: any) {
      setError(err.message);
    }
  };

  useEffect(() => {
    loadCategories();
  }, []);

  useEffect(() => {
    load(search, selectedCategory);
  }, [search, selectedCategory]);

  const runSaveProduct = async () => {
    if (!form) return;
    try {
      setError('');
      setMsg('');
      if (form.id) {
        await api.products.update(form.id, form);
        setMsg(`Đã cập nhật "${form.name}"`);
      } else {
        await api.products.create(form);
        setMsg(`Đã thêm mặt hàng "${form.name}"`);
      }
      setForm(null);
      await load(search, selectedCategory);
      if (showLowStock) await loadLowStock();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const runDeleteProduct = async (p: Product) => {
    if (!window.confirm(`Xóa ${p.name}?`)) return;
    try {
      setError('');
      setMsg('');
      await api.products.remove(p.id);
      setMsg(`Đã xóa "${p.name}"`);
      await load(search, selectedCategory);
      if (showLowStock) await loadLowStock();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const runCreateCategory = async () => {
    if (!catForm?.name.trim()) return;
    try {
      setError('');
      setMsg('');
      await api.categories.create(catForm.name.trim(), catForm.description.trim());
      setMsg(`Đã thêm danh mục "${catForm.name.trim()}"`);
      setCatForm(null);
      await loadCategories();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const runAdjustStock = async () => {
    if (!adjusting) return;
    const delta = parseInt(adjusting.delta, 10);
    if (Number.isNaN(delta) || delta === 0) {
      setError('Vui lòng nhập số lượng điều chỉnh khác 0 (ví dụ: 10 hoặc -2)');
      return;
    }
    try {
      setError('');
      setMsg('');
      await api.inventory.adjust(adjusting.product.id, delta);
      setMsg(`Đã điều chỉnh tồn kho "${adjusting.product.name}" (${delta > 0 ? `+${delta}` : delta})`);
      setAdjusting(null);
      await load(search, selectedCategory);
      if (showLowStock) await loadLowStock();
    } catch (err: any) {
      setError(err.message);
    }
  };

  return (
    <section className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-bold">Danh sách mặt hàng & Tồn kho</h2>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="px-3 py-2 border border-slate-300 rounded-xl text-sm bg-white"
          >
            <option value="">Tất cả danh mục</option>
            {categories.map((c) => (
              <option key={c.id} value={c.name}>{c.name}</option>
            ))}
          </select>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm tên hoặc mã SKU..."
            className="px-3.5 py-2 border border-slate-300 rounded-xl text-sm w-56"
          />
          <button
            className={`px-3 py-2 rounded-xl text-sm font-semibold border ${showLowStock ? 'bg-amber-100 border-amber-300 text-amber-800' : 'bg-slate-50 border-slate-200 text-slate-700'}`}
            onClick={() => (showLowStock ? setShowLowStock(false) : loadLowStock())}
          >
            Sắp hết hàng {lowStock.length > 0 && showLowStock ? `(${lowStock.length})` : ''}
          </button>
        </div>
      </div>

      {canEdit && (
        <div className="flex flex-wrap gap-2">
          {!form && (
            <button
              className="px-3 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold"
              onClick={() => setForm({ sku: '', name: '', category: categories[0]?.name || 'Khác', cost: 0, price: 0, stock: 0, unit: 'Cái' })}
            >
              + Thêm mặt hàng
            </button>
          )}
          {!catForm && (
            <button
              className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-semibold"
              onClick={() => setCatForm({ name: '', description: '' })}
            >
              + Thêm danh mục
            </button>
          )}
        </div>
      )}

      {catForm && (
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 flex flex-wrap gap-2 items-end">
          <label className="text-xs font-medium text-slate-600">
            Tên danh mục
            <input
              className="block mt-1 border border-slate-300 rounded-lg px-2.5 py-1.5 text-sm w-48 bg-white"
              value={catForm.name}
              onChange={(e) => setCatForm({ ...catForm, name: e.target.value })}
            />
          </label>
          <label className="text-xs font-medium text-slate-600">
            Mô tả
            <input
              className="block mt-1 border border-slate-300 rounded-lg px-2.5 py-1.5 text-sm w-64 bg-white"
              value={catForm.description}
              onChange={(e) => setCatForm({ ...catForm, description: e.target.value })}
            />
          </label>
          <button className="px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-sm font-semibold" onClick={runCreateCategory}>
            Lưu danh mục
          </button>
          <button className="text-sm px-2 py-1.5 text-slate-600" onClick={() => setCatForm(null)}>
            Hủy
          </button>
        </div>
      )}

      {form && (
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 flex flex-wrap gap-2 items-end">
          {Object.entries({ sku: 'SKU', name: 'Tên', category: 'Danh mục', cost: 'Giá vốn', price: 'Giá bán', stock: 'Tồn', unit: 'Đơn vị' }).map(([k, label]) => (
            <label key={k} className="text-xs font-medium text-slate-600">
              {label}
              <input
                className="block mt-1 border border-slate-300 rounded-lg px-2 py-1.5 w-32 text-sm bg-white"
                value={form[k]}
                onChange={(e) => setForm({ ...form, [k]: e.target.value })}
              />
            </label>
          ))}
          <button className="px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-sm font-semibold" onClick={runSaveProduct}>
            Lưu
          </button>
          <button className="text-sm px-2 py-1.5 text-slate-600" onClick={() => setForm(null)}>
            Hủy
          </button>
        </div>
      )}

      {adjusting && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 flex flex-wrap gap-3 items-end">
          <p className="text-sm font-semibold text-amber-900">
            Điều chỉnh kho: {adjusting.product.name} (Hiện tại: {adjusting.product.stock} {adjusting.product.unit})
          </p>
          <label className="text-xs font-medium text-amber-800">
            Số lượng (+/-)
            <input
              type="number"
              className="block mt-1 border border-amber-300 rounded-lg px-2.5 py-1.5 w-28 text-sm bg-white"
              placeholder="+10 hoặc -2"
              value={adjusting.delta}
              onChange={(e) => setAdjusting({ ...adjusting, delta: e.target.value })}
            />
          </label>
          <button className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-sm font-semibold" onClick={runAdjustStock}>
            Cập nhật kho
          </button>
          <button className="text-sm px-2 py-1.5 text-slate-600" onClick={() => setAdjusting(null)}>
            Hủy
          </button>
        </div>
      )}

      {showLowStock && (
        <div className="bg-rose-50 border border-rose-200 rounded-xl p-3 text-sm space-y-1">
          <p className="font-bold text-rose-800">Cảnh báo sắp hết hàng (tồn ≤ 5): {lowStock.length} mặt hàng</p>
          {lowStock.length === 0 ? (
            <p className="text-rose-700 text-xs">Không có mặt hàng nào dưới ngưỡng cảnh báo.</p>
          ) : (
            <div className="flex flex-wrap gap-2 pt-1">
              {lowStock.map((it) => (
                <span key={it.id} className="px-2.5 py-1 rounded-lg bg-white border border-rose-200 text-xs">
                  <b>{it.name}</b>: còn {it.stock} {it.unit}
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {msg && <p className="text-sm text-emerald-700 bg-emerald-50 px-3 py-2 rounded-xl">{msg}</p>}
      {error && <p className="text-sm text-rose-600 bg-rose-50 px-3 py-2 rounded-xl">Lỗi API: {error}</p>}

      <div className="overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 text-slate-500 text-xs uppercase">
            <tr>
              <th className="p-3">SKU</th>
              <th className="p-3">Tên mặt hàng</th>
              <th className="p-3">Danh mục</th>
              <th className="p-3 text-right">Giá bán</th>
              <th className="p-3 text-center">Tồn kho</th>
              {canEdit && <th className="p-3 text-right">Thao tác</th>}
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
                  <td className="p-3 text-right whitespace-nowrap">
                    <button
                      className="text-amber-600 hover:underline mr-3 text-xs font-semibold"
                      onClick={() => setAdjusting({ product: p, delta: '10' })}
                    >
                      Chỉnh kho
                    </button>
                    <button
                      className="text-indigo-600 hover:underline mr-3 text-xs font-semibold"
                      onClick={() => setForm({ ...p })}
                    >
                      Sửa
                    </button>
                    <button
                      className="text-rose-600 hover:underline text-xs font-semibold"
                      onClick={() => runDeleteProduct(p)}
                    >
                      Xóa
                    </button>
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
