/* ==========================================================================
 * SHOPFLOW POS - REACT REPORTS & PROFIT PAGE (FILE THÊM MỚI)
 * Đặt vào: C:\Users\Hi\OneDrive\shopflos-pos-fullstack\frontend\src\pages\ReportsPage.tsx
 * ========================================================================== */
import React, { useEffect, useState } from 'react';
import { API_BASE, apiRequest, formatVND, getSession } from '../api/http';

interface ProfitReport {
  completedOrders: number;
  totalRevenue: number;
  totalCost: number;
  grossProfit: number;
  profitMargin: number;
}

interface Movement {
  id: number;
  sku: string;
  productName: string;
  delta: number;
  stockBefore: number;
  stockAfter: number;
  reason: string;
  changedBy: string;
  createdAt: string;
}

const ProductSales: React.FC = () => {
  const [rows, setRows] = useState<Array<{ id: string; name: string; sold: number; revenue: number }>>([]);
  useEffect(() => { apiRequest<typeof rows>('/reports/product-sales').then(setRows).catch(() => {}); }, []);
  return (
    <div className="grid md:grid-cols-2 gap-4 mb-4">
      {[['Bán nhiều nhất', rows.slice(0, 5)], ['Bán ít nhất', rows.slice(-5).reverse()]].map(([title, list]: any) => (
        <div key={title} className="bg-white border rounded-2xl p-4 text-sm">
          <h3 className="font-bold mb-2">{title}</h3>
          {list.map((r: any) => <p key={r.id} className="flex justify-between"><span>{r.name}</span><span>{r.sold} · {formatVND(r.revenue)}</span></p>)}
        </div>
      ))}
    </div>
  );
};

export const ReportsPage: React.FC = () => {
  const [report, setReport] = useState<ProfitReport | null>(null);
  const [movements, setMovements] = useState<Movement[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([
      apiRequest<ProfitReport>('/reports/profit'),
      apiRequest<Movement[]>('/reports/inventory-movements').catch(() => [])
    ])
      .then(([r, m]) => {
        setReport(r);
        setMovements(m);
      })
      .catch((e) => setError(e.message));
  }, []);

  const downloadCSV = async () => {
    try {
      const token = getSession()?.token || '';
      const res = await fetch(`${API_BASE}/reports/orders-csv`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      });
      if (!res.ok) throw new Error(`Không có quyền xuất báo cáo (HTTP ${res.status})`);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `shopflow-orders-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e: any) {
      setError(e.message);
    }
  };

  return (
    <div className="space-y-5">
      <ProductSales />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Báo cáo doanh thu & lợi nhuận</h2>
          <p className="text-xs text-slate-500">Chỉ dành cho vai trò Quản lý (manager) & Admin</p>
        </div>
        <button
          onClick={downloadCSV}
          className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold"
        >
          Xuất CSV (Excel)
        </button>
      </div>

      {error && <p className="text-sm text-rose-600 bg-rose-50 p-3 rounded-xl">{error}</p>}

      {report && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-5">
            <p className="text-xs text-slate-500">Doanh thu ({report.completedOrders} đơn)</p>
            <p className="text-2xl font-bold text-indigo-600 mt-1">{formatVND(report.totalRevenue)}</p>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-5">
            <p className="text-xs text-slate-500">Tổng giá vốn</p>
            <p className="text-2xl font-bold text-slate-800 mt-1">{formatVND(report.totalCost)}</p>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-5">
            <p className="text-xs text-slate-500">Lợi nhuận gộp</p>
            <p className="text-2xl font-bold text-emerald-600 mt-1">{formatVND(report.grossProfit)}</p>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-5">
            <p className="text-xs text-slate-500">Biên lợi nhuận</p>
            <p className="text-2xl font-bold text-violet-600 mt-1">{report.profitMargin}%</p>
          </div>
        </div>
      )}

      <section className="bg-white rounded-2xl border border-slate-200 p-5">
        <h3 className="font-bold text-slate-900 mb-3">Lịch sử nhập / xuất tồn kho</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="p-3">Mặt hàng</th>
                <th className="p-3 text-center">Biến động</th>
                <th className="p-3 text-center">Trước → Sau</th>
                <th className="p-3">Lý do</th>
                <th className="p-3">Người thực hiện</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {movements.length === 0 ? (
                <tr><td colSpan={5} className="p-6 text-center text-slate-400">Chưa có biến động kho nào</td></tr>
              ) : (
                movements.map((m) => (
                  <tr key={m.id}>
                    <td className="p-3 font-semibold">{m.productName || m.sku}</td>
                    <td className={`p-3 text-center font-bold ${m.delta >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                      {m.delta >= 0 ? `+${m.delta}` : m.delta}
                    </td>
                    <td className="p-3 text-center text-xs">{m.stockBefore} → {m.stockAfter}</td>
                    <td className="p-3">{m.reason}</td>
                    <td className="p-3 font-mono text-xs">{m.changedBy}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};