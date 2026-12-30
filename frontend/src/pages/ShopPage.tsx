import React, { useEffect, useState } from 'react';
import { formatVND, getSession, setSession } from '../api/http';
import { api } from '../api/endpoints';
import { printInvoice } from '../api/invoice';

export const ShopPage: React.FC = () => {
  const session = getSession();
  const [products, setProducts] = useState<any[]>([]);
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
    loadOrders();
  }, []);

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
        <button
          className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs"
          onClick={() => setShowProfile((v) => !v)}
        >
          {showProfile ? 'Đóng hồ sơ' : 'Cập nhật hồ sơ cá nhân'}
        </button>
      </div>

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

      <div className="space-y-2">
        {products.map((p) => (
          <div key={p.id} className="flex justify-between gap-3">
            <span>{p.name} · {formatVND(p.price)}</span>
            {p.inStock ? (
              <input
                type="number"
                min={0}
                className="border rounded-lg px-2 w-20"
                value={cart[p.id] || ''}
                onChange={(e) => setCart({ ...cart, [p.id]: Math.max(0, parseInt(e.target.value, 10) || 0) })}
              />
            ) : (
              <span className="text-rose-600">Hết hàng</span>
            )}
          </div>
        ))}
      </div>

      <p className="font-bold">Tổng (gồm VAT 8%): {formatVND(subtotal + Math.round(subtotal * 0.08))}</p>
      <select className="border rounded-lg px-2 py-1 mr-2" value={payment} onChange={(e) => setPayment(e.target.value)}>
        <option>Chuyển khoản</option>
        <option>Tiền mặt</option>
      </select>
      <button disabled={!items.length} onClick={buy} className="px-3 py-2 rounded-xl bg-indigo-600 text-white disabled:opacity-40">
        Thanh toán
      </button>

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
