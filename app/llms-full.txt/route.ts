import { NextResponse } from 'next/server';
import { getCategories, getProducts } from '@/lib/db';
import {
  getBlogPostsServer,
  getFaqsServer,
  getSiteSettingsServer,
} from '@/lib/db.server';
import { buildLlmsFullTxt } from '@/lib/llmsContent';

export const revalidate = 300;

export async function GET() {
  const [settings, categories, products, faqs, posts] = await Promise.all([
    getSiteSettingsServer().catch(() => undefined),
    getCategories().catch(() => []),
    getProducts().catch(() => []),
    getFaqsServer(false).catch(() => []),
    getBlogPostsServer(false).catch(() => []),
  ]);

  const body = buildLlmsFullTxt({
    settings,
    categories,
    products,
    faqs,
    posts,
  });

  return new NextResponse(body, {
    status: 200,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=300, s-maxage=300',
    },
  });
}
