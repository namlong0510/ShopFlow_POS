# ShopFlow POS — RBAC & Authorization Architecture

## 1. Architecture Overview

ShopFlow POS enforces Role-Based Access Control (RBAC) using SQL Server as the single source of truth:

```text
Users (role_code, is_active, token_version)
  -> Roles (role_code, role_name, is_system)
  -> RolePermissions (role_code, permission_code)
  -> Permissions (permission_code, resource, action, is_active)
```

- **Legacy `dbo.Roles.permissions` CSV** is deprecated and no longer read by authorization logic.
- **Permission naming convention**: `resource:action` (with `:self` suffix only for customer self-service operations).
- **JWT + DB consistency**: Every JWT includes a `ver` (`token_version`) claim and is verified using `crypto.timingSafeEqual` with strict `alg === 'HS256'` validation. On every request, `attachUser` reconciles the token against live DB state (`is_active`, `role_code`, `token_version`) via `RbacCacheService` (15-second TTL, explicitly invalidated on role change, deactivation, or role-permission update).
- **Fail-closed middleware**: `requirePermission(code)` and `requireAnyPermission(...codes)` return `401` for unauthenticated/revoked tokens and `403` for authenticated users missing the required permission.
- **Audit logging**: `audit.service.ts` writes structured entries (`actor_user_id`, `action`, `resource_type`, `resource_id`, sanitized `old_value`/`new_value`, `ip_address`) to `dbo.AuditLogs` via `dbo.sp_LogAudit`, automatically redacting `password`, `passwordHash`, `token`, `jwt`, and `secret`.

## 2. Database Relationship Diagram

```mermaid
erDiagram
    Roles ||--o{ Users : "assigned to"
    Roles ||--o{ RolePermissions : "grants"
    Permissions ||--o{ RolePermissions : "mapped via"
    Users ||--o{ Orders : "creates (created_by_user_id)"
    Users ||--o{ AuditLogs : "acts (actor_user_id)"
    Customers ||--o{ Users : "linked profile"
    Customers ||--o{ Orders : "places"

    Roles {
        nvarchar role_code PK
        nvarchar role_name
        bit is_system
    }
    Permissions {
        nvarchar permission_code PK
        nvarchar resource
        nvarchar action
        bit is_active
    }
    RolePermissions {
        nvarchar role_code PK, FK
        nvarchar permission_code PK, FK
        nvarchar granted_by
        datetime2 granted_at
    }
    Users {
        nvarchar id PK
        nvarchar username UK
        nvarchar role_code FK
        bit is_active
        int token_version
    }
    Orders {
        nvarchar id PK
        nvarchar customer_id FK
        nvarchar created_by_user_id FK
        nvarchar status
    }
    AuditLogs {
        int log_id PK
        nvarchar actor_user_id FK
        nvarchar action
        nvarchar resource_type
        nvarchar resource_id
    }
```

## 3. Permission Matrix

| Permission | Admin | Manager | Staff | Customer |
|---|:---:|:---:|:---:|:---:|
| `products:read` | Yes | Yes | Yes | Yes (no `cost`/`stock`) |
| `products:create` | Yes | Yes | No | No |
| `products:update` | Yes | Yes | No | No |
| `products:delete` | Yes | Yes | No | No |
| `categories:read` | Yes | Yes | Yes | Yes |
| `categories:manage` | Yes | Yes | No | No |
| `inventory:read` | Yes | Yes | Yes | No |
| `inventory:adjust` | Yes | Yes | Yes | No |
| `customers:read` | Yes | Yes | Yes | No |
| `customers:create` | Yes | Yes | Yes | No |
| `customers:update` | Yes | Yes | Yes | No |
| `customers:delete` | Yes | Yes | No | No |
| `customers:self` | No | No | No | Yes |
| `orders:read` | Yes | Yes | Yes (own only) | No |
| `orders:create` | Yes | Yes | Yes | No |
| `orders:cancel` | Yes | Yes | No | No |
| `orders:read:self` | No | No | No | Yes |
| `orders:create:self` | No | No | No | Yes |
| `payments:process` | Yes | Yes | Yes | No |
| `reports:read` | Yes | Yes | No | No |
| `reports:export` | Yes | Yes | No | No |
| `users:read` | Yes | Yes (staff only) | No | No |
| `users:create` | Yes | Yes (staff only) | No | No |
| `users:update` | Yes | Yes (staff only) | No | No |
| `users:deactivate` | Yes | Yes (staff only) | No | No |
| `users:assign_role` | Yes | No | No | No |
| `roles:manage` | Yes | No | No | No |
| `audit:read` | Yes | No | No | No |
| `settings:manage` | Yes | No | No | No |

## 4. API Authorization Summary

| Method & Endpoint | Middleware / Guard | Scoping / Additional Rule |
|---|---|---|
| `GET /api/products`, `/:id` | Public | Strips `cost` and `stock` unless caller has `inventory:read` |
| `POST /api/products` | `requirePermission('products:create')` | — |
| `PUT /api/products/:id` | `requirePermission('products:update')` | — |
| `DELETE /api/products/:id` | `requirePermission('products:delete')` | Soft delete |
| `POST /api/categories` | `requirePermission('categories:manage')` | — |
| `GET /api/inventory/low-stock` | `requirePermission('inventory:read')` | — |
| `PATCH /api/inventory/:productId/adjust` | `requirePermission('inventory:adjust')` | Writes audit log |
| `GET /api/customers`, `/:id` | `requirePermission('customers:read')` | — |
| `POST /api/customers` | `requirePermission('customers:create')` | — |
| `PUT /api/customers/:id` | `requirePermission('customers:update')` | — |
| `DELETE /api/customers/:id` | `requirePermission('customers:delete')` | — |
| `GET /api/orders` | `requirePermission('orders:read')` | Staff restricted to own created orders |
| `POST /api/orders` | `requirePermission('orders:create')` | Recomputes product prices from `dbo.Products` inside transaction |
| `POST /api/orders/:id/cancel` | `requirePermission('orders:cancel')` | Restores stock in transaction + audit log |
| `GET /api/orders/:id/invoice` | `requireAnyPermission('orders:read', 'orders:read:self')` | Staff: own order only; Customer: own `customerId` only |
| `POST /api/payments` | `requirePermission('payments:process')` | — |
| `GET /api/reports/profit`, `/product-sales` | `requirePermission('reports:read')` | — |
| `GET /api/reports/orders-csv` | `requirePermission('reports:export')` | — |
| `GET /api/reports/inventory-movements` | `requirePermission('inventory:read')` | — |
| `GET /api/shop/catalog` | Public | Calls `dbo.sp_GetCatalogForCustomer` (no `cost`/`stock`) |
| `GET /api/shop/my-orders` | `requirePermission('orders:read:self')` | Filtered by `req.user.customerId` |
| `PUT /api/shop/my-profile` | `requirePermission('customers:self')` | Scoped to `req.user.customerId` |
| `POST /api/shop/buy` | `requirePermission('orders:create:self')` | Uses DB prices + stock lock (`UPDLOCK, ROWLOCK`) |
| `GET /api/admin/users` | `requirePermission('users:read')` | Manager sees `staff` only |
| `POST /api/admin/users` | `requirePermission('users:create')` | Manager can only create `staff`; audit log |
| `PATCH /api/admin/users/:id` | `requirePermission('users:update')` | Rejects `role`/`permissions` mass assignment; audit log |
| `PATCH /api/admin/users/:id/status` | `requirePermission('users:deactivate')` | Protects last active Admin; increments `token_version`; audit log |
| `PATCH /api/admin/users/:id/role` | `requirePermission('users:assign_role')` | Admin only; blocks self-demotion & last active Admin; increments `token_version` |
| `GET /api/admin/roles` | `requirePermission('roles:manage')` | Admin only |
| `PUT /api/admin/roles/:roleCode/permissions` | `requirePermission('roles:manage')` | Transactional replace + cache invalidation + audit log |
| `GET /api/admin/audit-logs` | `requirePermission('audit:read')` | Filterable by `resourceType`, `actor`, `limit` |
| `GET /api/admin/server-status`, `PUT /api/admin/settings`, `POST /api/admin/products/bulk-import` | `requirePermission('settings:manage')` | Admin only; settings & import logged |

## 5. Migration & Rollback Instructions

### Apply Migration
1. Back up the `ShopFlowPOS` SQL Server database.
2. Execute `database/09_rbac_redesign.sql` against `ShopFlowPOS` (idempotent and additive; safe to re-run).
3. Verify the trailing query prints active permission counts per role (`customer: 5`, `staff: 10`, `manager: 22`, `admin: 26`).

### Rollback
1. Execute `database/09_rbac_redesign_rollback.sql`.
2. If you need the legacy pre-Phase-3 permission matrix, re-run `database/08_fix_permissions.sql`.

## 6. Multi-Store Migration Path (Future Scope)

ShopFlow POS is currently single-store (`dbo.StoreSettings.setting_id = 1`). When multi-store support is needed:
1. Create `dbo.Stores (store_id, name, is_active)`.
2. Add nullable `store_id` FK to `Users`, `Products`, `Orders`, and `Customers`, backfilled to a default store (`'default'`).
3. Extend `AuthUser` with `storeId` (loaded from DB, never trusted from JWT).
4. Add a reusable `assertStoreScope(actor, targetStoreId)` guard in product, inventory, order, and admin services.

## 7. Security Testing & Deployment Checklist

- [ ] Set a strong random `JWT_SECRET` (>= 32 chars) in production `.env`.
- [ ] Set `NODE_ENV=production` and `SEED_DEMO_USERS=false` in production.
- [ ] Run `database/09_rbac_redesign.sql` before deploying the updated backend.
- [ ] Run `npm run build` in both `backend/` and `frontend/`.
- [ ] Run `npx ts-node tests/rbac.test.ts` in `backend/`.
- [ ] Remove legacy duplicate files (`auth_controller.ts`, `auth_routes.ts`, `auth_utils.ts`, `permission_middleware.ts`) once confirmed unused.
- [ ] Rotate any previously seeded default demo passwords (`admin`, `quanly`, `staff`, `khach1`).

## 8. Remaining Limitations

- **Single-store demo**: Store-level cross-tenant isolation is documented above as a migration path rather than implemented in live schema.
- **In-memory cache scope**: `RbacCacheService` is per-process. If horizontally scaling to multiple backend instances, replace the `Map` with Redis pub/sub invalidation.
- **Live SQL Server verification**: Automated unit tests cover JWT, password hashing, audit redaction, middleware, and cache invalidation; full end-to-end HTTP + SQL Server tests should be run against a staging SQL Server instance after executing `09_rbac_redesign.sql`.
