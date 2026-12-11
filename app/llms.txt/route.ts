import { NextResponse } from 'next/server';
import { getCategories, getProducts } from '@/lib/db';
import { getFaqsServer, getSiteSettingsServer } from '@/lib/db.server';
import { buildLlmsTxt } from '@/lib/llmsContent';

export const revalidate = 300;

export async function GET() {
  const [settings, categories, products, faqs] = await Promise.all([
    getSiteSettingsServer().catch(() => undefined),
    getCategories().catch(() => []),
    getProducts().catch(() => []),
    getFaqsServer(false).catch(() => []),
  ]);

  const body = buildLlmsTxt({
    settings,
    categories,
    products,
    faqs,
  });

  return new NextResponse(body, {
    status: 200,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=300, s-maxage=300',
    },
  });
}
