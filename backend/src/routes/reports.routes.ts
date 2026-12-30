/* ==========================================================================
 * SHOPFLOW POS - REPORTS, PROFIT & CSV EXPORT ROUTES (FILE THÊM MỚI)
 * Đặt vào: C:\Users\Hi\OneDrive\shopflos-pos-fullstack\backend\src\routes\reports.routes.ts
 * Đăng ký trong backend\src\server.ts:
 *   import reportsRoutes from './routes/reports.routes';
 *   app.use('/api/reports', reportsRoutes);
 * ========================================================================== */
import { Router, Request, Response } from 'express';
import { getDbPool } from '../config/database';
import { requireDbPermission } from '../middlewares/permission.middleware';
import { asyncHandler } from '../utils/async-handler';

const router = Router();

// 1. Báo cáo Doanh thu, Giá vốn, Lợi nhuận gộp & Biên lợi nhuận (%)
router.get(
    '/profit',
    requireDbPermission('reports:read'),
    asyncHandler(async (_req: Request, res: Response) => {
        const pool = await getDbPool();
        const result = await pool.request().query(`
            SELECT
                COUNT(DISTINCT o.id) AS completedOrders,
                ISNULL(SUM(o.total), 0) AS totalRevenue,
                ISNULL((
                    SELECT SUM(oi.qty * ISNULL(p.cost, 0))
                    FROM dbo.OrderItems oi
                    INNER JOIN dbo.Orders o2 ON oi.order_id = o2.id
                    LEFT JOIN dbo.Products p ON oi.product_id = p.id
                    WHERE o2.status = N'Hoàn thành'
                ), 0) AS totalCost
            FROM dbo.Orders o
            WHERE o.status = N'Hoàn thành'
        `);

        const row = result.recordset[0] || { completedOrders: 0, totalRevenue: 0, totalCost: 0 };
        const totalRevenue = Number(row.totalRevenue) || 0;
        const totalCost = Number(row.totalCost) || 0;
        const grossProfit = totalRevenue - totalCost;
        const profitMargin = totalRevenue > 0 ? Number(((grossProfit / totalRevenue) * 100).toFixed(1)) : 0;

        res.json({
            success: true,
            data: {
                completedOrders: Number(row.completedOrders) || 0,
                totalRevenue,
                totalCost,
                grossProfit,
                profitMargin
            }
        });
    })
);

// 2. Lịch sử biến động tồn kho (đọc từ dbo.InventoryMovements)
router.get(
    '/inventory-movements',
    requireDbPermission('inventory:read'),
    asyncHandler(async (_req: Request, res: Response) => {
        const pool = await getDbPool();
        const result = await pool.request().query(`
            SELECT TOP 50
                m.movement_id AS id,
                p.sku,
                p.name AS productName,
                m.delta,
                m.stock_before AS stockBefore,
                m.stock_after AS stockAfter,
                m.reason,
                m.changed_by AS changedBy,
                m.created_at AS createdAt
            FROM dbo.InventoryMovements m
            LEFT JOIN dbo.Products p ON m.product_id = p.id
            ORDER BY m.created_at DESC
        `);
        res.json({ success: true, data: result.recordset });
    })
);

// 3. Xuất báo cáo đơn hàng dạng CSV (có BOM UTF-8 để mở Excel không lỗi font tiếng Việt)
router.get(
    '/orders-csv',
    requireDbPermission('reports:read'),
    asyncHandler(async (_req: Request, res: Response) => {
        const pool = await getDbPool();
        const result = await pool.request().query(`
            SELECT id, order_date AS orderDate, customer_name AS customerName,
                   payment_method AS paymentMethod, subtotal, discount, vat_amount AS vatAmount,
                   total, status
            FROM dbo.Orders
            ORDER BY order_date DESC
        `);

        const headers = ['MaDon', 'ThoiGian', 'KhachHang', 'PhuongThuc', 'TamTinh', 'GiamGia', 'VAT', 'TongTien', 'TrangThai'];
        const escapeCell = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
        const rows = result.recordset.map((o: any) =>
            [o.id, new Date(o.orderDate).toISOString(), o.customerName, o.paymentMethod, o.subtotal, o.discount, o.vatAmount, o.total, o.status]
                .map(escapeCell)
                .join(',')
        );
        const csv = '\uFEFF' + [headers.join(','), ...rows].join('\n');

        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader('Content-Disposition', 'attachment; filename="shopflow-orders-report.csv"');
        res.send(csv);
    })
);

// Bán nhiều -> ít (gồm cả hàng chưa bán được)
router.get('/product-sales', requireDbPermission('reports:read'), asyncHandler(async (_req, res) => {
    const pool = await getDbPool();
    const r = await pool.request().query(`
        SELECT p.id, p.name, ISNULL(SUM(x.qty), 0) AS sold, ISNULL(SUM(x.qty * x.unit_price), 0) AS revenue
        FROM dbo.Products p
        LEFT JOIN (SELECT i.product_id, i.qty, i.unit_price FROM dbo.OrderItems i
                   JOIN dbo.Orders o ON o.id = i.order_id WHERE o.status = N'Hoàn thành') x ON x.product_id = p.id
        WHERE p.is_active = 1
        GROUP BY p.id, p.name
        ORDER BY sold DESC, p.name`);
    res.json({ success: true, data: r.recordset });
}));

export default router;