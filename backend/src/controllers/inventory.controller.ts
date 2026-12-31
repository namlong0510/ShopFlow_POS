import { Request, Response } from 'express';
import { InventoryService } from '../services/inventory.service';
import { validateStockAdjustment } from '../validators/inventory.validator';
import { logAudit } from '../services/audit.service';

const service = new InventoryService();

export const getLowStock = async (req: Request, res: Response) => {
    const threshold = parseInt(String(req.query.threshold ?? 5), 10) || 5;
    const data = await service.getLowStock(threshold);
    res.json({ success: true, data });
};

export const adjustStock = async (req: Request, res: Response) => {
    const { delta } = validateStockAdjustment(req.body || {});
    const data = await service.adjust(req.params.productId, delta);
    if (req.user) {
        await logAudit({
            actor: req.user,
            action: 'inventory:adjust',
            actionType: 'UPDATE',
            resourceType: 'Products',
            resourceId: req.params.productId,
            newValue: { delta, resultingStock: data?.stock },
            note: 'Điều chỉnh tồn kho'
        });
    }
    res.json({ success: true, data });
};
