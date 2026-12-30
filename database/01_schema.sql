-- ============================================================================
-- SHOPFLOW POS - SQL SERVER SCHEMA (FULL PERSISTENCE + RBAC)
-- ============================================================================
IF DB_ID(N'ShopFlowPOS') IS NULL
    CREATE DATABASE ShopFlowPOS;
GO
USE ShopFlowPOS;
GO

-- 1. Vai trò & phân quyền
IF OBJECT_ID(N'dbo.Roles', N'U') IS NULL
CREATE TABLE dbo.Roles (
    role_code   NVARCHAR(30) PRIMARY KEY,
    role_name   NVARCHAR(100) NOT NULL,
    permissions NVARCHAR(500) NOT NULL,
    description NVARCHAR(255) NULL
);
GO

-- 2. Danh mục mặt hàng
IF OBJECT_ID(N'dbo.Categories', N'U') IS NULL
CREATE TABLE dbo.Categories (
    category_id INT IDENTITY(1,1) PRIMARY KEY,
    name        NVARCHAR(100) NOT NULL UNIQUE,
    description NVARCHAR(255) NULL,
    created_at  DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
);
GO

-- 3. Mặt hàng / Sản phẩm
IF OBJECT_ID(N'dbo.Products', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.Products (
        id            NVARCHAR(50) PRIMARY KEY,
        sku           NVARCHAR(50) NOT NULL UNIQUE,
        name          NVARCHAR(200) NOT NULL,
        category_id   INT NULL,
        category_name NVARCHAR(100) NOT NULL DEFAULT N'Khác',
        cost          DECIMAL(18,2) NOT NULL DEFAULT 0 CHECK (cost >= 0),
        price         DECIMAL(18,2) NOT NULL DEFAULT 0 CHECK (price >= 0),
        stock         INT NOT NULL DEFAULT 0 CHECK (stock >= 0),
        unit          NVARCHAR(50) NOT NULL DEFAULT N'Cái',
        color_idx     INT NOT NULL DEFAULT 0,
        icon          NVARCHAR(50) NOT NULL DEFAULT N'package',
        is_active     BIT NOT NULL DEFAULT 1,
        created_at    DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
        updated_at    DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
        CONSTRAINT FK_Products_Categories FOREIGN KEY (category_id)
            REFERENCES dbo.Categories(category_id) ON DELETE SET NULL
    );
    CREATE INDEX IX_Products_Name ON dbo.Products(name);
    CREATE INDEX IX_Products_Stock ON dbo.Products(stock);
END
GO

-- 4. Khách hàng
IF OBJECT_ID(N'dbo.Customers', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.Customers (
        id           NVARCHAR(50) PRIMARY KEY,
        name         NVARCHAR(150) NOT NULL,
        phone        NVARCHAR(30) NOT NULL,
        address      NVARCHAR(255) NULL,
        points       INT NOT NULL DEFAULT 0 CHECK (points >= 0),
        total_spent  DECIMAL(18,2) NOT NULL DEFAULT 0 CHECK (total_spent >= 0),
        orders_count INT NOT NULL DEFAULT 0 CHECK (orders_count >= 0),
        created_at   DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
    );
    CREATE INDEX IX_Customers_Phone ON dbo.Customers(phone);
END
GO

-- 5. Tài khoản đăng nhập
IF OBJECT_ID(N'dbo.Users', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.Users (
        id            NVARCHAR(50) PRIMARY KEY,
        username      NVARCHAR(80) NOT NULL UNIQUE,
        password_hash NVARCHAR(255) NOT NULL,
        full_name     NVARCHAR(150) NOT NULL,
        role_code     NVARCHAR(30) NOT NULL DEFAULT N'customer',
        customer_id   NVARCHAR(50) NULL,
        is_active     BIT NOT NULL DEFAULT 1,
        created_at    DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
        CONSTRAINT FK_Users_Roles FOREIGN KEY (role_code) REFERENCES dbo.Roles(role_code),
        CONSTRAINT FK_Users_Customers FOREIGN KEY (customer_id) REFERENCES dbo.Customers(id) ON DELETE SET NULL
    );
    CREATE INDEX IX_Users_RoleCode ON dbo.Users(role_code);
END
GO

-- 6. Đơn hàng
IF OBJECT_ID(N'dbo.Orders', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.Orders (
        id             NVARCHAR(50) PRIMARY KEY,
        order_date     DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
        customer_id    NVARCHAR(50) NULL,
        customer_name  NVARCHAR(150) NOT NULL DEFAULT N'Khách lẻ',
        created_by     NVARCHAR(80) NULL,
        subtotal       DECIMAL(18,2) NOT NULL DEFAULT 0,
        discount       DECIMAL(18,2) NOT NULL DEFAULT 0,
        vat_rate       DECIMAL(5,2) NOT NULL DEFAULT 8,
        vat_amount     DECIMAL(18,2) NOT NULL DEFAULT 0,
        total          DECIMAL(18,2) NOT NULL DEFAULT 0,
        payment_method NVARCHAR(50) NOT NULL DEFAULT N'Tiền mặt',
        amount_paid    DECIMAL(18,2) NOT NULL DEFAULT 0,
        change_amount  DECIMAL(18,2) NOT NULL DEFAULT 0,
        status         NVARCHAR(50) NOT NULL DEFAULT N'Hoàn thành',
        CONSTRAINT FK_Orders_Customers FOREIGN KEY (customer_id)
            REFERENCES dbo.Customers(id) ON DELETE SET NULL
    );
    CREATE INDEX IX_Orders_Date ON dbo.Orders(order_date DESC);
    CREATE INDEX IX_Orders_Status ON dbo.Orders(status);
END
GO

-- 7. Chi tiết đơn hàng
IF OBJECT_ID(N'dbo.OrderItems', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.OrderItems (
        order_item_id INT IDENTITY(1,1) PRIMARY KEY,
        order_id      NVARCHAR(50) NOT NULL,
        product_id    NVARCHAR(50) NULL,
        product_name  NVARCHAR(200) NOT NULL,
        unit_price    DECIMAL(18,2) NOT NULL DEFAULT 0,
        qty           INT NOT NULL CHECK (qty > 0),
        line_total    AS (unit_price * qty) PERSISTED,
        CONSTRAINT FK_OrderItems_Orders FOREIGN KEY (order_id) REFERENCES dbo.Orders(id) ON DELETE CASCADE,
        CONSTRAINT FK_OrderItems_Products FOREIGN KEY (product_id) REFERENCES dbo.Products(id) ON DELETE SET NULL
    );
    CREATE INDEX IX_OrderItems_OrderId ON dbo.OrderItems(order_id);
END
GO

-- 8. Cài đặt cửa hàng
IF OBJECT_ID(N'dbo.StoreSettings', N'U') IS NULL
CREATE TABLE dbo.StoreSettings (
    setting_id     INT PRIMARY KEY CHECK (setting_id = 1),
    store_name     NVARCHAR(200) NOT NULL,
    address        NVARCHAR(255) NULL,
    phone          NVARCHAR(30) NULL,
    default_vat    DECIMAL(5,2) NOT NULL DEFAULT 8,
    receipt_footer NVARCHAR(255) NULL,
    updated_at     DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
);
GO
