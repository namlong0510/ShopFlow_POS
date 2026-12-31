import { Router } from 'express';
import { asyncHandler } from '../utils/async-handler';
import { requirePermission, requireAnyPermission } from '../middlewares/permission.middleware';
import * as controller from '../controllers/order.controller';
import { getDbPool, sql } from '../config/database';
import { AppError } from '../utils/app-error';
import { rbacCache } from '../services/rbac-cache.service';

const router = Router();

router.get('/', requirePermission('orders:read'), asyncHandler(controller.getOrders));
router.post('/', requirePermission('orders:create'), asyncHandler(controller.createOrder));
router.post('/:id/cancel', requirePermission('orders:cancel'), asyncHandler(controller.cancelOrder));

// Invoice: Admin/Manager see any order; Staff see their own created orders; Customer sees their own orders
router.get(
    '/:id/invoice',
    requireAnyPermission('orders:read', 'orders:read:self'),
    asyncHandler(async (req, res) => {
        const pool = await getDbPool();
        const r = await pool.request()
            .input('Id', sql.NVarChar(50), req.params.id)
            .query(`
                SELECT id, order_date AS date, customer_id AS customerId, customer_name AS customerName,
                       created_by AS createdBy, created_by_user_id AS createdByUserId,
                       subtotal, discount, vat_amount AS vat, total, payment_method AS paymentMethod, status
                FROM dbo.Orders WHERE id = @Id;
                SELECT product_name AS name, unit_price AS price, qty FROM dbo.OrderItems WHERE order_id = @Id;
            `);
        const sets = r.recordsets as any[];
        const order = sets[0][0];
        if (!order) throw new AppError(404, 'Không tìm thấy hóa đơn');

        const user = req.user!;
        const canReadAll = await rbacCache.hasPermission(user.id, 'orders:read');

        if (canReadAll) {
            // Staff can only view invoices for orders they created
            if (user.role === 'staff') {
                const isOwnOrder =
                    (order.createdByUserId && order.createdByUserId === user.id) ||
                    (!order.createdByUserId && order.createdBy === user.username);
                if (!isOwnOrder) {
                    throw new AppError(403, 'Nhân viên chỉ được xem hóa đơn của đơn hàng do mình tạo');
                }
            }
        } else {
            // Customer self-scope check
            if (!user.customerId || order.customerId !== user.customerId) {
                throw new AppError(403, 'Bạn không có quyền xem hóa đơn của khách hàng khác');
            }
        }

        res.json({ success: true, data: { ...order, items: sets[1] } });
    })
);

export default router;
