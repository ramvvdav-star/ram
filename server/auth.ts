import crypto from 'crypto';
import type { NextFunction, Request, Response } from 'express';
import { getStoreStorageInfo, readStore, writeStore } from './store.ts';

const EPHEMERAL_SESSION_SECRET = crypto.randomBytes(32).toString('hex');
export const ADMIN_SESSION_COOKIE = 'ram_admin_session';

function getSessionSecret(): string {
  const explicit = process.env.SESSION_SECRET?.trim();
  if (explicit) return explicit;
  const envPass = process.env.ADMIN_PASSCODE?.trim();
  if (envPass) {
    return crypto.createHmac('sha256', 'ram-portfolio-session-key-v1').update(envPass).digest('hex');
  }
  return EPHEMERAL_SESSION_SECRET;
}

export function isEnvPasscodeConfigured(): boolean {
  return Boolean(process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim().length > 0);
}

export function isSetupAllowed(): boolean {
  // Never allow anonymous visitors to claim/create an admin password on Vercel deployments.
  // Require ADMIN_PASSCODE in Vercel Environment Variables on live deployments.
  if (isEnvPasscodeConfigured()) return false;
  if (Boolean(process.env.VERCEL)) {
    return false;
  }
  return getStoreStorageInfo().isPersistent;
}

export async function isAdminConfigured(): Promise<boolean> {
  if (isEnvPasscodeConfigured()) return true;
  const store = await readStore();
  return Boolean(store.adminAuth?.hash && store.adminAuth?.salt);
}

export function hashPasscode(passcode: string): { salt: string; hash: string } {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(passcode, salt, 64).toString('hex');
  return { salt, hash };
}

export async function verifyPasscode(candidate: string): Promise<boolean> {
  if (!candidate || typeof candidate !== 'string') return false;
  const envPass = process.env.ADMIN_PASSCODE?.trim();
  if (envPass) {
    const a = crypto.createHash('sha256').update(candidate).digest();
    const b = crypto.createHash('sha256').update(envPass).digest();
    return crypto.timingSafeEqual(a, b);
  }
  const store = await readStore();
  if (!store.adminAuth) return false;
  try {
    const derived = crypto.scryptSync(candidate, store.adminAuth.salt, 64);
    const stored = Buffer.from(store.adminAuth.hash, 'hex');
    if (derived.length !== stored.length) return false;
    return crypto.timingSafeEqual(derived, stored);
  } catch {
    return false;
  }
}

export async function claimFirstRunAdminPasscode(passcode: string): Promise<boolean> {
  if (!isSetupAllowed() || (await isAdminConfigured())) {
    return false;
  }
  const store = await readStore();
  const { salt, hash } = hashPasscode(passcode);
  store.adminAuth = {
    salt,
    hash,
    createdAt: new Date().toISOString(),
  };
  await writeStore(store);
  return true;
}

interface TokenPayload {
  role: 'admin';
  iat: number;
  exp: number;
}

export function issueAdminToken(): string {
  const now = Math.floor(Date.now() / 1000);
  const payload: TokenPayload = {
    role: 'admin',
    iat: now,
    exp: now + 60 * 60 * 8, // 8 hours
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', getSessionSecret()).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyAdminToken(token: string): boolean {
  if (!token || typeof token !== 'string') return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return false;
  const expectedSig = crypto.createHmac('sha256', getSessionSecret()).update(encoded).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return false;
  }
  try {
    const decoded = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as TokenPayload;
    const now = Math.floor(Date.now() / 1000);
    return decoded.role === 'admin' && typeof decoded.exp === 'number' && decoded.exp > now;
  } catch {
    return false;
  }
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      try {
        out[key] = decodeURIComponent(val);
      } catch {
        out[key] = val;
      }
    }
  }
  return out;
}

function isHttpsRequest(req: Request): boolean {
  if (req.secure) return true;
  const proto = req.headers['x-forwarded-proto'];
  if (typeof proto === 'string' && proto.split(',')[0].trim() === 'https') {
    return true;
  }
  return Boolean(process.env.VERCEL);
}

export function setAdminSessionCookie(req: Request, res: Response, token: string): void {
  const encoded = encodeURIComponent(token);
  const https = isHttpsRequest(req);
  const attrs = https
    ? 'Path=/; Max-Age=28800; HttpOnly; Secure; SameSite=None; Partitioned'
    : 'Path=/; Max-Age=28800; HttpOnly; SameSite=Lax';
  res.setHeader('Set-Cookie', `${ADMIN_SESSION_COOKIE}=${encoded}; ${attrs}`);
}

export function clearAdminSessionCookie(req: Request, res: Response): void {
  const https = isHttpsRequest(req);
  const attrs = https
    ? 'Path=/; Max-Age=0; HttpOnly; Secure; SameSite=None; Partitioned'
    : 'Path=/; Max-Age=0; HttpOnly; SameSite=Lax';
  res.setHeader('Set-Cookie', `${ADMIN_SESSION_COOKIE}=; ${attrs}`);
}

function passesCookieCsrfCheck(req: Request): boolean {
  const method = req.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') return true;
  if (req.headers['x-requested-with'] === 'XMLHttpRequest') return true;
  const origin = req.headers.origin;
  const host = (req.headers['x-forwarded-host'] || req.headers.host || '').toString().split(',')[0].trim();
  if (origin && host) {
    try {
      return new URL(origin).host === host;
    } catch {
      return false;
    }
  }
  return false;
}

export function extractAdminToken(req: Request): { token: string | null; viaCookie: boolean } {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const bearer = authHeader.slice('Bearer '.length).trim();
    if (bearer) return { token: bearer, viaCookie: false };
  }
  const cookies = parseCookies(req.headers.cookie);
  const cookieToken = cookies[ADMIN_SESSION_COOKIE];
  if (cookieToken) return { token: cookieToken, viaCookie: true };
  return { token: null, viaCookie: false };
}

export function requireAdminAuth(req: Request, res: Response, next: NextFunction): void {
  const { token, viaCookie } = extractAdminToken(req);
  if (!token) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  if (viaCookie && !passesCookieCsrfCheck(req)) {
    res.status(403).json({ error: 'Cross-origin mutation rejected.' });
    return;
  }
  if (!verifyAdminToken(token)) {
    res.status(401).json({ error: 'Invalid or expired admin session.' });
    return;
  }
  next();
}
