import { getDbPool, sql } from '../config/database';
import { AppError } from '../utils/app-error';
import { AuthUser, hashPassword, signToken, verifyPassword } from '../utils/auth.utils';

export class AuthService {
    async login(username: string, password: string) {
        if (!username || !password) {
            throw new AppError(400, 'Vui lòng nhập đầy đủ tên đăng nhập và mật khẩu');
        }
        const pool = await getDbPool();
        const result = await pool.request()
            .input('Username', sql.NVarChar(80), username.trim())
            .query(`
                SELECT id, username, password_hash AS passwordHash, full_name AS fullName,
                       role_code AS role, customer_id AS customerId, is_active AS isActive
                FROM dbo.Users
                WHERE username = @Username
            `);

        const row = result.recordset[0];
        if (!row || !row.isActive || !verifyPassword(password, row.passwordHash)) {
            throw new AppError(401, 'Sai tên đăng nhập hoặc mật khẩu');
        }

        const user: AuthUser = {
            id: row.id,
            username: row.username,
            fullName: row.fullName,
            role: row.role,
            customerId: row.customerId || null
        };
        return { token: signToken(user), user };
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
            customerId
        };
        return { token: signToken(user), user };
    }

    async ensureDefaultUsers() {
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
            console.log('Đã kiểm tra tài khoản mặc định: admin / quanly / staff / khach1');
        } catch (err: any) {
            console.warn('Chưa tạo được tài khoản mặc định:', err.message);
        }
    }
}