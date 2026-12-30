import { AppError } from '../utils/app-error';
import { InventoryRepository } from '../repositories/inventory.repository';

export class InventoryService {
    private repo = new InventoryRepository();

    getLowStock(threshold = 5) {
        return this.repo.findLowStock(threshold);
    }

    async adjust(productId: string, delta: number) {
        const updated = await this.repo.adjustStock(productId, delta);
        if (!updated) throw new AppError(404, 'Không tìm thấy mặt hàng để cập nhật tồn kho');
        return updated;
    }
}
