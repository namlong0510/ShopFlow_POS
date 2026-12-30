/* ==========================================================================
 * SHOPFLOW POS - MIDDLEWARE PHÂN QUYỀN TỪ SQL SERVER (FILE THÊM MỚI)
 * Đặt vào: shopflow-pos/backend/src/middlewares/permission.middleware.ts
 * Cách dùng trong route bất kỳ:
 *   import { requireDbPermission } from '../middlewares/permission.middleware';
 *   router.delete('/:id', requireDbPermission('products:delete'), asyncHandler(controller.deleteProduct));
 * ========================================================================== */
import { Request, Response, NextFunction } from 'express';
import { getDbPool, sql } from '../config/database';
import { AppError } from '../utils/app-error';

export function requireDbPermission(permissionCode: string) {
    return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
        try {
            if (!req.user) {
                return next(new AppError(401, 'Vui lòng đăng nhập để thực hiện thao tác này'));
            }

            const pool = await getDbPool();
            const result = await pool.request()
                .input('UserId', sql.NVarChar(50), req.user.id)
                .input('PermissionCode', sql.NVarChar(80), permissionCode)
                .execute('dbo.sp_HasPermission');

            const isAllowed = Boolean(result.recordset[0]?.isAllowed);
            if (!isAllowed) {
                return next(
                    new AppError(403, `Bị từ chối bởi SQL Server: thiếu quyền '${permissionCode}'`)
                );
            }
            next();
        } catch (err) {
            next(err);
        }
    };
}