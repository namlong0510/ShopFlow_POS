import { Request, Response, NextFunction } from 'express';
import { AppError } from '../utils/app-error';

export function notFoundHandler(req: Request, _res: Response, next: NextFunction): void {
    next(new AppError(404, `Không tìm thấy đường dẫn: ${req.method} ${req.originalUrl}`));
}

export function errorHandler(err: Error, _req: Request, res: Response, _next: NextFunction): void {
    const statusCode = err instanceof AppError ? err.statusCode : 500;
    const message = err.message || 'Lỗi máy chủ nội bộ';

    res.status(statusCode).json({
        success: false,
        error: message
    });
}
