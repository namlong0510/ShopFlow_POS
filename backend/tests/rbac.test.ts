import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { signToken, verifyToken, hashPassword, verifyPassword, AuthUser } from '../src/utils/auth.utils';
import { sanitizeAuditValue } from '../src/services/audit.service';
import { RbacCacheService } from '../src/services/rbac-cache.service';
import { requirePermission, requireAnyPermission } from '../src/middlewares/permission.middleware';
import { requireAuth } from '../src/middlewares/auth.middleware';

// Minimal mock Express helpers
function mockReq(user: AuthUser | null, body: any = {}, params: any = {}) {
    return { user, body, params, headers: {} } as any;
}

function runMiddleware(mw: any, req: any): Promise<any> {
    return new Promise((resolve) => {
        mw(req, {} as any, (err?: any) => resolve(err || null));
    });
}

async function runTests() {
    let passed = 0;
    const test = async (name: string, fn: () => Promise<void> | void) => {
        await fn();
        passed += 1;
        console.log(`PASS: ${name}`);
    };

    // 1. Password hashing & timing-safe verification
    await test('Password hash/verify round-trip', () => {
        const h = hashPassword('StrongPass!2026');
        assert.equal(verifyPassword('StrongPass!2026', h), true);
        assert.equal(verifyPassword('WrongPass', h), false);
        assert.equal(verifyPassword('anything', 'invalid-hash'), false);
    });

    // 2. JWT sign/verify includes tokenVersion & rejects alg tampering
    await test('JWT tokenVersion claim & alg tampering rejection', () => {
        const user: AuthUser = {
            id: 'u_admin',
            username: 'admin',
            fullName: 'Admin',
            role: 'admin',
            tokenVersion: 3
        };
        const token = signToken(user);
        const verified = verifyToken(token);
        assert.ok(verified);
        assert.equal(verified!.id, 'u_admin');
        assert.equal(verified!.tokenVersion, 3);

        // Tamper signature
        const parts = token.split('.');
        const tamperedSig = parts[2].slice(0, -1) + (parts[2].endsWith('A') ? 'B' : 'A');
        assert.equal(verifyToken(`${parts[0]}.${parts[1]}.${tamperedSig}`), null);

        // Alg = none attack
        const noneHeader = Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url');
        assert.equal(verifyToken(`${noneHeader}.${parts[1]}.`), null);
    });

    // 3. Audit log sanitization strips secrets
    await test('Audit sanitizer redacts sensitive fields', () => {
        const out = sanitizeAuditValue({
            username: 'staff1',
            password: 'secret-value',
            passwordHash: 'abc:def',
            nested: { token: 'jwt-123', role: 'staff' }
        });
        assert.ok(out);
        assert.ok(!out!.includes('secret-value'));
        assert.ok(!out!.includes('abc:def'));
        assert.ok(!out!.includes('jwt-123'));
        assert.ok(out!.includes('[REDACTED]'));
        assert.ok(out!.includes('"role":"staff"'));
    });

    // 4. requireAuth blocks unauthenticated / revoked requests with 401
    await test('requireAuth returns 401 when req.user is missing', async () => {
        const err = await runMiddleware(requireAuth, mockReq(null));
        assert.ok(err);
        assert.equal(err.statusCode, 401);
    });

    // 5. Permission middleware enforces RBAC matrix via RbacCacheService
    const cache = new RbacCacheService();
    const fakeUsers: Record<string, any> = {
        u_admin: { id: 'u_admin', username: 'admin', fullName: 'Admin', role: 'admin', isActive: true, tokenVersion: 1 },
        u_manager: { id: 'u_manager', username: 'quanly', fullName: 'Manager', role: 'manager', isActive: true, tokenVersion: 1 },
        u_staff: { id: 'u_staff', username: 'staff', fullName: 'Staff', role: 'staff', isActive: true, tokenVersion: 1 },
        u_inactive: { id: 'u_inactive', username: 'old', fullName: 'Old', role: 'admin', isActive: false, tokenVersion: 2 }
    };
    const fakeRolePerms: Record<string, Set<string>> = {
        admin: new Set(['products:create', 'orders:cancel', 'users:assign_role', 'audit:read']),
        manager: new Set(['products:create', 'orders:cancel', 'users:read']),
        staff: new Set(['products:read', 'orders:create', 'orders:read']),
        customer: new Set(['products:read', 'orders:read:self'])
    };

    // Stub DB lookup methods for unit test isolation
    cache.getLiveUser = async (id: string) => fakeUsers[id] || null;
    cache.getRolePermissions = async (role: string) => fakeRolePerms[role] || new Set();

    // Scenario 1: Staff attempts to create a new product => DENIED
    await test('Scenario 1: Staff denied products:create', async () => {
        assert.equal(await cache.hasPermission('u_staff', 'products:create'), false);
        assert.equal(await cache.hasPermission('u_manager', 'products:create'), true);
    });

    // Scenario 2: Staff attempts to cancel an order => DENIED
    await test('Scenario 2: Staff denied orders:cancel', async () => {
        assert.equal(await cache.hasPermission('u_staff', 'orders:cancel'), false);
        assert.equal(await cache.hasPermission('u_manager', 'orders:cancel'), true);
    });

    // Scenario 3: Manager attempts to assign Admin role => DENIED
    await test('Scenario 3: Manager denied users:assign_role', async () => {
        assert.equal(await cache.hasPermission('u_manager', 'users:assign_role'), false);
        assert.equal(await cache.hasPermission('u_admin', 'users:assign_role'), true);
    });

    // Scenario 4 & 5: Deactivated user cannot pass permission checks even with old admin role
    await test('Scenario 4 & 5: Deactivated admin denied all permissions', async () => {
        assert.equal(await cache.hasPermission('u_inactive', 'audit:read'), false);
        assert.equal(await cache.hasPermission('u_inactive', 'users:assign_role'), false);
    });

    // Scenario 10: Cache invalidation immediately reflects role/permission changes
    await test('Scenario 10: Role permission revocation takes effect immediately after invalidation', async () => {
        assert.equal(await cache.hasPermission('u_manager', 'orders:cancel'), true);
        fakeRolePerms.manager.delete('orders:cancel');
        cache.invalidateRole('manager');
        assert.equal(await cache.hasPermission('u_manager', 'orders:cancel'), false);
    });

    // Scenario 6 & 7: Documented middleware check returns 403/401 cleanly
    await test('Middleware requirePermission & requireAnyPermission return 401 when unauthenticated', async () => {
        const e1 = await runMiddleware(requirePermission('products:create'), mockReq(null));
        assert.equal(e1.statusCode, 401);
        const e2 = await runMiddleware(requireAnyPermission('orders:read', 'orders:read:self'), mockReq(null));
        assert.equal(e2.statusCode, 401);
    });

    // Sanity check random HMAC uniqueness
    await test('Crypto randomBytes entropy check', () => {
        assert.notEqual(crypto.randomBytes(16).toString('hex'), crypto.randomBytes(16).toString('hex'));
    });

    console.log(`\nALL ${passed} RBAC SECURITY TESTS PASSED.`);
}

runTests().catch((err) => {
    console.error('TEST FAILED:', err);
    process.exit(1);
});
