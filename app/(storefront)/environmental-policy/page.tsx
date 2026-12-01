import React from 'react';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Environmental Policy',
  description: 'Environmental and sustainability policy for Sign Today.',
};

export default function EnvironmentalPolicyPage() {
  return (
    <div className="bg-[var(--bg-card-2)] border border-white/10 p-5 sm:p-6 space-y-4">
      <h1 className="text-2xl font-extrabold text-white border-b border-white/15 pb-2">
        Environmental Policy
      </h1>
      <div className="space-y-3 text-[13px] text-[var(--text-muted)] leading-relaxed">
        <p>
          Sign Today is committed to reducing environmental impact across wide-format print production, offering PVC-free banner alternatives, recyclable rigid substrates, and efficient print nesting to minimise material waste.
        </p>
      </div>
    </div>
  );
}
