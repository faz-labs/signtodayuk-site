import React from 'react';
import type { Metadata } from 'next';
import { getCategories, getProducts } from '@/lib/db';
import { toProductCardSummary } from '@/lib/cdn';
import { getBreadcrumbSchema, getCollectionPageSchema } from '@/lib/geo-aeo-schemas';
import { CategoryClient } from '@/components/storefront/CategoryClient';

export const revalidate = 60;

export const metadata: Metadata = {
  title: 'Custom Print Materials (Per m²) | London Banner & Sign Printing',
  description:
    'Custom-sized PVC banners, mesh, fabric, vinyl, foamboard, Correx and ACM/Dibond signs sold per square metre. Store pickup at 75 Green Street, London E7 8JF & fast London delivery.',
  alternates: { canonical: '/materials' },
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

  const materialProducts = allProducts
    .filter((p) => p.kind === 'material' || p.category.toLowerCase() === 'materials')
    .map(toProductCardSummary);

  const materialsGraph = {
    '@context': 'https://schema.org',
    '@graph': [
      getCollectionPageSchema({
        name: materialsCat?.name || 'Materials',
        description:
          'Custom large-format printing materials priced per m² with instant online calculator, store pickup at 75 Green Street, London E7 8JF, and fast London-wide delivery.',
        path: '/materials',
        products: materialProducts,
      }),
      getBreadcrumbSchema([
        { name: 'Home', path: '/' },
        { name: materialsCat?.name || 'Materials', path: '/materials' },
      ]),
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(materialsGraph) }}
      />
      <CategoryClient
        categoryName={materialsCat?.name || 'Materials'}
        categoryMeta={materialsCat}
        products={materialProducts}
      />
    </>
  );
}
