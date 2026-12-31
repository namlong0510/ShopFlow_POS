import { getDbPool, sql } from '../config/database';
import { AuthUser } from '../utils/auth.utils';

const SENSITIVE_KEYS = new Set([
    'password',
    'passwordhash',
    'password_hash',
    'token',
    'jwt',
    'secret',
    'authorization',
    'apikey',
    'api_key'
]);

export function sanitizeAuditValue(value: unknown): string | null {
    if (value === undefined || value === null) return null;
    if (typeof value === 'string') return value.slice(0, 4000);
    if (typeof value === 'number' || typeof value === 'boolean') return String(value);

    const scrub = (obj: unknown): unknown => {
        if (obj === null || typeof obj !== 'object') return obj;
        if (Array.isArray(obj)) return obj.map(scrub);
        const out: Record<string, unknown> = {};
        for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
            if (SENSITIVE_KEYS.has(k.toLowerCase())) {
                out[k] = '[REDACTED]';
            } else {
                out[k] = scrub(v);
            }
        }
        return out;
    };

    try {
        return JSON.stringify(scrub(value)).slice(0, 4000);
    } catch {
        return '[UNSERIALIZABLE]';
    }
}

export interface AuditEntry {
    actor: AuthUser;
    action: string;
    actionType?: string;
    resourceType: string;
    resourceId?: string | null;
    oldValue?: unknown;
    newValue?: unknown;
    note?: string;
    ipAddress?: string | null;
}

export async function logAudit(entry: AuditEntry): Promise<void> {
    try {
        const pool = await getDbPool();
        const actionType = entry.actionType || entry.action.split(':').pop()?.toUpperCase() || 'ACTION';
        await pool.request()
            .input('ActorUser', sql.NVarChar(80), entry.actor.username)
            .input('ActorRole', sql.NVarChar(30), entry.actor.role)
            .input('ActionType', sql.NVarChar(50), actionType.slice(0, 50))
            .input('TargetTable', sql.NVarChar(80), entry.resourceType.slice(0, 80))
            .input('TargetId', sql.NVarChar(50), entry.resourceId ? String(entry.resourceId).slice(0, 50) : null)
            .input('OldValue', sql.NVarChar(sql.MAX), sanitizeAuditValue(entry.oldValue))
            .input('NewValue', sql.NVarChar(sql.MAX), sanitizeAuditValue(entry.newValue))
            .input('Note', sql.NVarChar(255), entry.note ? entry.note.slice(0, 255) : null)
            .input('ActorUserId', sql.NVarChar(50), entry.actor.id)
            .input('Action', sql.NVarChar(80), entry.action.slice(0, 80))
            .input('ResourceType', sql.NVarChar(80), entry.resourceType.slice(0, 80))
            .input('ResourceId', sql.NVarChar(80), entry.resourceId ? String(entry.resourceId).slice(0, 80) : null)
            .input('IpAddress', sql.NVarChar(64), entry.ipAddress ? entry.ipAddress.slice(0, 64) : null)
            .execute('dbo.sp_LogAudit');
    } catch (err: any) {
        // Fallback so audit logging failure does not silently drop business transactions when SP isn't migrated yet
        console.warn('[AuditService] Could not write audit log:', err?.message || err);
    }
}
