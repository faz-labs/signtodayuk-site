import React from 'react';
import type { Metadata } from 'next';
import { getCategories, getProducts } from '@/lib/db';
import { slugify } from '@/lib/utils';
import { toProductCardSummary } from '@/lib/cdn';
import {
  getBreadcrumbSchema,
  getCollectionPageSchema,
  stripHtmlForSchema,
  toAbsoluteUrl,
} from '@/lib/geo-aeo-schemas';
import { CategoryClient } from '@/components/storefront/CategoryClient';

export const revalidate = 60;

function findMatchedCategory(
  categories: Awaited<ReturnType<typeof getCategories>>,
  decoded: string
) {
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
  const displayName = matched?.name || decoded.replace(/-/g, ' ');
  const canonicalSlug = matched?.slug || slugify(displayName);
  const canonicalPath = `/category/${encodeURIComponent(canonicalSlug)}`;
  const title = matched?.metaTitle || `${displayName} | London Printing & Fast Delivery`;
  const description =
    stripHtmlForSchema(matched?.metaDescription || matched?.description) ||
    `Shop ${displayName} at Sign Today (75 Green Street, London E7 8JF). Trade pricing, in-store pickup, and fast delivery across all of London & UK.`;

  return {
    title,
    description: description.slice(0, 165),
    alternates: { canonical: canonicalPath },
    openGraph: {
      title,
      description: description.slice(0, 165),
      url: toAbsoluteUrl(canonicalPath),
      locale: 'en_GB',
      type: 'website',
    },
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

  const matchedCat = findMatchedCategory(categories, decoded);
  const parentCat = matchedCat?.parentId
    ? categories.find((c) => c.id === matchedCat.parentId || c.slug === matchedCat.parentId) || null
    : null;

  const displayName = matchedCat?.name || decoded;
  const childCatNames = new Set(
    categories
      .filter((c) => matchedCat && (c.parentId === matchedCat.id || c.parentId === matchedCat.slug))
      .map((c) => c.name.toLowerCase())
  );

  const filteredProducts = allProducts
    .filter((p) => {
      const pCat = p.category.toLowerCase();
      return (
        pCat === displayName.toLowerCase() ||
        pCat === decoded.toLowerCase() ||
        slugify(p.category) === slugify(decoded) ||
        childCatNames.has(pCat)
      );
    })
    .map(toProductCardSummary);

  const canonicalSlug = matchedCat?.slug || slugify(displayName);
  const canonicalPath = `/category/${encodeURIComponent(canonicalSlug)}`;

  const categoryGraph = {
    '@context': 'https://schema.org',
    '@graph': [
      getCollectionPageSchema({
        name: displayName,
        description:
          matchedCat?.metaDescription ||
          matchedCat?.description ||
          `${displayName} printed at 75 Green Street, London E7 8JF with store pickup and fast delivery across all of London.`,
        path: canonicalPath,
        products: filteredProducts,
      }),
      getBreadcrumbSchema([
        { name: 'Home', path: '/' },
        ...(parentCat
          ? [
              {
                name: parentCat.name,
                path: `/category/${encodeURIComponent(parentCat.slug || slugify(parentCat.name))}`,
              },
            ]
          : []),
        { name: displayName, path: canonicalPath },
      ]),
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(categoryGraph) }}
      />
      <CategoryClient
        categoryName={displayName}
        categoryMeta={matchedCat}
        parentCategory={parentCat}
        products={filteredProducts}
      />
    </>
  );
}
