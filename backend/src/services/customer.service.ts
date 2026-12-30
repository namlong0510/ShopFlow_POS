import { AppError } from '../utils/app-error';
import { CustomerRepository } from '../repositories/customer.repository';

export class CustomerService {
    private repo = new CustomerRepository();

    getAll(search?: string) {
        return this.repo.findAll(search || '');
    }

    async getById(id: string) {
        const item = await this.repo.findById(id);
        if (!item) throw new AppError(404, 'Không tìm thấy khách hàng');
        return item;
    }

    create(data: { name: string; phone: string; address: string }) {
        return this.repo.upsert('c' + Date.now(), data);
    }

    update(id: string, data: { name: string; phone: string; address: string }) {
        return this.repo.upsert(id, data);
    }

    async remove(id: string) {
        await this.repo.remove(id);
        return { deleted: true, id };
    }
}
