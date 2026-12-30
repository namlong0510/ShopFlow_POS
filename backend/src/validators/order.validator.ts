import { AppError } from '../utils/app-error';

export function validateCreateOrderPayload(body: Record<string, any>) {
    const items = Array.isArray(body.items) ? body.items : [];
    if (items.length === 0) throw new AppError(400, 'Đơn hàng phải có ít nhất 1 mặt hàng');

    for (const item of items) {
        if (!item.name || Number(item.qty) <= 0 || Number(item.price) < 0) {
            throw new AppError(400, 'Thông tin mặt hàng trong đơn không hợp lệ');
        }
    }

    return {
        customerId: body.customerId ? String(body.customerId) : null,
        discount: Math.max(0, Number(body.discount ?? 0)),
        vatRate: Math.max(0, Number(body.vatRate ?? 8)),
        paymentMethod: String(body.paymentMethod || 'Tiền mặt'),
        amountPaid: Math.max(0, Number(body.amountPaid ?? 0)),
        items: items.map((i: any) => ({
            productId: i.productId ? String(i.productId) : null,
            name: String(i.name),
            price: Number(i.price),
            qty: parseInt(String(i.qty), 10)
        }))
    };
}
