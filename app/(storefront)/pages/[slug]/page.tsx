import React from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import {
  getFaqsServer,
  getPageBySlugServer,
  getProducts,
} from '@/lib/db.server';
import { PageBlockRenderer } from '@/components/storefront/PageBlockRenderer';
import { FaqItem } from '@/lib/types';

export const revalidate = 60;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const norm = decodeURIComponent(slug).toLowerCase();
  const page = await getPageBySlugServer(norm).catch(() => null);
  if (page) {
    return {
      title: page.metaTitle || page.title,
      description: page.metaDescription || `${page.title} — Sign Today`,
    };
  }
  if (norm === 'faqs') {
    return { title: 'Frequently Asked Questions' };
  }
  return { title: 'Page Not Found' };
}

export default async function CmsDynamicPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const norm = decodeURIComponent(slug).toLowerCase();

  const [page, allProducts, allFaqs] = await Promise.all([
    getPageBySlugServer(norm).catch(() => null),
    getProducts(undefined, false).catch(() => []),
    getFaqsServer(false).catch(() => []),
  ]);

  if (!page && norm !== 'faqs') {
    notFound();
  }

  // Dedicated /pages/faqs fallback + FAQPage JSON-LD (Part A9 & B6)
  const isFaqPage = norm === 'faqs';
  const faqGroups = new Map<string, FaqItem[]>();
  if (isFaqPage) {
    allFaqs.forEach((f) => {
      const cat = f.category || 'General';
      if (!faqGroups.has(cat)) faqGroups.set(cat, []);
      faqGroups.get(cat)!.push(f);
    });
  }

  const faqJsonLd =
    isFaqPage && allFaqs.length > 0
      ? {
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          mainEntity: allFaqs.map((f) => ({
            '@type': 'Question',
            name: f.question,
            acceptedAnswer: {
              '@type': 'Answer',
              text: f.answerHtml.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(),
            },
          })),
        }
      : null;

  const hasHeroBlock = Boolean(page?.blocks?.some((b) => b.type === 'hero' && !b.hidden));

  return (
    <div className="space-y-8">
      {faqJsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
        />
      )}

      {!hasHeroBlock && (
        <h1 className="text-[28px] font-bold text-white vb-heading-rule">
          {page?.title || 'Frequently Asked Questions'}
        </h1>
      )}

      {page && page.blocks && page.blocks.length > 0 && (
        <PageBlockRenderer
          blocks={page.blocks}
          allProducts={allProducts}
          allFaqs={allFaqs}
        />
      )}

      {isFaqPage && (!page || !page.blocks?.some((b) => b.type === 'faq')) && (
        <div className="space-y-8">
          {Array.from(faqGroups.entries()).map(([catName, items]) => (
            <PageBlockRenderer
              key={catName}
              blocks={[
                {
                  id: `faq-${catName}`,
                  type: 'faq',
                  title: catName,
                  items: items.map((i) => ({
                    question: i.question,
                    answerHtml: i.answerHtml,
                  })),
                },
              ]}
            />
          ))}
        </div>
      )}
    </div>
  );
}
