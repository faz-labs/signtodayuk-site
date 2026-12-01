'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArtworkGuide } from '@/lib/types';

interface ArtworkGuidesClientProps {
  initialGuides: ArtworkGuide[];
}

export function ArtworkGuidesClient({ initialGuides }: ArtworkGuidesClientProps) {
  const [selectedCat, setSelectedCat] = useState('All');

  const categories = useMemo(() => {
    const set = new Set<string>(['All']);
    (initialGuides || []).forEach((g) => {
      if (g.category) set.add(g.category);
    });
    return Array.from(set);
  }, [initialGuides]);

  const filtered = useMemo(() => {
    if (selectedCat === 'All') return initialGuides;
    return initialGuides.filter((g) => g.category === selectedCat);
  }, [initialGuides, selectedCat]);

  return (
    <div className="space-y-4">
      <div className="bg-[var(--bg-card-2)] border border-white/10 p-5 space-y-3">
        <h1 className="text-2xl sm:text-3xl font-black text-white">Artwork Setup &amp; Prepress Guides</h1>
        <p className="text-sm text-[var(--text-muted)]">
          Technical setup rules for bleed, resolution, CMYK profiles, and wide-format roller banners.
        </p>

        {categories.length > 1 && (
          <div className="flex flex-wrap gap-2 pt-1">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCat(cat)}
                className={`px-3 py-1.5 text-xs font-bold rounded-xs cursor-pointer ${
                  selectedCat === cat
                    ? 'bg-[var(--accent)] text-white'
                    : 'bg-[var(--bg-panel)] text-[var(--text-muted)] hover:text-white'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        )}
      </div>

      {filtered.length === 0 ? (
        <div className="bg-[var(--bg-card-2)] border border-white/10 p-8 text-center text-xs text-[var(--text-muted)]">
          No artwork guides published yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {filtered.map((guide) => (
            <Link
              key={guide.id}
              href={`/artwork-guides/${encodeURIComponent(guide.slug)}`}
              className="group bg-[var(--bg-panel)] border border-white/10 hover:border-[var(--accent)] overflow-hidden flex flex-col"
            >
              {guide.imageUrl && (
                <img
                  src={guide.imageUrl}
                  alt={guide.title}
                  className="w-full h-40 object-cover"
                />
              )}
              <div className="p-4 flex-1 flex flex-col justify-between space-y-2">
                <div>
                  {guide.category && (
                    <span className="text-[10px] font-bold uppercase text-[var(--accent)]">
                      {guide.category}
                    </span>
                  )}
                  <h2 className="text-base font-bold text-white group-hover:text-[var(--accent)] mt-0.5">
                    {guide.title}
                  </h2>
                  <p className="text-xs text-[var(--text-muted)] mt-1 line-clamp-3">
                    {guide.shortDescription}
                  </p>
                </div>
                <span className="text-xs font-bold text-[var(--accent)]">Read Guide &raquo;</span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
