'use client';

import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';

interface FaqItem {
  question: string;
  answer: string;
}

export function FaqAccordionClient({ faqs }: { faqs: FaqItem[] }) {
  const [openIdx, setOpenIdx] = useState<number | null>(0);

  if (!faqs || faqs.length === 0) {
    return (
      <div className="bg-[var(--bg-card-2)] border border-white/10 p-6 text-xs text-[var(--text-muted)]">
        FAQ content has not been added yet. Please contact our trade desk if you have any questions about our large-format print services.
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {faqs.map((faq, idx) => {
        const isOpen = openIdx === idx;
        return (
          <div key={idx} className="bg-[var(--bg-panel)] border border-white/10">
            <button
              type="button"
              onClick={() => setOpenIdx(isOpen ? null : idx)}
              className="w-full px-4 py-3 text-left flex items-center justify-between gap-3 font-bold text-[13px] text-white cursor-pointer"
            >
              <span>{faq.question}</span>
              <ChevronDown
                className={`h-4 w-4 text-[var(--accent)] shrink-0 transition-transform ${
                  isOpen ? 'rotate-180' : ''
                }`}
              />
            </button>
            {isOpen && (
              <div className="px-4 pb-3 pt-1 text-xs text-[var(--text-muted)] border-t border-white/10 leading-relaxed">
                {faq.answer}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
