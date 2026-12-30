import { Request, Response } from 'express';
import { ProductService } from '../services/product.service';
import { validateProductPayload } from '../validators/product.validator';

const service = new ProductService();

export const getProducts = async (req: Request, res: Response) => {
    const data = await service.getAll(String(req.query.search || ''), String(req.query.category || ''));
    res.json({ success: true, data });
};

export const getProductById = async (req: Request, res: Response) => {
    const data = await service.getById(req.params.id);
    res.json({ success: true, data });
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
