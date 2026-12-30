import { Request, Response } from 'express';
import { CustomerService } from '../services/customer.service';
import { validateCustomerPayload } from '../validators/customer.validator';

const service = new CustomerService();

export const getCustomers = async (req: Request, res: Response) => {
    const data = await service.getAll(String(req.query.search || ''));
    res.json({ success: true, data });
};

export const getCustomerById = async (req: Request, res: Response) => {
    const data = await service.getById(req.params.id);
    res.json({ success: true, data });
};

export const createCustomer = async (req: Request, res: Response) => {
    const payload = validateCustomerPayload(req.body || {});
    const data = await service.create(payload);
    res.status(201).json({ success: true, data });
};

export const updateCustomer = async (req: Request, res: Response) => {
    const payload = validateCustomerPayload(req.body || {});
    const data = await service.update(req.params.id, payload);
    res.json({ success: true, data });
};

export const deleteCustomer = async (req: Request, res: Response) => {
    const data = await service.remove(req.params.id);
    res.json({ success: true, data });
};
