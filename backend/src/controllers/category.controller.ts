import { Request, Response } from 'express';
import { CategoryService } from '../services/category.service';

const service = new CategoryService();

export const getCategories = async (_req: Request, res: Response) => {
    const data = await service.getAll();
    res.json({ success: true, data });
};

export const createCategory = async (req: Request, res: Response) => {
    const data = await service.create(req.body?.name, req.body?.description);
    res.status(201).json({ success: true, data });
};
