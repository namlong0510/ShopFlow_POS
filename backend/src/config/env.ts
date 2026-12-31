import dotenv from 'dotenv';

// Load .env BEFORE any other module reads process.env
dotenv.config();

const rawSecret = process.env.JWT_SECRET?.trim();
const isProd = process.env.NODE_ENV === 'production';

if (isProd && (!rawSecret || rawSecret.length < 32 || rawSecret === 'shopflow-dev-secret-change-me')) {
    throw new Error('CRITICAL: JWT_SECRET must be set to a strong secret (>= 32 chars) in production.');
}

export const ENV = {
    NODE_ENV: process.env.NODE_ENV || 'development',
    IS_PROD: isProd,
    PORT: parseInt(process.env.PORT || '8080', 10),
    JWT_SECRET: rawSecret || 'shopflow-dev-secret-change-me',
    JWT_TTL_SECONDS: parseInt(process.env.JWT_TTL_SECONDS || String(60 * 60 * 12), 10),
    RBAC_CACHE_TTL_MS: parseInt(process.env.RBAC_CACHE_TTL_MS || '15000', 10),
    SEED_DEMO_USERS: process.env.SEED_DEMO_USERS === 'true' || !isProd
};
