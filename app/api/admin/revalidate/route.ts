import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { verifyAdminAuth } from '@/lib/adminAuth';

export const dynamic = 'force-dynamic';

const DEFAULT_REVALIDATE_PATHS = [
  '/',
  '/all-products',
  '/artwork',
  '/artwork-guides',
  '/faqs',
  '/about',
  '/delivery',
  '/reseller-resources',
  '/privacy-policy',
  '/terms',
  '/cookies',
  '/environmental-policy',
  '/contact-us',
  '/reviews',
  '/product-templates',
];

export async function POST(req: NextRequest) {
  const auth = await verifyAdminAuth(req);
  if (!auth.authenticated) {
    return NextResponse.json({ error: auth.error || 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = await req.json().catch(() => ({}));
    const extraPaths = Array.isArray(body?.paths)
      ? body.paths.filter((p: unknown): p is string => typeof p === 'string' && p.startsWith('/'))
      : [];

    const uniquePaths = Array.from(new Set([...DEFAULT_REVALIDATE_PATHS, ...extraPaths]));
    for (const p of uniquePaths) {
      revalidatePath(p);
    }
    revalidatePath('/', 'layout');

    return NextResponse.json({
      success: true,
      revalidated: uniquePaths,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Failed to revalidate storefront routes.' },
      { status: 500 }
    );
  }
}
