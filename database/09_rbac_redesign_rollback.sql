-- ============================================================================
-- SHOPFLOW POS - ROLLBACK FOR 09_rbac_redesign.sql
-- Safely restores permission definitions & removes additive indexes/FKs.
-- Preserves all user accounts, orders, products, and audit logs.
-- ============================================================================
USE ShopFlowPOS;
GO

-- 1. Re-enable legacy permission codes so 08_fix_permissions.sql mappings work
UPDATE dbo.Permissions SET is_active = 1;
GO

-- 2. Restore original sp_GetUserPermissions / sp_HasPermission / sp_AssertPermission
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

-- 3. Drop newly added constraints/indexes (columns kept optional or dropped manually if needed)
IF EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_RolePermissions_PermissionCode' AND object_id = OBJECT_ID(N'dbo.RolePermissions'))
    DROP INDEX IX_RolePermissions_PermissionCode ON dbo.RolePermissions;
IF EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_Orders_CreatedByUserId' AND object_id = OBJECT_ID(N'dbo.Orders'))
    DROP INDEX IX_Orders_CreatedByUserId ON dbo.Orders;
IF EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = N'FK_Orders_CreatedByUser' AND parent_object_id = OBJECT_ID(N'dbo.Orders'))
    ALTER TABLE dbo.Orders DROP CONSTRAINT FK_Orders_CreatedByUser;
IF EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = N'FK_AuditLogs_ActorUser' AND parent_object_id = OBJECT_ID(N'dbo.AuditLogs'))
    ALTER TABLE dbo.AuditLogs DROP CONSTRAINT FK_AuditLogs_ActorUser;
GO

-- NOTE: To restore the exact pre-09 RolePermissions matrix, re-run database/08_fix_permissions.sql after this script.
