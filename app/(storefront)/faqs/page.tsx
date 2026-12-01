import React from 'react';
import type { Metadata } from 'next';
import { getSiteSettingsServer } from '@/lib/db.server';
import { getFaqSchema } from '@/lib/geo-aeo-schemas';
import { FaqAccordionClient } from '@/components/storefront/FaqAccordionClient';

export const revalidate = 300;

export const metadata: Metadata = {
  title: 'Frequently Asked Questions',
};

export default async function FaqsPage() {
  const settings = await getSiteSettingsServer().catch(() => undefined);
  const faqs = settings?.faqs || [];

  return (
    <div className="space-y-4">
      {faqs.length > 0 && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(getFaqSchema(faqs)) }}
        />
      )}
      <div className="bg-[var(--bg-card-2)] border border-white/10 p-5 space-y-1.5">
        <h1 className="text-2xl sm:text-3xl font-black text-white">Frequently Asked Questions</h1>
      </div>
      <FaqAccordionClient faqs={faqs} />
    </div>
  );
}
