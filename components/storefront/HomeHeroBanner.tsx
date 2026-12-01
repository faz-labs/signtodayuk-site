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
      <section className="bg-[var(--bg-panel)] border border-white/10 overflow-hidden">
        <div className="grid grid-cols-1 md:grid-cols-12">
          <div className="md:col-span-8 p-5 sm:p-7 bg-gradient-to-r from-[var(--accent)] to-[#d96d00] text-white flex flex-col justify-between">
            <div>
              <span className="inline-block px-2 py-0.5 bg-[var(--bg-panel)] text-white text-[10px] font-extrabold uppercase tracking-wider mb-2">
                TRADE LARGE-FORMAT PRINT
              </span>
              <h1 className="text-xl sm:text-2xl font-extrabold text-white leading-tight">
                Sign Today — Wide-Format Banners, Displays &amp; Signage
              </h1>
              <ul className="mt-3 space-y-1 text-xs sm:text-[13px] text-white/95 list-disc pl-4">
                <li>PVC &amp; mesh banners, rigid boards, and fabric graphics priced per square metre</li>
                <li>Roller banners, exhibition stands, flags, and replacement graphic panels</li>
                <li>Fast overnight trade dispatch — request a quote or upload artwork online</li>
              </ul>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <Link
                href="/all-products"
                className="px-4 py-2 bg-[var(--bg-panel)] hover:bg-black text-white text-xs font-bold rounded-xs"
              >
                Browse Catalog
              </Link>
              <Link
                href="/quote"
                className="px-4 py-2 bg-white hover:bg-slate-100 text-[#2c2d30] text-xs font-bold rounded-xs"
              >
                Request Trade Quote
              </Link>
            </div>
          </div>
          <div className="md:col-span-4 bg-[var(--bg-panel)] p-5 sm:p-6 flex flex-col justify-center items-start border-t md:border-t-0 md:border-l border-white/10">
            <span className="text-[11px] uppercase tracking-wider text-[var(--text-subtle)] font-bold">
              Instant Trade Estimates
            </span>
            <p className="mt-1 text-lg font-extrabold text-white leading-snug">
              Use the <span className="text-[var(--accent)]">Price Calculator</span> for live per-sqm quotes
            </p>
            <p className="mt-1 text-[11px] text-[var(--text-subtle)]">
              All prices shown + Delivery and VAT
            </p>
          </div>
        </div>
      </section>
    );
  }

  const current = validSlides[activeIdx % validSlides.length];
  const href = current.linkUrl || '/all-products';

  return (
    <section className="relative bg-[var(--bg-panel)] border border-white/10 overflow-hidden">
      <Link href={href} className="block group">
        <div className="relative w-full">
          {current.imageUrl && (
            <img
              src={current.imageUrl}
              alt={current.title || 'Featured Sign Today promotion'}
              className={`w-full h-56 sm:h-72 md:h-80 object-cover ${
                current.mobileImageUrl ? 'hidden sm:block' : 'block'
              }`}
            />
          )}
          {current.mobileImageUrl && (
            <img
              src={current.mobileImageUrl}
              alt={current.title || 'Featured Sign Today promotion'}
              className="w-full h-56 object-cover sm:hidden"
            />
          )}

          {current.title && (
            <div className="bg-[var(--bg-panel)]/90 px-4 py-2.5 border-t-2 border-[var(--accent)] flex items-center justify-between gap-3">
              <span className="text-sm font-bold text-white group-hover:text-[var(--accent)] transition-colors">
                {current.title}
              </span>
              <span className="text-xs font-bold text-[var(--accent)] shrink-0">
                View Product &raquo;
              </span>
            </div>
          )}
        </div>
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
          <div className="absolute bottom-12 right-3 flex items-center gap-1.5">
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
