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

            if (!Boolean(result.recordset[0]?.isAllowed)) {
                return next(new AppError(403, `Bị từ chối bởi SQL Server: thiếu quyền '${permissionCode}'`));
            }
            next();
        } catch (err) {
            next(err);
        }
    };
}
