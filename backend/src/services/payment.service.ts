import { AppError } from '../utils/app-error';
import { PaymentRepository } from '../repositories/payment.repository';

export class PaymentService {
    private repo = new PaymentRepository();

    async payOrder(orderId: string, paymentMethod: string, amountPaid: number) {
        const result = await this.repo.recordOrderPayment(orderId, paymentMethod, amountPaid);
        if (!result) throw new AppError(404, 'Không tìm thấy đơn hàng cần thanh toán');
        return result;
    }
}
