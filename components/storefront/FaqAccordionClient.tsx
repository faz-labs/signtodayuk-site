'use client';

import React, { useMemo } from 'react';
import { FaqItem } from '@/lib/types';

interface SimpleFaq {
  id?: string;
  question: string;
  answerHtml?: string;
  answer?: string;
  category?: string;
}

export function FaqAccordionClient({ faqs }: { faqs: SimpleFaq[] }) {
  const grouped = useMemo(() => {
    const groups = new Map<string, SimpleFaq[]>();
    for (const item of faqs || []) {
      const cat = (item.category || '').trim() || 'General';
      if (!groups.has(cat)) groups.set(cat, []);
      groups.get(cat)!.push(item);
    }
    return Array.from(groups.entries());
  }, [faqs]);

  if (!faqs || faqs.length === 0) {
    return (
      <div className="bg-[var(--bg-panel)] border border-white/10 p-6 text-xs text-[var(--text-muted)]">
        FAQ content has not been added yet. Please contact our trade desk if you have any questions about our large-format print services.
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {grouped.map(([categoryName, items]) => (
        <section key={categoryName} className="space-y-3">
          <h2 className="text-xl font-bold text-white vb-heading-rule">{categoryName}</h2>

          {/* 2-column native <details> accordion layout per Spec A8 */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 items-start">
            {items.map((faq, idx) => {
              const html = faq.answerHtml || faq.answer || '';
              return (
                <details
                  key={faq.id || `${categoryName}-${idx}`}
                  className="bg-[var(--bg-panel)] border border-white/10 group open:border-[var(--accent)]"
                >
                  <summary className="px-4 py-3 text-sm font-semibold text-white cursor-pointer list-none flex items-start gap-2.5 select-none">
                    <span className="text-[var(--accent)] text-xs mt-0.5 transition-transform group-open:rotate-90">
                      &#9656;
                    </span>
                    <span className="flex-1">{faq.question}</span>
                  </summary>
                  <div className="px-4 pb-3.5 pt-2 border-t border-white/10 text-xs text-[var(--text-soft)] leading-relaxed vb-rich-text">
                    {faq.answerHtml ? (
                      <div dangerouslySetInnerHTML={{ __html: html }} />
                    ) : (
                      <p className="whitespace-pre-line">{html}</p>
                    )}
                  </div>
                </details>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
