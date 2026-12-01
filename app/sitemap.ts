import type { MetadataRoute } from 'next';
import { getCategories, getProducts } from '@/lib/db';
import { normalizeSiteUrl } from '@/lib/siteSettings';

export const revalidate = 3600;

function parseSafeDate(val: any): Date {
  if (!val) return new Date();
  const d = new Date(val);
  return isNaN(d.getTime()) ? new Date() : d;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = normalizeSiteUrl(process.env.NEXT_PUBLIC_SITE_URL);
  if (!baseUrl) {
    return [];
  }

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${baseUrl}`, lastModified: new Date(), changeFrequency: 'daily', priority: 1.0 },
    { url: `${baseUrl}/all-products`, lastModified: new Date(), changeFrequency: 'daily', priority: 0.9 },
    { url: `${baseUrl}/artwork-guides`, lastModified: new Date(), changeFrequency: 'weekly', priority: 0.8 },
    { url: `${baseUrl}/reseller-resources`, lastModified: new Date(), changeFrequency: 'weekly', priority: 0.8 },
    { url: `${baseUrl}/product-templates`, lastModified: new Date(), changeFrequency: 'weekly', priority: 0.8 },
    { url: `${baseUrl}/faqs`, lastModified: new Date(), changeFrequency: 'weekly', priority: 0.7 },
    { url: `${baseUrl}/delivery`, lastModified: new Date(), changeFrequency: 'monthly', priority: 0.7 },
    { url: `${baseUrl}/about`, lastModified: new Date(), changeFrequency: 'monthly', priority: 0.7 },
    { url: `${baseUrl}/reviews`, lastModified: new Date(), changeFrequency: 'weekly', priority: 0.7 },
    { url: `${baseUrl}/contact-us`, lastModified: new Date(), changeFrequency: 'monthly', priority: 0.8 },
    { url: `${baseUrl}/quote`, lastModified: new Date(), changeFrequency: 'monthly', priority: 0.8 },
    { url: `${baseUrl}/llms.txt`, lastModified: new Date(), changeFrequency: 'weekly', priority: 0.6 },
  ];

  let categoryRoutes: MetadataRoute.Sitemap = [];
  try {
    const categories = await getCategories();
    categoryRoutes = categories
      .filter((c) => c && c.name)
      .map((c) => ({
        url: `${baseUrl}/category/${encodeURIComponent(c.name)}`,
        lastModified: new Date(),
        changeFrequency: 'weekly',
        priority: 0.85,
      }));
  } catch {}

  let productRoutes: MetadataRoute.Sitemap = [];
  try {
    const products = await getProducts();
    const seenUrls = new Set<string>();
    for (const p of products) {
      const slugOrId = p?.slug || p?.id;
      if (!slugOrId) continue;
      const prefix = p.kind === 'material' ? '/materials/' : '/product/';
      const url = `${baseUrl}${prefix}${encodeURIComponent(slugOrId)}`;
      if (seenUrls.has(url)) continue;
      seenUrls.add(url);
      productRoutes.push({
        url,
        lastModified: parseSafeDate(p.updatedAt || p.createdAt),
        changeFrequency: 'weekly',
        priority: 0.8,
      });
    }
  } catch {}

  return [...staticRoutes, ...categoryRoutes, ...productRoutes];
}
