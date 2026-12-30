import React, { useEffect, useState } from 'react';
import { apiRequest, formatVND } from '../api/http';
import { printInvoice } from '../api/invoice';

interface Order {
  id: string;
  customerName: string;
  paymentMethod: string;
  total: number;
  status: string;
}

export const OrdersPage: React.FC = () => {
  const [orders, setOrders] = useState<Order[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    apiRequest<Order[]>('/orders')
      .then(setOrders)
      .catch((e) => setError(e.message));
  }, []);

  return (
    <section className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
      <h2 className="text-base font-bold">Đơn hàng</h2>
      {error && <p className="text-sm text-rose-600">Cần đăng nhập quyền admin/staff: {error}</p>}
      <div className="overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 text-slate-500 text-xs uppercase">
            <tr>
              <th className="p-3">Mã đơn</th>
              <th className="p-3">Khách hàng</th>
              <th className="p-3">Thanh toán</th>
              <th className="p-3 text-right">Tổng tiền</th>
              <th className="p-3 text-center">Trạng thái</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {orders.map((o) => (
              <tr key={o.id}>
                <td className="p-3 font-bold text-indigo-600">#{o.id}</td>
                <td className="p-3">{o.customerName}</td>
                <td className="p-3">{o.paymentMethod}</td>
                <td className="p-3 text-right font-bold">{formatVND(o.total)}</td>
                <td className="p-3 text-center">{o.status}
                  <button className="ml-3 text-indigo-600" onClick={() => printInvoice(o.id).catch((e) => setError(e.message))}>In HĐ</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
};
