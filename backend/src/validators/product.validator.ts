import { AppError } from '../utils/app-error';

export function validateProductPayload(body: Record<string, any>) {
    const sku = String(body.sku || '').trim().toUpperCase();
    const name = String(body.name || '').trim();
    const price = Number(body.price);
    const cost = Number(body.cost ?? 0);
    const stock = parseInt(String(body.stock ?? 0), 10);

    if (!sku) throw new AppError(400, 'Mã SKU là bắt buộc');
    if (!name) throw new AppError(400, 'Tên mặt hàng là bắt buộc');
    if (Number.isNaN(price) || price < 0) throw new AppError(400, 'Giá bán không hợp lệ');
    if (Number.isNaN(cost) || cost < 0) throw new AppError(400, 'Giá vốn không hợp lệ');
    if (Number.isNaN(stock) || stock < 0) throw new AppError(400, 'Số lượng tồn kho không hợp lệ');

    return {
        sku,
        name,
        category: String(body.category || 'Khác').trim(),
        cost,
        price,
        stock,
        unit: String(body.unit || 'Cái').trim(),
        colorIdx: parseInt(String(body.colorIdx ?? 0), 10) || 0,
        icon: String(body.icon || 'package').trim()
    };
}
