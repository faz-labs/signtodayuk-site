import React from 'react';
import type { Metadata } from 'next';
import { getSiteSettingsServer } from '@/lib/db.server';

export const revalidate = 300;

export const metadata: Metadata = {
  title: 'Environmental Policy',
};

export default async function EnvironmentalPolicyPage() {
  const settings = await getSiteSettingsServer().catch(() => undefined);
  const html = settings?.pageContents?.environmental?.trim();

  return (
    <div className="bg-[var(--bg-card-2)] border border-white/10 p-5 sm:p-6 space-y-4">
      <h1 className="text-2xl sm:text-3xl font-black text-white border-b border-white/15 pb-2">
        Environmental Policy
      </h1>
      {html ? (
        <div className="vb-rich-text text-sm leading-relaxed" dangerouslySetInnerHTML={{ __html: html }} />
      ) : (
        <p className="text-xs text-[var(--text-subtle)]">
          Environmental Policy content has not been added yet. Edit it in CMS → Site Settings.
        </p>
      )}
    </div>
  );
}
