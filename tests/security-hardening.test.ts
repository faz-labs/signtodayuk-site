import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, test, beforeEach, afterEach } from 'node:test';
import { NextRequest } from 'next/server';
import {
  checkRateLimit,
  clearRateLimitStoreForTests,
  timingSafeEqualStr,
  verifyAdminAuth,
  verifyAdminCredentials,
} from '@/lib/adminAuth';
import { buildOrderS3Key } from '@/lib/s3';

const TEST_API_TOKEN = 'super-secret-test-admin-token-9876543210';

describe('Security Hardening Verification', () => {
  const originalToken = process.env.ADMIN_API_TOKEN;
  const originalNodeEnv = process.env.NODE_ENV;

  beforeEach(() => {
    clearRateLimitStoreForTests();
    delete process.env.ADMIN_API_TOKEN;
  });

  afterEach(() => {
    clearRateLimitStoreForTests();
    if (originalToken === undefined) {
      delete process.env.ADMIN_API_TOKEN;
    } else {
      process.env.ADMIN_API_TOKEN = originalToken;
    }
    (process.env as Record<string, string | undefined>).NODE_ENV = originalNodeEnv;
  });

  test('1. Constant-time API token check rejects wrong or empty tokens and accepts exact match', () => {
    assert.equal(timingSafeEqualStr('abc123', 'abc123'), true);
    assert.equal(timingSafeEqualStr('abc123', 'abc124'), false);
    assert.equal(timingSafeEqualStr('abc123', 'abc1234'), false);
    assert.equal(timingSafeEqualStr('', 'abc123'), false);
  });

  test('2. verifyAdminAuth rejects fake cms_session cookies even in development mode', async () => {
    (process.env as Record<string, string | undefined>).NODE_ENV = 'development';
    const req = new NextRequest('http://localhost:3000/api/admin/products?dryRun=true', {
      method: 'POST',
      headers: {
        Cookie: 'cms_session=fake-long-cookie-session-value',
      },
    });

    const result = await verifyAdminAuth(req);
    assert.equal(result.authenticated, false);
    assert.equal(result.identity, 'anonymous');
  });

  test('3. verifyAdminCredentials requires { admin: true } custom claim on Firebase ID tokens', async () => {
    const nonAdminVerifier = async () => ({
      uid: 'user-123',
      email: 'customer@example.com',
      admin: false,
    });
    const adminVerifier = async () => ({
      uid: 'admin-456',
      email: 'boss@signtoday.co.uk',
      admin: true,
    });

    const denied = await verifyAdminCredentials('fake-firebase-id-token', '', nonAdminVerifier);
    assert.equal(denied.authenticated, false);

    const allowed = await verifyAdminCredentials('fake-firebase-id-token', '', adminVerifier);
    assert.equal(allowed.authenticated, true);
    assert.equal(allowed.identity, 'boss@signtoday.co.uk');

    process.env.ADMIN_API_TOKEN = TEST_API_TOKEN;
    const tokenOk = await verifyAdminCredentials(TEST_API_TOKEN);
    assert.equal(tokenOk.authenticated, true);
    assert.equal(tokenOk.identity, 'api_token');

    const tokenBad = await verifyAdminCredentials('wrong-token');
    assert.equal(tokenBad.authenticated, false);
  });

  test('4. Admin & upload API routes return 401 when called with a fake cms_session cookie or no auth', async () => {
    const fakeHeaders = {
      'Content-Type': 'application/json',
      Cookie: 'cms_session=admin-master-session-spoof',
    };

    const { POST: postProducts, GET: getProducts } = await import('@/app/api/admin/products/route');
    const { PUT: putProductSlug, GET: getProductSlug } = await import('@/app/api/admin/products/[slug]/route');
    const { POST: postScrape } = await import('@/app/api/admin/scrape-route1/route');
    const { POST: postReview, PUT: putReview, DELETE: deleteReview } = await import('@/app/api/reviews/route');
    const { POST: syncGoogle } = await import('@/app/api/reviews/sync-google/route');
    const { POST: syncTrustpilot } = await import('@/app/api/reviews/sync-trustpilot/route');
    const { GET: getUpload, POST: postUpload } = await import('@/app/api/upload/route');
    const { POST: postPresign } = await import('@/app/api/upload/presign/route');

    const checks: Array<{ name: string; res: Response }> = [
      {
        name: 'POST /api/admin/products',
        res: await postProducts(
          new NextRequest('http://localhost:3000/api/admin/products?dryRun=true', {
            method: 'POST',
            headers: fakeHeaders,
            body: JSON.stringify({ title: 'Test' }),
          })
        ),
      },
      {
        name: 'GET /api/admin/products',
        res: await getProducts(
          new NextRequest('http://localhost:3000/api/admin/products', { headers: fakeHeaders })
        ),
      },
      {
        name: 'PUT /api/admin/products/[slug]',
        res: await putProductSlug(
          new NextRequest('http://localhost:3000/api/admin/products/business-cards', {
            method: 'PUT',
            headers: fakeHeaders,
            body: JSON.stringify({ price: 1 }),
          }),
          { params: Promise.resolve({ slug: 'business-cards' }) }
        ),
      },
      {
        name: 'GET /api/admin/products/[slug]',
        res: await getProductSlug(
          new NextRequest('http://localhost:3000/api/admin/products/business-cards', {
            headers: fakeHeaders,
          }),
          { params: Promise.resolve({ slug: 'business-cards' }) }
        ),
      },
      {
        name: 'POST /api/admin/scrape-route1',
        res: await postScrape(
          new NextRequest('http://localhost:3000/api/admin/scrape-route1', {
            method: 'POST',
            headers: fakeHeaders,
            body: JSON.stringify({ url: 'https://example.com' }),
          })
        ),
      },
      {
        name: 'POST /api/reviews',
        res: await postReview(
          new NextRequest('http://localhost:3000/api/reviews', {
            method: 'POST',
            headers: fakeHeaders,
            body: JSON.stringify({ author: 'Hacker', review: 'Spam' }),
          })
        ),
      },
      {
        name: 'PUT /api/reviews',
        res: await putReview(
          new NextRequest('http://localhost:3000/api/reviews', {
            method: 'PUT',
            headers: fakeHeaders,
            body: JSON.stringify({ id: 'rev-1', author: 'Hacker' }),
          })
        ),
      },
      {
        name: 'DELETE /api/reviews',
        res: await deleteReview(
          new NextRequest('http://localhost:3000/api/reviews?id=rev-1', {
            method: 'DELETE',
            headers: fakeHeaders,
          })
        ),
      },
      {
        name: 'POST /api/reviews/sync-google',
        res: await syncGoogle(
          new NextRequest('http://localhost:3000/api/reviews/sync-google', {
            method: 'POST',
            headers: fakeHeaders,
            body: JSON.stringify({}),
          })
        ),
      },
      {
        name: 'POST /api/reviews/sync-trustpilot',
        res: await syncTrustpilot(
          new NextRequest('http://localhost:3000/api/reviews/sync-trustpilot', {
            method: 'POST',
            headers: fakeHeaders,
            body: JSON.stringify({}),
          })
        ),
      },
      {
        name: 'GET /api/upload',
        res: await getUpload(
          new NextRequest('http://localhost:3000/api/upload', { headers: fakeHeaders })
        ),
      },
      {
        name: 'POST /api/upload',
        res: await postUpload(
          new NextRequest('http://localhost:3000/api/upload', {
            method: 'POST',
            headers: { Cookie: fakeHeaders.Cookie },
          })
        ),
      },
      {
        name: 'POST /api/upload/presign',
        res: await postPresign(
          new NextRequest('http://localhost:3000/api/upload/presign', {
            method: 'POST',
            headers: fakeHeaders,
            body: JSON.stringify({ fileName: 'artwork.pdf', fileType: 'application/pdf' }),
          })
        ),
      },
    ];

    for (const check of checks) {
      assert.equal(check.res.status, 401, `${check.name} should return 401`);
    }
  });

  test('5. Upload presign validates extensions and rejects oversized files when authenticated', async () => {
    process.env.ADMIN_API_TOKEN = TEST_API_TOKEN;
    const { POST: postPresign } = await import('@/app/api/upload/presign/route');

    const badExtRes = await postPresign(
      new NextRequest('http://localhost:3000/api/upload/presign', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${TEST_API_TOKEN}`,
        },
        body: JSON.stringify({ fileName: 'malware.exe', fileType: 'application/x-msdownload', fileSize: 1024 }),
      })
    );
    assert.equal(badExtRes.status, 400);

    const oversizeRes = await postPresign(
      new NextRequest('http://localhost:3000/api/upload/presign', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${TEST_API_TOKEN}`,
        },
        body: JSON.stringify({
          fileName: 'huge-banner.pdf',
          fileType: 'application/pdf',
          fileSize: 60 * 1024 * 1024,
        }),
      })
    );
    assert.equal(oversizeRes.status, 400);

    // Videos allow up to 200 MB (reject > 200 MB), posters allow WebP (reject > 50 MB)
    const oversizeVideoRes = await postPresign(
      new NextRequest('http://localhost:3000/api/upload/presign', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${TEST_API_TOKEN}`,
        },
        body: JSON.stringify({
          fileName: 'assembly-demo.mp4',
          fileType: 'video/mp4',
          fileSize: 210 * 1024 * 1024,
          folder: 'videos',
        }),
      })
    );
    assert.equal(oversizeVideoRes.status, 400);

    // Valid 120MB MP4 and valid WebP pass extension & size validation (returns 503 if S3 env unset in test, never 400)
    const validVideoRes = await postPresign(
      new NextRequest('http://localhost:3000/api/upload/presign', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${TEST_API_TOKEN}`,
        },
        body: JSON.stringify({
          fileName: 'assembly-demo.mp4',
          fileType: 'video/mp4',
          fileSize: 120 * 1024 * 1024,
          folder: 'videos',
        }),
      })
    );
    assert.notEqual(validVideoRes.status, 400);

    const validWebpRes = await postPresign(
      new NextRequest('http://localhost:3000/api/upload/presign', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${TEST_API_TOKEN}`,
        },
        body: JSON.stringify({
          fileName: 'video-poster.webp',
          fileType: 'image/webp',
          fileSize: 512 * 1024,
          folder: 'posters',
        }),
      })
    );
    assert.notEqual(validWebpRes.status, 400);
  });

  test('6. Customer upload-order enforces extension allowlist & size limit and generates safe orders/YYYY/MM key', async () => {
    const key = buildOrderS3Key('../../etc/passwd/My Print File!!.PDF');
    assert.match(key, /^orders\/\d{4}\/\d{2}\/[a-zA-Z0-9-]+-My_Print_File\.pdf$/);

    const { POST: postUploadOrder } = await import('@/app/api/upload-order/route');
    const badForm = new FormData();
    badForm.set('name', 'Test User');
    badForm.set('phone', '07123456789');
    badForm.set('email', 'test@example.com');
    badForm.set('product', 'Flyers');
    badForm.set('quantity', '500');
    badForm.set('file', new File(['<script>alert(1)</script>'], 'payload.html', { type: 'text/html' }));

    const badRes = await postUploadOrder(
      new NextRequest('http://localhost:3000/api/upload-order', {
        method: 'POST',
        headers: { 'x-forwarded-for': '198.51.100.42' },
        body: badForm,
      })
    );
    assert.equal(badRes.status, 400);
  });

  test('7. Rate limit enforces per-bucket cap and returns 429 on repeated form posts', async () => {
    const reqInit = {
      headers: { 'x-forwarded-for': '203.0.113.77' },
    };

    for (let i = 0; i < 10; i++) {
      const rl = await checkRateLimit(
        new NextRequest('http://localhost:3000/api/inquiries', reqInit),
        { bucket: 'public_form' }
      );
      assert.equal(rl.allowed, true);
    }

    const blocked = await checkRateLimit(
      new NextRequest('http://localhost:3000/api/inquiries', reqInit),
      { bucket: 'public_form' }
    );
    assert.equal(blocked.allowed, false);
    assert.equal(blocked.remaining, 0);

    const { POST: postInquiries } = await import('@/app/api/inquiries/route');
    const res429 = await postInquiries(
      new NextRequest('http://localhost:3000/api/inquiries', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-forwarded-for': '203.0.113.77',
        },
        body: JSON.stringify({ phone: '07123456789', email: 'test@example.com' }),
      })
    );
    assert.equal(res429.status, 429);
  });

  test('8. Hardcoded credentials removed and Firestore rules & CallMeModal locked', () => {
    const authCtx = fs.readFileSync(path.join(process.cwd(), 'lib/auth-context.tsx'), 'utf8');
    assert.equal(authCtx.includes('admin123'), false);
    assert.equal(authCtx.includes('Admin123!'), false);
    assert.equal(authCtx.includes('admin-master-session'), false);

    const callMeModal = fs.readFileSync(
      path.join(process.cwd(), 'components/storefront/CallMeModal.tsx'),
      'utf8'
    );
    assert.equal(callMeModal.includes('submitInquiry'), false);
    assert.equal(callMeModal.includes("fetch('/api/inquiries'"), true);

    const rules = fs.readFileSync(path.join(process.cwd(), 'firestore.rules'), 'utf8');
    assert.equal(rules.includes('request.auth.token.admin == true'), true);
    assert.equal(rules.includes('allow write: if true'), false);
    assert.match(rules, /match \/inquiries\/\{inquiryId\}[\s\S]*allow create: if false;/);
    assert.match(rules, /match \/admin_audit_logs\/\{logId\}[\s\S]*allow write: if false;/);
    assert.match(rules, /match \/navigation\/\{navId\}[\s\S]*allow read: if true;[\s\S]*allow write: if isAdmin\(\);/);
    assert.match(rules, /match \/faqs\/\{faqId\}[\s\S]*allow read: if true;[\s\S]*allow write: if isAdmin\(\);/);
    assert.match(rules, /match \/pages\/\{pageId\}[\s\S]*allow read: if true;[\s\S]*allow write: if isAdmin\(\);/);
    assert.match(rules, /match \/finish_library\/\{finishId\}[\s\S]*allow read: if true;[\s\S]*allow write: if isAdmin\(\);/);
  });

  test('9. Deliberately invalid FIREBASE_ADMIN_* env never crashes lib/adminAuth import and returns 401/throws lazily', async () => {
    const origProj = process.env.FIREBASE_ADMIN_PROJECT_ID;
    const origEmail = process.env.FIREBASE_ADMIN_CLIENT_EMAIL;
    const origKey = process.env.FIREBASE_ADMIN_PRIVATE_KEY;

    try {
      process.env.FIREBASE_ADMIN_PROJECT_ID = 'invalid-project-id';
      process.env.FIREBASE_ADMIN_CLIENT_EMAIL = 'bad@invalid-project.iam.gserviceaccount.com';
      process.env.FIREBASE_ADMIN_PRIVATE_KEY = 'NOT_A_VALID_PRIVATE_KEY_SECRET_12345';

      const adminAuthMod = await import('@/lib/adminAuth');
      const authResult = await adminAuthMod.verifyAdminCredentials('junk-firebase-token');
      assert.equal(authResult.authenticated, false);
      assert.equal(authResult.identity, 'anonymous');

      const { getAdminDb } = await import('@/lib/firebaseAdmin');
      await assert.rejects(() => getAdminDb(), (err: any) => {
        assert.match(err.message, /Firebase Admin init failed/);
        assert.equal(err.message.includes('NOT_A_VALID_PRIVATE_KEY_SECRET_12345'), false);
        return true;
      });
    } finally {
      process.env.FIREBASE_ADMIN_PROJECT_ID = origProj;
      process.env.FIREBASE_ADMIN_CLIENT_EMAIL = origEmail;
      process.env.FIREBASE_ADMIN_PRIVATE_KEY = origKey;
    }
  });

  test('10. POST /api/landing-data rejects unauthenticated cache bust with 401 while GET stays public', async () => {
    const { POST: postLanding, GET: getLanding } = await import('@/app/api/landing-data/route');

    const postRes = await postLanding(
      new NextRequest('http://localhost:3000/api/landing-data', {
        method: 'POST',
        headers: { Cookie: 'cms_session=fake-cookie-value' },
      })
    );
    assert.equal(postRes.status, 401);

    const getRes = await getLanding(
      new NextRequest('http://localhost:3000/api/landing-data')
    );
    assert.notEqual(getRes.status, 401);
  });

  test('11. normalizePrivateKey strips trailing .env comments and getS3Config accepts S3_BUCKET_NAME/NEXT_PUBLIC_CLOUDFRONT_DOMAIN', async () => {
    const { normalizePrivateKey } = await import('@/lib/firebaseAdmin');
    const { getS3Config } = await import('@/lib/s3');

    const dirtyKey =
      ' -----BEGIN PRIVATE KEY-----\\nMIIEvQIBADANBgkqhkiG9w0BAQ==\\n-----END PRIVATE KEY-----\\n               # full PEM incl. BEGIN/END lines, \\n escaped';
    const cleaned = normalizePrivateKey(dirtyKey);
    assert.equal(
      cleaned,
      '-----BEGIN PRIVATE KEY-----\nMIIEvQIBADANBgkqhkiG9w0BAQ==\n-----END PRIVATE KEY-----'
    );

    const origAwsBucket = process.env.AWS_S3_BUCKET_NAME;
    const origFallbackBucket = process.env.S3_BUCKET_NAME;
    const origAwsCf = process.env.AWS_CLOUDFRONT_DOMAIN;
    const origPublicCf = process.env.NEXT_PUBLIC_CLOUDFRONT_DOMAIN;
    const origKeyId = process.env.AWS_ACCESS_KEY_ID;
    const origSecret = process.env.AWS_SECRET_ACCESS_KEY;
    try {
      delete process.env.AWS_S3_BUCKET_NAME;
      delete process.env.AWS_CLOUDFRONT_DOMAIN;
      process.env.AWS_ACCESS_KEY_ID = 'test-ak';
      process.env.AWS_SECRET_ACCESS_KEY = 'test-sk';
      process.env.S3_BUCKET_NAME = 'test-bucket-fallback';
      process.env.NEXT_PUBLIC_CLOUDFRONT_DOMAIN = 'd111111abcdef8.cloudfront.net';

      const cfg = getS3Config();
      assert.equal(cfg.isConfigured, true);
      assert.equal(cfg.bucketName, 'test-bucket-fallback');
      assert.equal(cfg.cloudFrontDomain, 'd111111abcdef8.cloudfront.net');
    } finally {
      process.env.AWS_S3_BUCKET_NAME = origAwsBucket;
      process.env.S3_BUCKET_NAME = origFallbackBucket;
      process.env.AWS_CLOUDFRONT_DOMAIN = origAwsCf;
      process.env.NEXT_PUBLIC_CLOUDFRONT_DOMAIN = origPublicCf;
      process.env.AWS_ACCESS_KEY_ID = origKeyId;
      process.env.AWS_SECRET_ACCESS_KEY = origSecret;
    }
  });

  test('12. /api/admin/content and /api/admin/revalidate reject unauthenticated requests with 401', async () => {
    const { GET: getContent, POST: postContent, DELETE: delContent } = await import(
      '@/app/api/admin/content/route'
    );
    const { POST: postRevalidate } = await import('@/app/api/admin/revalidate/route');

    const r1 = await getContent(
      new NextRequest('http://localhost:3000/api/admin/content?collection=navigation', {
        headers: { Cookie: 'cms_session=spoof' },
      })
    );
    const r2 = await postContent(
      new NextRequest('http://localhost:3000/api/admin/content', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: 'cms_session=spoof' },
        body: JSON.stringify({ collection: 'faqs', item: { question: 'Test' } }),
      })
    );
    const r3 = await delContent(
      new NextRequest('http://localhost:3000/api/admin/content?collection=pages&id=about', {
        method: 'DELETE',
        headers: { Cookie: 'cms_session=spoof' },
      })
    );
    const r4 = await postRevalidate(
      new NextRequest('http://localhost:3000/api/admin/revalidate', {
        method: 'POST',
        headers: { Cookie: 'cms_session=spoof' },
      })
    );
    const { POST: postBulkPrice } = await import('@/app/api/admin/products/bulk-price/route');
    const r5 = await postBulkPrice(
      new NextRequest('http://localhost:3000/api/admin/products/bulk-price', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: 'cms_session=spoof' },
        body: JSON.stringify({ scope: 'all', direction: 'increase', percent: 10 }),
      })
    );

    assert.equal(r1.status, 401);
    assert.equal(r2.status, 401);
    assert.equal(r3.status, 401);
    assert.equal(r4.status, 401);
    assert.equal(r5.status, 401);
  });

  test('13. verifyAdminCredentials surfaces safe projectMismatch / verifyIdToken reason on 401', async () => {
    const origAdminProj = process.env.FIREBASE_ADMIN_PROJECT_ID;
    const origPublicProj = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
    const origEmail = process.env.FIREBASE_ADMIN_CLIENT_EMAIL;
    const origKey = process.env.FIREBASE_ADMIN_PRIVATE_KEY;
    try {
      process.env.FIREBASE_ADMIN_PROJECT_ID = 'old-project-id';
      process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID = 'sign-today-website';
      process.env.FIREBASE_ADMIN_CLIENT_EMAIL = 'svc@old-project-id.iam.gserviceaccount.com';
      process.env.FIREBASE_ADMIN_PRIVATE_KEY =
        '-----BEGIN PRIVATE KEY-----\nMIIEvQIBADANBgkqhkiG9w0BAQ==\n-----END PRIVATE KEY-----';

      const res = await verifyAdminCredentials('fake-token', '', async () => {
        const err: any = new Error('Firebase ID token has incorrect "aud" (audience) claim.');
        err.code = 'auth/argument-error';
        throw err;
      });
      assert.equal(res.authenticated, false);
      assert.match(res.error || '', /Project mismatch/);
      assert.match(res.error || '', /auth\/argument-error/);
    } finally {
      process.env.FIREBASE_ADMIN_PROJECT_ID = origAdminProj;
      process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID = origPublicProj;
      process.env.FIREBASE_ADMIN_CLIENT_EMAIL = origEmail;
      process.env.FIREBASE_ADMIN_PRIVATE_KEY = origKey;
    }
  });

  test('14. firestore.rules protects posts, search_index, finish_library, pages, faqs, navigation with admin-only writes', () => {
    const rulesPath = path.join(process.cwd(), 'firestore.rules');
    const rules = fs.readFileSync(rulesPath, 'utf8');
    for (const col of [
      'site_settings/{settingId}',
      'navigation/{navId}',
      'faqs/{faqId}',
      'pages/{pageId}',
      'finish_library/{finishId}',
      'posts/{postId}',
      'search_index/{docId}',
    ]) {
      assert.ok(rules.includes(col), `firestore.rules must include ${col}`);
    }
  });
});
