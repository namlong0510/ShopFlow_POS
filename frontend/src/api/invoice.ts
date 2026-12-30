import { apiRequest, formatVND } from './http';

const esc = (v: unknown) => String(v ?? '').replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

export async function printInvoice(id: string) {
  const o = await apiRequest<any>(`/orders/${id}/invoice`);
  const w = window.open('', '_blank', 'width=420,height=600');
  if (!w) throw new Error('Trình duyệt đang chặn cửa sổ in');
  const rows = o.items.map((i: any) => `<tr><td>${esc(i.name)}</td><td>x${i.qty}</td><td align="right">${formatVND(i.price * i.qty)}</td></tr>`).join('');
  w.document.write(`<meta charset="utf-8"><h3>ShopFlow POS - Hóa đơn #${esc(o.id)}</h3>
    <p>${new Date(o.date).toLocaleString('vi-VN')}<br>Khách: ${esc(o.customerName)}<br>Thanh toán: ${esc(o.paymentMethod)}</p>
    <table width="100%">${rows}</table><hr>
    <p>Tạm tính: ${formatVND(o.subtotal)}<br>Giảm: ${formatVND(o.discount)}<br>VAT: ${formatVND(o.vat)}<br><b>Tổng: ${formatVND(o.total)}</b></p>`);
  w.document.close();
  w.print();
}
