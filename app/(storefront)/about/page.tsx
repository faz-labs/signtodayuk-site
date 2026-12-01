import React from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';
import { getSiteSettingsServer } from '@/lib/db.server';
import { isPlaceholderValue } from '@/lib/siteSettings';

export const revalidate = 300;

export const metadata: Metadata = {
  title: 'About Us',
  description: 'About Sign Today — trade large-format printing, banners, displays, and signage.',
};

export default async function AboutPage() {
  const settings = await getSiteSettingsServer().catch(() => undefined);
  const businessName = settings?.businessName || 'Sign Today';

  return (
    <div className="bg-[var(--bg-card-2)] border border-white/10 p-5 sm:p-6 space-y-4">
      <h1 className="text-2xl font-extrabold text-white border-b border-white/15 pb-2">
        About {businessName}
      </h1>
      <p className="text-[13px] text-[var(--text-muted)] leading-relaxed">
        {businessName} supplies trade-quality large-format printed banners, rigid signage, roller banners, exhibition stands, flags, and point-of-sale displays across the United Kingdom.
      </p>
      <p className="text-[13px] text-[var(--text-muted)] leading-relaxed">
        Every order goes through free prepress artwork inspection, clear per-square-metre or variant trade pricing (+ Delivery and VAT), and overnight courier dispatch.
      </p>
      {!isPlaceholderValue(settings?.address) && (
        <div className="p-3 bg-[var(--bg-panel)] border border-white/10 text-xs text-[var(--text-muted)]">
          <strong className="text-white">Registered / Production Address:</strong> {settings!.address}
        </div>
      )}
      <div className="pt-2 flex flex-wrap gap-3">
        <Link
          href="/all-products"
          className="px-4 py-2 bg-[var(--accent)] text-white text-xs font-bold rounded-xs"
        >
          Browse Catalog
        </Link>
        <Link
          href="/contact-us"
          className="px-4 py-2 bg-[var(--bg-panel)] text-white text-xs font-bold rounded-xs"
        >
          Contact Us
        </Link>
      </div>
    </div>
  );
}
