import React from 'react';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Cookie Policy',
  description: 'Cookie Policy for Sign Today.',
};

export default function CookiesPage() {
  return (
    <div className="bg-[var(--bg-card-2)] border border-white/10 p-5 sm:p-6 space-y-4">
      <h1 className="text-2xl font-extrabold text-white border-b border-white/15 pb-2">
        Cookie Policy
      </h1>
      <div className="space-y-3 text-[13px] text-[var(--text-muted)] leading-relaxed">
        <p>
          This website uses essential technical storage to support core functionality and navigation.
        </p>
        <p>
          Analytics or advertising cookies are only loaded if explicitly configured and enabled by the site administrator.
        </p>
      </div>
    </div>
  );
}
