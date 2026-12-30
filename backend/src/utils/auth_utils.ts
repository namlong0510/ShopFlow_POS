import crypto from 'crypto';
import dotenv from 'dotenv';

dotenv.config();

export interface AuthUser {
    id: string;
    username: string;
    fullName: string;
    role: 'admin' | 'staff' | 'customer';
    customerId?: string | null;
}

const JWT_SECRET = process.env.JWT_SECRET || 'shopflow-dev-secret-change-me';
const TOKEN_TTL_SECONDS = 60 * 60 * 12;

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

export function signToken(user: AuthUser): string {
    const header = b64urlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
    const now = Math.floor(Date.now() / 1000);
    const body = b64urlEncode(
        JSON.stringify({
            sub: user.id,
            username: user.username,
            fullName: user.fullName,
            role: user.role,
            customerId: user.customerId || null,
            iat: now,
            exp: now + TOKEN_TTL_SECONDS
        })
    );
    const sig = crypto
        .createHmac('sha256', JWT_SECRET)
        .update(`${header}.${body}`)
        .digest('base64')
        .replace(/=/g, '')
        .replace(/\+/g, '-')
        .replace(/\//g, '_');
    return `${header}.${body}.${sig}`;
}

export function verifyToken(token?: string | null): AuthUser | null {
    if (!token) return null;
    const parts = token.split('.');
    if (parts.length !== 3) return null;

    const [header, body, sig] = parts;
    const expected = crypto
        .createHmac('sha256', JWT_SECRET)
        .update(`${header}.${body}`)
        .digest('base64')
        .replace(/=/g, '')
        .replace(/\+/g, '-')
        .replace(/\//g, '_');

    if (sig !== expected) return null;

    try {
        const decoded = JSON.parse(b64urlDecode(body));
        if (decoded.exp && decoded.exp < Math.floor(Date.now() / 1000)) return null;
        return {
            id: decoded.sub,
            username: decoded.username,
            fullName: decoded.fullName,
            role: decoded.role,
            customerId: decoded.customerId || null
        };
    } catch {
        return null;
    }
}