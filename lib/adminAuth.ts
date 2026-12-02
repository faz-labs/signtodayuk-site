import crypto from 'node:crypto';
import { NextRequest } from 'next/server';
import type { Ratelimit } from '@upstash/ratelimit';
import type { Redis } from '@upstash/redis';
import { getAdminAuth, hasAdminSdkCredentials } from './firebaseAdmin';
import { logAdminAudit as writeAdminAudit } from './db.server';

export interface AdminAuthResult {
  authenticated: boolean;
  identity: string;
  error?: string;
}

export interface DecodedAdminToken {
  uid?: string;
  email?: string;
  admin?: unknown;
}

export type IdTokenVerifier = (idToken: string) => Promise<DecodedAdminToken>;

export interface RateLimitOptions {
  bucket?: 'admin' | 'scrape' | 'upload' | 'upload_order' | 'public_form';
  limit?: number;
  windowSeconds?: number;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  limit: number;
  resetAt: number;
}

const DEFAULT_BUCKET_LIMITS: Record<string, { limit: number; windowSeconds: number }> = {
  admin: { limit: 60, windowSeconds: 60 },
  scrape: { limit: 20, windowSeconds: 60 },
  upload: { limit: 25, windowSeconds: 60 },
  upload_order: { limit: 10, windowSeconds: 60 },
  public_form: { limit: 10, windowSeconds: 60 },
  default: { limit: 60, windowSeconds: 60 },
};

// Cache Upstash Ratelimit instances across warm serverless invocations
const upstashLimiters = new Map<string, Ratelimit>();
let cachedRedisClient: Redis | null = null;

// Fallback sliding-window rate limiter when Upstash Redis env vars are not set
const memoryRateLimitMap = new Map<string, { count: number; resetTime: number }>();

export function clearRateLimitStoreForTests(): void {
  memoryRateLimitMap.clear();
}

async function getUpstashRatelimiter(
  bucket: string,
  limit: number,
  windowSeconds: number
): Promise<Ratelimit | null> {
  const url = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();
  if (!url || !token) return null;

  try {
    const key = `${bucket}:${limit}:${windowSeconds}`;
    const existing = upstashLimiters.get(key);
    if (existing) return existing;

    if (!cachedRedisClient) {
      const { Redis } = await import('@upstash/redis');
      cachedRedisClient = new Redis({ url, token });
    }

    const { Ratelimit } = await import('@upstash/ratelimit');
    const limiter = new Ratelimit({
      redis: cachedRedisClient,
      limiter: Ratelimit.slidingWindow(limit, `${windowSeconds} s`),
      prefix: `signtoday:rl:${bucket}`,
    });

    upstashLimiters.set(key, limiter);
    return limiter;
  } catch (err) {
    console.warn('Invalid Upstash Redis configuration, falling back to memory rate limiter:', err);
    return null;
  }
}

/**
 * Constant-time string comparison using fixed-length SHA-256 digests so neither
 * character content nor token length leaks via timing side-channels.
 */
export function timingSafeEqualStr(a: string, b: string): boolean {
  if (!a || !b) return false;
  const digestA = crypto.createHash('sha256').update(a, 'utf8').digest();
  const digestB = crypto.createHash('sha256').update(b, 'utf8').digest();
  return crypto.timingSafeEqual(digestA, digestB);
}

/**
 * Verifies either a configured ADMIN_API_TOKEN or a Firebase ID token with `{ admin: true }`.
 * Accepts an optional verifier callback for isolated unit testing.
 */
export async function verifyAdminCredentials(
  bearerToken: string,
  xAdminToken: string = '',
  verifyIdTokenFn?: IdTokenVerifier
): Promise<AdminAuthResult> {
  const apiToken = process.env.ADMIN_API_TOKEN?.trim();
  const apiCandidate = bearerToken || xAdminToken;

  if (apiToken && apiCandidate && timingSafeEqualStr(apiCandidate, apiToken)) {
    return { authenticated: true, identity: 'api_token' };
  }

  if (bearerToken) {
    if (!verifyIdTokenFn && !hasAdminSdkCredentials()) {
      return {
        authenticated: false,
        identity: 'anonymous',
        error:
          'Server auth misconfigured: missing FIREBASE_ADMIN_PROJECT_ID, FIREBASE_ADMIN_CLIENT_EMAIL, or FIREBASE_ADMIN_PRIVATE_KEY.',
      };
    }

    try {
      const verifier =
        verifyIdTokenFn ||
        (async (token: string) => (await getAdminAuth()).verifyIdToken(token));

      const decoded = await verifier(bearerToken);
      if (decoded && decoded.admin === true) {
        return {
          authenticated: true,
          identity: decoded.email || decoded.uid || 'admin_user',
        };
      }
      return {
        authenticated: false,
        identity: decoded?.email || decoded?.uid || 'non_admin',
        error: 'Unauthorized: Admin claim required.',
      };
    } catch (err: any) {
      const msg = String(err?.message || '');
      const code = String(err?.code || '');
      if (msg.includes('Firebase Admin')) {
        console.warn('Admin token verification unavailable:', msg);
        return {
          authenticated: false,
          identity: 'anonymous',
          error: `Server auth error: ${msg}`,
        };
      }
      const adminProj = process.env.FIREBASE_ADMIN_PROJECT_ID?.trim() || '';
      const publicProj = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID?.trim() || '';
      const mismatchNote =
        adminProj && publicProj && adminProj !== publicProj
          ? ` [Project mismatch: server="${adminProj}", client="${publicProj}"]`
          : '';
      const safeReason = msg.split('\n')[0].slice(0, 180);
      return {
        authenticated: false,
        identity: 'anonymous',
        error: `Unauthorized: Invalid or expired admin token${mismatchNote}${
          safeReason ? ` (${code ? `${code}: ` : ''}${safeReason})` : ''
        }`,
      };
    }
  }

  return {
    authenticated: false,
    identity: 'anonymous',
    error: 'Unauthorized: Missing admin authentication token. Please sign in to the CMS again.',
  };
}

/**
 * Validates admin requests using Authorization: Bearer <idToken | apiToken> or x-admin-token.
 * Does NOT accept cms_session cookies and has NO development bypass.
 */
export async function verifyAdminAuth(request: NextRequest): Promise<AdminAuthResult> {
  const authHeader = request.headers.get('authorization') || '';
  const bearerMatch = authHeader.match(/^Bearer\s+(.+)$/i);
  const bearer = bearerMatch ? bearerMatch[1].trim() : '';
  const xAdminToken = request.headers.get('x-admin-token')?.trim() || '';

  return verifyAdminCredentials(bearer, xAdminToken);
}

export function extractClientIp(request: NextRequest): string {
  const forwardedFor = request.headers.get('x-forwarded-for');
  if (forwardedFor) {
    const first = forwardedFor.split(',')[0]?.trim();
    if (first) return first;
  }
  const realIp = request.headers.get('x-real-ip')?.trim();
  if (realIp) return realIp;
  return '127.0.0.1';
}

function checkMemoryRateLimit(
  compositeKey: string,
  limit: number,
  windowMs: number
): RateLimitResult {
  const now = Date.now();
  const existing = memoryRateLimitMap.get(compositeKey);

  if (!existing || now > existing.resetTime) {
    const resetAt = now + windowMs;
    memoryRateLimitMap.set(compositeKey, { count: 1, resetTime: resetAt });
    return { allowed: true, remaining: Math.max(0, limit - 1), limit, resetAt };
  }

  if (existing.count >= limit) {
    return { allowed: false, remaining: 0, limit, resetAt: existing.resetTime };
  }

  existing.count += 1;
  return {
    allowed: true,
    remaining: Math.max(0, limit - existing.count),
    limit,
    resetAt: existing.resetTime,
  };
}

/**
 * Distributed rate limiter backed by Upstash Redis when configured,
 * with a clean per-bucket in-memory fallback when Redis env vars are absent.
 */
export async function checkRateLimit(
  request: NextRequest,
  options: RateLimitOptions = {}
): Promise<RateLimitResult> {
  const bucket = options.bucket || 'default';
  const preset = DEFAULT_BUCKET_LIMITS[bucket] || DEFAULT_BUCKET_LIMITS.default;
  const limit = options.limit ?? preset.limit;
  const windowSeconds = options.windowSeconds ?? preset.windowSeconds;
  const ip = extractClientIp(request);

  const upstash = await getUpstashRatelimiter(bucket, limit, windowSeconds);
  if (upstash) {
    try {
      const res = await upstash.limit(`${bucket}:${ip}`);
      return {
        allowed: res.success,
        remaining: res.remaining,
        limit: res.limit,
        resetAt: res.reset,
      };
    } catch (err) {
      console.warn('Upstash rate limit unavailable, falling back to memory store:', err);
    }
  }

  return checkMemoryRateLimit(`${bucket}:${ip}`, limit, windowSeconds * 1000);
}

/**
 * Records an immutable audit log of admin write actions using Firebase Admin SDK.
 */
export async function logAdminAudit(entry: {
  action: string;
  identity: string;
  slug?: string;
  productCount?: number;
  dryRun?: boolean;
  summary: string;
  clientIp?: string;
}): Promise<void> {
  await writeAdminAudit(entry);
}
