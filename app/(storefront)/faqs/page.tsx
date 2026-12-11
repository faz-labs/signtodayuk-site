import React from 'react';
import type { Metadata } from 'next';
import { getFaqsServer, getSiteSettingsServer } from '@/lib/db.server';
import {
  getBreadcrumbSchema,
  getDefaultLondonAeoFaqs,
  getFaqSchema,
  stripHtmlForSchema,
} from '@/lib/geo-aeo-schemas';
import { FaqAccordionClient } from '@/components/storefront/FaqAccordionClient';

export const revalidate = 300;

export const metadata: Metadata = {
  title: 'Frequently Asked Questions | London Signage, Pickup & Fast Delivery',
  description:
    'Answers about Sign Today at 75 Green Street, London E7 8JF: in-store pickup, fast delivery across all of London, turnaround times, artwork setup, and trade pricing.',
  alternates: { canonical: '/faqs' },
};

export default async function FaqsPage() {
  const [cmsFaqs, settings] = await Promise.all([
    getFaqsServer(false).catch(() => []),
    getSiteSettingsServer().catch(() => undefined),
  ]);

  const cmsList =
    cmsFaqs.length > 0
      ? cmsFaqs.map((f, idx) => ({
          id: f.id || `cms-${idx}`,
          question: f.question,
          answerHtml: f.answerHtml || '',
          category: f.category || 'General',
        }))
      : (settings?.faqs || []).map((f, idx) => ({
          id: `legacy-${idx}`,
          question: f.question,
          answerHtml: f.answer,
          category: 'General',
        }));

  // Ensure verified London E7 8JF location, store pickup, and fast London delivery FAQs
  // are always present (deduplicated against CMS questions so CMS entries stay first)
  const seenQuestions = new Set(cmsList.map((f) => f.question.trim().toLowerCase()));
  const londonAeoFaqs = getDefaultLondonAeoFaqs(settings)
    .filter((f) => !seenQuestions.has(f.question.trim().toLowerCase()))
    .map((f, idx) => ({
      id: `london-aeo-${idx}`,
      question: f.question,
      answerHtml: `<p>${f.answer}</p>`,
      category: f.category,
    }));

  const combined = [...cmsList, ...londonAeoFaqs];

  const schemaFaqs = combined.map((f) => ({
    question: f.question,
    answer: stripHtmlForSchema(f.answerHtml),
  }));

  const faqGraph = {
    '@context': 'https://schema.org',
    '@graph': [
      ...(schemaFaqs.length > 0 ? [getFaqSchema(schemaFaqs)] : []),
      getBreadcrumbSchema([
        { name: 'Home', path: '/' },
        { name: 'FAQs', path: '/faqs' },
      ]),
    ],
  };

  return (
    <div className="space-y-6">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqGraph) }}
      />
      <h1 className="text-2xl font-bold text-white vb-heading-rule">
        Frequently Asked Questions
      </h1>
      <FaqAccordionClient faqs={combined} />
    </div>
  );
}
