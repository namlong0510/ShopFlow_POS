import { OrderRepository } from '../repositories/order.repository';

export class OrderService {
    private repo = new OrderRepository();

    getAll(search?: string, status?: string) {
        return this.repo.findAll(search || '', status || '');
    }

    create(createdBy: string, payload: Record<string, any>) {
        const orderId = 'DH' + Date.now().toString().slice(-6);
        return this.repo.createWithTransaction(orderId, createdBy, payload);
    }
}
