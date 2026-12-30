USE ShopFlowPOS;
GO
IF NOT EXISTS (SELECT 1 FROM dbo.Roles WHERE role_code=N'manager')
  INSERT dbo.Roles(role_code,role_name,permissions) VALUES(N'manager',N'Quản lý',N'');
GO
DECLARE @m TABLE(r NVARCHAR(30), p NVARCHAR(80));
INSERT @m SELECT r, value FROM (VALUES
 (N'customer',N'products:read,customers:self,orders:read:self,orders:create:self'),
 (N'staff',N'products:read,inventory:read,customers:read,orders:read,orders:write,invoices:print,payments:write'),
 (N'manager',N'products:read,products:write,products:delete,categories:write,inventory:read,inventory:adjust,customers:read,orders:read,orders:write,invoices:print,payments:write,reports:read,users:manage'),
 (N'admin',N'products:read,products:write,products:delete,categories:write,inventory:read,inventory:adjust,customers:read,customers:write,customers:delete,orders:read,orders:write,invoices:print,payments:write,reports:read,users:manage,server:admin,data:import')
) v(r,list) CROSS APPLY STRING_SPLIT(list,N',');
INSERT dbo.Permissions(permission_code,description)
  SELECT DISTINCT p,p FROM @m WHERE p NOT IN (SELECT permission_code FROM dbo.Permissions);
DELETE dbo.RolePermissions WHERE role_code IN (SELECT r FROM @m);
INSERT dbo.RolePermissions(role_code,permission_code) SELECT r,p FROM @m;
GO
