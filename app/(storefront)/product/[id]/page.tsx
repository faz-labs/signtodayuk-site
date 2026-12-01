import React from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getProductById, getProducts } from '@/lib/db.server';
import { ProductDetailClient } from '@/components/storefront/ProductDetailClient';

export const revalidate = 60;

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
    description: product.strapline || product.description || `${product.title} — Sign Today`,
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

  const related = allProducts.filter(
    (p) =>
      p.slug !== product.slug &&
      p.id !== product.id &&
      p.category.toLowerCase() === product.category.toLowerCase()
  );

  return <ProductDetailClient product={product} relatedProducts={related} />;
}
