import crypto from 'crypto';
import { ENV } from '../config/env';

export type UserRole = 'admin' | 'manager' | 'staff' | 'customer';

export interface AuthUser {
    id: string;
    username: string;
    fullName: string;
    role: UserRole;
    customerId?: string | null;
    tokenVersion?: number;
}

export interface TokenPayload {
    sub: string;
    username: string;
    fullName: string;
    role: UserRole;
    customerId: string | null;
    ver: number;
    iat: number;
    exp: number;
}

export function hashPassword(password: string): string {
    const salt = crypto.randomBytes(16).toString('hex');
    const derived = crypto.scryptSync(String(password), salt, 64).toString('hex');
    return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
    if (!storedHash || !storedHash.includes(':')) return false;
    const [salt, keyHex] = storedHash.split(':');
    const derived = crypto.scryptSync(String(password), salt, 64);
    const keyBuf = Buffer.from(keyHex, 'hex');
    return derived.length === keyBuf.length && crypto.timingSafeEqual(derived, keyBuf);
}

function b64urlEncode(input: string): string {
    return Buffer.from(input)
        .toString('base64')
        .replace(/=/g, '')
        .replace(/\+/g, '-')
        .replace(/\//g, '_');
}

function b64urlDecode(str: string): string {
    const padded = str.replace(/-/g, '+').replace(/_/g, '/');
    return Buffer.from(padded + '='.repeat((4 - (padded.length % 4)) % 4), 'base64').toString('utf8');
}

function computeHmacSignature(data: string): string {
    return crypto
        .createHmac('sha256', ENV.JWT_SECRET)
        .update(data)
        .digest('base64')
        .replace(/=/g, '')
        .replace(/\+/g, '-')
        .replace(/\//g, '_');
}

export function signToken(user: AuthUser): string {
    const header = b64urlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
    const now = Math.floor(Date.now() / 1000);
    const payload: TokenPayload = {
        sub: user.id,
        username: user.username,
        fullName: user.fullName,
        role: user.role,
        customerId: user.customerId || null,
        ver: user.tokenVersion ?? 1,
        iat: now,
        exp: now + ENV.JWT_TTL_SECONDS
    };
    const body = b64urlEncode(JSON.stringify(payload));
    const sig = computeHmacSignature(`${header}.${body}`);
    return `${header}.${body}.${sig}`;
}

export function verifyToken(token?: string | null): AuthUser | null {
    if (!token) return null;
    const parts = token.split('.');
    if (parts.length !== 3) return null;

    const [headerB64, bodyB64, sigB64] = parts;
    const expectedB64 = computeHmacSignature(`${headerB64}.${bodyB64}`);

    const sigBuf = Buffer.from(sigB64);
    const expectedBuf = Buffer.from(expectedB64);
    if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
        return null;
    }

    try {
        const header = JSON.parse(b64urlDecode(headerB64));
        if (header?.alg !== 'HS256' || (header?.typ && header.typ !== 'JWT')) {
            return null;
        }

        const decoded = JSON.parse(b64urlDecode(bodyB64)) as Partial<TokenPayload>;
        if (!decoded.sub || !decoded.username || !decoded.role) return null;
        if (decoded.exp && decoded.exp < Math.floor(Date.now() / 1000)) return null;

        return {
            id: decoded.sub,
            username: decoded.username,
            fullName: decoded.fullName || decoded.username,
            role: decoded.role,
            customerId: decoded.customerId || null,
            tokenVersion: typeof decoded.ver === 'number' ? decoded.ver : 1
        };
    } catch {
        return null;
    }
}
