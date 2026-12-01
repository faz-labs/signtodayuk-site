import React from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getProductById, getProducts } from '@/lib/db.server';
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
  return {
    title: product.title,
    description:
      product.tagline || product.strapline || product.description || `${product.title} — Sign Today`,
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

  return (
    <ProductDetailClient
      product={product}
      relatedProducts={pickRelated(product, allProducts)}
      alternativeProducts={pickAlternatives(product, allProducts)}
    />
  );
}
