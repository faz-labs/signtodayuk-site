import { NextRequest, NextResponse } from 'next/server';
import { getSearchIndexServer, getProducts } from '@/lib/db.server';
import { toCdnUrl } from '@/lib/cdn';
import { formatCardPriceLabel } from '@/lib/pricing';
import { SearchIndexEntry } from '@/lib/types';

export const dynamic = 'force-dynamic';

/**
 * Lightweight header search endpoint backed by Firestore `search_index`
 * (with automatic fallback to active product summaries if index hasn't been synced yet).
 */
export async function GET(request: NextRequest) {
  const q = (request.nextUrl.searchParams.get('q') || '').trim().toLowerCase();
  if (!q || q.length < 2) {
    return NextResponse.json({ results: [] });
  }

  try {
    let entries: SearchIndexEntry[] = await getSearchIndexServer().catch(() => []);

    if (entries.length === 0) {
      const products = await getProducts(undefined, false).catch(() => []);
      entries = products.map((p) => ({
        id: p.id || p.slug,
        title: p.title,
        slug: p.slug,
        category: p.category || '',
        kind: p.kind === 'material' ? 'material' : 'product',
        imageUrl: p.card?.imageUrl || p.tileImageUrl || p.imageUrl || '',
        cardPriceLabel: formatCardPriceLabel(p),
        shortDescription: p.description || '',
      }));
    }

    const terms = q.split(/\s+/).filter(Boolean);
    const scored = entries
      .map((entry) => {
        const titleLower = entry.title.toLowerCase();
        const catLower = (entry.category || '').toLowerCase();
        const slugLower = (entry.slug || '').toLowerCase();
        const descLower = (entry.shortDescription || '').toLowerCase();
        const haystack = `${titleLower} ${catLower} ${slugLower} ${descLower}`;

        if (!terms.every((t) => haystack.includes(t))) return null;

        let score = 0;
        if (titleLower.startsWith(q)) score += 10;
        else if (titleLower.includes(q)) score += 6;
        if (catLower.includes(q)) score += 3;
        return { entry, score };
      })
      .filter((x): x is { entry: SearchIndexEntry; score: number } => Boolean(x))
      .sort((a, b) => b.score - a.score || a.entry.title.localeCompare(b.entry.title))
      .slice(0, 12)
      .map((x) => ({
        ...x.entry,
        imageUrl: toCdnUrl(x.entry.imageUrl),
      }));

    return NextResponse.json(
      { results: scored },
      {
        headers: {
          'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300',
        },
      }
    );
  } catch (err: any) {
    return NextResponse.json(
      { results: [], error: err?.message || 'Search failed' },
      { status: 500 }
    );
  }
}
