import React, { useEffect, useMemo, useState } from 'react';
import { formatVND, getSession, setSession } from '../api/http';
import { api } from '../api/endpoints';
import { printInvoice } from '../api/invoice';

interface Category {
  id: number;
  name: string;
}

export const ShopPage: React.FC = () => {
  const session = getSession();
  const [products, setProducts] = useState<any[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedCategory, setSelectedCategory] = useState('');
  const [search, setSearch] = useState('');
  const [orders, setOrders] = useState<any[]>([]);
  const [cart, setCart] = useState<Record<string, number>>({});
  const [payment, setPayment] = useState('Chuyển khoản');
  const [profile, setProfile] = useState({
    name: session?.user.fullName || '',
    phone: '',
    address: ''
  });
  const [showProfile, setShowProfile] = useState(false);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const fail = (e: Error) => setError(e.message);
  const loadOrders = () => api.shop.myOrders().then(setOrders).catch(fail);

  useEffect(() => {
    api.shop.catalog().then(setProducts).catch(fail);
    api.categories.list().then(setCategories).catch(() => {});
    loadOrders();
  }, []);

  // Tổng hợp danh mục từ cả bảng Categories và thuộc tính category của sản phẩm
  const categoryNames = useMemo(() => {
    const set = new Set<string>();
    categories.forEach((c) => c.name && set.add(c.name));
    products.forEach((p) => p.category && set.add(p.category));
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'vi'));
  }, [categories, products]);

  // Lọc theo danh mục và từ khóa tìm kiếm (vẫn giữ nguyên giỏ hàng khi đổi bộ lọc)
  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      const matchCat = !selectedCategory || (p.category || 'Khác') === selectedCategory;
      const matchQuery =
        !q ||
        String(p.name || '').toLowerCase().includes(q) ||
        String(p.sku || '').toLowerCase().includes(q);
      return matchCat && matchQuery;
    });
  }, [products, selectedCategory, search]);

  // Gom nhóm sản phẩm theo danh mục
  const groupedProducts = useMemo(() => {
    const map = new Map<string, any[]>();
    filteredProducts.forEach((p) => {
      const cat = p.category || 'Khác';
      if (!map.has(cat)) map.set(cat, []);
      map.get(cat)!.push(p);
    });
    return Array.from(map.entries());
  }, [filteredProducts]);

  // Tính tổng trên toàn bộ danh sách để không bị mất sản phẩm đã chọn ở danh mục khác
  const items = products.filter((p) => cart[p.id] > 0);
  const subtotal = items.reduce((s, p) => s + p.price * cart[p.id], 0);

  const buy = async () => {
    try {
      setError('');
      setMsg('');
      const body = { paymentMethod: payment, items: items.map((p) => ({ productId: p.id, qty: cart[p.id] })) };
      const r = await api.shop.buy(body);
      setCart({});
      setMsg(`Đã đặt đơn #${r.orderId}`);
      loadOrders();
    } catch (e: any) {
      fail(e);
    }
  };

  const saveProfile = async () => {
    try {
      setError('');
      setMsg('');
      const updated = await api.shop.updateMyProfile({
        name: profile.name.trim(),
        phone: profile.phone.trim(),
        address: profile.address.trim()
      });
      if (session) {
        setSession({ ...session, user: { ...session.user, fullName: updated?.name || profile.name.trim() } });
      }
      setMsg('Đã cập nhật hồ sơ khách hàng thành công!');
      setShowProfile(false);
    } catch (e: any) {
      fail(e);
    }
  };

  return (
    <section className="bg-white rounded-2xl border p-5 space-y-4 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-bold text-base">Mặt hàng</h2>
        <div className="flex flex-wrap items-center gap-2">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm tên mặt hàng..."
            className="border border-slate-300 rounded-xl px-3 py-1.5 text-sm w-52"
          />
          <button
            className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs"
            onClick={() => setShowProfile((v) => !v)}
          >
            {showProfile ? 'Đóng hồ sơ' : 'Cập nhật hồ sơ cá nhân'}
          </button>
        </div>
      </div>

      {/* Thanh chọn danh mục */}
      {categoryNames.length > 0 && (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setSelectedCategory('')}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition ${
              !selectedCategory
                ? 'bg-indigo-600 text-white border-indigo-600'
                : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
            }`}
          >
            Tất cả ({products.length})
          </button>
          {categoryNames.map((cat) => {
            const count = products.filter((p) => (p.category || 'Khác') === cat).length;
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition ${
                  active
                    ? 'bg-indigo-600 text-white border-indigo-600'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {cat} ({count})
              </button>
            );
          })}
        </div>
      )}

      {showProfile && (
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex flex-wrap gap-3 items-end">
          <label className="text-xs font-medium text-slate-600">
            Họ tên
            <input
              className="block mt-1 border border-slate-300 rounded-lg px-2.5 py-1.5 text-sm w-48 bg-white"
              value={profile.name}
              onChange={(e) => setProfile({ ...profile, name: e.target.value })}
            />
          </label>
          <label className="text-xs font-medium text-slate-600">
            Số điện thoại
            <input
              className="block mt-1 border border-slate-300 rounded-lg px-2.5 py-1.5 text-sm w-40 bg-white"
              value={profile.phone}
              onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
            />
          </label>
          <label className="text-xs font-medium text-slate-600">
            Địa chỉ giao hàng
            <input
              className="block mt-1 border border-slate-300 rounded-lg px-2.5 py-1.5 text-sm w-64 bg-white"
              value={profile.address}
              onChange={(e) => setProfile({ ...profile, address: e.target.value })}
            />
          </label>
          <button
            className="px-4 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold"
            onClick={saveProfile}
          >
            Lưu hồ sơ
          </button>
        </div>
      )}

      {/* Danh sách mặt hàng gom theo từng danh mục */}
      {groupedProducts.length === 0 ? (
        <p className="text-slate-500 py-4 text-center">Không có mặt hàng nào trong danh mục này.</p>
      ) : (
        <div className="space-y-4">
          {groupedProducts.map(([cat, list]) => (
            <div key={cat} className="space-y-2">
              <div className="flex items-center justify-between border-b border-slate-100 pb-1">
                <h3 className="font-bold text-slate-800">{cat}</h3>
                <span className="text-xs text-slate-400">{list.length} mặt hàng</span>
              </div>
              <div className="space-y-2">
                {list.map((p) => (
                  <div key={p.id} className="flex items-center justify-between gap-3 py-1">
                    <div>
                      <span className="font-medium">{p.name}</span>
                      <span className="text-indigo-600 font-semibold ml-2">{formatVND(p.price)}</span>
                    </div>
                    {p.inStock ? (
                      <input
                        type="number"
                        min={0}
                        className="border rounded-lg px-2 py-1 w-20 text-center"
                        value={cart[p.id] || ''}
                        onChange={(e) =>
                          setCart({ ...cart, [p.id]: Math.max(0, parseInt(e.target.value, 10) || 0) })
                        }
                      />
                    ) : (
                      <span className="text-rose-600 text-xs font-semibold">Hết hàng</span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="border-t pt-3 space-y-2">
        <p className="font-bold">
          Đã chọn: {items.length} mặt hàng · Tổng (gồm VAT 8%): {formatVND(subtotal + Math.round(subtotal * 0.08))}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <select className="border rounded-lg px-2 py-1.5" value={payment} onChange={(e) => setPayment(e.target.value)}>
            <option>Chuyển khoản</option>
            <option>Tiền mặt</option>
          </select>
          <button
            disabled={!items.length}
            onClick={buy}
            className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold disabled:opacity-40"
          >
            Thanh toán
          </button>
        </div>
      </div>

      {msg && <p className="text-emerald-700 bg-emerald-50 px-3 py-2 rounded-xl">{msg}</p>}
      {error && <p className="text-rose-600 bg-rose-50 px-3 py-2 rounded-xl">{error}</p>}

      <h2 className="font-bold text-base pt-3">Hóa đơn đã mua</h2>
      {orders.map((o) => (
        <p key={o.id}>
          #{o.id} · {formatVND(o.total)}
          <button className="ml-3 text-indigo-600" onClick={() => printInvoice(o.id).catch(fail)}>
            In hóa đơn
          </button>
        </p>
      ))}
    </section>
  );
};
