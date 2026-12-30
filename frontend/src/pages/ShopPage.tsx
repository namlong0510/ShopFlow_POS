import React, { useEffect, useState } from 'react';
import { apiRequest, formatVND } from '../api/http';
import { printInvoice } from '../api/invoice';

export const ShopPage: React.FC = () => {
  const [products, setProducts] = useState<any[]>([]);
  const [orders, setOrders] = useState<any[]>([]);
  const [cart, setCart] = useState<Record<string, number>>({});
  const [payment, setPayment] = useState('Chuyển khoản');
  const [msg, setMsg] = useState('');
  const fail = (e: Error) => setMsg(e.message);
  const loadOrders = () => apiRequest<any[]>('/shop/my-orders').then(setOrders).catch(fail);

  useEffect(() => {
    apiRequest<any[]>('/shop/catalog').then(setProducts).catch(fail);
    loadOrders();
  }, []);

  const items = products.filter((p) => cart[p.id] > 0);
  const subtotal = items.reduce((s, p) => s + p.price * cart[p.id], 0);
  const buy = async () => {
    try {
      const body = { paymentMethod: payment, items: items.map((p) => ({ productId: p.id, qty: cart[p.id] })) };
      const r = await apiRequest<any>('/shop/buy', { method: 'POST', body: JSON.stringify(body) });
      setCart({});
      setMsg(`Đã đặt đơn #${r.orderId}`);
      loadOrders();
    } catch (e: any) {
      fail(e);
    }
  };

  return (
    <section className="bg-white rounded-2xl border p-5 space-y-3 text-sm">
      <h2 className="font-bold text-base">Mặt hàng</h2>
      {products.map((p) => (
        <div key={p.id} className="flex justify-between gap-3">
          <span>{p.name} · {formatVND(p.price)}</span>
          {p.inStock ? (
            <input type="number" min={0} className="border rounded-lg px-2 w-20" value={cart[p.id] || ''}
              onChange={(e) => setCart({ ...cart, [p.id]: Math.max(0, parseInt(e.target.value, 10) || 0) })} />
          ) : <span className="text-rose-600">Hết hàng</span>}
        </div>
      ))}
      <p className="font-bold">Tổng (gồm VAT 8%): {formatVND(subtotal + Math.round(subtotal * 0.08))}</p>
      <select className="border rounded-lg px-2 py-1 mr-2" value={payment} onChange={(e) => setPayment(e.target.value)}>
        <option>Chuyển khoản</option><option>Tiền mặt</option>
      </select>
      <button disabled={!items.length} onClick={buy} className="px-3 py-2 rounded-xl bg-indigo-600 text-white disabled:opacity-40">Thanh toán</button>
      {msg && <p>{msg}</p>}
      <h2 className="font-bold text-base pt-3">Hóa đơn đã mua</h2>
      {orders.map((o) => (
        <p key={o.id}>#{o.id} · {formatVND(o.total)}
          <button className="ml-3 text-indigo-600" onClick={() => printInvoice(o.id).catch(fail)}>In hóa đơn</button></p>
      ))}
    </section>
  );
};
