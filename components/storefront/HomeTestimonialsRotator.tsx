'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ReviewItem } from '@/lib/types';
import { Quote } from 'lucide-react';

interface HomeTestimonialsRotatorProps {
  reviews: ReviewItem[];
}

export function HomeTestimonialsRotator({ reviews }: HomeTestimonialsRotatorProps) {
  const featured = (reviews || []).filter((r) => r && r.review);
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (featured.length <= 1) return;
    const timer = setInterval(() => {
      setIndex((prev) => (prev + 1) % featured.length);
    }, 6000);
    return () => clearInterval(timer);
  }, [featured.length]);

  const current = featured[index];

  return (
    <div className="bg-[var(--bg-card-2)] p-4 sm:p-5 border border-white/10 flex flex-col justify-between space-y-4">
      <div className="space-y-3">
        <h2 className="text-[19.5px] font-bold text-white border-b border-white/15 pb-2">
          What the Trade Say About Us
        </h2>

        {current ? (
          <blockquote className="space-y-2">
            <Quote className="h-5 w-5 text-[var(--accent)]" />
            <p className="text-[13px] italic text-[var(--text-muted)] leading-relaxed">
              &ldquo;{current.review}&rdquo;
            </p>
            <footer className="text-xs font-bold text-white">
              — {current.author}
              {current.company ? `, ${current.company}` : ''}
            </footer>
          </blockquote>
        ) : (
          <p className="text-[12px] text-[var(--text-subtle)]">
            Customer reviews uploaded via our CMS will appear here.
          </p>
        )}
      </div>

      <div>
        <Link
          href="/reviews"
          className="inline-block px-4 py-2 bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-bold rounded-xs transition-colors"
        >
          See what others say about us
        </Link>
      </div>
    </div>
  );
}
