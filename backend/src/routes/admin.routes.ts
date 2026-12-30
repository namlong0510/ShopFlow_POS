/* ==========================================================================
 * SHOPFLOW POS - ADMIN SERVER & DATA OPERATIONS (FILE THÊM MỚI)
 * Đặt vào: backend\src\routes\admin.routes.ts
 * Đăng ký trong server.ts:
 *   import adminRoutes from './routes/admin.routes';
 *   app.use('/api/admin', adminRoutes);
 * ========================================================================== */
import { Router, Request, Response } from 'express';
import { getDbPool, sql } from '../config/database';
import { requireDbPermission } from '../middlewares/permission.middleware';
import { asyncHandler } from '../utils/async-handler';
import { hashPassword } from '../utils/auth.utils';
import { AppError } from '../utils/app-error';

const router = Router();

// Xem trạng thái server & thống kê số dòng các bảng (chỉ admin)
router.get(
    '/server-status',
    requireDbPermission('server:admin'),
    asyncHandler(async (_req: Request, res: Response) => {
        const pool = await getDbPool();
        const stats = await pool.request().query(`
            SELECT
                @@VERSION AS sqlVersion,
                (SELECT COUNT(*) FROM dbo.Products WHERE is_active = 1) AS activeProducts,
                (SELECT COUNT(*) FROM dbo.Customers) AS totalCustomers,
                (SELECT COUNT(*) FROM dbo.Orders) AS totalOrders,
                (SELECT COUNT(*) FROM dbo.Users) AS totalUsers
        `);
        res.json({
            success: true,
            data: {
                uptimeSeconds: Math.floor(process.uptime()),
                memoryMB: Math.round(process.memoryUsage().rss / 1024 / 1024),
                nodeVersion: process.version,
                database: stats.recordset[0]
            }
        });
    })
);

// Admin quản lý mọi tài khoản; quản lý chỉ quản lý nhân viên
router.get('/users', requireDbPermission('users:manage'), asyncHandler(async (req, res) => {
    const pool = await getDbPool();
    const r = await pool.request().input('All', sql.Bit, req.user!.role === 'admin' ? 1 : 0).query(`
        SELECT id, username, full_name AS fullName, role_code AS role, is_active AS isActive
        FROM dbo.Users WHERE @All = 1 OR role_code = 'staff' ORDER BY created_at DESC`);
    res.json({ success: true, data: r.recordset });
}));

router.post('/users', requireDbPermission('users:manage'), asyncHandler(async (req, res) => {
    const { username, password, fullName } = req.body || {};
    if (!username || !password || !fullName) throw new AppError(400, 'Thiếu thông tin nhân viên');
    const pool = await getDbPool();
    await pool.request()
        .input('Id', sql.NVarChar(50), 'u' + Date.now())
        .input('U', sql.NVarChar(80), String(username).trim())
        .input('P', sql.NVarChar(255), hashPassword(String(password)))
        .input('N', sql.NVarChar(150), String(fullName).trim())
        .query("INSERT INTO dbo.Users (id, username, password_hash, full_name, role_code) VALUES (@Id, @U, @P, @N, 'staff')");
    res.status(201).json({ success: true });
}));

router.patch('/users/:id/role', requireDbPermission('users:manage'), asyncHandler(async (req, res) => {
    const role = String(req.body?.role || '');
    if (!['admin', 'manager', 'staff', 'customer'].includes(role)) throw new AppError(400, 'Vai trò không hợp lệ');
    const isAdmin = req.user!.role === 'admin';
    if (req.params.id === req.user!.id || (!isAdmin && role !== 'staff')) throw new AppError(403, 'Không được phép');
    const pool = await getDbPool();
    const r = await pool.request()
        .input('Id', sql.NVarChar(50), req.params.id)
        .input('Role', sql.NVarChar(30), role)
        .input('Active', sql.Bit, req.body?.isActive === false ? 0 : 1)
        .input('All', sql.Bit, isAdmin ? 1 : 0)
        .query("UPDATE dbo.Users SET role_code = @Role, is_active = @Active WHERE id = @Id AND (@All = 1 OR role_code = 'staff')");
    if (!r.rowsAffected[0]) throw new AppError(403, 'Không được phép sửa tài khoản này');
    res.json({ success: true });
}));

// Nạp nhanh 1 mặt hàng hàng loạt (Admin import dữ liệu)
router.post(
    '/products/bulk-import',
    requireDbPermission('data:import'),
    asyncHandler(async (req: Request, res: Response) => {
        const items = Array.isArray(req.body?.items) ? req.body.items : [];
        if (items.length === 0) throw new AppError(400, 'Danh sách nạp dữ liệu (items) rỗng');

        const pool = await getDbPool();
        const inserted: string[] = [];
        for (const it of items) {
            const id = it.id || 'p' + Date.now() + Math.floor(Math.random() * 1000);
            await pool.request()
                .input('Id', sql.NVarChar(50), id)
                .input('Sku', sql.NVarChar(50), String(it.sku || id).toUpperCase())
                .input('Name', sql.NVarChar(200), String(it.name || 'Sản phẩm mới'))
                .input('CategoryName', sql.NVarChar(100), String(it.category || 'Khác'))
                .input('Cost', sql.Decimal(18, 2), Number(it.cost) || 0)
                .input('Price', sql.Decimal(18, 2), Number(it.price) || 0)
                .input('Stock', sql.Int, parseInt(String(it.stock ?? 0), 10) || 0)
                .input('Unit', sql.NVarChar(50), String(it.unit || 'Cái'))
                .input('ColorIdx', sql.Int, parseInt(String(it.colorIdx ?? 0), 10) || 0)
                .input('Icon', sql.NVarChar(50), String(it.icon || 'package'))
                .execute('dbo.sp_UpsertProduct');
            inserted.push(id);
        }
        res.status(201).json({ success: true, data: { importedCount: inserted.length, ids: inserted } });
    })
);

export default router;