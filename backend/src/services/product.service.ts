import { AppError } from '../utils/app-error';
import { ProductRepository } from '../repositories/product.repository';

export class ProductService {
    private repo = new ProductRepository();

    getAll(search?: string, category?: string) {
        return this.repo.findAll(search || '', category || '');
    }

    async getById(id: string) {
        const item = await this.repo.findById(id);
        if (!item) throw new AppError(404, 'Không tìm thấy mặt hàng');
        return item;
    }

    create(data: Record<string, any>) {
        return this.repo.upsert('p' + Date.now(), data);
    }

    update(id: string, data: Record<string, any>) {
        return this.repo.upsert(id, data);
    }

    async remove(id: string) {
        await this.repo.softDelete(id);
        return { deleted: true, id };
    }
}
