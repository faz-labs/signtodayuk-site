import { NextRequest, NextResponse } from 'next/server';
import { getProductById } from '@/lib/db.server';
import { calculatePerSqmPrice } from '@/lib/pricingEngine';

export const dynamic = 'force-dynamic';

/**
 * Server-side price calculation for per-sqm and variant products.
 * Never trusts client-computed prices.
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { productId, widthMm, heightMm, qty, finishName, variantName } = body;

    if (!productId || typeof productId !== 'string') {
      return NextResponse.json({ error: 'productId is required' }, { status: 400 });
    }

    const product = await getProductById(productId);
    if (!product) {
      return NextResponse.json({ error: 'Product not found' }, { status: 404 });
    }

    if (product.hidePrice || product.hidePriceTable) {
      return NextResponse.json({
        quoteOnly: true,
        pricingMode: product.kind === 'material' ? 'per_sqm' : 'variants',
        productTitle: product.title,
        qty: Math.max(1, Math.floor(Number(qty) || 1)),
        totalGbp: null,
      });
    }

    if (
      product.kind !== 'material' &&
      (product.pricingMode === 'variants' || (Array.isArray(product.variants) && product.variants.length > 0))
    ) {
      const targetVariant =
        product.variants?.find(
          (v) =>
            v.name.toLowerCase().trim() === String(variantName || '').toLowerCase().trim()
        ) || product.variants?.[0];

      if (!targetVariant) {
        return NextResponse.json({ error: 'Variant not found' }, { status: 400 });
      }
      const quantity = Math.max(1, Math.floor(Number(qty) || 1));
      const totalGbp = Number((targetVariant.priceGbp * quantity).toFixed(2));
      return NextResponse.json({
        pricingMode: 'variants',
        variantName: targetVariant.name,
        unitPriceGbp: targetVariant.priceGbp,
        qty: quantity,
        totalGbp,
      });
    }

    const pricePerSqm =
      typeof product.pricePerSqm === 'number' && product.pricePerSqm > 0
        ? product.pricePerSqm
        : product.price;

    const matchedFinish = product.finishes?.find(
      (f) => f.name.toLowerCase().trim() === String(finishName || '').toLowerCase().trim()
    );

    const result = calculatePerSqmPrice({
      widthMm: Number(widthMm) || 1000,
      heightMm: Number(heightMm) || 1000,
      qty: Number(qty) || 1,
      pricePerSqm,
      finish: matchedFinish || null,
      minCharge: product.minChargeGbp,
      minChargeSqm: product.minChargeSqm,
      maxWidthMm: product.maxWidthMm,
      maxHeightMm: product.maxHeightMm,
    });

    return NextResponse.json({
      pricingMode: 'per_sqm',
      productTitle: product.title,
      finishName: matchedFinish?.name || 'Standard',
      ...result,
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Failed to calculate price' },
      { status: 500 }
    );
  }
}
