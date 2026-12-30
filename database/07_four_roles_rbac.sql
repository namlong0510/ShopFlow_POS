-- ============================================================================
-- SHOPFLOW POS - PHÂN QUYỀN 4 VAI TRÒ: CUSTOMER / STAFF / MANAGER / ADMIN
-- Đặt vào: C:\Users\Hi\OneDrive\shopflos-pos-fullstack\database\07_four_roles_rbac.sql
-- ============================================================================
USE ShopFlowPOS;
GO

-- 1. Cập nhật 4 vai trò trong dbo.Roles
MERGE INTO dbo.Roles AS t
USING (VALUES
    (N'customer', N'Khách hàng',
     N'products:read,customers:self,orders:read:self,orders:create:self',
     N'Xem thông tin hàng hóa & mua hàng (KHÔNG xem kho hàng / giá vốn)'),
    (N'staff', N'Nhân viên',
     N'products:read,products:write,inventory:read,inventory:adjust,orders:read,orders:write,invoices:create,invoices:print,payments:write',
     N'Quản lý/thêm mặt hàng, kiểm tra tồn kho, nhập & in hóa đơn'),
    (N'manager', N'Quản lý',
     N'products:read,products:write,products:delete,categories:write,inventory:read,inventory:adjust,customers:read,customers:write,customers:delete,orders:read,orders:write,orders:delete,invoices:read,invoices:create,invoices:print,reports:read,payments:write',
     N'Thêm/sửa/xóa thông tin, quản lý hóa đơn & xem báo cáo'),
    (N'admin', N'Quản trị hệ thống',
     N'system:admin,users:manage,settings:write,data:import,audit:read,reports:read',
     N'Quản trị toàn bộ hệ thống website, tài khoản & phân quyền')
) AS s(role_code, role_name, permissions, description)
ON t.role_code = s.role_code
WHEN MATCHED THEN
    UPDATE SET role_name = s.role_name, permissions = s.permissions, description = s.description
WHEN NOT MATCHED THEN
    INSERT (role_code, role_name, permissions, description)
    VALUES (s.role_code, s.role_name, s.permissions, s.description);
GO

-- 2. Đảm bảo bảng Permissions & RolePermissions tồn tại
IF OBJECT_ID(N'dbo.Permissions', N'U') IS NULL
CREATE TABLE dbo.Permissions (
    permission_code NVARCHAR(80) PRIMARY KEY,
    description     NVARCHAR(255) NOT NULL
);
GO

IF OBJECT_ID(N'dbo.RolePermissions', N'U') IS NULL
CREATE TABLE dbo.RolePermissions (
    role_code       NVARCHAR(30) NOT NULL,
    permission_code NVARCHAR(80) NOT NULL,
    PRIMARY KEY (role_code, permission_code),
    CONSTRAINT FK_RolePerm_Roles FOREIGN KEY (role_code) REFERENCES dbo.Roles(role_code) ON DELETE CASCADE,
    CONSTRAINT FK_RolePerm_Permissions FOREIGN KEY (permission_code) REFERENCES dbo.Permissions(permission_code) ON DELETE CASCADE
);
GO

-- 3. Nạp đầy đủ danh sách quyền cho 4 vai trò
MERGE INTO dbo.Permissions AS t
USING (VALUES
    -- Hàng hóa & Kho
    (N'products:read',      N'Xem thông tin hàng hóa (không kèm tồn kho/giá vốn)'),
    (N'products:write',     N'Thêm / sửa mặt hàng'),
    (N'products:delete',    N'Xóa mềm mặt hàng'),
    (N'categories:write',   N'Thêm / sửa / xóa danh mục'),
    (N'inventory:read',     N'Xem số lượng tồn kho / cảnh báo sắp hết'),
    (N'inventory:adjust',   N'Nhập / xuất / điều chỉnh tồn kho'),
    -- Khách hàng
    (N'customers:self',     N'Khách hàng tự xem / sửa thông tin cá nhân'),
    (N'customers:read',     N'Xem danh sách khách hàng'),
    (N'customers:write',    N'Thêm / sửa thông tin khách hàng'),
    (N'customers:delete',   N'Xóa khách hàng'),
    -- Đơn hàng & Hóa đơn
    (N'orders:read:self',   N'Khách hàng xem đơn hàng của chính mình'),
    (N'orders:create:self', N'Khách hàng tự đặt mua hàng'),
    (N'orders:read',        N'Xem danh sách đơn hàng'),
    (N'orders:write',       N'Tạo / sửa đơn hàng'),
    (N'orders:delete',      N'Xóa / hủy đơn hàng'),
    (N'invoices:read',      N'Xem lịch sử hóa đơn'),
    (N'invoices:create',    N'Nhập / lập hóa đơn'),
    (N'invoices:print',     N'In hóa đơn'),
    (N'payments:write',     N'Xử lý thanh toán'),
    -- Báo cáo & Quản trị hệ thống website
    (N'reports:read',       N'Xem báo cáo doanh thu / bán hàng'),
    (N'system:admin',       N'Quản trị hệ thống website & server'),
    (N'server:admin',       N'Xem trạng thái server & thống kê DB'),
    (N'users:manage',       N'Tạo / khóa / phân quyền tài khoản'),
    (N'settings:write',     N'Cấu hình thông tin website / cửa hàng'),
    (N'data:import',        N'Nạp dữ liệu hệ thống'),
    (N'audit:read',         N'Xem nhật ký thao tác (AuditLogs)')
) AS s(code, desc_text)
ON t.permission_code = s.code
WHEN NOT MATCHED THEN
    INSERT (permission_code, description) VALUES (s.code, s.desc_text);
GO

-- 4. Gán lại quyền sạch sẽ cho đúng 4 vai trò
DELETE FROM dbo.RolePermissions WHERE role_code IN (N'customer', N'staff', N'manager', N'admin');
GO

INSERT INTO dbo.RolePermissions (role_code, permission_code)
VALUES
    -- CUSTOMER: Mua hàng & xem thông tin hàng hóa (KHÔNG có inventory:read)
    (N'customer', N'products:read'),
    (N'customer', N'customers:self'),
    (N'customer', N'orders:read:self'),
    (N'customer', N'orders:create:self'),

    -- STAFF: Quản lý mặt hàng, thêm mặt hàng, kiểm tra tồn kho, nhập & in hóa đơn
    (N'staff', N'products:read'),
    (N'staff', N'products:write'),
    (N'staff', N'inventory:read'),
    (N'staff', N'inventory:adjust'),
    (N'staff', N'orders:read'),
    (N'staff', N'orders:write'),
    (N'staff', N'invoices:create'),
    (N'staff', N'invoices:print'),
    (N'staff', N'payments:write'),

    -- MANAGER: Thêm/sửa/xóa thông tin, hóa đơn & báo cáo
    (N'manager', N'products:read'),
    (N'manager', N'products:write'),
    (N'manager', N'products:delete'),
    (N'manager', N'categories:write'),
    (N'manager', N'inventory:read'),
    (N'manager', N'inventory:adjust'),
    (N'manager', N'customers:read'),
    (N'manager', N'customers:write'),
    (N'manager', N'customers:delete'),
    (N'manager', N'orders:read'),
    (N'manager', N'orders:write'),
    (N'manager', N'orders:delete'),
    (N'manager', N'invoices:read'),
    (N'manager', N'invoices:create'),
    (N'manager', N'invoices:print'),
    (N'manager', N'payments:write'),
    (N'manager', N'reports:read'),

    -- ADMIN: Quản trị hệ thống website (toàn quyền hệ thống)
    (N'admin', N'system:admin'),
    (N'admin', N'server:admin'),
    (N'admin', N'users:manage'),
    (N'admin', N'settings:write'),
    (N'admin', N'data:import'),
    (N'admin', N'audit:read'),
    (N'admin', N'reports:read'),
    (N'admin', N'products:read'),
    (N'admin', N'products:write'),
    (N'admin', N'products:delete'),
    (N'admin', N'categories:write'),
    (N'admin', N'inventory:read'),
    (N'admin', N'inventory:adjust'),
    (N'admin', N'customers:read'),
    (N'admin', N'customers:write'),
    (N'admin', N'customers:delete'),
    (N'admin', N'orders:read'),
    (N'admin', N'orders:write'),
    (N'admin', N'orders:delete'),
    (N'admin', N'invoices:read'),
    (N'admin', N'invoices:create'),
    (N'admin', N'invoices:print'),
    (N'admin', N'payments:write');
GO

-- 5. Stored Procedure riêng cho KHÁCH HÀNG xem mặt hàng
-- Ẩn hoàn toàn cột tồn kho (stock) và giá vốn (cost) ngay từ SQL Server
DROP PROCEDURE IF EXISTS dbo.sp_GetCatalogForCustomer;
GO
CREATE PROCEDURE dbo.sp_GetCatalogForCustomer
    @Search NVARCHAR(200) = NULL,
    @Category NVARCHAR(100) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SELECT
        p.id,
        p.sku,
        p.name,
        COALESCE(c.name, p.category_name) AS category,
        p.price,
        p.unit,
        p.color_idx AS colorIdx,
        p.icon,
        CAST(CASE WHEN p.stock > 0 THEN 1 ELSE 0 END AS BIT) AS inStock
    FROM dbo.Products p
    LEFT JOIN dbo.Categories c ON p.category_id = c.category_id
    WHERE p.is_active = 1
      AND (@Category IS NULL OR @Category = N'' OR @Category = N'Tất cả' OR COALESCE(c.name, p.category_name) = @Category)
      AND (@Search IS NULL OR @Search = N'' OR p.name LIKE N'%' + @Search + N'%' OR p.sku LIKE N'%' + @Search + N'%')
    ORDER BY p.name ASC;
END
GO

-- 6. Kiểm tra tổng số quyền theo từng vai trò
SELECT role_code, COUNT(*) AS total_permissions
FROM dbo.RolePermissions
GROUP BY role_code
ORDER BY total_permissions ASC;
GO