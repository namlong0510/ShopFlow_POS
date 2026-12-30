import { Request, Response } from 'express';
import { OrderService } from '../services/order.service';
import { validateCreateOrderPayload } from '../validators/order.validator';

const service = new OrderService();

export const getOrders = async (req: Request, res: Response) => {
    const data = await service.getAll(String(req.query.search || ''), String(req.query.status || ''));
    res.json({ success: true, data });
};

export const createOrder = async (req: Request, res: Response) => {
    const payload = validateCreateOrderPayload(req.body || {});
    const data = await service.create(req.user?.username || 'system', payload);
    res.status(201).json({ success: true, data });
};
