import React from 'react';
import type { Metadata } from 'next';
import { getCategories, getProducts } from '@/lib/db';
import { CategoryClient } from '@/components/storefront/CategoryClient';

export const revalidate = 60;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ category: string }>;
}): Promise<Metadata> {
  const { category } = await params;
  const decoded = decodeURIComponent(category);
  const categories = await getCategories().catch(() => []);
  const matched = categories.find(
    (c) =>
      c.name.toLowerCase() === decoded.toLowerCase() ||
      (c.slug || '').toLowerCase() === decoded.toLowerCase()
  );
  return {
    title: matched?.metaTitle || matched?.name || decoded,
    description: matched?.metaDescription || matched?.description || `${decoded} — Sign Today`,
  };
}

export default async function CategoryPage({
  params,
}: {
  params: Promise<{ category: string }>;
}) {
  const { category } = await params;
  const decoded = decodeURIComponent(category);
  const [categories, allProducts] = await Promise.all([
    getCategories().catch(() => []),
    getProducts().catch(() => []),
  ]);

  const matchedCat = categories.find(
    (c) =>
      c.name.toLowerCase() === decoded.toLowerCase() ||
      (c.slug || '').toLowerCase() === decoded.toLowerCase()
  );

  const displayName = matchedCat?.name || decoded;
  const filteredProducts = allProducts.filter(
    (p) =>
      p.category.toLowerCase() === displayName.toLowerCase() ||
      p.category.toLowerCase() === decoded.toLowerCase()
  );

  return (
    <CategoryClient
      categoryName={displayName}
      categoryMeta={matchedCat}
      products={filteredProducts}
    />
  );
}
