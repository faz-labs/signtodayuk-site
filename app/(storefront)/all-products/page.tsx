import React from 'react';
import type { Metadata } from 'next';
import { getCategories, getProducts } from '@/lib/db';
import { toProductCardSummary } from '@/lib/cdn';
import { getBreadcrumbSchema, getCollectionPageSchema } from '@/lib/geo-aeo-schemas';
import { AllProductsClient } from '@/components/storefront/AllProductsClient';

export const revalidate = 60;

export const metadata: Metadata = {
  title: 'All Products & Materials | London Signage & Banner Printing',
  description:
    'Browse the complete Sign Today catalog of PVC banners, mesh banners, roller banners, rigid signs, flags & displays. Store pickup at 75 Green Street, London E7 8JF or fast delivery across London.',
  alternates: { canonical: '/all-products' },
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

  const slimProducts = products.map(toProductCardSummary);
  const catalogGraph = {
    '@context': 'https://schema.org',
    '@graph': [
      getCollectionPageSchema({
        name: 'All Products & Materials',
        description:
          'Complete catalog of trade banners, signage, roller banners, exhibition displays, flags, and per-m² custom print materials from 75 Green Street, London E7 8JF.',
        path: '/all-products',
        products: slimProducts,
      }),
      getBreadcrumbSchema([
        { name: 'Home', path: '/' },
        { name: 'All Products & Materials', path: '/all-products' },
      ]),
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(catalogGraph) }}
      />
      <AllProductsClient
        products={slimProducts}
        categories={categories}
        initialQuery={q || ''}
      />
    </>
  );
}
