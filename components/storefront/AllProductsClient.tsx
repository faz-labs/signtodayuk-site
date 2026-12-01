'use client';

import React, { useMemo, useState } from 'react';
import { CategoryConfig, Product } from '@/lib/types';
import { ProductTile } from './ProductTile';
import { Search } from 'lucide-react';

interface AllProductsClientProps {
  products: Product[];
  categories: CategoryConfig[];
  initialQuery?: string;
}

export function AllProductsClient({
  products,
  categories,
  initialQuery = '',
}: AllProductsClientProps) {
  const [query, setQuery] = useState(initialQuery);
  const [selectedCategory, setSelectedCategory] = useState('All');

  const categoryNames = useMemo(() => {
    const names = new Set<string>();
    categories.forEach((c) => c.name && names.add(c.name));
    products.forEach((p) => p.category && names.add(p.category));
    return ['All', ...Array.from(names)];
  }, [categories, products]);

  const filtered = useMemo(() => {
    const q = query.toLowerCase().trim();
    return products.filter((p) => {
      if (selectedCategory !== 'All' && p.category.toLowerCase() !== selectedCategory.toLowerCase()) {
        return false;
      }
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        (p.description || '').toLowerCase().includes(q) ||
        (p.category || '').toLowerCase().includes(q)
      );
    });
  }, [products, query, selectedCategory]);

  return (
    <div className="space-y-4">
      <div className="bg-[var(--bg-card-2)] border border-white/10 p-5 space-y-3">
        <h1 className="text-2xl sm:text-3xl font-black text-white">All Trade Products &amp; Materials</h1>
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-[var(--text-dim)]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search banners, boards, stands, materials..."
              className="w-full h-9 pl-9 pr-3 bg-[var(--bg-panel)] border border-white/15 text-white text-xs rounded-xs"
            />
          </div>
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="h-9 px-3 bg-[var(--bg-panel)] border border-white/15 text-white text-xs rounded-xs"
          >
            {categoryNames.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-[var(--bg-card-2)] border border-white/10 p-8 text-center text-xs text-[var(--text-muted)]">
          No matching products found.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-0">
          {filtered.map((prod) => (
            <ProductTile key={prod.id || prod.slug} product={prod} />
          ))}
        </div>
      )}
    </div>
  );
}
