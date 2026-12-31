import { Request, Response } from 'express';
import { OrderService } from '../services/order.service';
import { validateCreateOrderPayload } from '../validators/order.validator';
import { logAudit } from '../services/audit.service';

const service = new OrderService();

export const getOrders = async (req: Request, res: Response) => {
    const data = await service.getAll(String(req.query.search || ''), String(req.query.status || ''), req.user);
    res.json({ success: true, data });
};

export const createOrder = async (req: Request, res: Response) => {
    const payload = validateCreateOrderPayload(req.body || {});
    const data = await service.create(req.user || null, payload);
    res.status(201).json({ success: true, data });
};

export const cancelOrder = async (req: Request, res: Response) => {
    const data = await service.cancel(req.params.id);
    if (req.user) {
        await logAudit({
            actor: req.user,
            action: 'orders:cancel',
            actionType: 'UPDATE',
            resourceType: 'Orders',
            resourceId: req.params.id,
            oldValue: { status: data.previousStatus },
            newValue: { status: data.status },
            note: 'Hủy đơn hàng và hoàn tồn kho'
        });
    }
    res.json({ success: true, data });
};
