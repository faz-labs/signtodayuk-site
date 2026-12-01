import React from 'react';
import type { Metadata } from 'next';
import { getPageBySlugServer, getSiteSettingsServer } from '@/lib/db.server';
import { CmsPageBlocks } from '@/components/storefront/CmsPageBlocks';

export const revalidate = 300;

export const metadata: Metadata = {
  title: 'Environmental Policy',
};

export default async function EnvironmentalPolicyPage() {
  const [cmsPage, settings] = await Promise.all([
    getPageBySlugServer('environmental-policy').catch(() => null),
    getSiteSettingsServer().catch(() => undefined),
  ]);
  if (cmsPage && (cmsPage.blocks?.length || 0) > 0) {
    return <CmsPageBlocks page={cmsPage} />;
  }
  const html = settings?.pageContents?.environmental?.trim();

  return (
    <div className="bg-[var(--bg-panel)] border border-white/10 p-6 space-y-4">
      <h1 className="text-2xl font-bold text-white vb-heading-rule">Environmental Policy</h1>
      {html ? (
        <div className="vb-rich-text text-sm leading-relaxed" dangerouslySetInnerHTML={{ __html: html }} />
      ) : (
        <p className="text-xs text-[var(--text-muted)]">
          Environmental Policy content has not been added yet. Edit it in CMS &rarr; Pages.
        </p>
      )}
    </div>
  );
}
