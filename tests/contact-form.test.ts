import assert from 'node:assert/strict';
import { describe, test, beforeEach, afterEach } from 'node:test';
import { NextRequest } from 'next/server';
import { clearRateLimitStoreForTests } from '@/lib/adminAuth';

describe('Contact Us API & Delivery Safeguards', () => {
  const originalGmailUser = process.env.GMAIL_USER;
  const originalGmailPass = process.env.GMAIL_APP_PASSWORD;
  const originalSmtpUser = process.env.SMTP_USER;
  const originalSmtpPass = process.env.SMTP_PASS;

  beforeEach(() => {
    clearRateLimitStoreForTests();
  });

  afterEach(() => {
    clearRateLimitStoreForTests();
    process.env.GMAIL_USER = originalGmailUser;
    process.env.GMAIL_APP_PASSWORD = originalGmailPass;
    process.env.SMTP_USER = originalSmtpUser;
    process.env.SMTP_PASS = originalSmtpPass;
  });

  test('1. Rejects malformed email address with 400', async () => {
    const { POST } = await import('@/app/api/contact/route');
    const req = new NextRequest('http://localhost:3000/api/contact', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-forwarded-for': '198.51.100.11',
      },
      body: JSON.stringify({
        name: 'Sarah Jenkins',
        email: 'invalid@domain',
        phone: '07700900123',
        message: 'Need 500 business cards today.',
      }),
    });

    const res = await POST(req);
    assert.equal(res.status, 400);
    const body = await res.json();
    assert.match(body.error, /valid email/i);
  });

  test('2. Returns 503 instead of fake 200 success when both Firestore and SMTP delivery fail', async () => {
    delete process.env.GMAIL_USER;
    delete process.env.GMAIL_APP_PASSWORD;
    delete process.env.SMTP_USER;
    delete process.env.SMTP_PASS;

    const { POST } = await import('@/app/api/contact/route');
    const req = new NextRequest('http://localhost:3000/api/contact', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-forwarded-for': '198.51.100.12',
      },
      body: JSON.stringify({
        name: 'Sarah Jenkins',
        email: 'sarah@example.com',
        phone: '07700900123',
        subject: 'General Enquiry',
        message: 'Please quote 1000 A5 flyers.',
      }),
    });

    const res = await POST(req);
    assert.equal(res.status, 503);
    const body = await res.json();
    assert.equal(body.success, false);
    assert.equal(body.emailSent, false);
  });

  test('2b. /api/inquiries returns 503 instead of silent 200 when both Firestore and SMTP delivery fail', async () => {
    delete process.env.GMAIL_USER;
    delete process.env.GMAIL_APP_PASSWORD;
    delete process.env.SMTP_USER;
    delete process.env.SMTP_PASS;

    const { POST } = await import('@/app/api/inquiries/route');
    const req = new NextRequest('http://localhost:3000/api/inquiries', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-forwarded-for': '198.51.100.14',
      },
      body: JSON.stringify({
        type: 'call_me',
        name: 'Sarah Jenkins',
        phone: '07700900123',
        email: 'sarah@example.com',
        details: 'Please call me back.',
      }),
    });

    const res = await POST(req);
    assert.equal(res.status, 503);
    const body = await res.json();
    assert.equal(body.success, false);
    assert.equal(body.emailSent, false);
  });

  test('3. normalizePrivateKey repairs double-escaped, quoted, and space-flattened PEM strings', async () => {
    const { normalizePrivateKey } = await import('@/lib/firebaseAdmin');

    const doubleEscaped = '"-----BEGIN PRIVATE KEY-----\\\\nABCD\\\\nEFGH\\\\n-----END PRIVATE KEY-----\\\\n",';
    assert.equal(
      normalizePrivateKey(doubleEscaped),
      '-----BEGIN PRIVATE KEY-----\nABCD\nEFGH\n-----END PRIVATE KEY-----'
    );

    const spaceFlattened = '-----BEGIN PRIVATE KEY----- AAAABBBBCCCC DDDDEEEEFFFF -----END PRIVATE KEY-----';
    assert.equal(
      normalizePrivateKey(spaceFlattened),
      '-----BEGIN PRIVATE KEY-----\nAAAABBBBCCCCDDDDEEEEFFFF\n-----END PRIVATE KEY-----\n'
    );

    const jsonBlob = JSON.stringify({
      type: 'service_account',
      private_key: '-----BEGIN PRIVATE KEY-----\nXYZ123\n-----END PRIVATE KEY-----\n',
    });
    assert.equal(
      normalizePrivateKey(jsonBlob),
      '-----BEGIN PRIVATE KEY-----\nXYZ123\n-----END PRIVATE KEY-----'
    );
  });

  test('4. Contact validation still returns 400 cleanly even if FIREBASE_ADMIN_PRIVATE_KEY is malformed', async () => {
    const origProj = process.env.FIREBASE_ADMIN_PROJECT_ID;
    const origEmail = process.env.FIREBASE_ADMIN_CLIENT_EMAIL;
    const origKey = process.env.FIREBASE_ADMIN_PRIVATE_KEY;

    try {
      process.env.FIREBASE_ADMIN_PROJECT_ID = 'test-proj';
      process.env.FIREBASE_ADMIN_CLIENT_EMAIL = 'bot@test-proj.iam.gserviceaccount.com';
      process.env.FIREBASE_ADMIN_PRIVATE_KEY = 'malformed-not-a-pem-key';

      const { POST } = await import('@/app/api/contact/route');
      const req = new NextRequest('http://localhost:3000/api/contact', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-forwarded-for': '198.51.100.13',
        },
        body: JSON.stringify({}),
      });
      const res = await POST(req);
      assert.equal(res.status, 400);
    } finally {
      process.env.FIREBASE_ADMIN_PROJECT_ID = origProj;
      process.env.FIREBASE_ADMIN_CLIENT_EMAIL = origEmail;
      process.env.FIREBASE_ADMIN_PRIVATE_KEY = origKey;
    }
  });
});
