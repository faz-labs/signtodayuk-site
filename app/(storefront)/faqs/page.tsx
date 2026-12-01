import React from 'react';
import type { Metadata } from 'next';
import { HOMEPAGE_AEO_FAQS, getFaqSchema } from '@/lib/geo-aeo-schemas';
import { FaqAccordionClient } from '@/components/storefront/FaqAccordionClient';

export const revalidate = 300;

export const metadata: Metadata = {
  title: 'Frequently Asked Questions',
  description: 'Answers to common questions about Sign Today large-format printing, artwork, and delivery.',
};

export default function FaqsPage() {
  const faqs = HOMEPAGE_AEO_FAQS;

  return (
    <div className="space-y-4">
      {faqs.length > 0 && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(getFaqSchema(faqs)) }}
        />
      )}
      <div className="bg-[var(--bg-card-2)] border border-white/10 p-5 space-y-1.5">
        <h1 className="text-2xl font-extrabold text-white">Frequently Asked Questions</h1>
        <p className="text-[13px] text-[var(--text-muted)]">
          Key information on artwork preparation, materials, pricing, and overnight dispatch.
        </p>
      </div>
      <FaqAccordionClient faqs={faqs} />
    </div>
  );
}
