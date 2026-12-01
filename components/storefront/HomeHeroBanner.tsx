'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { HeroSlide } from '@/lib/types';
import { ChevronLeft, ChevronRight } from 'lucide-react';

interface HomeHeroBannerProps {
  slides: HeroSlide[];
}

function isSlideActiveToday(slide: HeroSlide): boolean {
  if (slide.isActive === false) return false;
  const now = new Date();
  const todayIso = now.toISOString().slice(0, 10);
  if (slide.startDate && slide.startDate.trim() && todayIso < slide.startDate.trim()) {
    return false;
  }
  if (slide.endDate && slide.endDate.trim() && todayIso > slide.endDate.trim()) {
    return false;
  }
  return true;
}

export function HomeHeroBanner({ slides }: HomeHeroBannerProps) {
  const [activeIdx, setActiveIdx] = useState(0);

  const validSlides = useMemo(
    () => (slides || []).filter((s) => s && (s.imageUrl || s.title) && isSlideActiveToday(s)),
    [slides]
  );

  if (validSlides.length === 0) {
    return (
      <section className="bg-[var(--bg-panel)] border border-white/10 p-8 text-center space-y-1.5">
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

  const slideInner = hasSplitMeta ? (
    <div className="grid grid-cols-1 md:grid-cols-12 min-h-[260px] sm:min-h-[340px]">
      <div className="md:col-span-8 p-6 bg-gradient-to-r from-[var(--accent)] to-[#d96d00] text-white flex flex-col sm:flex-row items-center gap-4">
        <div className="flex-1 space-y-2">
          {current.tag && (
            <span className="inline-block px-2 py-0.5 bg-[var(--bg-nav)] text-white text-[10px] font-black uppercase tracking-wider">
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
            className="w-44 sm:w-56 h-44 sm:h-56 object-contain shrink-0"
          />
        )}
      </div>

      <div className="md:col-span-4 bg-[var(--bg-panel)] p-6 flex flex-col justify-center items-start border-t md:border-t-0 md:border-l border-white/10 space-y-3">
        {current.priceRangeText && (
          <p className="text-base font-bold text-white leading-snug">
            {current.priceRangeText}
          </p>
        )}
        <span className="inline-block px-[13px] py-[10.4px] bg-[var(--accent)] text-white text-xs font-semibold rounded-[4.5px]">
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
          className={`w-full h-[220px] sm:h-[340px] object-cover ${
            current.mobileImageUrl ? 'hidden sm:block' : 'block'
          }`}
        />
      )}
      {current.mobileImageUrl && (
        <img
          src={current.mobileImageUrl}
          alt={current.title || 'Promoted banner'}
          className="w-full h-[260px] object-cover sm:hidden"
        />
      )}
    </div>
  );

  return (
    <section className="relative bg-[var(--bg-panel)] border border-white/10 overflow-hidden">
      {current.linkUrl ? (
        <Link href={href} className="block group">
          {slideInner}
        </Link>
      ) : (
        slideInner
      )}

      {validSlides.length > 1 && (
        <>
          <button
            type="button"
            aria-label="Previous slide"
            onClick={() =>
              setActiveIdx((prev) => (prev - 1 + validSlides.length) % validSlides.length)
            }
            className="absolute left-3 top-1/2 -translate-y-1/2 h-9 w-9 bg-black/60 hover:bg-[var(--accent)] text-white flex items-center justify-center rounded-xs cursor-pointer transition-colors"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <button
            type="button"
            aria-label="Next slide"
            onClick={() => setActiveIdx((prev) => (prev + 1) % validSlides.length)}
            className="absolute right-3 top-1/2 -translate-y-1/2 h-9 w-9 bg-black/60 hover:bg-[var(--accent)] text-white flex items-center justify-center rounded-xs cursor-pointer transition-colors"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-2">
            {validSlides.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                aria-label={`Slide ${idx + 1}`}
                onClick={() => setActiveIdx(idx)}
                className={`h-2.5 w-2.5 rounded-full cursor-pointer transition-colors ${
                  idx === activeIdx ? 'bg-[var(--accent)]' : 'bg-white/60 hover:bg-white'
                }`}
              />
            ))}
          </div>
        </>
      )}
    </section>
  );
}
