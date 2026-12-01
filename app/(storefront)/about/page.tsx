import React from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';
import { getPageBySlugServer, getSiteSettingsServer } from '@/lib/db.server';
import { isPlaceholderValue } from '@/lib/siteSettings';
import { CmsPageBlocks } from '@/components/storefront/CmsPageBlocks';

export const revalidate = 300;

export const metadata: Metadata = {
  title: 'About Us',
};

export default async function AboutPage() {
  const [cmsPage, settings] = await Promise.all([
    getPageBySlugServer('about').catch(() => null),
    getSiteSettingsServer().catch(() => undefined),
  ]);

  if (cmsPage && (cmsPage.blocks?.length || 0) > 0) {
    return <CmsPageBlocks page={cmsPage} />;
  }

  const businessName = settings?.businessName || 'Sign Today';
  const html = settings?.pageContents?.about?.trim();

  return (
    <div className="bg-[var(--bg-panel)] border border-white/10 p-6 space-y-4">
      <h1 className="text-2xl font-bold text-white vb-heading-rule">
        About {businessName}
      </h1>
      {html ? (
        <div className="vb-rich-text text-sm leading-relaxed" dangerouslySetInnerHTML={{ __html: html }} />
      ) : (
        <p className="text-xs text-[var(--text-muted)]">
          About page content has not been added yet. Configure it in CMS &rarr; Pages or Site Settings.
        </p>
      )}
      {!isPlaceholderValue(settings?.address) && (
        <div className="p-3 bg-[var(--bg-page)] border border-white/10 text-xs text-[var(--text-soft)]">
          <strong className="text-white">Address:</strong> {settings!.address}
        </div>
      )}
      <div className="pt-2 flex flex-wrap gap-3">
        <Link href="/all-products" className="px-[13px] py-[10.4px] bg-[var(--accent)] text-white text-xs font-semibold rounded-[4.5px]">
          Browse Catalog
        </Link>
        <Link href="/contact-us" className="px-[13px] py-[10.4px] bg-[var(--bg-raised)] text-white text-xs font-semibold rounded-[4.5px]">
          Contact Us
        </Link>
      </div>
    </div>
  );
}
