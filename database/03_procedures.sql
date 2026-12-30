-- ============================================================================
-- SHOPFLOW POS - STORED PROCEDURES (BẢN TƯƠNG THÍCH MỌI PHIÊN BẢN SQL SERVER)
-- Thay CREATE OR ALTER bằng DROP PROCEDURE IF EXISTS + CREATE PROCEDURE
-- ============================================================================
USE ShopFlowPOS;
GO

-- PRODUCTS
DROP PROCEDURE IF EXISTS dbo.sp_GetProducts;
GO
CREATE PROCEDURE dbo.sp_GetProducts
    @Search NVARCHAR(200) = NULL,
    @Category NVARCHAR(100) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SELECT p.id, p.sku, p.name, p.category_id, COALESCE(c.name, p.category_name) AS category,
           p.cost, p.price, p.stock, p.unit, p.color_idx AS colorIdx, p.icon, p.is_active AS isActive
    FROM dbo.Products p
    LEFT JOIN dbo.Categories c ON p.category_id = c.category_id
    WHERE p.is_active = 1
      AND (@Category IS NULL OR @Category = N'' OR @Category = N'Tất cả' OR COALESCE(c.name, p.category_name) = @Category)
      AND (@Search IS NULL OR @Search = N'' OR p.name LIKE N'%' + @Search + N'%' OR p.sku LIKE N'%' + @Search + N'%')
    ORDER BY p.updated_at DESC, p.name ASC;
END
GO

DROP PROCEDURE IF EXISTS dbo.sp_UpsertProduct;
GO
CREATE PROCEDURE dbo.sp_UpsertProduct
    @Id NVARCHAR(50), @Sku NVARCHAR(50), @Name NVARCHAR(200), @CategoryName NVARCHAR(100),
    @Cost DECIMAL(18,2), @Price DECIMAL(18,2), @Stock INT,
    @Unit NVARCHAR(50) = N'Cái', @ColorIdx INT = 0, @Icon NVARCHAR(50) = N'package'
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @CatId INT = (SELECT TOP 1 category_id FROM dbo.Categories WHERE name = @CategoryName);
    IF @CatId IS NULL AND ISNULL(@CategoryName, N'') <> N''
    BEGIN
        INSERT INTO dbo.Categories (name) VALUES (@CategoryName);
        SET @CatId = SCOPE_IDENTITY();
    END

    IF EXISTS (SELECT 1 FROM dbo.Products WHERE id = @Id)
        UPDATE dbo.Products
        SET sku = UPPER(@Sku), name = @Name, category_id = @CatId, category_name = @CategoryName,
            cost = @Cost, price = @Price, stock = @Stock, unit = @Unit, color_idx = @ColorIdx,
            icon = @Icon, is_active = 1, updated_at = SYSUTCDATETIME()
        WHERE id = @Id;
    ELSE
        INSERT INTO dbo.Products (id, sku, name, category_id, category_name, cost, price, stock, unit, color_idx, icon)
        VALUES (@Id, UPPER(@Sku), @Name, @CatId, @CategoryName, @Cost, @Price, @Stock, @Unit, @ColorIdx, @Icon);

    SELECT id, sku, name, category_name AS category, cost, price, stock, unit, color_idx AS colorIdx, icon
    FROM dbo.Products WHERE id = @Id;
END
GO

DROP PROCEDURE IF EXISTS dbo.sp_UpdateProductStock;
GO
CREATE PROCEDURE dbo.sp_UpdateProductStock
    @Id NVARCHAR(50), @Delta INT
AS
BEGIN
    SET NOCOUNT ON;
    UPDATE dbo.Products
    SET stock = CASE WHEN stock + @Delta < 0 THEN 0 ELSE stock + @Delta END,
        updated_at = SYSUTCDATETIME()
    WHERE id = @Id;
    SELECT id, sku, name, category_name AS category, cost, price, stock, unit, color_idx AS colorIdx, icon
    FROM dbo.Products WHERE id = @Id;
END
GO

DROP PROCEDURE IF EXISTS dbo.sp_DeleteProduct;
GO
CREATE PROCEDURE dbo.sp_DeleteProduct
    @Id NVARCHAR(50)
AS
BEGIN
    SET NOCOUNT ON;
    UPDATE dbo.Products SET is_active = 0, updated_at = SYSUTCDATETIME() WHERE id = @Id;
END
GO

-- CUSTOMERS
DROP PROCEDURE IF EXISTS dbo.sp_GetCustomers;
GO
CREATE PROCEDURE dbo.sp_GetCustomers
    @Search NVARCHAR(200) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SELECT id, name, phone, address, points, total_spent AS totalSpent, orders_count AS ordersCount
    FROM dbo.Customers
    WHERE (@Search IS NULL OR @Search = N'' OR name LIKE N'%' + @Search + N'%' OR phone LIKE N'%' + @Search + N'%')
    ORDER BY created_at DESC, name ASC;
END
GO

DROP PROCEDURE IF EXISTS dbo.sp_UpsertCustomer;
GO
CREATE PROCEDURE dbo.sp_UpsertCustomer
    @Id NVARCHAR(50), @Name NVARCHAR(150), @Phone NVARCHAR(30), @Address NVARCHAR(255) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    IF EXISTS (SELECT 1 FROM dbo.Customers WHERE id = @Id)
        UPDATE dbo.Customers SET name = @Name, phone = @Phone, address = @Address WHERE id = @Id;
    ELSE
        INSERT INTO dbo.Customers (id, name, phone, address, points, total_spent, orders_count)
        VALUES (@Id, @Name, @Phone, @Address, 0, 0, 0);

    SELECT id, name, phone, address, points, total_spent AS totalSpent, orders_count AS ordersCount
    FROM dbo.Customers WHERE id = @Id;
END
GO

DROP PROCEDURE IF EXISTS dbo.sp_DeleteCustomer;
GO
CREATE PROCEDURE dbo.sp_DeleteCustomer
    @Id NVARCHAR(50)
AS
BEGIN
    SET NOCOUNT ON;
    DELETE FROM dbo.Customers WHERE id = @Id;
END
GO