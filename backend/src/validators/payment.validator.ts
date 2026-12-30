import { AppError } from '../utils/app-error';

export function validatePaymentPayload(body: Record<string, any>) {
    const orderId = String(body.orderId || '').trim();
    const paymentMethod = String(body.paymentMethod || 'Tiền mặt').trim();
    const amountPaid = Number(body.amountPaid);

    if (!orderId) throw new AppError(400, 'Mã đơn hàng (orderId) là bắt buộc');
    if (Number.isNaN(amountPaid) || amountPaid <= 0) {
        throw new AppError(400, 'Số tiền thanh toán phải lớn hơn 0');
    }
    return { orderId, paymentMethod, amountPaid };
}
