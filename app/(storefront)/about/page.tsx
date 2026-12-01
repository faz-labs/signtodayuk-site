import React from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';
import { getSiteSettingsServer } from '@/lib/db.server';
import { isPlaceholderValue } from '@/lib/siteSettings';

export const revalidate = 300;

export const metadata: Metadata = {
  title: 'About Us',
};

export default async function AboutPage() {
  const settings = await getSiteSettingsServer().catch(() => undefined);
  const businessName = settings?.businessName || 'Sign Today';
  const html = settings?.pageContents?.about?.trim();

  return (
    <div className="bg-[var(--bg-card-2)] border border-white/10 p-5 sm:p-6 space-y-4">
      <h1 className="text-2xl sm:text-3xl font-black text-white border-b border-white/15 pb-2">
        About {businessName}
      </h1>
      {html ? (
        <div className="vb-rich-text text-sm leading-relaxed" dangerouslySetInnerHTML={{ __html: html }} />
      ) : (
        <p className="text-xs text-[var(--text-subtle)]">
          About page content has not been added yet. Update it in CMS → Site Settings.
        </p>
      )}
      {!isPlaceholderValue(settings?.address) && (
        <div className="p-3 bg-[var(--bg-panel)] border border-white/10 text-xs text-[var(--text-muted)]">
          <strong className="text-white">Address:</strong> {settings!.address}
        </div>
      )}
      <div className="pt-2 flex flex-wrap gap-3">
        <Link href="/all-products" className="px-4 py-2 bg-[var(--accent)] text-white text-xs font-bold rounded-xs">
          Browse Catalog
        </Link>
        <Link href="/contact-us" className="px-4 py-2 bg-[var(--bg-panel)] text-white text-xs font-bold rounded-xs">
          Contact Us
        </Link>
      </div>
    </div>
  );
}
