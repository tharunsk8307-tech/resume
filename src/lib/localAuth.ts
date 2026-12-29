import crypto from 'crypto';

const EPHEMERAL_FALLBACK_KEY = crypto.randomBytes(32).toString('hex');
const TOKEN_PREFIX = 'byte.';
const TOKEN_TTL_MS = 24 * 60 * 60 * 1000;

function getSigningKey(): string {
  const configured = process.env['SESSION_SECRET']?.trim();
  return configured || EPHEMERAL_FALLBACK_KEY;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string | null | undefined): boolean {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, keyHex] = storedHash.split(':');
  if (!salt || !keyHex) return false;
  const expected = Buffer.from(keyHex, 'hex');
  const actual = crypto.scryptSync(password, salt, 64);
  if (expected.length !== actual.length) return false;
  return crypto.timingSafeEqual(expected, actual);
}

export function generateOneTimeToken(): { rawToken: string; tokenHash: string } {
  const rawToken = crypto.randomBytes(32).toString('base64url');
  const tokenHash = hashOneTimeToken(rawToken);
  return { rawToken, tokenHash };
}

export function hashOneTimeToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken, 'utf8').digest('hex');
}

export interface SessionTokenPayload {
  uid: string;
  email: string;
  name: string;
  exp: number;
}

export function signSessionToken(payload: { uid: string; email: string; name: string }): string {
  const body: SessionTokenPayload = {
    uid: payload.uid,
    email: payload.email,
    name: payload.name,
    exp: Date.now() + TOKEN_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(body), 'utf8').toString('base64url');
  const signature = crypto
    .createHmac('sha256', getSigningKey())
    .update(encoded)
    .digest('base64url');
  return `${TOKEN_PREFIX}${encoded}.${signature}`;
}

export function isLocalSessionToken(token: string): boolean {
  return token.startsWith(TOKEN_PREFIX);
}

export function verifySessionToken(token: string): SessionTokenPayload | null {
  if (!isLocalSessionToken(token)) return null;
  const raw = token.slice(TOKEN_PREFIX.length);
  const dotIdx = raw.indexOf('.');
  if (dotIdx <= 0) return null;
  const encoded = raw.slice(0, dotIdx);
  const providedSig = raw.slice(dotIdx + 1);
  if (!encoded || !providedSig) return null;

  const expectedSig = crypto
    .createHmac('sha256', getSigningKey())
    .update(encoded)
    .digest('base64url');

  const a = Buffer.from(providedSig, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SessionTokenPayload;
    if (!parsed.uid || !parsed.email || typeof parsed.exp !== 'number') return null;
    if (Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

// Simple bounded sliding-window rate limiter for auth endpoints.
const attempts = new Map<string, number[]>();
const WINDOW_MS = 10 * 60 * 1000;
const MAX_ATTEMPTS = 15;

export function checkAuthRateLimit(key: string): boolean {
  const now = Date.now();
  const prev = (attempts.get(key) ?? []).filter((ts) => now - ts < WINDOW_MS);
  if (prev.length >= MAX_ATTEMPTS) {
    attempts.set(key, prev);
    return false;
  }
  prev.push(now);
  attempts.set(key, prev);
  if (attempts.size > 5000) {
    attempts.clear();
  }
  return true;
}
