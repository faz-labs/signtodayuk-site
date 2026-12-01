'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ReviewItem } from '@/lib/types';
import { Quote } from 'lucide-react';

interface HomeTestimonialsRotatorProps {
  reviews: ReviewItem[];
  buttonText?: string;
  buttonUrl?: string;
}

export function HomeTestimonialsRotator({
  reviews,
  buttonText = 'See what others say about us',
  buttonUrl = '/reviews',
}: HomeTestimonialsRotatorProps) {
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
    <div className="space-y-4">
      <h2 className="text-xl font-bold text-white vb-heading-rule">
        What the Trade Say About Us
      </h2>

      <div className="bg-[var(--bg-panel)] border border-white/10 p-5 flex flex-col justify-between space-y-4">
        {current ? (
          <blockquote className="space-y-2.5">
            <Quote className="h-5 w-5 text-[var(--accent)]" />
            <p className="text-sm italic text-[var(--text-soft)] leading-relaxed">
              &ldquo;{current.review}&rdquo;
            </p>
            <footer className="text-xs font-bold text-white">
              — {current.author}
              {current.company ? `, ${current.company}` : ''}
            </footer>
          </blockquote>
        ) : (
          <p className="text-xs text-[var(--text-muted)]">
            Customer reviews uploaded via the CMS will appear here.
          </p>
        )}

        <div>
          <Link
            href={buttonUrl}
            className="inline-block px-[13px] py-[10.4px] bg-[var(--bg-raised)] hover:bg-[var(--accent)] text-white text-xs font-semibold rounded-[4.5px] transition-colors"
          >
            {buttonText}
          </Link>
        </div>
      </div>
    </div>
  );
}
