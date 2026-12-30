import { AppError } from '../utils/app-error';

export function validateCustomerPayload(body: Record<string, any>) {
    const name = String(body.name || '').trim();
    const phone = String(body.phone || '').trim();
    const address = String(body.address || '').trim();

    if (!name) throw new AppError(400, 'Họ tên khách hàng là bắt buộc');
    if (!phone) throw new AppError(400, 'Số điện thoại là bắt buộc');

    return { name, phone, address };
}
