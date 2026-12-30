import { getDbPool, sql } from '../config/database';

export class CategoryRepository {
    async findAll() {
        const pool = await getDbPool();
        const result = await pool.request().query(
            'SELECT category_id AS id, name, description, created_at AS createdAt FROM dbo.Categories ORDER BY name ASC'
        );
        return result.recordset;
    }

    async create(name: string, description = '') {
        const pool = await getDbPool();
        const result = await pool.request()
            .input('Name', sql.NVarChar(100), name)
            .input('Description', sql.NVarChar(255), description)
            .query(`
                INSERT INTO dbo.Categories (name, description)
                OUTPUT INSERTED.category_id AS id, INSERTED.name, INSERTED.description
                VALUES (@Name, @Description)
            `);
        return result.recordset[0];
    }
}
