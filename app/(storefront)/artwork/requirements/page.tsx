import React from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';
import { getPageBySlugServer } from '@/lib/db.server';
import { CmsPageBlocks } from '@/components/storefront/CmsPageBlocks';

export const revalidate = 300;

export const metadata: Metadata = {
  title: 'Artwork Requirements',
};

export default async function ArtworkRequirementsPage() {
  const cmsPage = await getPageBySlugServer('artwork-requirements').catch(() => null);
  if (cmsPage && (cmsPage.blocks?.length || 0) > 0) {
    return <CmsPageBlocks page={cmsPage} />;
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-white vb-heading-rule">Artwork Requirements</h1>
      <div className="bg-[var(--bg-panel)] border border-white/10 p-6 space-y-3 text-xs text-[var(--text-soft)]">
        <p>
          Artwork requirement checklists have not been added yet. Create a page with slug{' '}
          <code className="text-white font-mono">artwork-requirements</code> in CMS &rarr; Pages using checklist, two-column, and rich text blocks.
        </p>
        <Link href="/artwork" className="vb-link font-semibold inline-block">
          &laquo; Back to Artwork Hub
        </Link>
      </div>
    </div>
  );
}
