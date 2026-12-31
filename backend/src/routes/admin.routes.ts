import { Router, Request, Response } from 'express';
import { getDbPool, sql } from '../config/database';
import { requirePermission } from '../middlewares/permission.middleware';
import { asyncHandler } from '../utils/async-handler';
import { hashPassword, UserRole } from '../utils/auth.utils';
import { AppError } from '../utils/app-error';
import { rbacCache } from '../services/rbac-cache.service';
import { logAudit } from '../services/audit.service';

const router = Router();
const VALID_ROLES: UserRole[] = ['admin', 'manager', 'staff', 'customer'];

function getIp(req: Request): string | null {
    const fwd = req.headers['x-forwarded-for'];
    if (typeof fwd === 'string') return fwd.split(',')[0].trim();
    return req.socket?.remoteAddress || null;
}

// 1. Server status & DB stats (Admin only)
router.get(
    '/server-status',
    requirePermission('settings:manage'),
    asyncHandler(async (_req: Request, res: Response) => {
        const pool = await getDbPool();
        const stats = await pool.request().query(`
            SELECT
                @@VERSION AS sqlVersion,
                (SELECT COUNT(*) FROM dbo.Products WHERE is_active = 1) AS activeProducts,
                (SELECT COUNT(*) FROM dbo.Customers) AS totalCustomers,
                (SELECT COUNT(*) FROM dbo.Orders) AS totalOrders,
                (SELECT COUNT(*) FROM dbo.Users) AS totalUsers
        `);
        res.json({
            success: true,
            data: {
                uptimeSeconds: Math.floor(process.uptime()),
                memoryMB: Math.round(process.memoryUsage().rss / 1024 / 1024),
                nodeVersion: process.version,
                database: stats.recordset[0]
            }
        });
    })
);

// 2. List users (Admin: all accounts; Manager: staff accounts only)
router.get(
    '/users',
    requirePermission('users:read'),
    asyncHandler(async (req: Request, res: Response) => {
        const isAdmin = req.user!.role === 'admin';
        const pool = await getDbPool();
        const r = await pool.request()
            .input('All', sql.Bit, isAdmin ? 1 : 0)
            .query(`
                SELECT id, username, full_name AS fullName, role_code AS role,
                       is_active AS isActive, customer_id AS customerId, created_at AS createdAt
                FROM dbo.Users
                WHERE @All = 1 OR role_code = 'staff'
                ORDER BY created_at DESC
            `);
        res.json({ success: true, data: r.recordset });
    })
);

// 3. Create user (Admin: any valid role; Manager: strictly 'staff' only)
router.post(
    '/users',
    requirePermission('users:create'),
    asyncHandler(async (req: Request, res: Response) => {
        const username = String(req.body?.username || '').trim();
        const password = String(req.body?.password || '');
        const fullName = String(req.body?.fullName || '').trim();
        const requestedRole = String(req.body?.role || 'staff').trim() as UserRole;

        if (!username || !password || !fullName) {
            throw new AppError(400, 'Thiếu thông tin tài khoản (username, password, fullName)');
        }
        if (password.length < 6) {
            throw new AppError(400, 'Mật khẩu phải có ít nhất 6 ký tự');
        }
        if (!VALID_ROLES.includes(requestedRole)) {
            throw new AppError(400, 'Vai trò không hợp lệ');
        }

        const isAdmin = req.user!.role === 'admin';
        if (!isAdmin && requestedRole !== 'staff') {
            throw new AppError(403, 'Chỉ Admin mới được phép tạo tài khoản với vai trò khác staff');
        }

        const pool = await getDbPool();
        const dup = await pool.request()
            .input('U', sql.NVarChar(80), username)
            .query('SELECT id FROM dbo.Users WHERE username = @U');
        if (dup.recordset.length > 0) {
            throw new AppError(409, 'Tên đăng nhập đã tồn tại');
        }

        const newId = 'u' + Date.now();
        await pool.request()
            .input('Id', sql.NVarChar(50), newId)
            .input('U', sql.NVarChar(80), username)
            .input('P', sql.NVarChar(255), hashPassword(password))
            .input('N', sql.NVarChar(150), fullName)
            .input('R', sql.NVarChar(30), requestedRole)
            .query(`
                INSERT INTO dbo.Users (id, username, password_hash, full_name, role_code)
                VALUES (@Id, @U, @P, @N, @R)
            `);

        await logAudit({
            actor: req.user!,
            action: 'users:create',
            actionType: 'INSERT',
            resourceType: 'Users',
            resourceId: newId,
            newValue: { id: newId, username, fullName, role: requestedRole, isActive: true },
            note: 'Tạo tài khoản người dùng mới',
            ipAddress: getIp(req)
        });

        res.status(201).json({
            success: true,
            data: { id: newId, username, fullName, role: requestedRole, isActive: true }
        });
    })
);

// 4. Update user profile fields (explicit allowlist - blocks role/isActive mass assignment)
router.patch(
    '/users/:id',
    requirePermission('users:update'),
    asyncHandler(async (req: Request, res: Response) => {
        const targetId = req.params.id;
        const fullName = req.body?.fullName !== undefined ? String(req.body.fullName).trim() : undefined;
        if (!fullName) {
            throw new AppError(400, 'Cần cung cấp họ tên hợp lệ (fullName)');
        }
        // Explicitly reject attempts to sneak role/permission changes through profile update
        if (req.body?.role !== undefined || req.body?.role_code !== undefined || req.body?.permissions !== undefined) {
            throw new AppError(403, 'Không thể thay đổi vai trò hoặc quyền qua endpoint cập nhật hồ sơ');
        }

        const isAdmin = req.user!.role === 'admin';
        const pool = await getDbPool();
        const beforeRes = await pool.request()
            .input('Id', sql.NVarChar(50), targetId)
            .query('SELECT id, username, full_name AS fullName, role_code AS role, is_active AS isActive FROM dbo.Users WHERE id = @Id');
        const before = beforeRes.recordset[0];
        if (!before) throw new AppError(404, 'Không tìm thấy tài khoản');
        if (!isAdmin && before.role !== 'staff') {
            throw new AppError(403, 'Quản lý chỉ được phép cập nhật tài khoản nhân viên');
        }

        await pool.request()
            .input('Id', sql.NVarChar(50), targetId)
            .input('FullName', sql.NVarChar(150), fullName)
            .query('UPDATE dbo.Users SET full_name = @FullName, updated_at = SYSUTCDATETIME() WHERE id = @Id');

        rbacCache.invalidateUser(targetId);

        await logAudit({
            actor: req.user!,
            action: 'users:update',
            actionType: 'UPDATE',
            resourceType: 'Users',
            resourceId: targetId,
            oldValue: { fullName: before.fullName },
            newValue: { fullName },
            note: 'Cập nhật thông tin tài khoản',
            ipAddress: getIp(req)
        });

        res.json({ success: true, data: { ...before, fullName } });
    })
);

// 5. Activate / Deactivate user (with last-active-Admin protection + JWT revocation)
router.patch(
    '/users/:id/status',
    requirePermission('users:deactivate'),
    asyncHandler(async (req: Request, res: Response) => {
        const targetId = req.params.id;
        if (typeof req.body?.isActive !== 'boolean') {
            throw new AppError(400, 'Trường isActive (boolean) là bắt buộc');
        }
        const nextActive = req.body.isActive;
        const isAdmin = req.user!.role === 'admin';

        const pool = await getDbPool();
        const tx = new sql.Transaction(pool);
        await tx.begin();
        try {
            const targetRes = await new sql.Request(tx)
                .input('Id', sql.NVarChar(50), targetId)
                .query('SELECT id, username, role_code AS role, is_active AS isActive FROM dbo.Users WITH (UPDLOCK, HOLDLOCK) WHERE id = @Id');
            const target = targetRes.recordset[0];
            if (!target) throw new AppError(404, 'Không tìm thấy tài khoản');

            if (!isAdmin && target.role !== 'staff') {
                throw new AppError(403, 'Quản lý chỉ được phép khóa/mở tài khoản nhân viên');
            }
            if (!nextActive && target.role === 'admin' && target.isActive) {
                const countRes = await new sql.Request(tx).query(
                    "SELECT COUNT(*) AS cnt FROM dbo.Users WITH (UPDLOCK, HOLDLOCK) WHERE role_code = 'admin' AND is_active = 1"
                );
                if (Number(countRes.recordset[0]?.cnt) <= 1) {
                    throw new AppError(409, 'Không thể khóa tài khoản Admin hoạt động cuối cùng của hệ thống');
                }
            }

            await new sql.Request(tx)
                .input('Id', sql.NVarChar(50), targetId)
                .input('Active', sql.Bit, nextActive ? 1 : 0)
                .query(`
                    UPDATE dbo.Users
                    SET is_active = @Active,
                        token_version = token_version + 1,
                        updated_at = SYSUTCDATETIME()
                    WHERE id = @Id
                `);

            await tx.commit();
            rbacCache.invalidateUser(targetId);

            await logAudit({
                actor: req.user!,
                action: nextActive ? 'users:activate' : 'users:deactivate',
                actionType: 'UPDATE',
                resourceType: 'Users',
                resourceId: targetId,
                oldValue: { isActive: Boolean(target.isActive) },
                newValue: { isActive: nextActive },
                note: nextActive ? 'Mở khóa tài khoản' : 'Khóa tài khoản và thu hồi JWT cũ',
                ipAddress: getIp(req)
            });

            res.json({ success: true, data: { id: targetId, isActive: nextActive } });
        } catch (err) {
            await tx.rollback();
            throw err;
        }
    })
);

// 6. Assign role (Admin ONLY via users:assign_role, with last-active-Admin protection + JWT revocation)
router.patch(
    '/users/:id/role',
    requirePermission('users:assign_role'),
    asyncHandler(async (req: Request, res: Response) => {
        const targetId = req.params.id;
        const nextRole = String(req.body?.role || '') as UserRole;
        const nextActive = req.body?.isActive !== undefined ? Boolean(req.body.isActive) : undefined;

        if (!VALID_ROLES.includes(nextRole)) {
            throw new AppError(400, 'Vai trò không hợp lệ');
        }
        if (targetId === req.user!.id && nextRole !== 'admin') {
            throw new AppError(403, 'Không thể tự hạ quyền Admin của chính mình');
        }

        const pool = await getDbPool();
        const tx = new sql.Transaction(pool);
        await tx.begin();
        try {
            const targetRes = await new sql.Request(tx)
                .input('Id', sql.NVarChar(50), targetId)
                .query('SELECT id, username, role_code AS role, is_active AS isActive FROM dbo.Users WITH (UPDLOCK, HOLDLOCK) WHERE id = @Id');
            const target = targetRes.recordset[0];
            if (!target) throw new AppError(404, 'Không tìm thấy tài khoản');

            const finalActive = nextActive !== undefined ? nextActive : Boolean(target.isActive);
            const losingAdmin = target.role === 'admin' && Boolean(target.isActive) && (nextRole !== 'admin' || !finalActive);

            if (losingAdmin) {
                const countRes = await new sql.Request(tx).query(
                    "SELECT COUNT(*) AS cnt FROM dbo.Users WITH (UPDLOCK, HOLDLOCK) WHERE role_code = 'admin' AND is_active = 1"
                );
                if (Number(countRes.recordset[0]?.cnt) <= 1) {
                    throw new AppError(409, 'Không thể hạ quyền hoặc khóa Admin hoạt động cuối cùng');
                }
            }

            await new sql.Request(tx)
                .input('Id', sql.NVarChar(50), targetId)
                .input('Role', sql.NVarChar(30), nextRole)
                .input('Active', sql.Bit, finalActive ? 1 : 0)
                .query(`
                    UPDATE dbo.Users
                    SET role_code = @Role,
                        is_active = @Active,
                        token_version = token_version + 1,
                        updated_at = SYSUTCDATETIME()
                    WHERE id = @Id
                `);

            await tx.commit();
            rbacCache.invalidateUser(targetId);

            await logAudit({
                actor: req.user!,
                action: 'users:assign_role',
                actionType: 'ROLE_CHANGE',
                resourceType: 'Users',
                resourceId: targetId,
                oldValue: { role: target.role, isActive: Boolean(target.isActive) },
                newValue: { role: nextRole, isActive: finalActive },
                note: 'Thay đổi vai trò và thu hồi JWT cũ',
                ipAddress: getIp(req)
            });

            res.json({ success: true, data: { id: targetId, role: nextRole, isActive: finalActive } });
        } catch (err) {
            await tx.rollback();
            throw err;
        }
    })
);

// 7. Roles & Permissions management (Admin only)
router.get(
    '/roles',
    requirePermission('roles:manage'),
    asyncHandler(async (_req: Request, res: Response) => {
        const pool = await getDbPool();
        const rolesRes = await pool.request().query('SELECT role_code AS roleCode, role_name AS roleName, description FROM dbo.Roles ORDER BY role_code');
        const permsRes = await pool.request().query('SELECT permission_code AS code, resource, action, description FROM dbo.Permissions WHERE is_active = 1 ORDER BY permission_code');
        const mapRes = await pool.request().query(`
            SELECT rp.role_code AS roleCode, rp.permission_code AS permissionCode
            FROM dbo.RolePermissions rp
            INNER JOIN dbo.Permissions p ON rp.permission_code = p.permission_code
            WHERE p.is_active = 1
        `);

        const grouped: Record<string, string[]> = {};
        for (const row of mapRes.recordset) {
            if (!grouped[row.roleCode]) grouped[row.roleCode] = [];
            grouped[row.roleCode].push(row.permissionCode);
        }

        res.json({
            success: true,
            data: {
                roles: rolesRes.recordset.map((r: any) => ({
                    ...r,
                    permissions: (grouped[r.roleCode] || []).sort()
                })),
                permissions: permsRes.recordset
            }
        });
    })
);

router.put(
    '/roles/:roleCode/permissions',
    requirePermission('roles:manage'),
    asyncHandler(async (req: Request, res: Response) => {
        const roleCode = String(req.params.roleCode || '').trim() as UserRole;
        if (!VALID_ROLES.includes(roleCode)) {
            throw new AppError(400, 'Vai trò không hợp lệ');
        }
        const incoming: string[] | null = Array.isArray(req.body?.permissions)
            ? Array.from(new Set<string>(req.body.permissions.map((p: unknown) => String(p).trim()).filter(Boolean)))
            : null;
        if (!incoming) {
            throw new AppError(400, 'Danh sách permissions (mảng chuỗi) là bắt buộc');
        }
        if (roleCode === 'admin' && !incoming.includes('roles:manage')) {
            throw new AppError(409, 'Không thể gỡ quyền roles:manage khỏi vai trò admin');
        }

        const pool = await getDbPool();
        const tx = new sql.Transaction(pool);
        await tx.begin();
        try {
            const oldRes = await new sql.Request(tx)
                .input('RoleCode', sql.NVarChar(30), roleCode)
                .query('SELECT permission_code AS code FROM dbo.RolePermissions WHERE role_code = @RoleCode');
            const oldPerms = oldRes.recordset.map((r: any) => r.code).sort();

            const validRes = await new sql.Request(tx).query('SELECT permission_code AS code FROM dbo.Permissions WHERE is_active = 1');
            const validSet = new Set<string>(validRes.recordset.map((r: any) => r.code));
            const invalid = incoming.filter((c) => !validSet.has(c));
            if (invalid.length > 0) {
                throw new AppError(400, `Quyền không hợp lệ hoặc đã ngừng dùng: ${invalid.join(', ')}`);
            }

            await new sql.Request(tx)
                .input('RoleCode', sql.NVarChar(30), roleCode)
                .query('DELETE FROM dbo.RolePermissions WHERE role_code = @RoleCode');

            for (const code of incoming) {
                await new sql.Request(tx)
                    .input('RoleCode', sql.NVarChar(30), roleCode)
                    .input('Code', sql.NVarChar(80), code)
                    .input('By', sql.NVarChar(50), req.user!.id)
                    .query(`
                        INSERT INTO dbo.RolePermissions (role_code, permission_code, granted_by)
                        VALUES (@RoleCode, @Code, @By)
                    `);
            }

            await tx.commit();
            rbacCache.invalidateRole(roleCode);

            await logAudit({
                actor: req.user!,
                action: 'roles:manage',
                actionType: 'PERMISSION_CHANGE',
                resourceType: 'RolePermissions',
                resourceId: roleCode,
                oldValue: oldPerms,
                newValue: incoming.sort(),
                note: `Cập nhật quyền cho vai trò ${roleCode}`,
                ipAddress: getIp(req)
            });

            res.json({ success: true, data: { roleCode, permissions: incoming.sort() } });
        } catch (err) {
            await tx.rollback();
            throw err;
        }
    })
);

// 8. Audit logs reader (Admin only)
router.get(
    '/audit-logs',
    requirePermission('audit:read'),
    asyncHandler(async (req: Request, res: Response) => {
        const limit = Math.min(Math.max(parseInt(String(req.query.limit || '100'), 10) || 100, 1), 500);
        const resourceType = String(req.query.resourceType || '').trim();
        const actor = String(req.query.actor || '').trim();

        const pool = await getDbPool();
        const r = await pool.request()
            .input('Limit', sql.Int, limit)
            .input('ResourceType', sql.NVarChar(80), resourceType)
            .input('Actor', sql.NVarChar(80), actor)
            .query(`
                SELECT TOP (@Limit)
                    log_id AS id,
                    actor_user_id AS actorUserId,
                    actor_user AS actorUser,
                    actor_role AS actorRole,
                    COALESCE(action, action_type) AS action,
                    COALESCE(resource_type, target_table) AS resourceType,
                    COALESCE(resource_id, target_id) AS resourceId,
                    old_value AS oldValue,
                    new_value AS newValue,
                    note,
                    ip_address AS ipAddress,
                    created_at AS createdAt
                FROM dbo.AuditLogs
                WHERE (@ResourceType = N'' OR COALESCE(resource_type, target_table) = @ResourceType)
                  AND (@Actor = N'' OR actor_user LIKE N'%' + @Actor + N'%')
                ORDER BY created_at DESC
            `);
        res.json({ success: true, data: r.recordset });
    })
);

// 9. Update store settings (Admin only)
router.put(
    '/settings',
    requirePermission('settings:manage'),
    asyncHandler(async (req: Request, res: Response) => {
        const storeName = String(req.body?.storeName || '').trim();
        const address = String(req.body?.address || '').trim();
        const phone = String(req.body?.phone || '').trim();
        const defaultVat = Number(req.body?.defaultVat ?? 8);
        const receiptFooter = String(req.body?.receiptFooter || '').trim();

        if (!storeName) throw new AppError(400, 'Tên cửa hàng là bắt buộc');
        if (Number.isNaN(defaultVat) || defaultVat < 0 || defaultVat > 100) {
            throw new AppError(400, 'Thuế VAT mặc định không hợp lệ (0-100)');
        }

        const pool = await getDbPool();
        const oldRes = await pool.request().query('SELECT store_name AS storeName, address, phone, default_vat AS defaultVat, receipt_footer AS receiptFooter FROM dbo.StoreSettings WHERE setting_id = 1');
        const before = oldRes.recordset[0] || null;

        await pool.request()
            .input('StoreName', sql.NVarChar(200), storeName)
            .input('Address', sql.NVarChar(255), address)
            .input('Phone', sql.NVarChar(30), phone)
            .input('DefaultVat', sql.Decimal(5, 2), defaultVat)
            .input('Footer', sql.NVarChar(255), receiptFooter)
            .query(`
                MERGE dbo.StoreSettings AS t
                USING (SELECT 1 AS setting_id) AS s ON t.setting_id = s.setting_id
                WHEN MATCHED THEN
                    UPDATE SET store_name = @StoreName, address = @Address, phone = @Phone,
                               default_vat = @DefaultVat, receipt_footer = @Footer, updated_at = SYSUTCDATETIME()
                WHEN NOT MATCHED THEN
                    INSERT (setting_id, store_name, address, phone, default_vat, receipt_footer)
                    VALUES (1, @StoreName, @Address, @Phone, @DefaultVat, @Footer);
            `);

        const after = { storeName, address, phone, defaultVat, receiptFooter };
        await logAudit({
            actor: req.user!,
            action: 'settings:manage',
            actionType: 'UPDATE',
            resourceType: 'StoreSettings',
            resourceId: '1',
            oldValue: before,
            newValue: after,
            note: 'Cập nhật cấu hình cửa hàng',
            ipAddress: getIp(req)
        });

        res.json({ success: true, data: after });
    })
);

// 10. Bulk import products (Admin only)
router.post(
    '/products/bulk-import',
    requirePermission('settings:manage'),
    asyncHandler(async (req: Request, res: Response) => {
        const items = Array.isArray(req.body?.items) ? req.body.items : [];
        if (items.length === 0) throw new AppError(400, 'Danh sách nạp dữ liệu (items) rỗng');

        const pool = await getDbPool();
        const inserted: string[] = [];
        for (const it of items) {
            const id = it.id || 'p' + Date.now() + Math.floor(Math.random() * 1000);
            await pool.request()
                .input('Id', sql.NVarChar(50), id)
                .input('Sku', sql.NVarChar(50), String(it.sku || id).toUpperCase())
                .input('Name', sql.NVarChar(200), String(it.name || 'Sản phẩm mới'))
                .input('CategoryName', sql.NVarChar(100), String(it.category || 'Khác'))
                .input('Cost', sql.Decimal(18, 2), Number(it.cost) || 0)
                .input('Price', sql.Decimal(18, 2), Number(it.price) || 0)
                .input('Stock', sql.Int, parseInt(String(it.stock ?? 0), 10) || 0)
                .input('Unit', sql.NVarChar(50), String(it.unit || 'Cái'))
                .input('ColorIdx', sql.Int, parseInt(String(it.colorIdx ?? 0), 10) || 0)
                .input('Icon', sql.NVarChar(50), String(it.icon || 'package'))
                .execute('dbo.sp_UpsertProduct');
            inserted.push(id);
        }

        await logAudit({
            actor: req.user!,
            action: 'products:bulk_import',
            actionType: 'IMPORT',
            resourceType: 'Products',
            newValue: { importedCount: inserted.length },
            note: `Nạp nhanh ${inserted.length} sản phẩm`,
            ipAddress: getIp(req)
        });

        res.status(201).json({ success: true, data: { importedCount: inserted.length, ids: inserted } });
    })
);

export default router;
router.patch(
    '/users/:id/password',
    requirePermission('users:update'),
    asyncHandler(async (req: Request, res: Response) => {
        const targetId = req.params.id;
        const newPassword = String(req.body?.newPassword || '');
        if (newPassword.length < 6) {
            throw new AppError(400, 'Mật khẩu mới phải có ít nhất 6 ký tự');
        }

        const isAdmin = req.user!.role === 'admin';
        const pool = await getDbPool();
        const targetRes = await pool.request()
            .input('Id', sql.NVarChar(50), targetId)
            .query('SELECT id, username, role_code AS role FROM dbo.Users WHERE id = @Id');
        const target = targetRes.recordset[0];
        if (!target) throw new AppError(404, 'Không tìm thấy tài khoản');

        if (!isAdmin && target.role !== 'staff') {
            throw new AppError(403, 'Quản lý chỉ được đặt lại mật khẩu cho tài khoản nhân viên');
        }

        await pool.request()
            .input('Id', sql.NVarChar(50), targetId)
            .input('Hash', sql.NVarChar(255), hashPassword(newPassword))
            .query(`
                UPDATE dbo.Users
                SET password_hash = @Hash,
                    token_version = token_version + 1,
                    updated_at = SYSUTCDATETIME()
                WHERE id = @Id
            `);

        rbacCache.invalidateUser(targetId);

        await logAudit({
            actor: req.user!,
            action: 'users:reset_password',
            actionType: 'UPDATE',
            resourceType: 'Users',
            resourceId: targetId,
            note: 'Đặt lại mật khẩu và thu hồi JWT cũ',
            ipAddress: getIp(req)
        });

        res.json({ success: true, data: { id: targetId } });
    })
);