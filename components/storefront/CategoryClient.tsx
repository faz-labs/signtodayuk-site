'use client';

import React, { useEffect, useMemo } from 'react';
import { CategoryConfig, Product } from '@/lib/types';
import { slugify } from '@/lib/utils';
import { useStorefront } from './StorefrontContext';
import { ProductTile } from './ProductTile';

interface CategoryClientProps {
  categoryName: string;
  categoryMeta?: CategoryConfig | null;
  parentCategory?: CategoryConfig | null;
  products: Product[];
}

export function CategoryClient({
  categoryName,
  categoryMeta,
  products,
}: CategoryClientProps) {
  const { setBreadcrumbs } = useStorefront();

  // Part A5 & Product UI Spec §9: No breadcrumb bar on category pages
  useEffect(() => {
    setBreadcrumbs(null);
    return () => setBreadcrumbs(null);
  }, [setBreadcrumbs]);

  const introHtml = (categoryMeta?.introHtml || '').trim();

  const grouped = useMemo(() => {
    const groups = new Map<string, Product[]>();
    (categoryMeta?.subcategories || []).forEach((sub) => {
      const trimmed = sub.trim();
      if (trimmed && !groups.has(trimmed)) {
        groups.set(trimmed, []);
      }
    });
    for (const p of products) {
      const rawSub = (p.subcategory || '').trim();
      const matchedKey = rawSub
        ? Array.from(groups.keys()).find((k) => k.toLowerCase() === rawSub.toLowerCase()) || rawSub
        : 'All Products';
      if (!groups.has(matchedKey)) groups.set(matchedKey, []);
      groups.get(matchedKey)!.push(p);
    }
    return Array.from(groups.entries()).filter(([, items]) => items.length > 0);
  }, [products, categoryMeta?.subcategories]);

  // Part A5 & A10: 6 columns >=1200px, 4 columns 900-1199, 3 columns 600-899, 2 columns <600
  const gridClass =
    'grid grid-cols-2 min-[600px]:grid-cols-3 min-[900px]:grid-cols-4 min-[1200px]:grid-cols-6 gap-4';

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="text-[26px] font-bold text-white leading-tight">{categoryName}</h1>
        {introHtml && (
          <div
            className="vb-rich-text max-w-4xl"
            dangerouslySetInnerHTML={{ __html: introHtml }}
          />
        )}
      </div>

      {products.length === 0 ? (
        <div className="rounded-[4px] bg-[var(--c-secondary)] border border-[var(--line)] p-8 text-center text-xs text-[#cccccc]">
          No items found in {categoryName} yet. Add products in the CMS Dashboard.
        </div>
      ) : grouped.length === 1 && grouped[0][0] === 'All Products' ? (
        <div className={gridClass}>
          {products.map((prod) => (
            <ProductTile key={prod.id || prod.slug} product={prod} />
          ))}
        </div>
      ) : (
        <div className="space-y-8">
          {grouped.map(([subName, items]) => (
            <section key={subName} id={slugify(subName)} className="space-y-3 scroll-mt-16">
              <h2 className="vb-heading-rule">{subName}</h2>
              <div className={gridClass}>
                {items.map((prod) => (
                  <ProductTile key={prod.id || prod.slug} product={prod} />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
