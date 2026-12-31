import { Request, Response, NextFunction } from 'express';
import { AppError } from '../utils/app-error';
import { AuthUser, verifyToken } from '../utils/auth.utils';
import { rbacCache } from '../services/rbac-cache.service';

declare global {
    namespace Express {
        interface Request {
            user?: AuthUser | null;
            permissions?: string[];
        }
    }
}

/**
 * Validates JWT signature, algorithm, expiry AND reconciles against live DB state
 * (is_active, role_code, token_version) so deactivated users or revoked tokens
 * cannot keep accessing protected endpoints with an old JWT.
 */
export async function attachUser(req: Request, _res: Response, next: NextFunction): Promise<void> {
    try {
        const header = req.headers.authorization || '';
        const token = header.startsWith('Bearer ') ? header.slice(7).trim() : null;
        const tokenUser = verifyToken(token);

        if (!tokenUser) {
            req.user = null;
            req.permissions = [];
            return next();
        }

        const live = await rbacCache.getLiveUser(tokenUser.id);
        if (!live || !live.isActive) {
            req.user = null;
            req.permissions = [];
            return next();
        }

        // Token version mismatch => revoked (role changed, deactivated, password reset)
        if ((tokenUser.tokenVersion ?? 1) !== live.tokenVersion) {
            req.user = null;
            req.permissions = [];
            return next();
        }

        // Always use authoritative DB role & fields, never stale JWT role claim
        req.user = {
            id: live.id,
            username: live.username,
            fullName: live.fullName,
            role: live.role,
            customerId: live.customerId,
            tokenVersion: live.tokenVersion
        };
        next();
    } catch {
        // Fail closed on unexpected auth/DB lookup errors so no unverified user passes
        req.user = null;
        req.permissions = [];
        next();
    }
}

export function requireAuth(req: Request, _res: Response, next: NextFunction): void {
    if (!req.user) {
        return next(new AppError(401, 'Vui lòng đăng nhập (token không hợp lệ, đã hết hạn hoặc tài khoản đã bị khóa)'));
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
