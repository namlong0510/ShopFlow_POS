import { getDbPool, sql } from '../config/database';

export class InventoryRepository {
    async findLowStock(threshold = 5) {
        const pool = await getDbPool();
        const result = await pool.request()
            .input('Threshold', sql.Int, threshold)
            .query(`
                SELECT id, sku, name, category_name AS category, stock, unit, price
                FROM dbo.Products
                WHERE is_active = 1 AND stock <= @Threshold
                ORDER BY stock ASC, name ASC
            `);
        return result.recordset;
    }

    async adjustStock(productId: string, delta: number) {
        const pool = await getDbPool();
        const result = await pool.request()
            .input('Id', sql.NVarChar(50), productId)
            .input('Delta', sql.Int, delta)
            .execute('dbo.sp_UpdateProductStock');
        return result.recordset[0] || null;
    }
}
