import { getDbPool, sql } from '../config/database';

export class CustomerRepository {
    async findAll(search = '') {
        const pool = await getDbPool();
        const result = await pool.request()
            .input('Search', sql.NVarChar(200), search)
            .execute('dbo.sp_GetCustomers');
        return result.recordset;
    }

    async findById(id: string) {
        const pool = await getDbPool();
        const result = await pool.request()
            .input('Id', sql.NVarChar(50), id)
            .query('SELECT id, name, phone, address, points, total_spent AS totalSpent, orders_count AS ordersCount FROM dbo.Customers WHERE id = @Id');
        return result.recordset[0] || null;
    }

    async upsert(id: string, data: { name: string; phone: string; address: string }) {
        const pool = await getDbPool();
        const result = await pool.request()
            .input('Id', sql.NVarChar(50), id)
            .input('Name', sql.NVarChar(150), data.name)
            .input('Phone', sql.NVarChar(30), data.phone)
            .input('Address', sql.NVarChar(255), data.address)
            .execute('dbo.sp_UpsertCustomer');
        return result.recordset[0];
    }

    async remove(id: string) {
        const pool = await getDbPool();
        await pool.request().input('Id', sql.NVarChar(50), id).execute('dbo.sp_DeleteCustomer');
    }
}
