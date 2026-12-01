'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { HeroSlide } from '@/lib/types';
import { ChevronLeft, ChevronRight } from 'lucide-react';

interface HomeHeroBannerProps {
  slides: HeroSlide[];
}

export function HomeHeroBanner({ slides }: HomeHeroBannerProps) {
  const [activeIdx, setActiveIdx] = useState(0);
  const validSlides = (slides || []).filter((s) => s && (s.imageUrl || s.title));

  if (validSlides.length === 0) {
    return (
      <section className="bg-[var(--bg-panel)] border border-white/10 p-6 text-center space-y-1.5">
        <h1 className="text-2xl sm:text-3xl font-black text-white">Sign Today</h1>
        <p className="text-xs text-[var(--text-subtle)]">
          Upload hero banners in the CMS Dashboard to display your featured promotions here.
        </p>
      </section>
    );
  }

  const current = validSlides[activeIdx % validSlides.length];
  const href = current.linkUrl || '/all-products';
  const hasSplitMeta =
    Boolean(current.tag) ||
    (Array.isArray(current.bullets) && current.bullets.length > 0) ||
    Boolean(current.priceRangeText);

  return (
    <section className="relative bg-[var(--bg-panel)] border border-white/10 overflow-hidden">
      <Link href={href} className="block group">
        {hasSplitMeta ? (
          <div className="grid grid-cols-1 md:grid-cols-12">
            <div className="md:col-span-8 p-5 sm:p-6 bg-gradient-to-r from-[var(--accent)] to-[#d96d00] text-white flex flex-col sm:flex-row items-center gap-4">
              <div className="flex-1 space-y-2">
                {current.tag && (
                  <span className="inline-block px-2 py-0.5 bg-[var(--bg-panel)] text-white text-[10px] font-black uppercase tracking-wider">
                    {current.tag}
                  </span>
                )}
                {current.title && (
                  <h1 className="text-2xl sm:text-3xl font-black text-white leading-tight">
                    {current.title}
                  </h1>
                )}
                {current.bullets && current.bullets.length > 0 && (
                  <ul className="space-y-1 text-sm text-white/95 list-disc pl-4">
                    {current.bullets.map((b, i) => (
                      <li key={i}>{b}</li>
                    ))}
                  </ul>
                )}
              </div>
              {current.imageUrl && (
                <img
                  src={current.imageUrl}
                  alt={current.title || 'Promoted item'}
                  className="w-40 sm:w-48 h-40 object-contain shrink-0"
                />
              )}
            </div>

            <div className="md:col-span-4 bg-[var(--bg-panel)] p-5 flex flex-col justify-center items-start border-t md:border-t-0 md:border-l border-white/10 space-y-2">
              {current.priceRangeText && (
                <p className="text-base font-bold text-white leading-snug">
                  {current.priceRangeText}
                </p>
              )}
              <span className="inline-block px-3.5 py-1.5 bg-[var(--accent)] text-white text-xs font-bold rounded-xs">
                View Product &raquo;
              </span>
            </div>
          </div>
        ) : (
          <div className="relative w-full">
            {current.imageUrl && (
              <img
                src={current.imageUrl}
                alt={current.title || 'Promoted banner'}
                className={`w-full h-56 sm:h-72 md:h-80 object-cover ${
                  current.mobileImageUrl ? 'hidden sm:block' : 'block'
                }`}
              />
            )}
            {current.mobileImageUrl && (
              <img
                src={current.mobileImageUrl}
                alt={current.title || 'Promoted banner'}
                className="w-full h-56 object-cover sm:hidden"
              />
            )}
            {current.title && (
              <div className="bg-[var(--bg-panel)]/90 px-4 py-2.5 border-t-2 border-[var(--accent)] flex items-center justify-between gap-3">
                <span className="text-sm font-bold text-white group-hover:text-[var(--accent)] transition-colors">
                  {current.title}
                </span>
                <span className="text-xs font-bold text-[var(--accent)] shrink-0">
                  View &raquo;
                </span>
              </div>
            )}
          </div>
        )}
      </Link>

      {validSlides.length > 1 && (
        <>
          <button
            type="button"
            aria-label="Previous slide"
            onClick={() =>
              setActiveIdx((prev) => (prev - 1 + validSlides.length) % validSlides.length)
            }
            className="absolute left-2 top-1/2 -translate-y-1/2 h-8 w-8 bg-black/60 hover:bg-[var(--accent)] text-white flex items-center justify-center rounded-xs cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label="Next slide"
            onClick={() => setActiveIdx((prev) => (prev + 1) % validSlides.length)}
            className="absolute right-2 top-1/2 -translate-y-1/2 h-8 w-8 bg-black/60 hover:bg-[var(--accent)] text-white flex items-center justify-center rounded-xs cursor-pointer"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
          <div className="absolute bottom-2 right-3 flex items-center gap-1.5">
            {validSlides.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                aria-label={`Slide ${idx + 1}`}
                onClick={() => setActiveIdx(idx)}
                className={`h-2.5 w-2.5 rounded-full cursor-pointer ${
                  idx === activeIdx ? 'bg-[var(--accent)]' : 'bg-white/50'
                }`}
              />
            ))}
          </div>
        </>
      )}
    </section>
  );
}
