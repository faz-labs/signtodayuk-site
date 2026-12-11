import React from 'react';
import type { Metadata } from 'next';
import { getReviews } from '@/lib/db';
import { getSiteSettingsServer } from '@/lib/db.server';
import {
  getBreadcrumbSchema,
  getLocalBusinessSchema,
  resolvePublicSiteUrl,
} from '@/lib/geo-aeo-schemas';
import { Star } from 'lucide-react';

export const revalidate = 60;

export const metadata: Metadata = {
  title: 'Customer Reviews | Sign Today London (E7 8JF)',
  description:
    'Verified customer reviews for Sign Today — large-format signage, banners, displays, in-store pickup at 75 Green Street E7 8JF and fast London delivery.',
  alternates: { canonical: '/reviews' },
};

export default async function ReviewsPage() {
  const [reviews, settings] = await Promise.all([
    getReviews().catch(() => []),
    getSiteSettingsServer().catch(() => undefined),
  ]);

  const baseUrl = resolvePublicSiteUrl();
  const reviewSchemas = reviews
    .filter((r) => r && r.review && r.author)
    .slice(0, 30)
    .map((r) => ({
      '@type': 'Review',
      itemReviewed: { '@id': `${baseUrl}/#business` },
      author: { '@type': 'Person', name: r.author },
      reviewRating: {
        '@type': 'Rating',
        ratingValue: r.rating || 5,
        bestRating: 5,
        worstRating: 1,
      },
      reviewBody: r.review,
    }));

  const reviewsGraph = {
    '@context': 'https://schema.org',
    '@graph': [
      getLocalBusinessSchema(settings, { reviews }),
      ...reviewSchemas,
      getBreadcrumbSchema([
        { name: 'Home', path: '/' },
        { name: 'Customer Reviews', path: '/reviews' },
      ]),
    ],
  };

  return (
    <div className="space-y-4">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(reviewsGraph) }}
      />
      <div className="bg-[var(--bg-card-2)] border border-white/10 p-5 space-y-1.5">
        <h1 className="text-2xl sm:text-3xl font-black text-white">Customer Reviews</h1>
        <p className="text-sm text-[var(--text-muted)]">
          Feedback from trade customers, London businesses, sign makers, and print resellers.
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
