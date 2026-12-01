import React from 'react';
import type { Metadata } from 'next';
import { getCategories, getProducts } from '@/lib/db';
import { CategoryClient } from '@/components/storefront/CategoryClient';

export const revalidate = 60;

export const metadata: Metadata = {
  title: 'Materials',
  description: 'Trade large-format printing materials sold per square metre.',
};

export default async function MaterialsIndexPage() {
  const [categories, allProducts] = await Promise.all([
    getCategories().catch(() => []),
    getProducts().catch(() => []),
  ]);

  const materialsCat =
    categories.find(
      (c) => (c.slug || '').toLowerCase() === 'materials' || c.name.toLowerCase() === 'materials'
    ) || null;

  const materialProducts = allProducts.filter(
    (p) => p.kind === 'material' || p.category.toLowerCase() === 'materials'
  );

  return (
    <CategoryClient
      categoryName={materialsCat?.name || 'Materials'}
      categoryMeta={materialsCat}
      products={materialProducts}
    />
  );
}
