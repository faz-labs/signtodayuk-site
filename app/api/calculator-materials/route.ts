import { NextResponse } from 'next/server';
import { getProducts } from '@/lib/db.server';
import { normalizeMaterialFinishSections } from '@/lib/pricing';

export const revalidate = 60;

/**
 * Cached grouped list of published materials with £/m² and finish sections
 * for the site-wide Price Calculator drawer (Product CMS Spec §6).
 */
export async function GET() {
  try {
    const allProducts = await getProducts(undefined, false).catch(() => []);
    const materials = allProducts
      .filter((p) => p && p.kind === 'material' && p.isActive !== false && !p.hidePrice && !p.hidePriceTable)
      .map((p) => ({
        id: p.id || p.slug,
        slug: p.slug,
        title: p.title,
        category: p.category || 'Materials',
        calculatorGroup: (p.calculatorGroup || p.subcategory || p.category || 'Materials').trim(),
        pricePerSqm:
          typeof p.pricePerSqm === 'number' && p.pricePerSqm > 0 ? p.pricePerSqm : p.price || 0,
        minChargeGbp: p.minChargeGbp || 0,
        minChargeSqm: p.minChargeSqm || 0,
        maxWidthMm: p.maxWidthMm || 0,
        maxHeightMm: p.maxHeightMm || 0,
        allowPerEdgeFinish: p.allowPerEdgeFinish !== false,
        eyeletSpacingMm: p.eyeletSpacingMm || 1000,
        finishSections: normalizeMaterialFinishSections(p),
      }))
      .filter((m) => m.pricePerSqm > 0);

    // Group materials by calculatorGroup
    const groupMap = new Map<string, typeof materials>();
    materials.forEach((m) => {
      const grp = m.calculatorGroup || 'Materials';
      if (!groupMap.has(grp)) groupMap.set(grp, []);
      groupMap.get(grp)!.push(m);
    });

    const groups = Array.from(groupMap.entries()).map(([group, items]) => ({
      group,
      items: items.sort((a, b) => a.title.localeCompare(b.title)),
    }));

    return NextResponse.json(
      { materials, groups },
      {
        headers: {
          'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300',
        },
      }
    );
  } catch (err: any) {
    return NextResponse.json(
      { materials: [], groups: [], error: err?.message || 'Failed to load materials' },
      { status: 500 }
    );
  }
}
