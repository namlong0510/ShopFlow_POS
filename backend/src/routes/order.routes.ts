import { Router } from 'express';
import { asyncHandler } from '../utils/async-handler';
import { requireDbPermission } from '../middlewares/permission.middleware';
import * as controller from '../controllers/order.controller';

import { requireAuth } from '../middlewares/auth.middleware';
import { getDbPool, sql } from '../config/database';
import { AppError } from '../utils/app-error';

const router = Router();

router.get('/', requireDbPermission('orders:read'), asyncHandler(controller.getOrders));
router.post('/', requireDbPermission('orders:write'), asyncHandler(controller.createOrder));

// Hóa đơn: nhân viên in được mọi đơn, khách chỉ xem đơn của mình
router.get('/:id/invoice', requireAuth, asyncHandler(async (req, res) => {
    const pool = await getDbPool();
    const r = await pool.request().input('Id', sql.NVarChar(50), req.params.id).query(`
        SELECT id, order_date AS date, customer_id AS customerId, customer_name AS customerName,
               subtotal, discount, vat_amount AS vat, total, payment_method AS paymentMethod
        FROM dbo.Orders WHERE id = @Id;
        SELECT product_name AS name, unit_price AS price, qty FROM dbo.OrderItems WHERE order_id = @Id;`);
    const sets = r.recordsets as any[];
    const order = sets[0][0];
    const own = req.user!.role === 'customer' && order?.customerId === req.user!.customerId;
    if (!order || (req.user!.role === 'customer' && !own)) throw new AppError(404, 'Không tìm thấy hóa đơn');
    res.json({ success: true, data: { ...order, items: sets[1] } });
}));

export default router;
