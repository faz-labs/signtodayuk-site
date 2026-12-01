import React from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getProductById, getProducts } from '@/lib/db.server';
import { ProductDetailClient } from '@/components/storefront/ProductDetailClient';

export const revalidate = 60;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string[] }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const lastSegment = slug[slug.length - 1] || '';
  const product = await getProductById(lastSegment).catch(() => null);
  if (!product) {
    return { title: 'Material Not Found' };
  }
  return {
    title: product.title,
    description: product.strapline || product.description || `${product.title} — Sign Today`,
  };
}

export default async function MaterialDetailPage({
  params,
}: {
  params: Promise<{ slug: string[] }>;
}) {
  const { slug } = await params;
  const lastSegment = slug[slug.length - 1] || '';
  const [product, allProducts] = await Promise.all([
    getProductById(lastSegment).catch(() => null),
    getProducts().catch(() => []),
  ]);

  if (!product) {
    notFound();
  }

  const related = allProducts.filter(
    (p) =>
      p.slug !== product.slug &&
      p.id !== product.id &&
      (p.kind === 'material' || p.category.toLowerCase() === product.category.toLowerCase())
  );

  return (
    <ProductDetailClient
      product={product}
      relatedProducts={related}
      forceMaterialView={true}
    />
  );
}
