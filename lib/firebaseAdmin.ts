import type { App } from 'firebase-admin/app';
import type { Firestore, FieldValue as FirestoreFieldValue } from 'firebase-admin/firestore';
import type { Auth } from 'firebase-admin/auth';

if (typeof window !== 'undefined') {
  throw new Error('lib/firebaseAdmin must only be imported on the server.');
}

function stripQuotesAndComma(raw?: string): string | undefined {
  if (!raw) return undefined;
  let trimmed = raw.trim();
  // Strip accidental trailing inline .env comments (e.g. `sign-today-website   # comment`)
  if (!trimmed.startsWith('{')) {
    trimmed = trimmed.replace(/\s+#[^\r\n]*$/, '').trim();
  }
  if (trimmed.endsWith(',')) {
    trimmed = trimmed.slice(0, -1).trim();
  }
  while (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    trimmed = trimmed.slice(1, -1).trim();
  }
  return trimmed || undefined;
}

/**
 * Normalizes private keys pasted into .env.local or Vercel Environment Variables
 * (handles escaped \\n / \\\\n, CRLF, surrounding quotes, space-flattened PEMs, or JSON blobs).
 */
export function normalizePrivateKey(raw?: string): string | undefined {
  const unquoted = stripQuotesAndComma(raw);
  if (!unquoted) return undefined;

  let candidate = unquoted;

  // Support pasting an entire service-account JSON object accidentally
  if (candidate.startsWith('{')) {
    try {
      const parsed = JSON.parse(candidate) as { private_key?: unknown };
      if (typeof parsed.private_key === 'string' && parsed.private_key.trim()) {
        candidate = parsed.private_key.trim();
      }
    } catch {
      // Fall through to PEM normalization
    }
  }

  candidate = candidate
    .replace(/\\r\\n/g, '\n')
    .replace(/\r\n/g, '\n')
    .replace(/\\+n/g, '\n')
    .trim();

  // Extract the exact PEM block so trailing inline comments (e.g. `# full PEM...`) never corrupt OpenSSL parsing
  const pemMatch = candidate.match(
    /(-----BEGIN [A-Z0-9 ]+-----)([\s\S]+?)(-----END [A-Z0-9 ]+-----)/
  );
  if (pemMatch) {
    const [, header, body, footer] = pemMatch;
    if (!body.includes('\n')) {
      const cleanBody = body.replace(/\s+/g, '');
      const wrapped = cleanBody.match(/.{1,64}/g)?.join('\n') || cleanBody;
      return `${header}\n${wrapped}\n${footer}\n`;
    }
    const cleanLines = body
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .join('\n');
    return `${header}\n${cleanLines}\n${footer}`;
  }

  return candidate;
}

function resolveAdminCredentials() {
  const adminProjectId = stripQuotesAndComma(process.env.FIREBASE_ADMIN_PROJECT_ID);
  const publicProjectId = stripQuotesAndComma(process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID);
  const projectId = adminProjectId || publicProjectId;
  const clientEmail = stripQuotesAndComma(process.env.FIREBASE_ADMIN_CLIENT_EMAIL);
  const privateKey = normalizePrivateKey(process.env.FIREBASE_ADMIN_PRIVATE_KEY);
  const projectMismatch = Boolean(
    adminProjectId && publicProjectId && adminProjectId !== publicProjectId
  );
  return { projectId, clientEmail, privateKey, projectMismatch };
}

export function hasAdminSdkCredentials(): boolean {
  const { projectId, clientEmail, privateKey } = resolveAdminCredentials();
  return Boolean(projectId && clientEmail && privateKey);
}

export const isAdminSdkConfigured = hasAdminSdkCredentials();

/**
 * Lazily loads `firebase-admin/app` and initializes the Admin App on first call.
 * Zero external `firebase-admin` modules load at import time so Vercel cold boots cannot fail before try/catch.
 */
export async function getAdminApp(): Promise<App> {
  const { projectId, clientEmail, privateKey, projectMismatch } = resolveAdminCredentials();
  if (!projectId || !clientEmail || !privateKey) {
    const errMsg =
      'Firebase Admin init failed: missing FIREBASE_ADMIN_PROJECT_ID, FIREBASE_ADMIN_CLIENT_EMAIL, or FIREBASE_ADMIN_PRIVATE_KEY.';
    console.error(errMsg);
    throw new Error(errMsg);
  }

  if (projectMismatch) {
    console.warn(
      'Firebase Admin init warning: project mismatch between FIREBASE_ADMIN_PROJECT_ID and NEXT_PUBLIC_FIREBASE_PROJECT_ID.'
    );
  }

  if (!privateKey.includes('-----BEGIN') || !privateKey.includes('-----END')) {
    const pemErrMsg =
      'Firebase Admin init failed: invalid FIREBASE_ADMIN_PRIVATE_KEY format (missing PEM BEGIN/END markers).';
    console.error(pemErrMsg);
    throw new Error(pemErrMsg);
  }

  let appMod: typeof import('firebase-admin/app');
  try {
    appMod = await import('firebase-admin/app');
  } catch (loadErr: any) {
    const loadMsg = `Firebase Admin module load failed: ${loadErr?.message || 'unable to import firebase-admin/app'}`;
    console.error(loadMsg);
    throw new Error(loadMsg);
  }

  const existing = appMod.getApps()[0];
  if (existing) {
    return existing;
  }

  try {
    return appMod.initializeApp({
      credential: appMod.cert({
        projectId,
        clientEmail,
        privateKey,
      }),
    });
  } catch (err: any) {
    const rawMsg = String(err?.message || '');
    const reason = /pem|key|asn|private/i.test(rawMsg)
      ? 'invalid FIREBASE_ADMIN_PRIVATE_KEY format'
      : 'invalid service-account credentials';
    const safeMsg = `Firebase Admin init failed: ${reason}.`;
    console.error(safeMsg);
    throw new Error(safeMsg);
  }
}

export async function getAdminDb(): Promise<Firestore> {
  const app = await getAdminApp();
  const { getFirestore } = await import('firebase-admin/firestore');
  const dbId = stripQuotesAndComma(process.env.NEXT_PUBLIC_FIREBASE_FIRESTORE_DATABASE_ID);
  return dbId && dbId !== '(default)'
    ? getFirestore(app, dbId)
    : getFirestore(app);
}

export async function getAdminFieldValue(): Promise<typeof FirestoreFieldValue> {
  const { FieldValue } = await import('firebase-admin/firestore');
  return FieldValue;
}

export async function getAdminAuth(): Promise<Auth> {
  const app = await getAdminApp();
  const { getAuth } = await import('firebase-admin/auth');
  return getAuth(app);
}
