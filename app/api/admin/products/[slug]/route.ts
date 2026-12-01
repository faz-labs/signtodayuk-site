import { NextRequest, NextResponse } from 'next/server';
import { verifyAdminAuth, checkRateLimit, logAdminAudit } from '@/lib/adminAuth';
import { getProductById, updateProduct } from '@/lib/db.server';

export const dynamic = 'force-dynamic';

interface RouteProps {
  params: Promise<{ slug: string }>;
}

/**
 * Process 4: PUT /api/admin/products/:slug
 * Updates a specific product by slug.
 */
export async function PUT(request: NextRequest, { params }: RouteProps) {
  const { slug } = await params;
  const decodedSlug = decodeURIComponent(slug).trim();

  // 1. Authentication Check
  const auth = await verifyAdminAuth(request);
  if (!auth.authenticated) {
    return NextResponse.json({ error: auth.error }, { status: 401 });
  }

  // 2. Rate Limiting Check
  const rateLimit = await checkRateLimit(request, { bucket: 'admin' });
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: 'Rate limit exceeded. Try again in a minute.' },
      { status: 429 }
    );
  }

  try {
    const existing = await getProductById(decodedSlug);
    if (!existing) {
      return NextResponse.json(
        { error: `Product with slug "${decodedSlug}" not found.` },
        { status: 404 }
      );
    }

    const updates = await request.json();

    const updated = await updateProduct(existing.id || existing.slug, updates);

    await logAdminAudit({
      action: 'single_product_update',
      identity: auth.identity,
      slug: decodedSlug,
      summary: `Updated product "${existing.title}" (${decodedSlug}).`,
    });

    return NextResponse.json({
      success: true,
      product: updated,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: `Update failed: ${err.message || String(err)}` },
      { status: 500 }
    );
  }
}

/**
 * GET /api/admin/products/:slug
 * Fetches full product data including external pricing for admin inspection.
 */
export async function GET(request: NextRequest, { params }: RouteProps) {
  const { slug } = await params;
  const decodedSlug = decodeURIComponent(slug).trim();

  const auth = await verifyAdminAuth(request);
  if (!auth.authenticated) {
    return NextResponse.json({ success: false, error: auth.error }, { status: 401 });
  }

  const rateLimit = await checkRateLimit(request, { bucket: 'admin' });
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { success: false, error: 'Rate limit exceeded. Try again in a minute.' },
      { status: 429 }
    );
  }

  try {
    const product = await getProductById(decodedSlug);
    if (!product) {
      return NextResponse.json({ success: false, error: 'Product not found.' }, { status: 404 });
    }
    return NextResponse.json({ success: true, product });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to fetch product.' },
      { status: 503 }
    );
  }
}
