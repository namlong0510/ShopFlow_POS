-- ============================================================================
-- SHOPFLOW POS - PHASE 3 RBAC REDESIGN MIGRATION (ADDITIVE & IDEMPOTENT)
-- Single source of truth: Users -> Roles -> RolePermissions -> Permissions
-- Safe to re-run. Does NOT drop existing columns or delete business data.
-- ============================================================================
USE ShopFlowPOS;
GO

-- 1. Roles: mark system roles (keep legacy permissions CSV column deprecated, do not drop yet)
IF COL_LENGTH(N'dbo.Roles', N'is_system') IS NULL
BEGIN
    ALTER TABLE dbo.Roles ADD is_system BIT NOT NULL CONSTRAINT DF_Roles_IsSystem DEFAULT (1);
END
GO

-- Ensure all 4 roles exist
MERGE INTO dbo.Roles AS t
USING (VALUES
    (N'admin',    N'Quản trị hệ thống', N'', N'Toàn quyền quản trị hệ thống, tài khoản, phân quyền & cấu hình'),
    (N'manager',  N'Quản lý',           N'', N'Quản lý sản phẩm, đơn hàng, kho, khách hàng, báo cáo & nhân viên'),
    (N'staff',    N'Nhân viên',         N'', N'Bán hàng, xem sản phẩm, xử lý đơn hàng & điều chỉnh kho cơ bản'),
    (N'customer', N'Khách hàng',        N'', N'Xem danh mục sản phẩm công khai, đặt mua & xem đơn của chính mình')
) AS s(role_code, role_name, permissions, description)
ON t.role_code = s.role_code
WHEN MATCHED THEN
    UPDATE SET role_name = s.role_name, description = s.description, is_system = 1
WHEN NOT MATCHED THEN
    INSERT (role_code, role_name, permissions, description, is_system)
    VALUES (s.role_code, s.role_name, s.permissions, s.description, 1);
GO

-- 2. Permissions: ensure table & metadata columns exist
IF OBJECT_ID(N'dbo.Permissions', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.Permissions (
        permission_code NVARCHAR(80) PRIMARY KEY,
        description     NVARCHAR(255) NOT NULL
    );
END
GO

IF COL_LENGTH(N'dbo.Permissions', N'resource') IS NULL
    ALTER TABLE dbo.Permissions ADD resource NVARCHAR(40) NULL;
IF COL_LENGTH(N'dbo.Permissions', N'action') IS NULL
    ALTER TABLE dbo.Permissions ADD action NVARCHAR(40) NULL;
IF COL_LENGTH(N'dbo.Permissions', N'is_active') IS NULL
    ALTER TABLE dbo.Permissions ADD is_active BIT NOT NULL CONSTRAINT DF_Permissions_IsActive DEFAULT (1);
GO

-- 3. RolePermissions: ensure table, audit columns & lookup index exist
IF OBJECT_ID(N'dbo.RolePermissions', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.RolePermissions (
        role_code       NVARCHAR(30) NOT NULL,
        permission_code NVARCHAR(80) NOT NULL,
        PRIMARY KEY (role_code, permission_code),
        CONSTRAINT FK_RolePerm_Roles FOREIGN KEY (role_code) REFERENCES dbo.Roles(role_code) ON DELETE CASCADE,
        CONSTRAINT FK_RolePerm_Permissions FOREIGN KEY (permission_code) REFERENCES dbo.Permissions(permission_code) ON DELETE CASCADE
    );
END
GO

IF COL_LENGTH(N'dbo.RolePermissions', N'granted_by') IS NULL
    ALTER TABLE dbo.RolePermissions ADD granted_by NVARCHAR(50) NULL;
IF COL_LENGTH(N'dbo.RolePermissions', N'granted_at') IS NULL
    ALTER TABLE dbo.RolePermissions ADD granted_at DATETIME2 NOT NULL CONSTRAINT DF_RolePerm_GrantedAt DEFAULT SYSUTCDATETIME();
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.indexes
    WHERE name = N'IX_RolePermissions_PermissionCode' AND object_id = OBJECT_ID(N'dbo.RolePermissions')
)
BEGIN
    CREATE INDEX IX_RolePermissions_PermissionCode ON dbo.RolePermissions(permission_code, role_code);
END
GO

-- 4. Users: add token_version for immediate JWT revocation & updated_at
IF COL_LENGTH(N'dbo.Users', N'token_version') IS NULL
    ALTER TABLE dbo.Users ADD token_version INT NOT NULL CONSTRAINT DF_Users_TokenVersion DEFAULT (1);
IF COL_LENGTH(N'dbo.Users', N'updated_at') IS NULL
    ALTER TABLE dbo.Users ADD updated_at DATETIME2 NOT NULL CONSTRAINT DF_Users_UpdatedAt DEFAULT SYSUTCDATETIME();
GO

-- 5. Orders: add created_by_user_id FK for reliable staff ownership scoping
IF COL_LENGTH(N'dbo.Orders', N'created_by_user_id') IS NULL
BEGIN
    ALTER TABLE dbo.Orders ADD created_by_user_id NVARCHAR(50) NULL;
END
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.foreign_keys
    WHERE name = N'FK_Orders_CreatedByUser' AND parent_object_id = OBJECT_ID(N'dbo.Orders')
)
BEGIN
    ALTER TABLE dbo.Orders
    ADD CONSTRAINT FK_Orders_CreatedByUser FOREIGN KEY (created_by_user_id)
        REFERENCES dbo.Users(id) ON DELETE SET NULL;
END
GO

-- Backfill created_by_user_id from created_by username where possible
UPDATE o
SET o.created_by_user_id = u.id
FROM dbo.Orders o
INNER JOIN dbo.Users u ON o.created_by = u.username
WHERE o.created_by_user_id IS NULL;
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.indexes
    WHERE name = N'IX_Orders_CreatedByUserId' AND object_id = OBJECT_ID(N'dbo.Orders')
)
BEGIN
    CREATE INDEX IX_Orders_CreatedByUserId ON dbo.Orders(created_by_user_id, order_date DESC);
END
GO

-- 6. AuditLogs: additive upgrade with structured columns
IF OBJECT_ID(N'dbo.AuditLogs', N'U') IS NOT NULL
BEGIN
    IF COL_LENGTH(N'dbo.AuditLogs', N'actor_user_id') IS NULL
        ALTER TABLE dbo.AuditLogs ADD actor_user_id NVARCHAR(50) NULL;
    IF COL_LENGTH(N'dbo.AuditLogs', N'action') IS NULL
        ALTER TABLE dbo.AuditLogs ADD action NVARCHAR(80) NULL;
    IF COL_LENGTH(N'dbo.AuditLogs', N'resource_type') IS NULL
        ALTER TABLE dbo.AuditLogs ADD resource_type NVARCHAR(80) NULL;
    IF COL_LENGTH(N'dbo.AuditLogs', N'resource_id') IS NULL
        ALTER TABLE dbo.AuditLogs ADD resource_id NVARCHAR(80) NULL;
    IF COL_LENGTH(N'dbo.AuditLogs', N'ip_address') IS NULL
        ALTER TABLE dbo.AuditLogs ADD ip_address NVARCHAR(64) NULL;
END
GO

IF OBJECT_ID(N'dbo.AuditLogs', N'U') IS NOT NULL
AND NOT EXISTS (
    SELECT 1 FROM sys.foreign_keys
    WHERE name = N'FK_AuditLogs_ActorUser' AND parent_object_id = OBJECT_ID(N'dbo.AuditLogs')
)
BEGIN
    ALTER TABLE dbo.AuditLogs
    ADD CONSTRAINT FK_AuditLogs_ActorUser FOREIGN KEY (actor_user_id)
        REFERENCES dbo.Users(id) ON DELETE SET NULL;
END
GO

-- 7. Seed standardized resource:action permissions & role assignments in a single transaction
BEGIN TRANSACTION;
BEGIN TRY
    -- Mark legacy permission codes inactive (preserve rows for FK / rollback safety)
    UPDATE dbo.Permissions SET is_active = 0
    WHERE permission_code IN (
        N'products:write', N'categories:write', N'customers:write',
        N'orders:write', N'orders:delete', N'payments:write',
        N'invoices:read', N'invoices:create', N'invoices:print',
        N'users:manage', N'server:admin', N'system:admin',
        N'settings:write', N'data:import', N'dashboard:read', N'stock:update'
    );

    MERGE INTO dbo.Permissions AS t
    USING (VALUES
        -- Products & Categories
        (N'products:read',      N'products',   N'read',        N'Xem thông tin sản phẩm'),
        (N'products:create',    N'products',   N'create',      N'Tạo sản phẩm mới'),
        (N'products:update',    N'products',   N'update',      N'Cập nhật thông tin sản phẩm'),
        (N'products:delete',    N'products',   N'delete',      N'Xóa mềm sản phẩm'),
        (N'categories:read',    N'categories', N'read',        N'Xem danh mục sản phẩm'),
        (N'categories:manage',  N'categories', N'manage',      N'Thêm / sửa / xóa danh mục'),
        -- Inventory
        (N'inventory:read',     N'inventory',  N'read',        N'Xem cảnh báo và lịch sử tồn kho'),
        (N'inventory:adjust',   N'inventory',  N'adjust',      N'Điều chỉnh số lượng tồn kho'),
        -- Customers
        (N'customers:read',     N'customers',  N'read',        N'Xem danh sách khách hàng'),
        (N'customers:create',   N'customers',  N'create',      N'Thêm khách hàng mới'),
        (N'customers:update',   N'customers',  N'update',      N'Cập nhật thông tin khách hàng'),
        (N'customers:delete',   N'customers',  N'delete',      N'Xóa khách hàng'),
        (N'customers:self',     N'customers',  N'self',        N'Khách hàng tự cập nhật hồ sơ'),
        -- Orders & Payments
        (N'orders:read',        N'orders',     N'read',        N'Xem đơn hàng (staff: đơn của mình)'),
        (N'orders:create',      N'orders',     N'create',      N'Tạo đơn hàng POS'),
        (N'orders:cancel',      N'orders',     N'cancel',      N'Hủy đơn hàng và hoàn tồn kho'),
        (N'orders:read:self',   N'orders',     N'read:self',   N'Khách hàng xem đơn của chính mình'),
        (N'orders:create:self', N'orders',     N'create:self', N'Khách hàng tự đặt mua hàng'),
        (N'payments:process',   N'payments',   N'process',     N'Xử lý thanh toán đơn hàng'),
        -- Reports
        (N'reports:read',       N'reports',    N'read',        N'Xem báo cáo doanh thu / lợi nhuận'),
        (N'reports:export',     N'reports',    N'export',      N'Xuất báo cáo CSV'),
        -- User & Role Admin
        (N'users:read',         N'users',      N'read',        N'Xem danh sách tài khoản'),
        (N'users:create',       N'users',      N'create',      N'Tạo tài khoản mới'),
        (N'users:update',       N'users',      N'update',      N'Cập nhật tài khoản'),
        (N'users:deactivate',   N'users',      N'deactivate',  N'Khóa / mở khóa tài khoản'),
        (N'users:assign_role',  N'users',      N'assign_role', N'Phân quyền vai trò tài khoản'),
        (N'roles:manage',       N'roles',      N'manage',      N'Quản lý vai trò và quyền hạn'),
        -- System & Audit
        (N'audit:read',         N'audit',      N'read',        N'Xem nhật ký thao tác hệ thống'),
        (N'settings:manage',    N'settings',   N'manage',      N'Quản lý cài đặt, trạng thái server & nạp dữ liệu')
    ) AS s(code, res, act, desc_text)
    ON t.permission_code = s.code
    WHEN MATCHED THEN
        UPDATE SET resource = s.res, action = s.act, description = s.desc_text, is_active = 1
    WHEN NOT MATCHED THEN
        INSERT (permission_code, resource, action, description, is_active)
        VALUES (s.code, s.res, s.act, s.desc_text, 1);

    -- Replace RolePermissions with the exact authoritative matrix
    DELETE FROM dbo.RolePermissions
    WHERE role_code IN (N'admin', N'manager', N'staff', N'customer');

    INSERT INTO dbo.RolePermissions (role_code, permission_code, granted_by)
    VALUES
        -- CUSTOMER
        (N'customer', N'products:read',      N'migration_09'),
        (N'customer', N'categories:read',    N'migration_09'),
        (N'customer', N'customers:self',     N'migration_09'),
        (N'customer', N'orders:read:self',   N'migration_09'),
        (N'customer', N'orders:create:self', N'migration_09'),

        -- STAFF
        (N'staff', N'products:read',     N'migration_09'),
        (N'staff', N'categories:read',   N'migration_09'),
        (N'staff', N'inventory:read',    N'migration_09'),
        (N'staff', N'inventory:adjust',  N'migration_09'),
        (N'staff', N'customers:read',    N'migration_09'),
        (N'staff', N'customers:create',  N'migration_09'),
        (N'staff', N'customers:update',  N'migration_09'),
        (N'staff', N'orders:read',       N'migration_09'),
        (N'staff', N'orders:create',     N'migration_09'),
        (N'staff', N'payments:process',  N'migration_09'),

        -- MANAGER
        (N'manager', N'products:read',     N'migration_09'),
        (N'manager', N'products:create',   N'migration_09'),
        (N'manager', N'products:update',   N'migration_09'),
        (N'manager', N'products:delete',   N'migration_09'),
        (N'manager', N'categories:read',   N'migration_09'),
        (N'manager', N'categories:manage', N'migration_09'),
        (N'manager', N'inventory:read',    N'migration_09'),
        (N'manager', N'inventory:adjust',  N'migration_09'),
        (N'manager', N'customers:read',    N'migration_09'),
        (N'manager', N'customers:create',  N'migration_09'),
        (N'manager', N'customers:update',  N'migration_09'),
        (N'manager', N'customers:delete',  N'migration_09'),
        (N'manager', N'orders:read',       N'migration_09'),
        (N'manager', N'orders:create',     N'migration_09'),
        (N'manager', N'orders:cancel',     N'migration_09'),
        (N'manager', N'payments:process',  N'migration_09'),
        (N'manager', N'reports:read',      N'migration_09'),
        (N'manager', N'reports:export',    N'migration_09'),
        (N'manager', N'users:read',        N'migration_09'),
        (N'manager', N'users:create',      N'migration_09'),
        (N'manager', N'users:update',      N'migration_09'),
        (N'manager', N'users:deactivate',  N'migration_09'),

        -- ADMIN (all active business + system permissions)
        (N'admin', N'products:read',     N'migration_09'),
        (N'admin', N'products:create',   N'migration_09'),
        (N'admin', N'products:update',   N'migration_09'),
        (N'admin', N'products:delete',   N'migration_09'),
        (N'admin', N'categories:read',   N'migration_09'),
        (N'admin', N'categories:manage', N'migration_09'),
        (N'admin', N'inventory:read',    N'migration_09'),
        (N'admin', N'inventory:adjust',  N'migration_09'),
        (N'admin', N'customers:read',    N'migration_09'),
        (N'admin', N'customers:create',  N'migration_09'),
        (N'admin', N'customers:update',  N'migration_09'),
        (N'admin', N'customers:delete',  N'migration_09'),
        (N'admin', N'orders:read',       N'migration_09'),
        (N'admin', N'orders:create',     N'migration_09'),
        (N'admin', N'orders:cancel',     N'migration_09'),
        (N'admin', N'payments:process',  N'migration_09'),
        (N'admin', N'reports:read',      N'migration_09'),
        (N'admin', N'reports:export',    N'migration_09'),
        (N'admin', N'users:read',        N'migration_09'),
        (N'admin', N'users:create',      N'migration_09'),
        (N'admin', N'users:update',      N'migration_09'),
        (N'admin', N'users:deactivate',  N'migration_09'),
        (N'admin', N'users:assign_role', N'migration_09'),
        (N'admin', N'roles:manage',      N'migration_09'),
        (N'admin', N'audit:read',        N'migration_09'),
        (N'admin', N'settings:manage',   N'migration_09');

    COMMIT TRANSACTION;
END TRY
BEGIN CATCH
    IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
    THROW;
END CATCH
GO

-- 8. Update stored procedures to honor Permissions.is_active = 1
CREATE OR ALTER PROCEDURE dbo.sp_GetUserPermissions
    @UserId NVARCHAR(50)
AS
BEGIN
    SET NOCOUNT ON;
    SELECT rp.permission_code AS permissionCode
    FROM dbo.Users u
    INNER JOIN dbo.RolePermissions rp ON u.role_code = rp.role_code
    INNER JOIN dbo.Permissions p ON rp.permission_code = p.permission_code
    WHERE u.id = @UserId
      AND u.is_active = 1
      AND p.is_active = 1
    ORDER BY rp.permission_code;
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_HasPermission
    @UserId NVARCHAR(50),
    @PermissionCode NVARCHAR(80)
AS
BEGIN
    SET NOCOUNT ON;
    SELECT CAST(CASE WHEN EXISTS (
        SELECT 1
        FROM dbo.Users u
        INNER JOIN dbo.RolePermissions rp ON u.role_code = rp.role_code
        INNER JOIN dbo.Permissions p ON rp.permission_code = p.permission_code
        WHERE u.id = @UserId
          AND u.is_active = 1
          AND p.is_active = 1
          AND rp.permission_code = @PermissionCode
    ) THEN 1 ELSE 0 END AS BIT) AS isAllowed;
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_AssertPermission
    @UserId NVARCHAR(50),
    @PermissionCode NVARCHAR(80)
AS
BEGIN
    SET NOCOUNT ON;
    IF NOT EXISTS (
        SELECT 1
        FROM dbo.Users u
        INNER JOIN dbo.RolePermissions rp ON u.role_code = rp.role_code
        INNER JOIN dbo.Permissions p ON rp.permission_code = p.permission_code
        WHERE u.id = @UserId
          AND u.is_active = 1
          AND p.is_active = 1
          AND rp.permission_code = @PermissionCode
    )
    BEGIN
        DECLARE @Msg NVARCHAR(255) = N'FORBIDDEN: Người dùng không có quyền [' + @PermissionCode + N']';
        THROW 50003, @Msg, 1;
    END
END
GO

-- 9. Upgrade sp_LogAudit additively (keeps backward-compatible parameter defaults)
CREATE OR ALTER PROCEDURE dbo.sp_LogAudit
    @ActorUser    NVARCHAR(80),
    @ActorRole    NVARCHAR(30),
    @ActionType   NVARCHAR(50),
    @TargetTable  NVARCHAR(80),
    @TargetId     NVARCHAR(50) = NULL,
    @OldValue     NVARCHAR(MAX) = NULL,
    @NewValue     NVARCHAR(MAX) = NULL,
    @Note         NVARCHAR(255) = NULL,
    @ActorUserId  NVARCHAR(50) = NULL,
    @Action       NVARCHAR(80) = NULL,
    @ResourceType NVARCHAR(80) = NULL,
    @ResourceId   NVARCHAR(80) = NULL,
    @IpAddress    NVARCHAR(64) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    INSERT INTO dbo.AuditLogs (
        actor_user, actor_role, action_type, target_table, target_id,
        old_value, new_value, note,
        actor_user_id, action, resource_type, resource_id, ip_address
    )
    VALUES (
        @ActorUser, @ActorRole, @ActionType, @TargetTable, @TargetId,
        @OldValue, @NewValue, @Note,
        @ActorUserId,
        COALESCE(@Action, @ActionType),
        COALESCE(@ResourceType, @TargetTable),
        COALESCE(@ResourceId, @TargetId),
        @IpAddress
    );
END
GO

-- 10. Verification query
SELECT rp.role_code, COUNT(*) AS active_permissions
FROM dbo.RolePermissions rp
INNER JOIN dbo.Permissions p ON rp.permission_code = p.permission_code
WHERE p.is_active = 1
GROUP BY rp.role_code
ORDER BY active_permissions ASC;
GO
