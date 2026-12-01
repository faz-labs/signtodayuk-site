import React from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';
import { getPageBySlugServer, getSiteSettingsServer } from '@/lib/db.server';
import { CmsPageBlocks } from '@/components/storefront/CmsPageBlocks';

export const revalidate = 60;

export const metadata: Metadata = {
  title: 'Reseller Resources',
};

export default async function ResellerResourcesPage() {
  const [cmsPage, settings] = await Promise.all([
    getPageBySlugServer('reseller-resources').catch(() => null),
    getSiteSettingsServer().catch(() => undefined),
  ]);
  if (cmsPage && (cmsPage.blocks?.length || 0) > 0) {
    return <CmsPageBlocks page={cmsPage} />;
  }

  const html = settings?.pageContents?.resellerResources?.trim();

  return (
    <div className="space-y-5">
      <div className="bg-[var(--bg-panel)] border border-white/10 p-6 space-y-3">
        <h1 className="text-2xl font-bold text-white vb-heading-rule">Reseller Resources</h1>
        {html && (
          <div className="vb-rich-text text-sm leading-relaxed" dangerouslySetInnerHTML={{ __html: html }} />
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Link
          href="/artwork/setup-guide"
          className="bg-[var(--bg-panel)] border border-white/10 hover:border-[var(--accent)] p-5 space-y-1 transition-colors"
        >
          <h2 className="text-base font-bold text-white">Artwork Setup Guides</h2>
          <p className="text-xs text-[var(--text-soft)]">Bleed, templates, and export guidance.</p>
        </Link>
        <Link
          href="/product-templates"
          className="bg-[var(--bg-panel)] border border-white/10 hover:border-[var(--accent)] p-5 space-y-1 transition-colors"
        >
          <h2 className="text-base font-bold text-white">Product Artwork Templates</h2>
          <p className="text-xs text-[var(--text-soft)]">Downloadable INDD, AI, EPS, and PDF templates.</p>
        </Link>
        <Link
          href="/delivery"
          className="bg-[var(--bg-panel)] border border-white/10 hover:border-[var(--accent)] p-5 space-y-1 transition-colors"
        >
          <h2 className="text-base font-bold text-white">Delivery &amp; Dispatch</h2>
          <p className="text-xs text-[var(--text-soft)]">White-label dispatch &amp; turnaround details.</p>
        </Link>
        <Link
          href="/quote"
          className="bg-[var(--bg-panel)] border border-white/10 hover:border-[var(--accent)] p-5 space-y-1 transition-colors"
        >
          <h2 className="text-base font-bold text-white">Upload Artwork &amp; Request Quote</h2>
          <p className="text-xs text-[var(--text-soft)]">Direct S3 artwork upload or bespoke estimate.</p>
        </Link>
      </div>
    </div>
  );
}
