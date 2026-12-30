import { getDbPool, sql } from '../config/database';

export class ProductRepository {
    async findAll(search = '', category = '') {
        const pool = await getDbPool();
        const result = await pool.request()
            .input('Search', sql.NVarChar(200), search)
            .input('Category', sql.NVarChar(100), category)
            .execute('dbo.sp_GetProducts');
        return result.recordset;
    }

    async findById(id: string) {
        const pool = await getDbPool();
        const result = await pool.request()
            .input('Id', sql.NVarChar(50), id)
            .query(`
                SELECT id, sku, name, category_name AS category, cost, price, stock, unit, color_idx AS colorIdx, icon
                FROM dbo.Products
                WHERE id = @Id AND is_active = 1
            `);
        return result.recordset[0] || null;
    }

    async upsert(id: string, data: Record<string, any>) {
        const pool = await getDbPool();
        const result = await pool.request()
            .input('Id', sql.NVarChar(50), id)
            .input('Sku', sql.NVarChar(50), data.sku)
            .input('Name', sql.NVarChar(200), data.name)
            .input('CategoryName', sql.NVarChar(100), data.category)
            .input('Cost', sql.Decimal(18, 2), data.cost)
            .input('Price', sql.Decimal(18, 2), data.price)
            .input('Stock', sql.Int, data.stock)
            .input('Unit', sql.NVarChar(50), data.unit)
            .input('ColorIdx', sql.Int, data.colorIdx)
            .input('Icon', sql.NVarChar(50), data.icon)
            .execute('dbo.sp_UpsertProduct');
        return result.recordset[0];
    }

    async softDelete(id: string) {
        const pool = await getDbPool();
        await pool.request().input('Id', sql.NVarChar(50), id).execute('dbo.sp_DeleteProduct');
    }
}
