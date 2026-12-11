import React from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getProductById, getProducts, getSiteSettingsServer } from '@/lib/db.server';
import { toCdnUrl, toProductCardSummary } from '@/lib/cdn';
import { slugify } from '@/lib/utils';
import {
  getBreadcrumbSchema,
  getProductSchema,
  resolveBusinessProfile,
  stripHtmlForSchema,
  toAbsoluteUrl,
} from '@/lib/geo-aeo-schemas';
import { Product } from '@/lib/types';
import { ProductDetailClient } from '@/components/storefront/ProductDetailClient';

export const revalidate = 60;

function pickRelated(product: Product, allProducts: Product[]): Product[] {
  const others = allProducts.filter((p) => p.slug !== product.slug && p.id !== product.id);
  if (Array.isArray(product.relatedProductIds) && product.relatedProductIds.length > 0) {
    const idSet = new Set(product.relatedProductIds);
    const explicit = others.filter((p) => (p.id && idSet.has(p.id)) || idSet.has(p.slug));
    if (explicit.length > 0) return explicit.slice(0, 4);
  }
  return others
    .filter((p) => p.category.toLowerCase() === product.category.toLowerCase())
    .slice(0, 4);
}

function pickAlternatives(product: Product, allProducts: Product[]): Product[] {
  const ids = product.alternatives?.productIds || [];
  if (ids.length === 0) return [];
  const idSet = new Set(ids);
  return allProducts.filter(
    (p) => (p.id && idSet.has(p.id)) || idSet.has(p.slug)
  );
}

function pickReplacementGraphics(product: Product, allProducts: Product[]): Product[] {
  return allProducts.filter(
    (p) =>
      p.isActive !== false &&
      p.replacementFor &&
      (p.replacementFor === product.id || p.replacementFor === product.slug)
  );
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const [product, settings] = await Promise.all([
    getProductById(id).catch(() => null),
    getSiteSettingsServer().catch(() => undefined),
  ]);
  if (!product) {
    return { title: 'Product Not Found' };
  }

  const profile = resolveBusinessProfile(settings);
  const canonicalSlug = product.slug || product.id || id;
  const canonicalPath = `/product/${encodeURIComponent(canonicalSlug)}`;
  const title = product.seo?.metaTitle || `${product.title} | London Printing & Fast Delivery`;
  const rawDesc =
    stripHtmlForSchema(product.seo?.metaDescription) ||
    stripHtmlForSchema(product.tagline || product.strapline || product.description);
  const description = rawDesc
    ? `${rawDesc} Fast London delivery & store pickup at 75 Green Street, London E7 8JF.`
    : `Order ${product.title} from ${profile.businessName} (75 Green Street, London E7 8JF). Trade pricing, fast delivery across all of London & in-store pickup.`;
  const ogImg = product.seo?.ogImage || product.tileImageUrl || product.imageUrl;
  const ogAbsImg = ogImg ? toAbsoluteUrl(toCdnUrl(ogImg)) : '';

  return {
    title,
    description: description.slice(0, 165),
    alternates: { canonical: canonicalPath },
    openGraph: {
      title,
      description: description.slice(0, 165),
      url: toAbsoluteUrl(canonicalPath),
      type: 'website',
      locale: 'en_GB',
      siteName: profile.businessName,
      ...(ogAbsImg ? { images: [{ url: ogAbsImg, alt: product.title }] } : {}),
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description: description.slice(0, 165),
      ...(ogAbsImg ? { images: [ogAbsImg] } : {}),
    },
  };
}

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [product, allProducts, settings] = await Promise.all([
    getProductById(id).catch(() => null),
    getProducts().catch(() => []),
    getSiteSettingsServer().catch(() => undefined),
  ]);

  if (!product) {
    notFound();
  }

  const canonicalSlug = product.slug || product.id || id;
  const canonicalPath = `/product/${encodeURIComponent(canonicalSlug)}`;

  const productGraph = {
    '@context': 'https://schema.org',
    '@graph': [
      getProductSchema(product, settings, canonicalPath),
      getBreadcrumbSchema([
        { name: 'Home', path: '/' },
        ...(product.category
          ? [
              {
                name: product.category,
                path: `/category/${encodeURIComponent(slugify(product.category))}`,
              },
            ]
          : []),
        { name: product.title, path: canonicalPath },
      ]),
    ],
  };

  // Slim catalog summaries for related/alternatives/replacements so Vercel RSC payload stays tiny
  const slimCatalog = allProducts.map(toProductCardSummary);
  const referencedIds = new Set<string>(
    (product.sections || []).flatMap((s) => s.productIds || [])
  );
  const slimReferencedProducts =
    referencedIds.size > 0
      ? slimCatalog.filter(
          (p) => (p.id && referencedIds.has(p.id)) || referencedIds.has(p.slug)
        )
      : [];

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(productGraph) }}
      />
      <ProductDetailClient
        product={product}
        relatedProducts={pickRelated(product, slimCatalog)}
        alternativeProducts={pickAlternatives(product, slimCatalog)}
        replacementProducts={pickReplacementGraphics(product, slimCatalog)}
        allProducts={slimReferencedProducts}
      />
    </>
  );
}
