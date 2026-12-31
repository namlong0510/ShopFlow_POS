import { Router, Request, Response } from 'express';
import { getDbPool, sql } from '../config/database';
import { requirePermission } from '../middlewares/permission.middleware';
import { asyncHandler } from '../utils/async-handler';
import { AppError } from '../utils/app-error';

const router = Router();

// Khách hàng xem danh sách mặt hàng & sản phẩm (ẩn cost & stock ngay từ SQL Server)
router.get(
    '/catalog',
    asyncHandler(async (req: Request, res: Response) => {
        const pool = await getDbPool();
        const search = String(req.query.search || '');
        const category = String(req.query.category || '');
        try {
            const result = await pool.request()
                .input('Search', sql.NVarChar(200), search)
                .input('Category', sql.NVarChar(100), category)
                .execute('dbo.sp_GetCatalogForCustomer');
            res.json({ success: true, data: result.recordset });
        } catch {
            // Fallback if sp_GetCatalogForCustomer has not been applied yet
            const result = await pool.request()
                .input('Search', sql.NVarChar(200), search)
                .input('Category', sql.NVarChar(100), category)
                .execute('dbo.sp_GetProducts');
            res.json({
                success: true,
                data: result.recordset.map(({ cost, stock, ...p }: any) => ({ ...p, inStock: Number(stock) > 0 }))
            });
        }
    })
);

// Khách hàng tự xem các đơn hàng của CHÍNH MÌNH
router.get(
    '/my-orders',
    requirePermission('orders:read:self'),
    asyncHandler(async (req: Request, res: Response) => {
        const customerId = req.user?.customerId;
        if (!customerId) throw new AppError(400, 'Tài khoản này chưa gắn với hồ sơ khách hàng');

        const pool = await getDbPool();
        const result = await pool.request()
            .input('Cid', sql.NVarChar(50), customerId)
            .query(`
                SELECT id, order_date AS date, total, payment_method AS paymentMethod, status
                FROM dbo.Orders
                WHERE customer_id = @Cid
                ORDER BY order_date DESC
            `);
        res.json({ success: true, data: result.recordset });
    })
);

// Khách hàng tự sửa địa chỉ / SĐT / họ tên của CHÍNH MÌNH
router.put(
    '/my-profile',
    requirePermission('customers:self'),
    asyncHandler(async (req: Request, res: Response) => {
        const customerId = req.user?.customerId;
        if (!customerId) throw new AppError(400, 'Tài khoản chưa gắn với hồ sơ khách hàng');

        const name = String(req.body?.name || '').trim();
        const phone = String(req.body?.phone || '').trim();
        const address = String(req.body?.address || '').trim();
        if (!name || !phone) throw new AppError(400, 'Họ tên và SĐT là bắt buộc');

        const pool = await getDbPool();
        const result = await pool.request()
            .input('Id', sql.NVarChar(50), customerId)
            .input('Name', sql.NVarChar(150), name)
            .input('Phone', sql.NVarChar(30), phone)
            .input('Address', sql.NVarChar(255), address)
            .execute('dbo.sp_UpsertCustomer');
        res.json({ success: true, data: result.recordset[0] });
    })
);

// Khách hàng tự đặt mua hàng (transaction trừ kho + tạo đơn + cộng điểm)
router.post(
    '/buy',
    requirePermission('orders:create:self'),
    asyncHandler(async (req: Request, res: Response) => {
        const customerId = req.user?.customerId;
        if (!customerId) throw new AppError(400, 'Tài khoản chưa gắn với hồ sơ khách hàng');

        const items = Array.isArray(req.body?.items) ? req.body.items : [];
        if (items.length === 0) throw new AppError(400, 'Giỏ hàng trống');

        const pool = await getDbPool();
        const tx = new sql.Transaction(pool);
        await tx.begin();
        try {
            const cRes = await new sql.Request(tx)
                .input('Cid', sql.NVarChar(50), customerId)
                .query('SELECT name FROM dbo.Customers WHERE id = @Cid');
            const customerName = cRes.recordset[0]?.name || req.user?.fullName || 'Khách hàng';

            let subtotal = 0;
            const resolvedItems: Array<{ productId: string; name: string; price: number; qty: number }> = [];

            for (const reqItem of items) {
                const qty = parseInt(String(reqItem.qty), 10);
                if (!reqItem.productId || Number.isNaN(qty) || qty <= 0) {
                    throw new AppError(400, 'Mặt hàng hoặc số lượng không hợp lệ');
                }
                const pRes = await new sql.Request(tx)
                    .input('Pid', sql.NVarChar(50), String(reqItem.productId))
                    .query('SELECT id, name, price, stock FROM dbo.Products WITH (UPDLOCK, ROWLOCK) WHERE id = @Pid AND is_active = 1');
                const prod = pRes.recordset[0];
                if (!prod) throw new AppError(404, `Không tìm thấy sản phẩm ${reqItem.productId}`);
                if (prod.stock < qty) throw new AppError(400, `Sản phẩm "${prod.name}" chỉ còn ${prod.stock}`);

                subtotal += Number(prod.price) * qty;
                resolvedItems.push({ productId: prod.id, name: prod.name, price: Number(prod.price), qty });
            }

            const vatAmount = Math.round(subtotal * 0.08);
            const total = subtotal + vatAmount;
            const orderId = 'DH' + Date.now().toString().slice(-6);

            await new sql.Request(tx)
                .input('Id', sql.NVarChar(50), orderId)
                .input('Cid', sql.NVarChar(50), customerId)
                .input('CName', sql.NVarChar(150), customerName)
                .input('By', sql.NVarChar(80), req.user?.username || 'customer')
                .input('Sub', sql.Decimal(18, 2), subtotal)
                .input('VatA', sql.Decimal(18, 2), vatAmount)
                .input('Tot', sql.Decimal(18, 2), total)
                .input('Pm', sql.NVarChar(50), String(req.body?.paymentMethod || 'Chuyển khoản'))
                .query(`
                    INSERT INTO dbo.Orders (id, customer_id, customer_name, created_by, subtotal, discount, vat_rate, vat_amount, total, payment_method, amount_paid, change_amount, status)
                    VALUES (@Id, @Cid, @CName, @By, @Sub, 0, 8, @VatA, @Tot, @Pm, @Tot, 0, N'Hoàn thành')
                `);

            for (const it of resolvedItems) {
                await new sql.Request(tx)
                    .input('Oid', sql.NVarChar(50), orderId)
                    .input('Pid', sql.NVarChar(50), it.productId)
                    .input('Name', sql.NVarChar(200), it.name)
                    .input('Price', sql.Decimal(18, 2), it.price)
                    .input('Qty', sql.Int, it.qty)
                    .query('INSERT INTO dbo.OrderItems (order_id, product_id, product_name, unit_price, qty) VALUES (@Oid, @Pid, @Name, @Price, @Qty)');

                await new sql.Request(tx)
                    .input('Pid', sql.NVarChar(50), it.productId)
                    .input('Qty', sql.Int, it.qty)
                    .query('UPDATE dbo.Products SET stock = stock - @Qty, updated_at = SYSUTCDATETIME() WHERE id = @Pid');
            }

            await new sql.Request(tx)
                .input('Cid', sql.NVarChar(50), customerId)
                .input('Pts', sql.Int, Math.floor(total / 10000))
                .input('Tot', sql.Decimal(18, 2), total)
                .query('UPDATE dbo.Customers SET points = points + @Pts, total_spent = total_spent + @Tot, orders_count = orders_count + 1 WHERE id = @Cid');

            await tx.commit();
            res.status(201).json({ success: true, data: { orderId, subtotal, vatAmount, total, items: resolvedItems } });
        } catch (err) {
            await tx.rollback();
            throw err;
        }
    })
);

export default router;
