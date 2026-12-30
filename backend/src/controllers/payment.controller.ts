import { Request, Response } from 'express';
import { PaymentService } from '../services/payment.service';
import { validatePaymentPayload } from '../validators/payment.validator';

const service = new PaymentService();

export const processPayment = async (req: Request, res: Response) => {
    const { orderId, paymentMethod, amountPaid } = validatePaymentPayload(req.body || {});
    const data = await service.payOrder(orderId, paymentMethod, amountPaid);
    res.json({ success: true, data });
};
