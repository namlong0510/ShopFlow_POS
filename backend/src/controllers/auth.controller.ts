import { Request, Response } from 'express';
import { AuthService } from '../services/auth.service';
import { AppError } from '../utils/app-error';

const service = new AuthService();

export const login = async (req: Request, res: Response) => {
    const data = await service.login(req.body?.username, req.body?.password);
    res.json({ success: true, data });
};

export const register = async (req: Request, res: Response) => {
    const data = await service.registerCustomer(req.body || {});
    res.status(201).json({ success: true, data });
};

export const me = async (req: Request, res: Response) => {
    if (!req.user) throw new AppError(401, 'Chưa đăng nhập');
    const data = await service.getMe(req.user.id);
    res.json({ success: true, data });
};

export const changePassword = async (req: Request, res: Response) => {
    if (!req.user) throw new AppError(401, 'Chưa đăng nhập');
    const data = await service.changePassword(
        req.user.id,
        String(req.body?.currentPassword || ''),
        String(req.body?.newPassword || '')
    );
    res.json({ success: true, data });
};

export const resetPasswordByPhone = async (req: Request, res: Response) => {
    const data = await service.resetPasswordByPhone(
        String(req.body?.username || ''),
        String(req.body?.phone || ''),
        String(req.body?.newPassword || '')
    );
    res.json({ success: true, data });
};
