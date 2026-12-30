USE ShopFlowPOS;
GO

MERGE INTO dbo.Roles AS t
USING (VALUES
    (N'admin',    N'Quản trị viên', N'products:read,products:write,stock:update,customers:read,customers:write,customers:delete,orders:read,orders:write,orders:cancel,dashboard:read,settings:write', N'Toàn quyền hệ thống'),
    (N'staff',    N'Nhân viên POS', N'products:read,stock:update,customers:read,customers:write,orders:read,orders:write,dashboard:read', N'Bán hàng, kho và khách hàng'),
    (N'customer', N'Khách hàng',    N'products:read,customers:self,orders:self', N'Xem mặt hàng, hồ sơ và đơn của chính mình')
) AS s(role_code, role_name, permissions, description)
ON t.role_code = s.role_code
WHEN NOT MATCHED THEN
    INSERT (role_code, role_name, permissions, description) VALUES (s.role_code, s.role_name, s.permissions, s.description);
GO

IF NOT EXISTS (SELECT 1 FROM dbo.StoreSettings WHERE setting_id = 1)
    INSERT INTO dbo.StoreSettings (setting_id, store_name, address, phone, default_vat, receipt_footer)
    VALUES (1, N'ShopFlow Café & Minimart', N'128 Nguyễn Trãi, Thanh Xuân, Hà Nội', N'0988 123 456', 8.00, N'Cảm ơn quý khách đã mua hàng! Hẹn gặp lại.');
GO

INSERT INTO dbo.Categories (name, description)
SELECT c.name, c.description FROM (VALUES
    (N'Đồ uống',   N'Cà phê, trà, nước giải khát'),
    (N'Thực phẩm', N'Bánh ngọt, đồ ăn nhẹ'),
    (N'Phụ kiện',  N'Bình giữ nhiệt, túi vải, cáp sạc'),
    (N'Gia dụng',  N'Ly sứ, đèn bàn, nến thơm'),
    (N'Khác',      N'Các mặt hàng khác')
) AS c(name, description)
WHERE NOT EXISTS (SELECT 1 FROM dbo.Categories x WHERE x.name = c.name);
GO

MERGE INTO dbo.Products AS t
USING (VALUES
    (N'p1',  N'DU001', N'Cà phê sữa đá',             N'Đồ uống',   12000,  29000, 45, N'Ly',   2, N'coffee'),
    (N'p2',  N'DU002', N'Trà đào cam sả',            N'Đồ uống',   15000,  35000, 32, N'Ly',   3, N'cup-soda'),
    (N'p3',  N'DU003', N'Matcha Latte đá xay',       N'Đồ uống',   20000,  45000,  4, N'Ly',   1, N'cup-soda'),
    (N'p4',  N'TP001', N'Bánh sừng bò bơ tỏi',       N'Thực phẩm', 14000,  32000, 18, N'Cái',  2, N'croissant'),
    (N'p5',  N'TP002', N'Bánh quy socola hạnh nhân', N'Thực phẩm', 18000,  38000, 25, N'Hộp',  0, N'cookie'),
    (N'p6',  N'TP003', N'Sandwich gà nướng phô mai', N'Thực phẩm', 22000,  49000,  3, N'Phần', 3, N'utensils'),
    (N'p7',  N'PK001', N'Bình giữ nhiệt 500ml',      N'Phụ kiện',  95000, 185000, 14, N'Cái',  4, N'shopping-bag'),
    (N'p8',  N'PK002', N'Túi tote vải Canvas',       N'Phụ kiện',  35000,  79000, 28, N'Cái',  5, N'shopping-bag'),
    (N'p9',  N'PK003', N'Cáp sạc nhanh Type-C',      N'Phụ kiện',  45000,  99000,  5, N'Sợi',  0, N'smartphone'),
    (N'p10', N'GD001', N'Ly sứ thủ công tối giản',   N'Gia dụng',  40000,  85000, 20, N'Cái',  1, N'coffee'),
    (N'p11', N'GD002', N'Đèn bàn LED cảm ứng',       N'Gia dụng', 120000, 249000,  2, N'Cái',  4, N'lamp'),
    (N'p12', N'GD003', N'Hộp quà tặng nến thơm',     N'Gia dụng',  65000, 139000, 15, N'Hộp',  5, N'gift')
) AS s(id, sku, name, cat, cost, price, stock, unit, color_idx, icon)
ON t.id = s.id
WHEN NOT MATCHED THEN
    INSERT (id, sku, name, category_id, category_name, cost, price, stock, unit, color_idx, icon)
    VALUES (s.id, s.sku, s.name, (SELECT TOP 1 category_id FROM dbo.Categories WHERE name = s.cat), s.cat, s.cost, s.price, s.stock, s.unit, s.color_idx, s.icon);
GO

MERGE INTO dbo.Customers AS t
USING (VALUES
    (N'c1', N'Nguyễn Minh Anh',  N'0901234567', N'Cầu Giấy, Hà Nội',     145, 1450000, 5),
    (N'c2', N'Trần Hoàng Nam',   N'0912345678', N'Đống Đa, Hà Nội',       82,  820000, 3),
    (N'c3', N'Lê Thị Thu Hương', N'0987654321', N'Thanh Xuân, Hà Nội',   210, 2100000, 7),
    (N'c4', N'Phạm Quốc Bảo',    N'0933445566', N'Hoàn Kiếm, Hà Nội',     45,  450000, 2),
    (N'c5', N'Vũ Ngọc Linh',     N'0977889900', N'Hai Bà Trưng, Hà Nội',  64,  640000, 2)
) AS s(id, name, phone, address, points, total_spent, orders_count)
ON t.id = s.id
WHEN NOT MATCHED THEN
    INSERT (id, name, phone, address, points, total_spent, orders_count)
    VALUES (s.id, s.name, s.phone, s.address, s.points, s.total_spent, s.orders_count);
GO

-- Đơn hàng mẫu (chỉ nạp nếu bảng Orders trống)
IF NOT EXISTS (SELECT 1 FROM dbo.Orders)
BEGIN
    INSERT INTO dbo.Orders (id, order_date, customer_id, customer_name, created_by, subtotal, discount, vat_rate, vat_amount, total, payment_method, amount_paid, change_amount, status)
    VALUES
        (N'DH1001', DATEADD(DAY, -2, SYSUTCDATETIME()), N'c1', N'Nguyễn Minh Anh', N'staff', 122000, 0,     8, 9760,  131760, N'Tiền mặt',     150000, 18240, N'Hoàn thành'),
        (N'DH1002', DATEADD(DAY, -1, SYSUTCDATETIME()), N'c2', N'Trần Hoàng Nam',  N'staff', 255000, 15000, 8, 19200, 259200, N'Chuyển khoản', 259200, 0,     N'Hoàn thành'),
        (N'DH1003', SYSUTCDATETIME(),                   N'c3', N'Lê Thị Thu Hương',N'admin', 233000, 10000, 8, 17840, 240840, N'Chuyển khoản', 240840, 0,     N'Hoàn thành');

    INSERT INTO dbo.OrderItems (order_id, product_id, product_name, unit_price, qty)
    VALUES
        (N'DH1001', N'p1', N'Cà phê sữa đá', 29000, 2),
        (N'DH1001', N'p4', N'Bánh sừng bò bơ tỏi', 32000, 2),
        (N'DH1002', N'p7', N'Bình giữ nhiệt 500ml', 185000, 1),
        (N'DH1002', N'p2', N'Trà đào cam sả', 35000, 2),
        (N'DH1003', N'p1', N'Cà phê sữa đá', 29000, 3),
        (N'DH1003', N'p2', N'Trà đào cam sả', 35000, 2),
        (N'DH1003', N'p5', N'Bánh quy socola hạnh nhân', 38000, 2);
END
GO
