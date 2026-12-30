import { getDbPool, sql } from '../config/database';

export class PaymentRepository {
    async recordOrderPayment(orderId: string, paymentMethod: string, amountPaid: number) {
        const pool = await getDbPool();
        const orderRes = await pool.request()
            .input('Id', sql.NVarChar(50), orderId)
            .query('SELECT id, total, status FROM dbo.Orders WHERE id = @Id');
        const order = orderRes.recordset[0];
        if (!order) return null;

        const change = Math.max(0, amountPaid - Number(order.total));
        await pool.request()
            .input('Id', sql.NVarChar(50), orderId)
            .input('Pm', sql.NVarChar(50), paymentMethod)
            .input('Paid', sql.Decimal(18, 2), amountPaid)
            .input('Chg', sql.Decimal(18, 2), change)
            .query(`
                UPDATE dbo.Orders
                SET payment_method = @Pm, amount_paid = @Paid, change_amount = @Chg, status = N'Hoàn thành'
                WHERE id = @Id
            `);

        return { orderId, paymentMethod, amountPaid, change, total: Number(order.total), status: 'Hoàn thành' };
    }
}
