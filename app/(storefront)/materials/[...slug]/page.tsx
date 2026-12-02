import React from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getCategories } from '@/lib/db';
import { getProductById, getProducts } from '@/lib/db.server';
import { slugify } from '@/lib/utils';
import { Product } from '@/lib/types';
import { CategoryClient } from '@/components/storefront/CategoryClient';
import { ProductDetailClient } from '@/components/storefront/ProductDetailClient';

export const revalidate = 60;

function findMaterialGroup(categories: Awaited<ReturnType<typeof getCategories>>, segment: string) {
  const lower = decodeURIComponent(segment).toLowerCase();
  return categories.find(
    (c) =>
      c.kind === 'material' &&
      (c.name.toLowerCase() === lower ||
        (c.slug || '').toLowerCase() === lower ||
        slugify(c.name) === lower)
  );
}

function pickRelatedMaterials(product: Product, allProducts: Product[]): Product[] {
  const others = allProducts.filter((p) => p.slug !== product.slug && p.id !== product.id);
  if (Array.isArray(product.relatedProductIds) && product.relatedProductIds.length > 0) {
    const idSet = new Set(product.relatedProductIds);
    const explicit = others.filter((p) => (p.id && idSet.has(p.id)) || idSet.has(p.slug));
    if (explicit.length > 0) return explicit.slice(0, 4);
  }
  return others
    .filter((p) => p.kind === 'material' || p.category.toLowerCase() === product.category.toLowerCase())
    .slice(0, 4);
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string[] }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const lastSegment = slug[slug.length - 1] || '';

  const categories = await getCategories().catch(() => []);
  const groupCat = findMaterialGroup(categories, lastSegment);
  if (groupCat) {
    return {
      title: groupCat.metaTitle || groupCat.name,
      description: groupCat.metaDescription || groupCat.description || `${groupCat.name} — Sign Today`,
    };
  }

  const product = await getProductById(lastSegment).catch(() => null);
  if (!product) {
    return { title: 'Material Not Found' };
  }
  const title = product.seo?.metaTitle || product.title;
  const description =
    product.seo?.metaDescription ||
    product.tagline ||
    product.strapline ||
    product.description ||
    `${product.title} — Sign Today`;
  const ogImg = product.seo?.ogImage || product.tileImageUrl || product.imageUrl;
  return {
    title,
    description,
    ...(ogImg ? { openGraph: { images: [{ url: ogImg }] } } : {}),
  };
}

export default async function MaterialDetailOrGroupPage({
  params,
}: {
  params: Promise<{ slug: string[] }>;
}) {
  const { slug } = await params;
  const lastSegment = slug[slug.length - 1] || '';

  const [categories, allProducts] = await Promise.all([
    getCategories().catch(() => []),
    getProducts().catch(() => []),
  ]);

  const groupCat = findMaterialGroup(categories, lastSegment);
  if (groupCat) {
    const parentCat = groupCat.parentId
      ? categories.find((c) => c.id === groupCat.parentId || c.slug === groupCat.parentId) || null
      : null;

    const childCatNames = new Set(
      categories
        .filter((c) => c.parentId === groupCat.id || c.parentId === groupCat.slug)
        .map((c) => c.name.toLowerCase())
    );

    const groupProducts = allProducts.filter((p) => {
      const pCat = p.category.toLowerCase();
      return (
        pCat === groupCat.name.toLowerCase() ||
        slugify(p.category) === slugify(lastSegment) ||
        childCatNames.has(pCat)
      );
    });

    return (
      <CategoryClient
        categoryName={groupCat.name}
        categoryMeta={groupCat}
        parentCategory={parentCat}
        products={groupProducts}
      />
    );
  }

  const product = await getProductById(lastSegment).catch(() => null);
  if (!product) {
    notFound();
  }

  const altIds = new Set(product.alternatives?.productIds || []);
  const altProducts = allProducts.filter(
    (p) => (p.id && altIds.has(p.id)) || altIds.has(p.slug)
  );

  const isQuoteOnly = Boolean(product.hidePrice || product.hidePriceTable);
  const perSqm = product.pricePerSqm || product.price || 0;
  const jsonLd: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.title,
    description: product.description || product.tagline || '',
    ...(product.imageUrl ? { image: product.imageUrl } : {}),
    ...(!isQuoteOnly && perSqm > 0
      ? {
          offers: {
            '@type': 'Offer',
            priceCurrency: 'GBP',
            price: perSqm.toFixed(2),
          },
        }
      : {}),
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <ProductDetailClient
        product={product}
        relatedProducts={pickRelatedMaterials(product, allProducts)}
        alternativeProducts={altProducts}
        allProducts={allProducts}
        forceMaterialView={true}
      />
    </>
  );
}
