'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { SiteSettings } from '@/lib/types';

interface SeasonalSnowProps {
  effect?: SiteSettings['seasonalEffect'];
}

const STORAGE_KEY = 'signtoday_snow_disabled';

function isWithinDateRange(from?: string, to?: string): boolean {
  const now = new Date();
  if (from) {
    const start = new Date(from);
    if (!isNaN(start.getTime()) && now < start) return false;
  }
  if (to) {
    const end = new Date(to);
    if (!isNaN(end.getTime())) {
      // Include the entire end calendar day for YYYY-MM-DD dates
      if (/^\d{4}-\d{2}-\d{2}$/.test(to.trim())) {
        end.setUTCHours(23, 59, 59, 999);
      }
      if (now > end) return false;
    }
  }
  return true;
}

export function SeasonalSnow({ effect }: SeasonalSnowProps) {
  const [mounted, setMounted] = useState(false);
  const [disabled, setDisabled] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    setMounted(true);
    try {
      if (localStorage.getItem(STORAGE_KEY) === '1') {
        setDisabled(true);
      }
    } catch {}
    if (typeof window !== 'undefined' && window.matchMedia) {
      const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
      const sync = () => setReducedMotion(mq.matches);
      sync();
      mq.addEventListener?.('change', sync);
      return () => mq.removeEventListener?.('change', sync);
    }
  }, []);

  const flakes = useMemo(
    () =>
      Array.from({ length: 28 }, (_, i) => ({
        id: i,
        leftPct: ((i * 37) % 100),
        sizePx: 3 + (i % 4),
        durationSec: 8 + (i % 7) * 1.6,
        delaySec: -(i * 0.9),
      })),
    []
  );

  if (!mounted || reducedMotion || effect?.type !== 'snow') return null;
  if (!isWithinDateRange(effect.from, effect.to)) return null;

  const toggleSnow = () => {
    const next = !disabled;
    setDisabled(next);
    try {
      localStorage.setItem(STORAGE_KEY, next ? '1' : '0');
    } catch {}
  };

  return (
    <>
      {!disabled && (
        <div
          aria-hidden="true"
          className="fixed inset-0 pointer-events-none overflow-hidden z-30"
        >
          {flakes.map((f) => (
            <span
              key={f.id}
              className="vb-snowflake absolute top-0 rounded-full bg-white/80"
              style={{
                left: `${f.leftPct}%`,
                width: `${f.sizePx}px`,
                height: `${f.sizePx}px`,
                animationDuration: `${f.durationSec}s`,
                animationDelay: `${f.delaySec}s`,
              }}
            />
          ))}
        </div>
      )}

      <button
        type="button"
        onClick={toggleSnow}
        className="fixed bottom-4 left-4 z-40 px-3 py-1.5 rounded-full bg-[var(--c-secondary-dark)]/90 border border-white/15 text-[11px] font-semibold text-white/90 hover:border-[var(--c-primary)] hover:text-white shadow-lg cursor-pointer transition-colors"
      >
        {disabled ? 'Turn snow on' : 'Turn snow off'}
      </button>
    </>
  );
}
