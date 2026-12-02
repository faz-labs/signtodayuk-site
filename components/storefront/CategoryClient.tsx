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
  parentCategory,
  products,
}: CategoryClientProps) {
  const { setBreadcrumbs } = useStorefront();

  const breadcrumbLabel = categoryMeta?.breadcrumbLabel || categoryName;
  const isMaterialGroup =
    categoryMeta?.kind === 'material' || parentCategory?.kind === 'material';

  useEffect(() => {
    const crumbs: Array<{ label: string; href?: string }> = [{ label: 'Home', href: '/' }];
    if (parentCategory) {
      crumbs.push({
        label: parentCategory.breadcrumbLabel || parentCategory.name,
        href:
          parentCategory.kind === 'material'
            ? `/materials/${encodeURIComponent(parentCategory.slug || parentCategory.name)}`
            : `/products/${encodeURIComponent(parentCategory.slug || parentCategory.name)}`,
      });
    } else if (!isMaterialGroup) {
      crumbs.push({ label: 'Products', href: '/all-products' });
    }
    crumbs.push({ label: breadcrumbLabel });
    setBreadcrumbs(crumbs);
    return () => setBreadcrumbs(null);
  }, [breadcrumbLabel, parentCategory, isMaterialGroup, setBreadcrumbs]);

  const introHtml = (categoryMeta?.introHtml || '').trim();
  const introDescription = (categoryMeta?.description || '').trim();
  const hasIntroCell = Boolean(introHtml || introDescription);

  const grouped = useMemo(() => {
    const groups = new Map<string, Product[]>();
    // Preserve CMS subcategory order first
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

  const gridClass =
    'grid grid-cols-1 min-[600px]:grid-cols-2 min-[900px]:grid-cols-3 min-[1200px]:grid-cols-4 gap-4';

  return (
    <div className="space-y-6">
      {!hasIntroCell && (
        <h1 className="text-2xl font-bold text-white vb-heading-rule">{categoryName}</h1>
      )}

      {products.length === 0 ? (
        <div className="space-y-4">
          {hasIntroCell && (
            <div className="bg-[var(--bg-panel)] border border-white/10 p-6 space-y-2">
              <h1 className="text-2xl font-bold text-white">{categoryName}</h1>
              {introHtml ? (
                <div
                  className="vb-rich-text text-xs text-[var(--text-soft)]"
                  dangerouslySetInnerHTML={{ __html: introHtml }}
                />
              ) : (
                <p className="text-xs text-[var(--text-soft)]">{introDescription}</p>
              )}
            </div>
          )}
          <div className="bg-[var(--bg-panel)] border border-white/10 p-8 text-center text-xs text-[var(--text-muted)]">
            No items found in {categoryName} yet. Add products in the CMS Dashboard.
          </div>
        </div>
      ) : grouped.length === 1 && grouped[0][0] === 'All Products' ? (
        <div className={gridClass}>
          {hasIntroCell && (
            <div className="min-[600px]:col-span-2 bg-[var(--bg-panel)] border border-white/10 p-6 flex flex-col justify-center space-y-3">
              <h1 className="text-2xl font-bold text-white vb-heading-rule">{categoryName}</h1>
              {introHtml ? (
                <div
                  className="vb-rich-text text-sm text-[var(--text-soft)] leading-relaxed"
                  dangerouslySetInnerHTML={{ __html: introHtml }}
                />
              ) : (
                <p className="text-sm text-[var(--text-soft)] leading-relaxed">
                  {introDescription}
                </p>
              )}
            </div>
          )}
          {products.map((prod) => (
            <ProductTile key={prod.id || prod.slug} product={prod} />
          ))}
        </div>
      ) : (
        <div className="space-y-6">
          {hasIntroCell && (
            <div className="bg-[var(--bg-panel)] border border-white/10 p-6 space-y-2">
              <h1 className="text-2xl font-bold text-white vb-heading-rule">{categoryName}</h1>
              {introHtml ? (
                <div
                  className="vb-rich-text text-sm text-[var(--text-soft)]"
                  dangerouslySetInnerHTML={{ __html: introHtml }}
                />
              ) : (
                <p className="text-sm text-[var(--text-soft)]">{introDescription}</p>
              )}
            </div>
          )}
          {grouped.map(([subName, items]) => (
            <section key={subName} id={slugify(subName)} className="space-y-3 scroll-mt-16">
              <h2 className="text-xl font-bold text-white vb-heading-rule">{subName}</h2>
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
