import type { MetadataRoute } from 'next';
import { normalizeSiteUrl } from '@/lib/siteSettings';

export default function robots(): MetadataRoute.Robots {
  const baseUrl = normalizeSiteUrl(process.env.NEXT_PUBLIC_SITE_URL);

  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: ['/cms/', '/api/'],
      },
    ],
    ...(baseUrl ? { sitemap: `${baseUrl}/sitemap.xml` } : {}),
  };
}
