import './config/env'; // Must be first so .env is loaded before any module reads process.env
import express from 'express';
import cors from 'cors';

import { ENV } from './config/env';
import { getDbPool } from './config/database';
import { attachUser } from './middlewares/auth.middleware';
import { notFoundHandler, errorHandler } from './middlewares/error.middleware';
import { AuthService } from './services/auth.service';

import authRoutes from './routes/auth.routes';
import productRoutes from './routes/product.routes';
import categoryRoutes from './routes/category.routes';
import customerRoutes from './routes/customer.routes';
import orderRoutes from './routes/order.routes';
import inventoryRoutes from './routes/inventory.routes';
import paymentRoutes from './routes/payment.routes';
import adminRoutes from './routes/admin.routes';
import shopRoutes from './routes/shop.routes';
import reportsRoutes from './routes/reports.routes';

const app = express();
app.use(cors());
app.use(express.json());
app.use(attachUser);

// Health check
app.get('/api/health', async (_req, res) => {
    try {
        const pool = await getDbPool();
        await pool.request().query('SELECT 1 AS ok');
        res.json({ status: 'ok', database: 'SQL Server connected', layer: 'Route -> Controller -> Service -> Repository' });
    } catch (err: any) {
        res.status(500).json({ status: 'error', message: err.message });
    }
});

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/products', productRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/customers', customerRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/inventory', inventoryRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/shop', shopRoutes);
app.use('/api/reports', reportsRoutes);

// Error handlers
app.use(notFoundHandler);
app.use(errorHandler);

app.listen(ENV.PORT, async () => {
    console.log(`ShopFlow POS TypeScript Backend đang chạy tại http://localhost:${ENV.PORT}`);
    await new AuthService().ensureDefaultUsers();
});
