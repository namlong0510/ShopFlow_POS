import { getDbPool, sql } from '../config/database';
import { ENV } from '../config/env';
import { AuthUser, UserRole } from '../utils/auth.utils';

export interface LiveUserRecord extends AuthUser {
    isActive: boolean;
    tokenVersion: number;
}

interface CacheItem<T> {
    value: T;
    expiresAt: number;
}

export class RbacCacheService {
    private userCache = new Map<string, CacheItem<LiveUserRecord | null>>();
    private rolePermCache = new Map<string, CacheItem<Set<string>>>();

    private ttlMs = ENV.RBAC_CACHE_TTL_MS;

    invalidateUser(userId: string): void {
        this.userCache.delete(userId);
    }

    invalidateRole(roleCode: string): void {
        this.rolePermCache.delete(roleCode);
    }

    invalidateAll(): void {
        this.userCache.clear();
        this.rolePermCache.clear();
    }

    async getLiveUser(userId: string): Promise<LiveUserRecord | null> {
        const now = Date.now();
        const cached = this.userCache.get(userId);
        if (cached && cached.expiresAt > now) {
            return cached.value;
        }

        const pool = await getDbPool();
        let row: any = null;
        try {
            const res = await pool.request()
                .input('Id', sql.NVarChar(50), userId)
                .query(`
                    SELECT id, username, full_name AS fullName, role_code AS role,
                           customer_id AS customerId, is_active AS isActive,
                           token_version AS tokenVersion
                    FROM dbo.Users
                    WHERE id = @Id
                `);
            row = res.recordset[0] || null;
        } catch {
            // Backward compatibility if migration 09 (token_version column) has not been executed yet
            const res = await pool.request()
                .input('Id', sql.NVarChar(50), userId)
                .query(`
                    SELECT id, username, full_name AS fullName, role_code AS role,
                           customer_id AS customerId, is_active AS isActive
                    FROM dbo.Users
                    WHERE id = @Id
                `);
            row = res.recordset[0] || null;
            if (row) row.tokenVersion = 1;
        }

        const record: LiveUserRecord | null = row
            ? {
                  id: row.id,
                  username: row.username,
                  fullName: row.fullName,
                  role: row.role as UserRole,
                  customerId: row.customerId || null,
                  isActive: Boolean(row.isActive),
                  tokenVersion: Number(row.tokenVersion ?? 1)
              }
            : null;

        this.userCache.set(userId, { value: record, expiresAt: now + this.ttlMs });
        return record;
    }

    async getRolePermissions(roleCode: string): Promise<Set<string>> {
        const now = Date.now();
        const cached = this.rolePermCache.get(roleCode);
        if (cached && cached.expiresAt > now) {
            return cached.value;
        }

        const pool = await getDbPool();
        let rows: Array<{ permissionCode: string }> = [];
        try {
            const res = await pool.request()
                .input('RoleCode', sql.NVarChar(30), roleCode)
                .query(`
                    SELECT rp.permission_code AS permissionCode
                    FROM dbo.RolePermissions rp
                    INNER JOIN dbo.Permissions p ON rp.permission_code = p.permission_code
                    WHERE rp.role_code = @RoleCode AND p.is_active = 1
                `);
            rows = res.recordset;
        } catch {
            // Fallback before migration 09 adds is_active column
            const res = await pool.request()
                .input('RoleCode', sql.NVarChar(30), roleCode)
                .query(`
                    SELECT permission_code AS permissionCode
                    FROM dbo.RolePermissions
                    WHERE role_code = @RoleCode
                `);
            rows = res.recordset;
        }

        const perms = new Set<string>(rows.map((r) => r.permissionCode));
        this.rolePermCache.set(roleCode, { value: perms, expiresAt: now + this.ttlMs });
        return perms;
    }

    async hasPermission(userId: string, permissionCode: string): Promise<boolean> {
        const user = await this.getLiveUser(userId);
        if (!user || !user.isActive) return false;
        const perms = await this.getRolePermissions(user.role);
        return perms.has(permissionCode);
    }

    async getUserPermissions(userId: string): Promise<string[]> {
        const user = await this.getLiveUser(userId);
        if (!user || !user.isActive) return [];
        const perms = await this.getRolePermissions(user.role);
        return Array.from(perms).sort();
    }
}

export const rbacCache = new RbacCacheService();
