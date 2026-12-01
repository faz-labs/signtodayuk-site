'use client';

import React, { useEffect, useMemo } from 'react';
import { CategoryConfig, Product } from '@/lib/types';
import { useStorefront } from './StorefrontContext';
import { ProductTile } from './ProductTile';

interface CategoryClientProps {
  categoryName: string;
  categoryMeta?: CategoryConfig | null;
  products: Product[];
}

export function CategoryClient({
  categoryName,
  categoryMeta,
  products,
}: CategoryClientProps) {
  const { setBreadcrumbs } = useStorefront();

  useEffect(() => {
    setBreadcrumbs([{ label: 'Home', href: '/' }, { label: categoryName }]);
    return () => setBreadcrumbs(null);
  }, [categoryName, setBreadcrumbs]);

  // Group by subcategory when present
  const grouped = useMemo(() => {
    const groups = new Map<string, Product[]>();
    for (const p of products) {
      const sub = (p.subcategory || '').trim() || 'All Products';
      if (!groups.has(sub)) groups.set(sub, []);
      groups.get(sub)!.push(p);
    }
    return Array.from(groups.entries());
  }, [products]);

  return (
    <div className="space-y-5">
      <div className="bg-[var(--bg-card-2)] border border-white/10 p-5 space-y-1.5">
        <h1 className="text-2xl font-extrabold text-white">{categoryName}</h1>
        {categoryMeta?.description && (
          <p className="text-[13px] text-[var(--text-muted)]">{categoryMeta.description}</p>
        )}
      </div>

      {products.length === 0 ? (
        <div className="bg-[var(--bg-card-2)] border border-white/10 p-8 text-center text-xs text-[var(--text-muted)]">
          No products found in {categoryName} yet. Add products in the CMS Dashboard.
        </div>
      ) : grouped.length === 1 && grouped[0][0] === 'All Products' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-0">
          {products.map((prod) => (
            <ProductTile key={prod.id || prod.slug} product={prod} />
          ))}
        </div>
      ) : (
        grouped.map(([subName, items]) => (
          <section key={subName} className="space-y-2">
            <h2 className="text-[19.5px] font-bold text-white border-b border-white/15 pb-1.5">
              {subName}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-0">
              {items.map((prod) => (
                <ProductTile key={prod.id || prod.slug} product={prod} />
              ))}
            </div>
          </section>
        ))
      )}
    </div>
  );
}
