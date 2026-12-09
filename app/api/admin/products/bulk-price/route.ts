import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { checkRateLimit, logAdminAudit, verifyAdminAuth } from '@/lib/adminAuth';
import { getProductById, getProducts, updateProduct } from '@/lib/db.server';
import { scaleProductPrices } from '@/lib/productImportEngine';
import { Product } from '@/lib/types';
import { slugify } from '@/lib/utils';

export const dynamic = 'force-dynamic';

/**
 * POST /api/admin/products/bulk-price
 * Authenticated server-side bulk price increase/decrease across all products, a category, or a single product.
 * Hydrates full external pricingData subcollections (>10 variants, matrices), scales base + starting "From £" +
 * every variation price + material per-m² rate + fixed card prices (+ optional finishes), updates Firestore +
 * search_index, and revalidates storefront ISR caches immediately.
 */
export async function POST(req: NextRequest) {
  const auth = await verifyAdminAuth(req);
  if (!auth.authenticated) {
    return NextResponse.json({ success: false, error: auth.error || 'Unauthorized' }, { status: 401 });
  }

  const rateLimit = await checkRateLimit(req, { bucket: 'admin' });
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { success: false, error: 'Rate limit exceeded. Please wait a minute and try again.' },
      { status: 429 }
    );
  }

  try {
    const body = await req.json();
    const scope: 'all' | 'category' | 'product' =
      body.scope === 'category' || body.scope === 'product' ? body.scope : 'all';
    const direction: 'increase' | 'decrease' =
      body.direction === 'decrease' ? 'decrease' : 'increase';
    const rawPercent = Number(body.percent);
    const scaleFinishes = Boolean(body.scaleFinishes);
    const rounding: 'nearest' | 'ceil' = body.rounding === 'ceil' ? 'ceil' : 'nearest';
    const minPrice =
      body.minPrice !== undefined && Number.isFinite(Number(body.minPrice))
        ? Math.max(0.01, Number(body.minPrice))
        : 0.5;

    if (!Number.isFinite(rawPercent) || rawPercent <= 0) {
      return NextResponse.json(
        { success: false, error: 'Please provide a positive percentage greater than 0.' },
        { status: 400 }
      );
    }
    if (direction === 'decrease' && rawPercent > 95) {
      return NextResponse.json(
        { success: false, error: 'Decrease percentage cannot exceed 95%.' },
        { status: 400 }
      );
    }
    if (direction === 'increase' && rawPercent > 500) {
      return NextResponse.json(
        { success: false, error: 'Increase percentage cannot exceed 500%.' },
        { status: 400 }
      );
    }

    const factor =
      direction === 'increase'
        ? 1 + rawPercent / 100
        : Math.max(0.01, 1 - rawPercent / 100);

    // Determine target product IDs/slugs
    const allSummaryProducts = await getProducts(undefined, true);
    let targets: Product[] = [];

    if (Array.isArray(body.productIds) && body.productIds.length > 0) {
      const idSet = new Set(body.productIds.map((x: unknown) => String(x || '').trim()));
      targets = allSummaryProducts.filter(
        (p) => (p.id && idSet.has(p.id)) || (p.slug && idSet.has(p.slug))
      );
    } else if (scope === 'all') {
      targets = allSummaryProducts;
    } else if (scope === 'product') {
      const targetKey = String(body.productId || '').trim();
      targets = allSummaryProducts.filter((p) => p.id === targetKey || p.slug === targetKey);
    } else if (scope === 'category') {
      const targetCat = String(body.category || '').trim().toLowerCase();
      targets = allSummaryProducts.filter((p) => {
        const cat = (p.category || '').toLowerCase().trim();
        const sub = (p.subcategory || '').toLowerCase().trim();
        return (
          cat === targetCat ||
          sub === targetCat ||
          slugify(cat) === slugify(targetCat)
        );
      });
    }

    if (targets.length === 0) {
      return NextResponse.json(
        { success: false, error: 'No matching products found for the selected scope.' },
        { status: 404 }
      );
    }

    let updatedCount = 0;
    let failedCount = 0;
    let totalVariantsUpdated = 0;
    const errors: Array<{ id: string; title: string; error: string }> = [];
    const updatedSlugs: string[] = [];

    // Process in concurrent batches of 8 to keep Firestore fast & avoid timeouts
    const batchSize = 8;
    for (let i = 0; i < targets.length; i += batchSize) {
      const batch = targets.slice(i, i + batchSize);
      await Promise.all(
        batch.map(async (summary) => {
          const targetId = summary.id || summary.slug;
          if (!targetId) return;
          try {
            // Hydrate FULL product including external pricingData/default (variants > 10, matrices, tiers)
            const fullProduct = (await getProductById(targetId)) || summary;
            const scaled = scaleProductPrices(fullProduct, factor, {
              rounding,
              minPrice,
              scaleFinishes,
            });

            const updates: Partial<Product> = {
              price: scaled.price,
              ...(scaled.fromPrice !== undefined ? { fromPrice: scaled.fromPrice } : {}),
              ...(scaled.basePrice !== undefined ? { basePrice: scaled.basePrice } : {}),
              ...(scaled.discountedPrice !== undefined ? { discountedPrice: scaled.discountedPrice } : {}),
              ...(scaled.pricePerSqm !== undefined ? { pricePerSqm: scaled.pricePerSqm } : {}),
              ...(scaled.minChargeGbp !== undefined ? { minChargeGbp: scaled.minChargeGbp } : {}),
              ...(scaled.card !== undefined ? { card: scaled.card } : {}),
              ...(scaled.variants !== undefined ? { variants: scaled.variants } : {}),
              ...(scaled.quantityTiers !== undefined ? { quantityTiers: scaled.quantityTiers } : {}),
              ...(scaled.variantQuantityTiers !== undefined
                ? { variantQuantityTiers: scaled.variantQuantityTiers }
                : {}),
              ...(scaled.priceMatrix !== undefined ? { priceMatrix: scaled.priceMatrix } : {}),
              ...(scaleFinishes && scaled.finishSections !== undefined
                ? { finishSections: scaled.finishSections }
                : {}),
              ...(scaleFinishes && scaled.finishes !== undefined
                ? { finishes: scaled.finishes }
                : {}),
              ...(fullProduct.pricingDataExternal ? { pricingDataExternal: true } : {}),
            };

            await updateProduct(fullProduct.id || targetId, updates);
            updatedCount++;
            totalVariantsUpdated += (scaled.variants || []).length;
            if (fullProduct.slug) updatedSlugs.push(fullProduct.slug);
          } catch (err: any) {
            failedCount++;
            errors.push({
              id: targetId,
              title: summary.title || targetId,
              error: err?.message || String(err),
            });
          }
        })
      );
    }

    // Revalidate storefront layout, homepage, categories, calculator materials, and updated products
    try {
      revalidatePath('/', 'layout');
      revalidatePath('/');
      revalidatePath('/all-products');
      revalidatePath('/materials');
      revalidatePath('/api/calculator-materials');
      for (const sl of updatedSlugs.slice(0, 150)) {
        revalidatePath(`/product/${encodeURIComponent(sl)}`);
      }
    } catch {}

    await logAdminAudit({
      action: 'bulk_price_adjustment',
      identity: auth.identity,
      summary: `${direction === 'increase' ? '+' : '-'}${rawPercent}% across ${updatedCount} product(s) (${totalVariantsUpdated} variants, scope=${scope}${scaleFinishes ? ', incl. finishes' : ''}).`,
    });

    return NextResponse.json({
      success: failedCount === 0,
      updatedCount,
      failedCount,
      totalVariantsUpdated,
      errors,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Bulk price adjustment failed.' },
      { status: 500 }
    );
  }
}
