-- ============================================================================
-- SHOPFLOW POS - CÁC BẢNG NHẬT KÝ & LỊCH SỬ CHỈNH SỬA TRONG SQL SERVER
-- Đặt vào: C:\Users\Hi\OneDrive\shopflos-pos-fullstack\database\06_audit_and_update_tables.sql
-- ============================================================================
USE ShopFlowPOS;
GO

-- 1. Bảng Nhật ký thao tác hệ thống (AuditLogs)
-- Ghi lại ai thêm / sửa / xóa / đổi quyền / điều hành server
IF OBJECT_ID(N'dbo.AuditLogs', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.AuditLogs (
        log_id       INT IDENTITY(1,1) PRIMARY KEY,
        actor_user   NVARCHAR(80) NOT NULL,
        actor_role   NVARCHAR(30) NOT NULL,
        action_type  NVARCHAR(50) NOT NULL, -- INSERT | UPDATE | DELETE | ROLE_CHANGE | IMPORT
        target_table NVARCHAR(80) NOT NULL,
        target_id    NVARCHAR(50) NULL,
        old_value    NVARCHAR(MAX) NULL,
        new_value    NVARCHAR(MAX) NULL,
        note         NVARCHAR(255) NULL,
        created_at   DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
    );
    CREATE INDEX IX_AuditLogs_Table ON dbo.AuditLogs(target_table, created_at DESC);
    CREATE INDEX IX_AuditLogs_Actor ON dbo.AuditLogs(actor_user);
END
GO

-- 2. Bảng Lịch sử nhập / xuất / chỉnh sửa tồn kho (InventoryMovements)
IF OBJECT_ID(N'dbo.InventoryMovements', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.InventoryMovements (
        movement_id   INT IDENTITY(1,1) PRIMARY KEY,
        product_id    NVARCHAR(50) NOT NULL,
        delta         INT NOT NULL,            -- + nhập thêm, - xuất/bán
        stock_before  INT NOT NULL,
        stock_after   INT NOT NULL,
        reason        NVARCHAR(150) NOT NULL,  -- 'Bán hàng POS' | 'Nhập kho' | 'Kiểm kê' | 'Hủy đơn'
        changed_by    NVARCHAR(80) NOT NULL,
        created_at    DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
        CONSTRAINT FK_InvMove_Products FOREIGN KEY (product_id)
            REFERENCES dbo.Products(id) ON DELETE CASCADE
    );
    CREATE INDEX IX_InvMove_Product ON dbo.InventoryMovements(product_id, created_at DESC);
END
GO

-- 3. Bảng Lịch sử sửa địa chỉ & thông tin khách hàng (CustomerAddressHistory)
IF OBJECT_ID(N'dbo.CustomerAddressHistory', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.CustomerAddressHistory (
        history_id   INT IDENTITY(1,1) PRIMARY KEY,
        customer_id  NVARCHAR(50) NOT NULL,
        old_phone    NVARCHAR(30) NULL,
        new_phone    NVARCHAR(30) NULL,
        old_address  NVARCHAR(255) NULL,
        new_address  NVARCHAR(255) NULL,
        changed_by   NVARCHAR(80) NOT NULL,
        created_at   DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
        CONSTRAINT FK_CustHist_Customers FOREIGN KEY (customer_id)
            REFERENCES dbo.Customers(id) ON DELETE CASCADE
    );
    CREATE INDEX IX_CustHist_Customer ON dbo.CustomerAddressHistory(customer_id, created_at DESC);
END
GO

-- 4. Stored Procedure ghi nhật ký thao tác (Audit)
DROP PROCEDURE IF EXISTS dbo.sp_LogAudit;
GO
CREATE PROCEDURE dbo.sp_LogAudit
    @ActorUser   NVARCHAR(80),
    @ActorRole   NVARCHAR(30),
    @ActionType  NVARCHAR(50),
    @TargetTable NVARCHAR(80),
    @TargetId    NVARCHAR(50) = NULL,
    @OldValue    NVARCHAR(MAX) = NULL,
    @NewValue    NVARCHAR(MAX) = NULL,
    @Note        NVARCHAR(255) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    INSERT INTO dbo.AuditLogs (actor_user, actor_role, action_type, target_table, target_id, old_value, new_value, note)
    VALUES (@ActorUser, @ActorRole, @ActionType, @TargetTable, @TargetId, @OldValue, @NewValue, @Note);
END
GO

-- 5. Stored Procedure sửa địa chỉ / thông tin khách hàng có lưu lịch sử tự động
DROP PROCEDURE IF EXISTS dbo.sp_UpdateCustomerWithHistory;
GO
CREATE PROCEDURE dbo.sp_UpdateCustomerWithHistory
    @CustomerId NVARCHAR(50),
    @NewName    NVARCHAR(150),
    @NewPhone   NVARCHAR(30),
    @NewAddress NVARCHAR(255),
    @ChangedBy  NVARCHAR(80),
    @ActorRole  NVARCHAR(30)
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @OldPhone NVARCHAR(30), @OldAddress NVARCHAR(255);
    SELECT @OldPhone = phone, @OldAddress = address
    FROM dbo.Customers WHERE id = @CustomerId;

    UPDATE dbo.Customers
    SET name = @NewName,
        phone = @NewPhone,
        address = @NewAddress
    WHERE id = @CustomerId;

    IF ISNULL(@OldPhone, N'') <> ISNULL(@NewPhone, N'') OR ISNULL(@OldAddress, N'') <> ISNULL(@NewAddress, N'')
    BEGIN
        INSERT INTO dbo.CustomerAddressHistory (customer_id, old_phone, new_phone, old_address, new_address, changed_by)
        VALUES (@CustomerId, @OldPhone, @NewPhone, @OldAddress, @NewAddress, @ChangedBy);
    END

    EXEC dbo.sp_LogAudit
        @ActorUser = @ChangedBy,
        @ActorRole = @ActorRole,
        @ActionType = N'UPDATE',
        @TargetTable = N'Customers',
        @TargetId = @CustomerId,
        @OldValue = @OldAddress,
        @NewValue = @NewAddress,
        @Note = N'Cập nhật thông tin / địa chỉ khách hàng';

    SELECT id, name, phone, address, points, total_spent AS totalSpent, orders_count AS ordersCount
    FROM dbo.Customers WHERE id = @CustomerId;
END
GO

-- 6. Kiểm tra nhanh các bảng mới đã tạo
SELECT name FROM sys.tables
WHERE name IN (N'AuditLogs', N'InventoryMovements', N'CustomerAddressHistory')
ORDER BY name;
GO