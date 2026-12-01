import React from 'react';
import type { Metadata } from 'next';
import { getReviews } from '@/lib/db';
import { Star } from 'lucide-react';

export const revalidate = 60;

export const metadata: Metadata = {
  title: 'Customer Reviews',
  description: 'Verified trade customer reviews and testimonials for Sign Today.',
};

export default async function ReviewsPage() {
  const reviews = await getReviews().catch(() => []);

  return (
    <div className="space-y-4">
      <div className="bg-[var(--bg-card-2)] border border-white/10 p-5 space-y-1.5">
        <h1 className="text-2xl sm:text-3xl font-black text-white">Customer Reviews</h1>
        <p className="text-sm text-[var(--text-muted)]">
          Feedback from trade customers, sign makers, and print resellers.
        </p>
      </div>

      {reviews.length === 0 ? (
        <div className="bg-[var(--bg-card-2)] border border-white/10 p-8 text-center text-xs text-[var(--text-muted)]">
          No customer reviews have been published yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {reviews.map((rev) => (
            <div
              key={rev.id}
              className="bg-[var(--bg-panel)] border border-white/10 p-4 space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-0.5 text-[var(--accent)]">
                  {Array.from({ length: rev.rating || 5 }).map((_, i) => (
                    <Star key={i} className="h-3.5 w-3.5 fill-current" />
                  ))}
                </div>
                {rev.platform && (
                  <span className="text-[10px] font-bold uppercase px-2 py-0.5 bg-[var(--bg-card-2)] text-[var(--text-subtle)]">
                    {rev.platform}
                  </span>
                )}
              </div>
              <p className="text-sm text-[var(--text-muted)] italic leading-relaxed">
                &ldquo;{rev.review}&rdquo;
              </p>
              <div className="text-xs font-bold text-white">
                {rev.author}
                {rev.company ? ` — ${rev.company}` : ''}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
