import React from 'react';
import type { Metadata } from 'next';
import { getCategories, getProducts } from '@/lib/db';
import { slugify } from '@/lib/utils';
import { toProductCardSummary } from '@/lib/cdn';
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
      (c.slug || '').toLowerCase() === decoded.toLowerCase() ||
      slugify(c.name) === decoded.toLowerCase()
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
      (c.slug || '').toLowerCase() === decoded.toLowerCase() ||
      slugify(c.name) === decoded.toLowerCase()
  );
  const parentCat = matchedCat?.parentId
    ? categories.find((c) => c.id === matchedCat.parentId || c.slug === matchedCat.parentId) || null
    : null;

  const displayName = matchedCat?.name || decoded;
  const filteredProducts = allProducts
    .filter(
      (p) =>
        p.category.toLowerCase() === displayName.toLowerCase() ||
        p.category.toLowerCase() === decoded.toLowerCase() ||
        slugify(p.category) === slugify(decoded)
    )
    .map(toProductCardSummary);

  return (
    <CategoryClient
      categoryName={displayName}
      categoryMeta={matchedCat}
      parentCategory={parentCat}
      products={filteredProducts}
    />
  );
}
