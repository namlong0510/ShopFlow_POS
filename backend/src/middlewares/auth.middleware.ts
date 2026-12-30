import { Request, Response, NextFunction } from 'express';
import { AppError } from '../utils/app-error';
import { AuthUser, verifyToken } from '../utils/auth.utils';

declare global {
    namespace Express {
        interface Request {
            user?: AuthUser | null;
        }
    }
}

export function attachUser(req: Request, _res: Response, next: NextFunction): void {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7).trim() : null;
    req.user = verifyToken(token);
    next();
}

export function requireAuth(req: Request, _res: Response, next: NextFunction): void {
    if (!req.user) {
        return next(new AppError(401, 'Vui lòng đăng nhập (thiếu hoặc sai Bearer token)'));
    }
    next();
}

export function requireRoles(...roles: Array<AuthUser['role']>) {
    return (req: Request, _res: Response, next: NextFunction): void => {
        if (!req.user) {
            return next(new AppError(401, 'Vui lòng đăng nhập'));
        }
        if (!roles.includes(req.user.role)) {
            return next(new AppError(403, `Bạn không có quyền truy cập (cần vai trò: ${roles.join(', ')})`));
        }
        next();
    };
}
