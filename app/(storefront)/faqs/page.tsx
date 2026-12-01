import React from 'react';
import type { Metadata } from 'next';
import { getFaqsServer, getSiteSettingsServer } from '@/lib/db.server';
import { getFaqSchema } from '@/lib/geo-aeo-schemas';
import { FaqAccordionClient } from '@/components/storefront/FaqAccordionClient';

export const revalidate = 300;

export const metadata: Metadata = {
  title: 'Frequently Asked Questions',
};

function stripHtmlTags(html: string): string {
  return html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}

export default async function FaqsPage() {
  const [cmsFaqs, settings] = await Promise.all([
    getFaqsServer(false).catch(() => []),
    getSiteSettingsServer().catch(() => undefined),
  ]);

  const combined =
    cmsFaqs.length > 0
      ? cmsFaqs
      : (settings?.faqs || []).map((f, idx) => ({
          id: `legacy-${idx}`,
          question: f.question,
          answerHtml: f.answer,
          category: 'General',
        }));

  const schemaFaqs = combined.map((f) => ({
    question: f.question,
    answer: stripHtmlTags('answerHtml' in f ? f.answerHtml || '' : ''),
  }));

  return (
    <div className="space-y-6">
      {schemaFaqs.length > 0 && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(getFaqSchema(schemaFaqs)) }}
        />
      )}
      <h1 className="text-2xl font-bold text-white vb-heading-rule">
        Frequently Asked Questions
      </h1>
      <FaqAccordionClient faqs={combined} />
    </div>
  );
}
