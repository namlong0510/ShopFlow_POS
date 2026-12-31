import { Request, Response, NextFunction } from 'express';
import { AppError } from '../utils/app-error';
import { rbacCache } from '../services/rbac-cache.service';

/**
 * Authorizes a request against the live RolePermissions table (via RbacCacheService).
 * Returns 401 when unauthenticated, 403 when authenticated without the required permission.
 */
export function requirePermission(permissionCode: string) {
    return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
        try {
            if (!req.user) {
                return next(new AppError(401, 'Vui lòng đăng nhập để thực hiện thao tác này'));
            }
            const allowed = await rbacCache.hasPermission(req.user.id, permissionCode);
            if (!allowed) {
                return next(new AppError(403, `Bị từ chối truy cập: thiếu quyền '${permissionCode}'`));
            }
            next();
        } catch (err) {
            next(err);
        }
    };
}

/**
 * Allows access if the authenticated user possesses at least one of the listed permissions.
 */
export function requireAnyPermission(...permissionCodes: string[]) {
    return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
        try {
            if (!req.user) {
                return next(new AppError(401, 'Vui lòng đăng nhập để thực hiện thao tác này'));
            }
            for (const code of permissionCodes) {
                if (await rbacCache.hasPermission(req.user.id, code)) {
                    return next();
                }
            }
            return next(new AppError(403, `Bị từ chối truy cập: cần một trong các quyền [${permissionCodes.join(', ')}]`));
        } catch (err) {
            next(err);
        }
    };
}

/**
 * Backward-compatible alias for existing imports.
 */
export const requireDbPermission = requirePermission;
