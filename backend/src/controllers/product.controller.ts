import { Request, Response } from 'express';
import { ProductService } from '../services/product.service';
import { validateProductPayload } from '../validators/product.validator';
import { rbacCache } from '../services/rbac-cache.service';

const service = new ProductService();

// Hide wholesale cost and exact stock count unless the caller has inventory:read permission
async function projectProduct(req: Request, p: any) {
    if (!p) return p;
    const canSeeInventory = req.user ? await rbacCache.hasPermission(req.user.id, 'inventory:read') : false;
    if (canSeeInventory) return p;
    const { cost, stock, ...rest } = p;
    return { ...rest, inStock: Number(stock) > 0 };
}

export const getProducts = async (req: Request, res: Response) => {
    const data = await service.getAll(String(req.query.search || ''), String(req.query.category || ''));
    const canSeeInventory = req.user ? await rbacCache.hasPermission(req.user.id, 'inventory:read') : false;
    const mapped = canSeeInventory
        ? data
        : data.map(({ cost, stock, ...rest }: any) => ({ ...rest, inStock: Number(stock) > 0 }));
    res.json({ success: true, data: mapped });
};

export const getProductById = async (req: Request, res: Response) => {
    const data = await service.getById(req.params.id);
    res.json({ success: true, data: await projectProduct(req, data) });
};

export const createProduct = async (req: Request, res: Response) => {
    const payload = validateProductPayload(req.body || {});
    const data = await service.create(payload);
    res.status(201).json({ success: true, data });
};

export const updateProduct = async (req: Request, res: Response) => {
    const payload = validateProductPayload(req.body || {});
    const data = await service.update(req.params.id, payload);
    res.json({ success: true, data });
};

export const deleteProduct = async (req: Request, res: Response) => {
    const data = await service.remove(req.params.id);
    res.json({ success: true, data });
};
