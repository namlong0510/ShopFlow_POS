import { getDbPool, sql } from '../config/database';

export class OrderRepository {
    async findAll(search = '', status = '') {
        const pool = await getDbPool();
        const result = await pool.request()
            .input('Search', sql.NVarChar(200), search)
            .input('Status', sql.NVarChar(50), status)
            .query(`
                SELECT id, order_date AS date, customer_id AS customerId, customer_name AS customerName,
                       subtotal, discount, vat_rate AS vatRate, vat_amount AS vatAmount, total,
                       payment_method AS paymentMethod, amount_paid AS amountPaid, change_amount AS change, status
                FROM dbo.Orders
                WHERE (@Status = N'' OR status = @Status)
                  AND (@Search = N'' OR id LIKE N'%' + @Search + N'%' OR customer_name LIKE N'%' + @Search + N'%')
                ORDER BY order_date DESC
            `);
        return result.recordset;
    }

    async createWithTransaction(orderId: string, createdBy: string, payload: Record<string, any>) {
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

            const subtotal = payload.items.reduce((s: number, i: any) => s + i.price * i.qty, 0);
            const afterDiscount = Math.max(0, subtotal - payload.discount);
            const vatAmount = Math.round((afterDiscount * payload.vatRate) / 100);
            const total = Math.round(afterDiscount + vatAmount);
            const amountPaid = payload.amountPaid || total;
            const change = Math.max(0, amountPaid - total);

            await new sql.Request(tx)
                .input('Id', sql.NVarChar(50), orderId)
                .input('Cid', sql.NVarChar(50), payload.customerId)
                .input('CName', sql.NVarChar(150), customerName)
                .input('By', sql.NVarChar(80), createdBy)
                .input('Sub', sql.Decimal(18, 2), subtotal)
                .input('Dis', sql.Decimal(18, 2), payload.discount)
                .input('VatR', sql.Decimal(5, 2), payload.vatRate)
                .input('VatA', sql.Decimal(18, 2), vatAmount)
                .input('Tot', sql.Decimal(18, 2), total)
                .input('Pm', sql.NVarChar(50), payload.paymentMethod)
                .input('Paid', sql.Decimal(18, 2), amountPaid)
                .input('Chg', sql.Decimal(18, 2), change)
                .query(`
                    INSERT INTO dbo.Orders (id, customer_id, customer_name, created_by, subtotal, discount, vat_rate, vat_amount, total, payment_method, amount_paid, change_amount, status)
                    VALUES (@Id, @Cid, @CName, @By, @Sub, @Dis, @VatR, @VatA, @Tot, @Pm, @Paid, @Chg, N'Hoàn thành')
                `);

            for (const item of payload.items) {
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
                        .query('UPDATE dbo.Products SET stock = CASE WHEN stock - @Qty < 0 THEN 0 ELSE stock - @Qty END, updated_at = SYSUTCDATETIME() WHERE id = @Pid');
                }
            }

            await tx.commit();
            return { id: orderId, customerName, subtotal, total, amountPaid, change, status: 'Hoàn thành' };
        } catch (err) {
            await tx.rollback();
            throw err;
        }
    }
}
