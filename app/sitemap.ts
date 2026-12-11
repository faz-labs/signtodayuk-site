import type { MetadataRoute } from 'next';
import { getCategories, getProducts } from '@/lib/db';
import { getBlogPostsServer, getPagesServer } from '@/lib/db.server';
import { resolvePublicSiteUrl } from '@/lib/geo-aeo-schemas';
import { slugify } from '@/lib/utils';

export const revalidate = 3600;

function parseSafeDate(val: any): Date {
  if (!val) return new Date();
  const d = new Date(val);
  return isNaN(d.getTime()) ? new Date() : d;
}

const RESERVED_DEDICATED_SLUGS = new Set([
  'about',
  'delivery',
  'faqs',
  'contact',
  'contact-us',
  'quote',
  'reviews',
  'privacy-policy',
  'terms',
  'cookies',
  'environmental-policy',
  'reseller-resources',
]);

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = resolvePublicSiteUrl();
  const now = new Date();

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${baseUrl}`, lastModified: now, changeFrequency: 'daily', priority: 1.0 },
    { url: `${baseUrl}/all-products`, lastModified: now, changeFrequency: 'daily', priority: 0.9 },
    { url: `${baseUrl}/materials`, lastModified: now, changeFrequency: 'daily', priority: 0.9 },
    { url: `${baseUrl}/delivery`, lastModified: now, changeFrequency: 'weekly', priority: 0.85 },
    { url: `${baseUrl}/contact-us`, lastModified: now, changeFrequency: 'monthly', priority: 0.85 },
    { url: `${baseUrl}/quote`, lastModified: now, changeFrequency: 'monthly', priority: 0.85 },
    { url: `${baseUrl}/upload-artwork`, lastModified: now, changeFrequency: 'monthly', priority: 0.8 },
    { url: `${baseUrl}/artwork-guides`, lastModified: now, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${baseUrl}/reseller-resources`, lastModified: now, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${baseUrl}/product-templates`, lastModified: now, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${baseUrl}/faqs`, lastModified: now, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${baseUrl}/about`, lastModified: now, changeFrequency: 'monthly', priority: 0.75 },
    { url: `${baseUrl}/reviews`, lastModified: now, changeFrequency: 'weekly', priority: 0.75 },
    { url: `${baseUrl}/blog`, lastModified: now, changeFrequency: 'weekly', priority: 0.75 },
    { url: `${baseUrl}/llms.txt`, lastModified: now, changeFrequency: 'weekly', priority: 0.7 },
    { url: `${baseUrl}/llms-full.txt`, lastModified: now, changeFrequency: 'weekly', priority: 0.7 },
  ];

  const [categories, products, posts, cmsPages] = await Promise.all([
    getCategories().catch(() => []),
    getProducts().catch(() => []),
    getBlogPostsServer(false).catch(() => []),
    getPagesServer(false).catch(() => []),
  ]);

  const seenUrls = new Set<string>(staticRoutes.map((r) => r.url));
  const extraRoutes: MetadataRoute.Sitemap = [];

  for (const c of categories) {
    if (!c || !c.name) continue;
    const catSlug = c.slug || slugify(c.name);
    if (!catSlug) continue;
    const pathPrefix = c.kind === 'material' ? '/materials/' : '/category/';
    const url = `${baseUrl}${pathPrefix}${encodeURIComponent(catSlug)}`;
    if (seenUrls.has(url)) continue;
    seenUrls.add(url);
    extraRoutes.push({
      url,
      lastModified: now,
      changeFrequency: 'weekly',
      priority: 0.85,
    });
  }

  for (const p of products) {
    if (!p || p.isActive === false) continue;
    const slugOrId = p.slug || p.id;
    if (!slugOrId) continue;
    const prefix = p.kind === 'material' ? '/materials/' : '/product/';
    const url = `${baseUrl}${prefix}${encodeURIComponent(slugOrId)}`;
    if (seenUrls.has(url)) continue;
    seenUrls.add(url);
    extraRoutes.push({
      url,
      lastModified: parseSafeDate(p.updatedAt || p.createdAt),
      changeFrequency: 'weekly',
      priority: 0.85,
    });
  }

  for (const post of posts) {
    const slug = post?.slug || post?.id;
    if (!slug) continue;
    const url = `${baseUrl}/blog/${encodeURIComponent(slug)}`;
    if (seenUrls.has(url)) continue;
    seenUrls.add(url);
    extraRoutes.push({
      url,
      lastModified: parseSafeDate(post.updatedAt || post.publishedAt),
      changeFrequency: 'monthly',
      priority: 0.7,
    });
  }

  for (const page of cmsPages) {
    const slug = (page?.slug || '').trim().toLowerCase();
    if (!slug || RESERVED_DEDICATED_SLUGS.has(slug)) continue;
    const url = `${baseUrl}/pages/${encodeURIComponent(slug)}`;
    if (seenUrls.has(url)) continue;
    seenUrls.add(url);
    extraRoutes.push({
      url,
      lastModified: parseSafeDate(page.updatedAt),
      changeFrequency: 'monthly',
      priority: 0.65,
    });
  }

  return [...staticRoutes, ...extraRoutes];
}
