import { OrderRepository } from '../repositories/order.repository';
import { AuthUser } from '../utils/auth.utils';

export class OrderService {
    private repo = new OrderRepository();

    getAll(search?: string, status?: string, actor?: AuthUser | null) {
        return this.repo.findAll(search || '', status || '', actor);
    }

    create(actor: AuthUser | null, payload: Record<string, any>) {
        const orderId = 'DH' + Date.now().toString().slice(-6);
        return this.repo.createWithTransaction(orderId, actor, payload);
    }

    cancel(orderId: string) {
        return this.repo.cancelOrder(orderId);
    }
}
