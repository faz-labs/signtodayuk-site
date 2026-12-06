import { Product } from './types';

/**
 * Returns the configured AWS CloudFront CDN domain (hostname only, no protocol/slash),
 * reading `NEXT_PUBLIC_CLOUDFRONT_DOMAIN` (available client + server) with server fallback
 * to `AWS_CLOUDFRONT_DOMAIN`.
 */
export function getCloudFrontDomain(): string {
  const raw =
    process.env.NEXT_PUBLIC_CLOUDFRONT_DOMAIN ||
    (typeof window === 'undefined' ? process.env.AWS_CLOUDFRONT_DOMAIN : '') ||
    '';
  return raw
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/\/+$/, '');
}

/**
 * Returns `https://<cloudFrontDomain>` or `''` if CloudFront is not configured.
 */
export function getCloudFrontOrigin(): string {
  const domain = getCloudFrontDomain();
  return domain ? `https://${domain}` : '';
}

/**
 * Rewrites direct AWS S3 URLs to the configured AWS CloudFront CDN domain so
 * every image, video, and asset loads straight from AWS Edge CDN without touching
 * Vercel Image Optimization or Vercel Origin Transfer.
 *
 * - Leaves already-CloudFront URLs, relative paths, and third-party URLs intact.
 */
export function toCdnUrl(url?: string | null, overrideDomain?: string): string {
  if (!url || typeof url !== 'string') return '';
  const trimmed = url.trim();
  if (!trimmed) return '';

  const cdnDomain = (overrideDomain ?? getCloudFrontDomain())
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/\/+$/, '');

  if (!cdnDomain) return trimmed;

  // Match virtual-hosted S3 URLs: https://<bucket>.s3.<region>.amazonaws.com/<key>
  // or https://<bucket>.s3.amazonaws.com/<key>
  const vhostMatch = trimmed.match(
    /^https?:\/\/[a-z0-9.-]+\.s3(?:[.-][a-z0-9-]+)?\.amazonaws\.com\/(.+)$/i
  );
  if (vhostMatch && vhostMatch[1]) {
    return `https://${cdnDomain}/${vhostMatch[1]}`;
  }

  // Match path-style S3 URLs: https://s3.<region>.amazonaws.com/<bucket>/<key>
  const pathMatch = trimmed.match(
    /^https?:\/\/s3(?:[.-][a-z0-9-]+)?\.amazonaws\.com\/[^/]+\/(.+)$/i
  );
  if (pathMatch && pathMatch[1]) {
    return `https://${cdnDomain}/${pathMatch[1]}`;
  }

  return trimmed;
}

/**
 * Projects a full Firestore Product document down to a tiny summary object for
 * cards / navigation props so Vercel never serializes huge HTML/sections/finishes
 * payloads across every storefront page response (80-95% smaller RSC transfer).
 */
export function toProductCardSummary(p: Product): Product {
  const activePrices = (p.variants || [])
    .filter((v) => v && v.isActive !== false && typeof v.priceGbp === 'number' && v.priceGbp > 0)
    .map((v) => v.priceGbp);
  const minVarPrice = activePrices.length > 0 ? Math.min(...activePrices) : undefined;

  return {
    id: p.id,
    slug: p.slug,
    title: p.title,
    category: p.category,
    subcategory: p.subcategory,
    kind: p.kind,
    description: (p.tileDescription || p.description || '').slice(0, 220),
    tileDescription: p.tileDescription ? p.tileDescription.slice(0, 220) : undefined,
    tagline: p.tagline,
    strapline: p.strapline,
    imageUrl: toCdnUrl(p.imageUrl),
    tileImageUrl: p.tileImageUrl ? toCdnUrl(p.tileImageUrl) : undefined,
    card: p.card
      ? {
          ...p.card,
          imageUrl: p.card.imageUrl ? toCdnUrl(p.card.imageUrl) : undefined,
        }
      : undefined,
    price: p.price,
    basePrice: p.basePrice,
    pricePerSqm: p.pricePerSqm,
    fromPrice: p.fromPrice ?? minVarPrice,
    fromPriceSuffix: p.fromPriceSuffix,
    hidePrice: p.hidePrice,
    hidePriceTable: p.hidePriceTable,
    isNew: p.isNew,
    isFeatured: p.isFeatured,
    isActive: p.isActive,
    isSameDayAvailable: Boolean(p.isSameDayAvailable),
    replacementFor: p.replacementFor,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
  };
}
