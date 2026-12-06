import React from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getProductById, getProducts } from '@/lib/db.server';
import { toCdnUrl, toProductCardSummary } from '@/lib/cdn';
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
  const product = await getProductById(id).catch(() => null);
  if (!product) {
    return { title: 'Product Not Found' };
  }
  const title = product.seo?.metaTitle || product.title;
  const description =
    product.seo?.metaDescription ||
    product.tagline ||
    product.strapline ||
    product.description ||
    `${product.title} — Sign Today`;
  const ogImg = toCdnUrl(product.seo?.ogImage || product.tileImageUrl || product.imageUrl);
  return {
    title,
    description,
    ...(ogImg ? { openGraph: { images: [{ url: ogImg }] } } : {}),
  };
}

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [product, allProducts] = await Promise.all([
    getProductById(id).catch(() => null),
    getProducts().catch(() => []),
  ]);

  if (!product) {
    notFound();
  }

  const isQuoteOnly = Boolean(product.hidePrice || product.hidePriceTable);
  const activePrices = (product.variants || [])
    .filter((v) => v.isActive !== false && typeof v.priceGbp === 'number' && v.priceGbp > 0)
    .map((v) => v.priceGbp);
  const lowPrice =
    activePrices.length > 0
      ? Math.min(...activePrices)
      : product.basePrice || product.pricePerSqm || product.price || 0;

  const jsonLd: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.title,
    description: product.description || product.tagline || '',
    ...(product.imageUrl ? { image: toCdnUrl(product.imageUrl) } : {}),
    ...(!isQuoteOnly && lowPrice > 0
      ? {
          offers: {
            '@type': 'Offer',
            priceCurrency: 'GBP',
            price: lowPrice.toFixed(2),
          },
        }
      : {}),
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
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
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
