import { getDbPool, sql } from '../config/database';
import { AppError } from '../utils/app-error';
import { AuthUser } from '../utils/auth.utils';

export class OrderRepository {
    async findAll(search = '', status = '', actor?: AuthUser | null) {
        const pool = await getDbPool();
        const isScopedToOwn = actor?.role === 'staff';
        try {
            const result = await pool.request()
                .input('Search', sql.NVarChar(200), search)
                .input('Status', sql.NVarChar(50), status)
                .input('Scoped', sql.Bit, isScopedToOwn ? 1 : 0)
                .input('ActorUserId', sql.NVarChar(50), actor?.id || '')
                .input('ActorUsername', sql.NVarChar(80), actor?.username || '')
                .query(`
                    SELECT id, order_date AS date, customer_id AS customerId, customer_name AS customerName,
                           created_by AS createdBy, created_by_user_id AS createdByUserId,
                           subtotal, discount, vat_rate AS vatRate, vat_amount AS vatAmount, total,
                           payment_method AS paymentMethod, amount_paid AS amountPaid, change_amount AS change, status
                    FROM dbo.Orders
                    WHERE (@Status = N'' OR status = @Status)
                      AND (@Search = N'' OR id LIKE N'%' + @Search + N'%' OR customer_name LIKE N'%' + @Search + N'%')
                      AND (@Scoped = 0 OR created_by_user_id = @ActorUserId OR (created_by_user_id IS NULL AND created_by = @ActorUsername))
                    ORDER BY order_date DESC
                `);
            return result.recordset;
        } catch {
            // Backward compatibility before migration 09 adds created_by_user_id
            const result = await pool.request()
                .input('Search', sql.NVarChar(200), search)
                .input('Status', sql.NVarChar(50), status)
                .input('Scoped', sql.Bit, isScopedToOwn ? 1 : 0)
                .input('ActorUsername', sql.NVarChar(80), actor?.username || '')
                .query(`
                    SELECT id, order_date AS date, customer_id AS customerId, customer_name AS customerName,
                           created_by AS createdBy,
                           subtotal, discount, vat_rate AS vatRate, vat_amount AS vatAmount, total,
                           payment_method AS paymentMethod, amount_paid AS amountPaid, change_amount AS change, status
                    FROM dbo.Orders
                    WHERE (@Status = N'' OR status = @Status)
                      AND (@Search = N'' OR id LIKE N'%' + @Search + N'%' OR customer_name LIKE N'%' + @Search + N'%')
                      AND (@Scoped = 0 OR created_by = @ActorUsername)
                    ORDER BY order_date DESC
                `);
            return result.recordset;
        }
    }

    async createWithTransaction(orderId: string, actor: AuthUser | null, payload: Record<string, any>) {
        const createdBy = actor?.username || 'system';
        const createdByUserId = actor?.id || null;
        const pool = await getDbPool();
        const tx = new sql.Transaction(pool);
        await tx.begin();
        try {
            let customerName = 'Khách lẻ';
            if (payload.customerId) {
                const cRes = await new sql.Request(tx)
                    .input('Cid', sql.NVarChar(50), payload.customerId)
                    .query('SELECT name FROM dbo.Customers WHERE id = @Cid');
                if (cRes.recordset[0]) customerName = cRes.recordset[0].name;
            }

            // Recompute prices server-side from authoritative dbo.Products when productId is supplied
            const resolvedItems: Array<{ productId: string | null; name: string; price: number; qty: number }> = [];
            for (const item of payload.items) {
                const qty = parseInt(String(item.qty), 10);
                if (Number.isNaN(qty) || qty <= 0) {
                    throw new AppError(400, 'Số lượng sản phẩm không hợp lệ');
                }
                if (item.productId) {
                    const pRes = await new sql.Request(tx)
                        .input('Pid', sql.NVarChar(50), String(item.productId))
                        .query('SELECT id, name, price, stock FROM dbo.Products WITH (UPDLOCK, ROWLOCK) WHERE id = @Pid AND is_active = 1');
                    const prod = pRes.recordset[0];
                    if (!prod) {
                        throw new AppError(404, `Không tìm thấy sản phẩm ${item.productId}`);
                    }
                    if (Number(prod.stock) < qty) {
                        throw new AppError(400, `Sản phẩm "${prod.name}" chỉ còn ${prod.stock}`);
                    }
                    resolvedItems.push({
                        productId: prod.id,
                        name: prod.name,
                        price: Number(prod.price),
                        qty
                    });
                } else {
                    const unitPrice = Math.max(0, Number(item.price) || 0);
                    resolvedItems.push({
                        productId: null,
                        name: String(item.name || 'Sản phẩm lẻ'),
                        price: unitPrice,
                        qty
                    });
                }
            }

            const subtotal = resolvedItems.reduce((s, i) => s + i.price * i.qty, 0);
            const rawDiscount = Math.max(0, Number(payload.discount) || 0);
            const discount = Math.min(rawDiscount, subtotal);
            const vatRate = Math.min(Math.max(Number(payload.vatRate ?? 8), 0), 100);
            const afterDiscount = Math.max(0, subtotal - discount);
            const vatAmount = Math.round((afterDiscount * vatRate) / 100);
            const total = Math.round(afterDiscount + vatAmount);
            const amountPaid = Math.max(total, Number(payload.amountPaid) || total);
            const change = Math.max(0, amountPaid - total);

            try {
                await new sql.Request(tx)
                    .input('Id', sql.NVarChar(50), orderId)
                    .input('Cid', sql.NVarChar(50), payload.customerId || null)
                    .input('CName', sql.NVarChar(150), customerName)
                    .input('By', sql.NVarChar(80), createdBy)
                    .input('ById', sql.NVarChar(50), createdByUserId)
                    .input('Sub', sql.Decimal(18, 2), subtotal)
                    .input('Dis', sql.Decimal(18, 2), discount)
                    .input('VatR', sql.Decimal(5, 2), vatRate)
                    .input('VatA', sql.Decimal(18, 2), vatAmount)
                    .input('Tot', sql.Decimal(18, 2), total)
                    .input('Pm', sql.NVarChar(50), payload.paymentMethod || 'Tiền mặt')
                    .input('Paid', sql.Decimal(18, 2), amountPaid)
                    .input('Chg', sql.Decimal(18, 2), change)
                    .query(`
                        INSERT INTO dbo.Orders (id, customer_id, customer_name, created_by, created_by_user_id, subtotal, discount, vat_rate, vat_amount, total, payment_method, amount_paid, change_amount, status)
                        VALUES (@Id, @Cid, @CName, @By, @ById, @Sub, @Dis, @VatR, @VatA, @Tot, @Pm, @Paid, @Chg, N'Hoàn thành')
                    `);
            } catch {
                await new sql.Request(tx)
                    .input('Id', sql.NVarChar(50), orderId)
                    .input('Cid', sql.NVarChar(50), payload.customerId || null)
                    .input('CName', sql.NVarChar(150), customerName)
                    .input('By', sql.NVarChar(80), createdBy)
                    .input('Sub', sql.Decimal(18, 2), subtotal)
                    .input('Dis', sql.Decimal(18, 2), discount)
                    .input('VatR', sql.Decimal(5, 2), vatRate)
                    .input('VatA', sql.Decimal(18, 2), vatAmount)
                    .input('Tot', sql.Decimal(18, 2), total)
                    .input('Pm', sql.NVarChar(50), payload.paymentMethod || 'Tiền mặt')
                    .input('Paid', sql.Decimal(18, 2), amountPaid)
                    .input('Chg', sql.Decimal(18, 2), change)
                    .query(`
                        INSERT INTO dbo.Orders (id, customer_id, customer_name, created_by, subtotal, discount, vat_rate, vat_amount, total, payment_method, amount_paid, change_amount, status)
                        VALUES (@Id, @Cid, @CName, @By, @Sub, @Dis, @VatR, @VatA, @Tot, @Pm, @Paid, @Chg, N'Hoàn thành')
                    `);
            }

            for (const item of resolvedItems) {
                await new sql.Request(tx)
                    .input('Oid', sql.NVarChar(50), orderId)
                    .input('Pid', sql.NVarChar(50), item.productId)
                    .input('Name', sql.NVarChar(200), item.name)
                    .input('Price', sql.Decimal(18, 2), item.price)
                    .input('Qty', sql.Int, item.qty)
                    .query('INSERT INTO dbo.OrderItems (order_id, product_id, product_name, unit_price, qty) VALUES (@Oid, @Pid, @Name, @Price, @Qty)');

                if (item.productId) {
                    await new sql.Request(tx)
                        .input('Pid', sql.NVarChar(50), item.productId)
                        .input('Qty', sql.Int, item.qty)
                        .query('UPDATE dbo.Products SET stock = stock - @Qty, updated_at = SYSUTCDATETIME() WHERE id = @Pid');
                }
            }

            await tx.commit();
            return { id: orderId, customerName, subtotal, discount, vatAmount, total, amountPaid, change, status: 'Hoàn thành' };
        } catch (err) {
            await tx.rollback();
            throw err;
        }
    }

    async cancelOrder(orderId: string) {
        const pool = await getDbPool();
        const tx = new sql.Transaction(pool);
        await tx.begin();
        try {
            const ordRes = await new sql.Request(tx)
                .input('Id', sql.NVarChar(50), orderId)
                .query('SELECT id, status, total FROM dbo.Orders WITH (UPDLOCK, ROWLOCK) WHERE id = @Id');
            const order = ordRes.recordset[0];
            if (!order) throw new AppError(404, 'Không tìm thấy đơn hàng');
            if (order.status === 'Đã hủy') throw new AppError(409, 'Đơn hàng đã được hủy trước đó');

            const itemsRes = await new sql.Request(tx)
                .input('Oid', sql.NVarChar(50), orderId)
                .query('SELECT product_id AS productId, qty FROM dbo.OrderItems WHERE order_id = @Oid');

            for (const item of itemsRes.recordset) {
                if (item.productId) {
                    await new sql.Request(tx)
                        .input('Pid', sql.NVarChar(50), item.productId)
                        .input('Qty', sql.Int, Number(item.qty))
                        .query('UPDATE dbo.Products SET stock = stock + @Qty, updated_at = SYSUTCDATETIME() WHERE id = @Pid');
                }
            }

            await new sql.Request(tx)
                .input('Id', sql.NVarChar(50), orderId)
                .query("UPDATE dbo.Orders SET status = N'Đã hủy' WHERE id = @Id");

            await tx.commit();
            return { id: orderId, previousStatus: order.status, status: 'Đã hủy', total: Number(order.total) };
        } catch (err) {
            await tx.rollback();
            throw err;
        }
    }
}
