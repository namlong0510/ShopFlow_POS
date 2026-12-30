import sql, { ConnectionPool, config as SqlConfig } from 'mssql';
import dotenv from 'dotenv';

dotenv.config();

const dbConfig: SqlConfig = {
    server: process.env.DB_SERVER || 'localhost',
    port: process.env.DB_PORT ? parseInt(process.env.DB_PORT, 10) : 1433,
    database: process.env.DB_DATABASE || 'ShopFlowPOS',
    user: process.env.DB_USER || 'sa',
    password: process.env.DB_PASSWORD || '',
    options: {
        encrypt: process.env.DB_ENCRYPT === 'true',
        trustServerCertificate: process.env.DB_TRUST_SERVER_CERTIFICATE !== 'false'
    },
    pool: {
        max: 10,
        min: 0,
        idleTimeoutMillis: 30000
    }
};

let poolPromise: Promise<ConnectionPool> | null = null;

export function getDbPool(): Promise<ConnectionPool> {
    if (!poolPromise) {
        poolPromise = sql.connect(dbConfig).catch((err) => {
            poolPromise = null;
            throw err;
        });
    }
    return poolPromise;
}

export { sql };
