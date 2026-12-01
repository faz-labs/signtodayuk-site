import React from 'react';
import type { Metadata } from 'next';
import { getCategories, getProducts } from '@/lib/db';
import { AllProductsClient } from '@/components/storefront/AllProductsClient';

export const revalidate = 60;

export const metadata: Metadata = {
  title: 'All Products & Materials',
  description: 'Browse the complete Sign Today catalog of trade banners, signage, roller banners, displays, and flags.',
};

export default async function AllProductsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const [{ q }, products, categories] = await Promise.all([
    searchParams,
    getProducts().catch(() => []),
    getCategories().catch(() => []),
  ]);

  return (
    <AllProductsClient
      products={products}
      categories={categories}
      initialQuery={q || ''}
    />
  );
}
