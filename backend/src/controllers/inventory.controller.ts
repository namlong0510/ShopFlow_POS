import { Request, Response } from 'express';
import { InventoryService } from '../services/inventory.service';
import { validateStockAdjustment } from '../validators/inventory.validator';

const service = new InventoryService();

export const getLowStock = async (req: Request, res: Response) => {
    const threshold = parseInt(String(req.query.threshold ?? 5), 10) || 5;
    const data = await service.getLowStock(threshold);
    res.json({ success: true, data });
};

export const adjustStock = async (req: Request, res: Response) => {
    const { delta } = validateStockAdjustment(req.body || {});
    const data = await service.adjust(req.params.productId, delta);
    res.json({ success: true, data });
};
