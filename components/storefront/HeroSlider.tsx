'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { HeroSliderItem } from '@/lib/types';
import { toCdnUrl } from '@/lib/cdn';
import { useStorefront } from './StorefrontContext';

interface HeroSliderProps {
  slides: HeroSliderItem[];
  autoAdvanceMs?: number;
}

function isSlideInSchedule(slide: HeroSliderItem): boolean {
  if (slide.isActive === false) return false;
  const now = new Date();
  if (slide.startDate) {
    const start = new Date(slide.startDate);
    if (!isNaN(start.getTime()) && now < start) return false;
  }
  if (slide.endDate) {
    const end = new Date(slide.endDate);
    if (!isNaN(end.getTime()) && now > end) return false;
  }
  return true;
}

export function HeroSlider({ slides, autoAdvanceMs = 7000 }: HeroSliderProps) {
  const { openCalculator } = useStorefront();

  const visibleSlides = useMemo(
    () => (slides || []).filter((s) => s && s.heading && isSlideInSchedule(s)).slice(0, 6),
    [slides]
  );

  const [activeIdx, setActiveIdx] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReducedMotion(mq.matches);
    sync();
    mq.addEventListener?.('change', sync);
    return () => mq.removeEventListener?.('change', sync);
  }, []);

  // Keep activeIdx safe if slides shrink
  const safeIdx = visibleSlides.length > 0 ? activeIdx % visibleSlides.length : 0;

  // Auto-advance (paused on hover or reduced motion, or when autoAdvanceMs <= 0)
  useEffect(() => {
    if (reducedMotion || isPaused || visibleSlides.length <= 1 || !autoAdvanceMs || autoAdvanceMs <= 0) {
      return;
    }
    const id = window.setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % visibleSlides.length);
    }, autoAdvanceMs);
    return () => window.clearInterval(id);
  }, [reducedMotion, isPaused, visibleSlides.length, autoAdvanceMs]);

  // Preload next slide image so crossfades are instant
  useEffect(() => {
    if (visibleSlides.length <= 1) return;
    const nextSlide = visibleSlides[(safeIdx + 1) % visibleSlides.length];
    if (nextSlide?.imageUrl) {
      const img = new window.Image();
      img.src = toCdnUrl(nextSlide.imageUrl);
    }
  }, [safeIdx, visibleSlides]);

  if (visibleSlides.length === 0) return null;

  const activeSlide = visibleSlides[safeIdx];
  const selectorSlides = visibleSlides.slice(0, 4);

  return (
    <section
      className="vb-full-bleed relative"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      aria-label="Featured promotions"
    >
      {/* Full-bleed Hero Banner Stage: 450px desktop, 380px mobile */}
      <div className="relative h-[380px] sm:h-[450px] w-full overflow-hidden bg-[#13171b]">
        {/* Background Crossfade Images */}
        {visibleSlides.map((slide, idx) => {
          const isActive = idx === safeIdx;
          const isFirst = idx === 0;
          return (
            <div
              key={slide.id || idx}
              aria-hidden={!isActive}
              className={`absolute inset-0 ${
                reducedMotion ? '' : 'transition-opacity duration-[400ms] ease-in-out'
              } ${isActive ? 'opacity-100 z-[1]' : 'opacity-0 z-0 pointer-events-none'}`}
            >
              {slide.imageUrl ? (
                <img
                  src={toCdnUrl(slide.imageUrl)}
                  alt={slide.heading}
                  fetchPriority={isFirst ? 'high' : 'auto'}
                  loading={isFirst ? 'eager' : 'lazy'}
                  decoding="async"
                  className="h-full w-full object-cover object-center"
                />
              ) : (
                <div className="h-full w-full bg-gradient-to-r from-[#13171b] via-[#242b33] to-[#2c3540]" />
              )}
              {/* Left-to-right dark gradient scrim */}
              <div
                className="absolute inset-0"
                style={{
                  background:
                    'linear-gradient(90deg, rgba(19,23,27,0.86) 0%, rgba(19,23,27,0.52) 55%, rgba(19,23,27,0.20) 100%)',
                }}
              />
            </div>
          );
        })}

        {/* Semi-transparent dark text panel inside 1150px centered container */}
        <div className="relative z-10 h-full max-w-[1520px] mx-auto px-4 sm:px-6 lg:px-8 flex items-center pb-10 sm:pb-12">
          <div className="max-w-[600px] rounded-[4px] bg-[rgba(19,23,27,0.55)] backdrop-blur-[2px] p-5 sm:p-7 border border-white/10 space-y-3 shadow-2xl">
            {activeSlide.eyebrow && (
              <div className="vb-eyebrow">{activeSlide.eyebrow}</div>
            )}
            <h1 className="text-[30px] sm:text-[48px] font-bold text-white leading-[1.1] tracking-tight">
              {activeSlide.heading}
            </h1>
            {activeSlide.body && (
              <p className="text-[14px] sm:text-[15px] text-[#e6e6e6] leading-relaxed">
                {activeSlide.body}
              </p>
            )}
            {activeSlide.button?.label && (
              <div className="pt-1.5">
                {activeSlide.button.action === 'calculator' ? (
                  <button
                    type="button"
                    onClick={() => openCalculator()}
                    className="inline-flex items-center px-5 py-2.5 rounded-[4px] bg-[var(--c-primary)] hover:bg-[var(--c-primary-dark)] text-[#13171b] text-[13px] font-bold transition-colors shadow-md cursor-pointer"
                  >
                    {activeSlide.button.label}
                  </button>
                ) : (
                  <Link
                    href={activeSlide.button.href || '/all-products'}
                    className="inline-flex items-center px-5 py-2.5 rounded-[4px] bg-[var(--c-primary)] hover:bg-[var(--c-primary-dark)] text-[#13171b] text-[13px] font-bold transition-colors shadow-md"
                  >
                    {activeSlide.button.label}
                  </Link>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Selector Strip overlapping bottom of hero by ~50% (Desktop: up to 4 cards ~265x105px) */}
      {selectorSlides.length > 1 && (
        <div className="relative z-20 max-w-[1520px] mx-auto px-4 sm:px-6 lg:px-8 -mt-[42px] sm:-mt-[52px]">
          {/* Desktop 4-card strip */}
          <div
            className={`hidden sm:grid gap-4 ${
              selectorSlides.length === 2
                ? 'grid-cols-2'
                : selectorSlides.length === 3
                ? 'grid-cols-3'
                : 'grid-cols-4'
            }`}
          >
            {selectorSlides.map((slide, idx) => {
              const isSelected = idx === safeIdx;
              const thumb = toCdnUrl(slide.thumbUrl || slide.imageUrl);
              return (
                <button
                  key={slide.id || idx}
                  type="button"
                  onClick={() => setActiveIdx(idx)}
                  onMouseEnter={() => setActiveIdx(idx)}
                  className={`group relative h-[105px] w-full rounded-[4px] overflow-hidden text-left shadow-xl cursor-pointer transition-all bg-[#13171b] ${
                    isSelected
                      ? 'border-2 border-[var(--c-primary)] ring-1 ring-[var(--c-primary)]/40'
                      : 'border border-white/25 hover:border-[var(--c-primary)]'
                  }`}
                >
                  {thumb ? (
                    <img
                      src={thumb}
                      alt={slide.cardTitle || slide.heading}
                      loading="eager"
                      decoding="async"
                      className={`h-full w-full object-cover ${
                        reducedMotion
                          ? ''
                          : 'transition-transform duration-300 group-hover:scale-[1.03]'
                      }`}
                    />
                  ) : (
                    <div className="h-full w-full bg-[#242b33]" />
                  )}
                  <div
                    className="absolute inset-0"
                    style={{
                      background:
                        'linear-gradient(180deg, rgba(19,23,27,0.08) 25%, rgba(19,23,27,0.88) 100%)',
                    }}
                  />
                  <div className="absolute inset-x-0 bottom-0 p-2.5">
                    <span className="block text-[13px] font-bold text-white leading-tight drop-shadow-sm line-clamp-2">
                      {slide.cardTitle || slide.heading}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Mobile horizontal chips + dots */}
          <div className="sm:hidden space-y-2.5 pt-1">
            <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
              {selectorSlides.map((slide, idx) => {
                const isSelected = idx === safeIdx;
                return (
                  <button
                    key={slide.id || idx}
                    type="button"
                    onClick={() => setActiveIdx(idx)}
                    className={`shrink-0 px-3 py-2 rounded-[4px] text-xs font-bold border transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[var(--c-primary)] border-[var(--c-primary)] text-[#13171b]'
                        : 'bg-[#13171b]/90 border-white/20 text-white'
                    }`}
                  >
                    {slide.cardTitle || slide.heading}
                  </button>
                );
              })}
            </div>
            <div className="flex items-center justify-center gap-1.5">
              {selectorSlides.map((slide, idx) => (
                <button
                  key={`dot-${slide.id || idx}`}
                  type="button"
                  aria-label={`Slide ${idx + 1}`}
                  onClick={() => setActiveIdx(idx)}
                  className={`h-2 rounded-full transition-all cursor-pointer ${
                    idx === safeIdx ? 'w-5 bg-[var(--c-primary)]' : 'w-2 bg-white/35'
                  }`}
                />
              ))}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
