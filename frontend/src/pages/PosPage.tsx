import React, { useEffect, useState } from 'react';
import { apiRequest, formatVND } from '../api/http';

interface Product {
  id: string;
  sku: string;
  name: string;
  price: number;
  stock: number;
  unit: string;
}

interface CartItem {
  productId: string;
  name: string;
  price: number;
  qty: number;
}

export const PosPage: React.FC = () => {
  const [products, setProducts] = useState<Product[]>([]);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [message, setMessage] = useState('');

  useEffect(() => {
    apiRequest<Product[]>('/products')
      .then(setProducts)
      .catch((e) => setMessage(`Lỗi tải SP: ${e.message}`));
  }, []);

  const addToCart = (p: Product) => {
    setCart((prev) => {
      const found = prev.find((i) => i.productId === p.id);
      if (found) {
        return prev.map((i) => (i.productId === p.id ? { ...i, qty: i.qty + 1 } : i));
      }
      return [...prev, { productId: p.id, name: p.name, price: p.price, qty: 1 }];
    });
  };

  const total = cart.reduce((s, i) => s + i.price * i.qty, 0);

  const checkout = async () => {
    try {
      const order = await apiRequest<{ id: string }>('/orders', {
        method: 'POST',
        body: JSON.stringify({ items: cart, vatRate: 8, paymentMethod: 'Tiền mặt', amountPaid: total })
      });
      setMessage(`Đã tạo đơn #${order.id} thành công!`);
      setCart([]);
    } catch (e: any) {
      setMessage(`Lỗi thanh toán: ${e.message} (cần token đăng nhập admin/staff)`);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
      <div className="lg:col-span-2 grid grid-cols-2 sm:grid-cols-3 gap-3 content-start">
        {products.map((p) => (
          <button
            key={p.id}
            onClick={() => addToCart(p)}
            disabled={p.stock <= 0}
            className="text-left bg-white p-4 rounded-2xl border border-slate-200 hover:border-indigo-400 transition disabled:opacity-50"
          >
            <p className="text-[11px] font-mono text-slate-400">{p.sku}</p>
            <p className="font-semibold text-sm mt-1">{p.name}</p>
            <p className="text-indigo-600 font-bold text-sm mt-2">{formatVND(p.price)}</p>
            <p className="text-xs text-slate-500 mt-0.5">Tồn: {p.stock} {p.unit}</p>
          </button>
        ))}
      </div>
      <div className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col gap-3">
        <h2 className="font-bold text-base">Giỏ hàng</h2>
        <div className="space-y-2 flex-1">
          {cart.length === 0 ? (
            <p className="text-sm text-slate-400">Chọn mặt hàng bên trái để thêm</p>
          ) : (
            cart.map((i) => (
              <div key={i.productId} className="flex justify-between text-sm border-b pb-1.5">
                <span>{i.name} (x{i.qty})</span>
                <b>{formatVND(i.price * i.qty)}</b>
              </div>
            ))
          )}
        </div>
        <div className="border-t pt-3 flex justify-between font-bold">
          <span>Tạm tính</span>
          <span className="text-indigo-600">{formatVND(total)}</span>
        </div>
        <button
          onClick={checkout}
          disabled={cart.length === 0}
          className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 text-white font-semibold rounded-xl text-sm"
        >
          Thanh toán
        </button>
        {message && <p className="text-xs text-slate-600">{message}</p>}
      </div>
    </div>
  );
};
