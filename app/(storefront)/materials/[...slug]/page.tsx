import React from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getCategories } from '@/lib/db';
import { getProductById, getProducts, getSiteSettingsServer } from '@/lib/db.server';
import { toCdnUrl, toProductCardSummary } from '@/lib/cdn';
import { slugify } from '@/lib/utils';
import {
  getBreadcrumbSchema,
  getCollectionPageSchema,
  getProductSchema,
  resolveBusinessProfile,
  stripHtmlForSchema,
  toAbsoluteUrl,
} from '@/lib/geo-aeo-schemas';
import { Product } from '@/lib/types';
import { CategoryClient } from '@/components/storefront/CategoryClient';
import { ProductDetailClient } from '@/components/storefront/ProductDetailClient';

export const revalidate = 60;

function findMaterialGroup(categories: Awaited<ReturnType<typeof getCategories>>, segment: string) {
  const lower = decodeURIComponent(segment).toLowerCase();
  return categories.find(
    (c) =>
      c.kind === 'material' &&
      (c.name.toLowerCase() === lower ||
        (c.slug || '').toLowerCase() === lower ||
        slugify(c.name) === lower)
  );
}

function pickRelatedMaterials(product: Product, allProducts: Product[]): Product[] {
  const others = allProducts.filter((p) => p.slug !== product.slug && p.id !== product.id);
  if (Array.isArray(product.relatedProductIds) && product.relatedProductIds.length > 0) {
    const idSet = new Set(product.relatedProductIds);
    const explicit = others.filter((p) => (p.id && idSet.has(p.id)) || idSet.has(p.slug));
    if (explicit.length > 0) return explicit.slice(0, 4);
  }
  return others
    .filter((p) => p.kind === 'material' || p.category.toLowerCase() === product.category.toLowerCase())
    .slice(0, 4);
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string[] }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const lastSegment = slug[slug.length - 1] || '';

  const [categories, settings] = await Promise.all([
    getCategories().catch(() => []),
    getSiteSettingsServer().catch(() => undefined),
  ]);
  const profile = resolveBusinessProfile(settings);
  const groupCat = findMaterialGroup(categories, lastSegment);
  if (groupCat) {
    const canonicalPath = `/materials/${encodeURIComponent(groupCat.slug || slugify(groupCat.name))}`;
    const title = groupCat.metaTitle || `${groupCat.name} | Custom Per-m² Printing London`;
    const description =
      stripHtmlForSchema(groupCat.metaDescription || groupCat.description) ||
      `Custom-printed ${groupCat.name} materials sold per m² in London (75 Green Street, E7 8JF) with store pickup & fast London-wide delivery.`;
    return {
      title,
      description: description.slice(0, 165),
      alternates: { canonical: canonicalPath },
      openGraph: {
        title,
        description: description.slice(0, 165),
        url: toAbsoluteUrl(canonicalPath),
        siteName: profile.businessName,
        locale: 'en_GB',
        type: 'website',
      },
    };
  }

  const product = await getProductById(lastSegment).catch(() => null);
  if (!product) {
    return { title: 'Material Not Found' };
  }
  const canonicalSlug = product.slug || product.id || lastSegment;
  const canonicalPath = `/materials/${encodeURIComponent(canonicalSlug)}`;
  const title = product.seo?.metaTitle || `${product.title} | Custom Per-m² Printing London`;
  const rawDesc =
    stripHtmlForSchema(product.seo?.metaDescription) ||
    stripHtmlForSchema(product.tagline || product.strapline || product.description);
  const description = rawDesc
    ? `${rawDesc} Store pickup at 75 Green Street, London E7 8JF & fast London delivery.`
    : `Custom-sized ${product.title} printed by ${profile.businessName} at 75 Green Street, London E7 8JF with instant per-m² calculator, store pickup & fast London delivery.`;
  const ogImg = product.seo?.ogImage || product.tileImageUrl || product.imageUrl;
  const ogAbsImg = ogImg ? toAbsoluteUrl(toCdnUrl(ogImg)) : '';

  return {
    title,
    description: description.slice(0, 165),
    alternates: { canonical: canonicalPath },
    openGraph: {
      title,
      description: description.slice(0, 165),
      url: toAbsoluteUrl(canonicalPath),
      siteName: profile.businessName,
      locale: 'en_GB',
      type: 'website',
      ...(ogAbsImg ? { images: [{ url: ogAbsImg, alt: product.title }] } : {}),
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description: description.slice(0, 165),
      ...(ogAbsImg ? { images: [ogAbsImg] } : {}),
    },
  };
}

export default async function MaterialDetailOrGroupPage({
  params,
}: {
  params: Promise<{ slug: string[] }>;
}) {
  const { slug } = await params;
  const lastSegment = slug[slug.length - 1] || '';

  const [categories, allProducts, settings] = await Promise.all([
    getCategories().catch(() => []),
    getProducts().catch(() => []),
    getSiteSettingsServer().catch(() => undefined),
  ]);

  const slimCatalog = allProducts.map(toProductCardSummary);

  const groupCat = findMaterialGroup(categories, lastSegment);
  if (groupCat) {
    const parentCat = groupCat.parentId
      ? categories.find((c) => c.id === groupCat.parentId || c.slug === groupCat.parentId) || null
      : null;

    const childCatNames = new Set(
      categories
        .filter((c) => c.parentId === groupCat.id || c.parentId === groupCat.slug)
        .map((c) => c.name.toLowerCase())
    );

    const groupProducts = slimCatalog.filter((p) => {
      const pCat = p.category.toLowerCase();
      return (
        pCat === groupCat.name.toLowerCase() ||
        slugify(p.category) === slugify(lastSegment) ||
        childCatNames.has(pCat)
      );
    });

    const canonicalPath = `/materials/${encodeURIComponent(groupCat.slug || slugify(groupCat.name))}`;
    const groupGraph = {
      '@context': 'https://schema.org',
      '@graph': [
        getCollectionPageSchema({
          name: groupCat.name,
          description:
            groupCat.metaDescription ||
            groupCat.description ||
            `${groupCat.name} custom printed materials with store pickup at 75 Green Street, London E7 8JF and fast London delivery.`,
          path: canonicalPath,
          products: groupProducts,
        }),
        getBreadcrumbSchema([
          { name: 'Home', path: '/' },
          { name: 'Materials', path: '/materials' },
          { name: groupCat.name, path: canonicalPath },
        ]),
      ],
    };

    return (
      <>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(groupGraph) }}
        />
        <CategoryClient
          categoryName={groupCat.name}
          categoryMeta={groupCat}
          parentCategory={parentCat}
          products={groupProducts}
        />
      </>
    );
  }

  const product = await getProductById(lastSegment).catch(() => null);
  if (!product) {
    notFound();
  }

  const altIds = new Set(product.alternatives?.productIds || []);
  const altProducts = slimCatalog.filter(
    (p) => (p.id && altIds.has(p.id)) || altIds.has(p.slug)
  );
  const referencedIds = new Set<string>(
    (product.sections || []).flatMap((s) => s.productIds || [])
  );
  const slimReferencedProducts =
    referencedIds.size > 0
      ? slimCatalog.filter(
          (p) => (p.id && referencedIds.has(p.id)) || referencedIds.has(p.slug)
        )
      : [];

  const canonicalSlug = product.slug || product.id || lastSegment;
  const canonicalPath = `/materials/${encodeURIComponent(canonicalSlug)}`;

  const materialGraph = {
    '@context': 'https://schema.org',
    '@graph': [
      getProductSchema(product, settings, canonicalPath),
      getBreadcrumbSchema([
        { name: 'Home', path: '/' },
        { name: 'Materials', path: '/materials' },
        { name: product.title, path: canonicalPath },
      ]),
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(materialGraph) }}
      />
      <ProductDetailClient
        product={product}
        relatedProducts={pickRelatedMaterials(product, slimCatalog)}
        alternativeProducts={altProducts}
        allProducts={slimReferencedProducts}
        forceMaterialView={true}
      />
    </>
  );
}
