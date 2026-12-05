import { NextRequest, NextResponse } from 'next/server';
import { getProductById } from '@/lib/db.server';
import { checkRateLimit } from '@/lib/adminAuth';
import { calculateProductPriceServer } from '@/lib/pricing';

export const dynamic = 'force-dynamic';

/**
 * Public, rate-limited server-side pricing endpoint (Product CMS Spec §6).
 * Both the Product buy box and Price Calculator drawer call POST /api/price
 * so prices are never trusted from the browser.
 */
export async function POST(request: NextRequest) {
  const rateLimit = await checkRateLimit(request, {
    bucket: 'public_form',
    limit: 120,
    windowSeconds: 60,
  });
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: 'Too many pricing requests. Please wait a moment.' },
      { status: 429 }
    );
  }

  try {
    const body = await request.json();
    const {
      productId,
      variantId,
      variantName,
      optionValues,
      qty,
      width,
      height,
      unit,
      widthMm,
      heightMm,
      finishes,
      finishId,
      finishName,
      perEdgeFinishes,
    } = body || {};

    if (!productId || typeof productId !== 'string') {
      return NextResponse.json({ error: 'productId is required' }, { status: 400 });
    }

    const product = await getProductById(productId);
    if (!product) {
      return NextResponse.json(
        { status: 'no_price', total: null, unit: null, breakdown: [], error: 'Product not found' },
        { status: 404 }
      );
    }

    const result = calculateProductPriceServer({
      product,
      variantId,
      variantName,
      optionValues,
      qty,
      width,
      height,
      unit,
      widthMm,
      heightMm,
      finishes,
      finishId,
      finishName,
      perEdgeFinishes,
    });

    return NextResponse.json(result);
  } catch (err: any) {
    return NextResponse.json(
      {
        status: 'no_price',
        total: null,
        unit: null,
        breakdown: [],
        error: err?.message || 'Failed to compute price',
      },
      { status: 500 }
    );
  }
}
