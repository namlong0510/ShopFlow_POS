-- ============================================================================
-- SHOPFLOW POS - PHÂN QUYỀN TRÊN SQL SERVER (FILE THÊM MỚI, KHÔNG GHI ĐÈ)
-- Đặt vào: shopflow-pos/database/04_rbac_enforcement.sql
-- ============================================================================
USE ShopFlowPOS;
GO

-- 1. Bảng danh sách quyền (Permissions)
IF OBJECT_ID(N'dbo.Permissions', N'U') IS NULL
CREATE TABLE dbo.Permissions (
    permission_code NVARCHAR(80) PRIMARY KEY,
    description     NVARCHAR(255) NOT NULL
);
GO

-- 2. Bảng nối Vai trò - Quyền (RolePermissions)
IF OBJECT_ID(N'dbo.RolePermissions', N'U') IS NULL
CREATE TABLE dbo.RolePermissions (
    role_code       NVARCHAR(30) NOT NULL,
    permission_code NVARCHAR(80) NOT NULL,
    PRIMARY KEY (role_code, permission_code),
    CONSTRAINT FK_RolePerm_Roles FOREIGN KEY (role_code)
        REFERENCES dbo.Roles(role_code) ON DELETE CASCADE,
    CONSTRAINT FK_RolePerm_Permissions FOREIGN KEY (permission_code)
        REFERENCES dbo.Permissions(permission_code) ON DELETE CASCADE
);
GO

-- 3. Nạp danh sách quyền chuẩn
MERGE INTO dbo.Permissions AS t
USING (VALUES
    (N'products:read',     N'Xem danh sách mặt hàng'),
    (N'products:write',    N'Thêm / sửa mặt hàng'),
    (N'products:delete',   N'Xóa mềm mặt hàng'),
    (N'categories:write',  N'Thêm / sửa danh mục'),
    (N'inventory:read',    N'Xem cảnh báo tồn kho'),
    (N'inventory:adjust',  N'Điều chỉnh số lượng tồn kho'),
    (N'customers:read',    N'Xem danh sách khách hàng'),
    (N'customers:write',   N'Thêm / sửa khách hàng'),
    (N'customers:delete',  N'Xóa khách hàng'),
    (N'orders:read',       N'Xem danh sách đơn hàng'),
    (N'orders:write',      N'Tạo đơn hàng mới'),
    (N'payments:write',    N'Xử lý thanh toán đơn hàng')
) AS s(code, desc_text)
ON t.permission_code = s.code
WHEN NOT MATCHED THEN
    INSERT (permission_code, description) VALUES (s.code, s.desc_text);
GO

-- 4. Gán quyền theo từng vai trò trong SQL Server
MERGE INTO dbo.RolePermissions AS t
USING (VALUES
    (N'admin', N'products:read'), (N'admin', N'products:write'), (N'admin', N'products:delete'),
    (N'admin', N'categories:write'),
    (N'admin', N'inventory:read'), (N'admin', N'inventory:adjust'),
    (N'admin', N'customers:read'), (N'admin', N'customers:write'), (N'admin', N'customers:delete'),
    (N'admin', N'orders:read'), (N'admin', N'orders:write'),
    (N'admin', N'payments:write'),

    (N'staff', N'products:read'),
    (N'staff', N'inventory:read'), (N'staff', N'inventory:adjust'),
    (N'staff', N'customers:read'), (N'staff', N'customers:write'),
    (N'staff', N'orders:read'), (N'staff', N'orders:write'),
    (N'staff', N'payments:write'),

    (N'customer', N'products:read')
) AS s(role_code, permission_code)
ON t.role_code = s.role_code AND t.permission_code = s.permission_code
WHEN NOT MATCHED THEN
    INSERT (role_code, permission_code) VALUES (s.role_code, s.permission_code);
GO

-- 5. Stored Procedure lấy toàn bộ quyền của user
CREATE OR ALTER PROCEDURE dbo.sp_GetUserPermissions
    @UserId NVARCHAR(50)
AS
BEGIN
    SET NOCOUNT ON;
    SELECT rp.permission_code AS permissionCode
    FROM dbo.Users u
    INNER JOIN dbo.RolePermissions rp ON u.role_code = rp.role_code
    WHERE u.id = @UserId AND u.is_active = 1;
END
GO

-- 6. Stored Procedure kiểm tra 1 quyền cụ thể (Server gọi trước khi xử lý)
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
        WHERE u.id = @UserId
          AND u.is_active = 1
          AND rp.permission_code = @PermissionCode
    ) THEN 1 ELSE 0 END AS BIT) AS isAllowed;
END
GO

-- 7. Stored Procedure cưỡng chế quyền ngay trong SQL Server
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
        WHERE u.id = @UserId
          AND u.is_active = 1
          AND rp.permission_code = @PermissionCode
    )
    BEGIN
        DECLARE @Msg NVARCHAR(255) = N'FORBIDDEN: Người dùng không có quyền [' + @PermissionCode + N']';
        THROW 50003, @Msg, 1;
    END
END
GO