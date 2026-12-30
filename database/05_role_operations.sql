-- ============================================================================
-- SHOPFLOW POS - CẬP NHẬT MA TRẬN PHÂN QUYỀN ĐẦY ĐỦ (ADMIN / STAFF / CUSTOMER)
-- Đặt vào: database\05_role_operations.sql
-- ============================================================================
USE ShopFlowPOS;
GO

-- 1. Đảm bảo các bảng phân quyền tồn tại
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

-- 2. Danh sách đầy đủ quyền theo yêu cầu nghiệp vụ
MERGE INTO dbo.Permissions AS t
USING (VALUES
    -- Quản trị server & dữ liệu (Admin)
    (N'server:admin',       N'Điều hành server, xem trạng thái DB và quản lý tài khoản'),
    (N'data:import',        N'Nạp dữ liệu / khởi tạo dữ liệu mẫu'),
    (N'orders:delete',      N'Xóa / hủy đơn hàng'),
    -- Mặt hàng & Kho (Admin & Staff)
    (N'products:read',      N'Xem danh sách mặt hàng & sản phẩm'),
    (N'products:write',     N'Thêm / sửa thông tin mặt hàng'),
    (N'products:delete',    N'Xóa mềm mặt hàng'),
    (N'categories:write',   N'Thêm / sửa danh mục'),
    (N'inventory:read',     N'Xem cảnh báo tồn kho'),
    (N'inventory:adjust',   N'Điều chỉnh tồn kho'),
    -- Khách hàng & Đơn hàng
    (N'customers:read',     N'Xem danh sách khách hàng'),
    (N'customers:write',    N'Sửa địa chỉ và thông tin khách hàng'),
    (N'customers:delete',   N'Xóa khách hàng'),
    (N'customers:self',     N'Khách hàng tự xem / sửa thông tin cá nhân'),
    (N'orders:read',        N'Xem toàn bộ đơn hàng'),
    (N'orders:write',       N'Tạo đơn hàng tại quầy (POS)'),
    (N'orders:read:self',   N'Khách hàng xem đơn của chính mình'),
    (N'orders:create:self', N'Khách hàng tự đặt mua hàng'),
    (N'payments:write',     N'Xử lý thanh toán')
) AS s(code, desc_text)
ON t.permission_code = s.code
WHEN NOT MATCHED THEN
    INSERT (permission_code, description) VALUES (s.code, s.desc_text);
GO

-- 3. Gán quyền chuẩn cho từng vai trò
DELETE FROM dbo.RolePermissions WHERE role_code IN (N'admin', N'staff', N'customer');
GO

INSERT INTO dbo.RolePermissions (role_code, permission_code)
VALUES
    -- ADMIN: Điều hành server, nạp / sửa / xóa toàn bộ dữ liệu
    (N'admin', N'server:admin'),
    (N'admin', N'data:import'),
    (N'admin', N'products:read'), (N'admin', N'products:write'), (N'admin', N'products:delete'),
    (N'admin', N'categories:write'),
    (N'admin', N'inventory:read'), (N'admin', N'inventory:adjust'),
    (N'admin', N'customers:read'), (N'admin', N'customers:write'), (N'admin', N'customers:delete'),
    (N'admin', N'orders:read'), (N'admin', N'orders:write'), (N'admin', N'orders:delete'),
    (N'admin', N'payments:write'),

    -- STAFF: Quản lý mặt hàng, sửa địa chỉ/thông tin khách hàng, bán hàng (KHÔNG xóa, KHÔNG điều hành server)
    (N'staff', N'products:read'), (N'staff', N'products:write'),
    (N'staff', N'inventory:read'), (N'staff', N'inventory:adjust'),
    (N'staff', N'customers:read'), (N'staff', N'customers:write'),
    (N'staff', N'orders:read'), (N'staff', N'orders:write'),
    (N'staff', N'payments:write'),

    -- CUSTOMER: Xem mặt hàng, mua hàng & sửa hồ sơ của chính mình
    (N'customer', N'products:read'),
    (N'customer', N'customers:self'),
    (N'customer', N'orders:read:self'),
    (N'customer', N'orders:create:self');
GO

-- 4. Kiểm tra lại ma trận quyền vừa tạo
SELECT role_code, COUNT(*) AS total_permissions
FROM dbo.RolePermissions
GROUP BY role_code
ORDER BY role_code;
GO