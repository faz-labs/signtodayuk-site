import React from 'react';
import type { Metadata } from 'next';
import { getCategories, getProducts } from '@/lib/db';
import { slugify } from '@/lib/utils';
import { CategoryClient } from '@/components/storefront/CategoryClient';

export const revalidate = 60;

function findMatchedCategory(categories: Awaited<ReturnType<typeof getCategories>>, decoded: string) {
  const lower = decoded.toLowerCase();
  return categories.find(
    (c) =>
      c.name.toLowerCase() === lower ||
      (c.slug || '').toLowerCase() === lower ||
      slugify(c.name) === lower
  );
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ category: string }>;
}): Promise<Metadata> {
  const { category } = await params;
  const decoded = decodeURIComponent(category);
  const categories = await getCategories().catch(() => []);
  const matched = findMatchedCategory(categories, decoded);
  return {
    title: matched?.metaTitle || matched?.name || decoded,
    description: matched?.metaDescription || matched?.description || `${decoded} — Sign Today`,
  };
}

export default async function ProductsCategoryPage({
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

  const matchedCat = findMatchedCategory(categories, decoded);
  const parentCat = matchedCat?.parentId
    ? categories.find((c) => c.id === matchedCat.parentId || c.slug === matchedCat.parentId) || null
    : null;

  const displayName = matchedCat?.name || decoded.replace(/-/g, ' ');
  const childCatNames = new Set(
    categories
      .filter((c) => matchedCat && (c.parentId === matchedCat.id || c.parentId === matchedCat.slug))
      .map((c) => c.name.toLowerCase())
  );

  const filteredProducts = allProducts.filter((p) => {
    const pCat = p.category.toLowerCase();
    return (
      pCat === displayName.toLowerCase() ||
      pCat === decoded.toLowerCase() ||
      slugify(p.category) === slugify(decoded) ||
      childCatNames.has(pCat)
    );
  });

  return (
    <CategoryClient
      categoryName={displayName}
      categoryMeta={matchedCat}
      parentCategory={parentCat}
      products={filteredProducts}
    />
  );
}
