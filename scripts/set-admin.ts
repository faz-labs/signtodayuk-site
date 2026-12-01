/**
 * Grants or revokes the Firebase Auth `{ admin: true }` custom claim for a CMS admin user.
 *
 * Usage:
 *   npx tsx scripts/set-admin.ts <firebase-user-uid>
 *   npx tsx scripts/set-admin.ts <firebase-user-uid> --revoke
 */
import fs from 'node:fs';
import path from 'node:path';

function loadEnvFile(filename: string) {
  const fullPath = path.resolve(process.cwd(), filename);
  if (!fs.existsSync(fullPath)) return;
  const lines = fs.readFileSync(fullPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIndex = trimmed.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = trimmed.slice(0, eqIndex).trim();
    const value = trimmed.slice(eqIndex + 1).trim();
    if (process.env[key] === undefined) {
      process.env[key] = value;
    }
  }
}

loadEnvFile('.env.local');
loadEnvFile('.env');

async function main() {
  const uid = process.argv[2]?.trim();
  const isRevoke = process.argv.includes('--revoke');

  if (!uid || uid.startsWith('--')) {
    console.error('Usage: npx tsx scripts/set-admin.ts <uid> [--revoke]');
    process.exit(1);
  }

  const { getAdminAuth } = await import('../lib/firebaseAdmin');
  const auth = await getAdminAuth();

  const existingUser = await auth.getUser(uid);
  const existingClaims = existingUser.customClaims || {};
  const nextClaims = isRevoke
    ? Object.fromEntries(Object.entries(existingClaims).filter(([k]) => k !== 'admin'))
    : { ...existingClaims, admin: true };

  await auth.setCustomUserClaims(uid, nextClaims);
  const updatedUser = await auth.getUser(uid);

  console.log(
    isRevoke
      ? `Revoked admin claim for UID "${uid}" (${updatedUser.email || 'no email'}).`
      : `Granted admin: true claim for UID "${uid}" (${updatedUser.email || 'no email'}).`
  );
  console.log('Current customClaims:', updatedUser.customClaims || {});
  console.log('Note: The user must sign out and sign in again (or force ID token refresh) to pick up the new claim.');
}

main().catch((err) => {
  console.error('Failed to update admin custom claim:', err?.message || err);
  process.exit(1);
});
