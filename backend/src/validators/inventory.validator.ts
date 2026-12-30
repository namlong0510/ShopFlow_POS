import { AppError } from '../utils/app-error';

export function validateStockAdjustment(body: Record<string, any>) {
    const delta = parseInt(String(body.delta), 10);
    if (Number.isNaN(delta) || delta === 0) {
        throw new AppError(400, 'Giá trị delta phải là số nguyên khác 0');
    }
    return { delta };
}
