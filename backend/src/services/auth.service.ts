import { getDbPool, sql } from '../config/database';
import { ENV } from '../config/env';
import { AppError } from '../utils/app-error';
import { AuthUser, hashPassword, signToken, verifyPassword } from '../utils/auth.utils';
import { rbacCache } from './rbac-cache.service';

export class AuthService {
    async login(username: string, password: string) {
        if (!username || !password) {
            throw new AppError(400, 'Vui lòng nhập đầy đủ tên đăng nhập và mật khẩu');
        }
        const pool = await getDbPool();
        let row: any = null;
        try {
            const result = await pool.request()
                .input('Username', sql.NVarChar(80), username.trim())
                .query(`
                    SELECT id, username, password_hash AS passwordHash, full_name AS fullName,
                           role_code AS role, customer_id AS customerId, is_active AS isActive,
                           token_version AS tokenVersion
                    FROM dbo.Users
                    WHERE username = @Username
                `);
            row = result.recordset[0];
        } catch {
            const result = await pool.request()
                .input('Username', sql.NVarChar(80), username.trim())
                .query(`
                    SELECT id, username, password_hash AS passwordHash, full_name AS fullName,
                           role_code AS role, customer_id AS customerId, is_active AS isActive
                    FROM dbo.Users
                    WHERE username = @Username
                `);
            row = result.recordset[0];
            if (row) row.tokenVersion = 1;
        }

        if (!row || !row.isActive || !verifyPassword(password, row.passwordHash)) {
            throw new AppError(401, 'Sai tên đăng nhập hoặc mật khẩu');
        }

        const user: AuthUser = {
            id: row.id,
            username: row.username,
            fullName: row.fullName,
            role: row.role,
            customerId: row.customerId || null,
            tokenVersion: Number(row.tokenVersion ?? 1)
        };
        rbacCache.invalidateUser(user.id);
        const permissions = await rbacCache.getUserPermissions(user.id);
        return { token: signToken(user), user, permissions };
    }

    async getMe(userId: string) {
        const live = await rbacCache.getLiveUser(userId);
        if (!live || !live.isActive) {
            throw new AppError(401, 'Tài khoản không tồn tại hoặc đã bị khóa');
        }
        const permissions = await rbacCache.getUserPermissions(userId);
        return {
            user: {
                id: live.id,
                username: live.username,
                fullName: live.fullName,
                role: live.role,
                customerId: live.customerId
            },
            permissions
        };
    }

    async registerCustomer(payload: {
        username: string;
        password: string;
        fullName: string;
        phone: string;
        address?: string;
    }) {
        const { username, password, fullName, phone, address = '' } = payload;
        if (!username || !password || !fullName || !phone) {
            throw new AppError(400, 'Thiếu username, mật khẩu, họ tên hoặc số điện thoại');
        }
        const pool = await getDbPool();
        const exists = await pool.request()
            .input('Username', sql.NVarChar(80), username.trim())
            .query('SELECT id FROM dbo.Users WHERE username = @Username');
        if (exists.recordset.length > 0) {
            throw new AppError(409, 'Tên đăng nhập đã tồn tại');
        }

        const customerId = 'c' + Date.now();
        const userId = 'u' + Date.now();

        await pool.request()
            .input('Id', sql.NVarChar(50), customerId)
            .input('Name', sql.NVarChar(150), fullName.trim())
            .input('Phone', sql.NVarChar(30), phone.trim())
            .input('Address', sql.NVarChar(255), address.trim())
            .execute('dbo.sp_UpsertCustomer');

        // Always force role_code = 'customer' server-side (ignore any client-supplied role)
        await pool.request()
            .input('Id', sql.NVarChar(50), userId)
            .input('Username', sql.NVarChar(80), username.trim())
            .input('PasswordHash', sql.NVarChar(255), hashPassword(password))
            .input('FullName', sql.NVarChar(150), fullName.trim())
            .input('RoleCode', sql.NVarChar(30), 'customer')
            .input('CustomerId', sql.NVarChar(50), customerId)
            .query(`
                INSERT INTO dbo.Users (id, username, password_hash, full_name, role_code, customer_id)
                VALUES (@Id, @Username, @PasswordHash, @FullName, @RoleCode, @CustomerId)
            `);

        const user: AuthUser = {
            id: userId,
            username: username.trim(),
            fullName: fullName.trim(),
            role: 'customer',
            customerId,
            tokenVersion: 1
        };
        const permissions = await rbacCache.getUserPermissions(user.id);
        return { token: signToken(user), user, permissions };
    }

    async ensureDefaultUsers() {
        if (!ENV.SEED_DEMO_USERS) {
            console.log('Bỏ qua tạo tài khoản demo mặc định (SEED_DEMO_USERS=false / production mode).');
            return;
        }
        try {
            const pool = await getDbPool();
            const tbl = await pool.request().query("SELECT OBJECT_ID(N'dbo.Users', N'U') AS id");
            if (!tbl.recordset[0]?.id) {
                console.warn('Chưa có bảng dbo.Users — hãy chạy database/01_schema.sql');
                return;
            }
            const defaults = [
                { id: 'u_admin', username: 'admin', password: process.env.DEFAULT_ADMIN_PASS || 'admin123', fullName: 'Quản trị viên', role: 'admin', customerId: null },
                { id: 'u_manager', username: 'quanly', password: process.env.DEFAULT_MANAGER_PASS || 'quanly123', fullName: 'Quản lý cửa hàng', role: 'manager', customerId: null },
                { id: 'u_staff', username: 'staff', password: process.env.DEFAULT_STAFF_PASS || 'staff123', fullName: 'Nhân viên thu ngân', role: 'staff', customerId: null },
                { id: 'u_cust1', username: 'khach1', password: process.env.DEFAULT_CUSTOMER_PASS || 'khach123', fullName: 'Nguyễn Minh Anh', role: 'customer', customerId: 'c1' }
            ];
            for (const u of defaults) {
                const ex = await pool.request()
                    .input('Username', sql.NVarChar(80), u.username)
                    .query('SELECT id FROM dbo.Users WHERE username = @Username');
                if (ex.recordset.length === 0) {
                    await pool.request()
                        .input('Id', sql.NVarChar(50), u.id)
                        .input('Username', sql.NVarChar(80), u.username)
                        .input('PasswordHash', sql.NVarChar(255), hashPassword(u.password))
                        .input('FullName', sql.NVarChar(150), u.fullName)
                        .input('RoleCode', sql.NVarChar(30), u.role)
                        .input('CustomerId', sql.NVarChar(50), u.customerId)
                        .query(`
                            INSERT INTO dbo.Users (id, username, password_hash, full_name, role_code, customer_id)
                            VALUES (@Id, @Username, @PasswordHash, @FullName, @RoleCode, @CustomerId)
                        `);
                }
            }
            console.log('Đã kiểm tra tài khoản demo mặc định (chỉ dev): admin / quanly / staff / khach1');
        } catch (err: any) {
            console.warn('Chưa tạo được tài khoản mặc định:', err.message);
        }
    }
}
