import React from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';
import { getPageBySlugServer } from '@/lib/db.server';
import { CmsPageBlocks } from '@/components/storefront/CmsPageBlocks';

export const revalidate = 300;

export const metadata: Metadata = {
  title: 'Artwork',
  description: 'Artwork requirements, setup guides, and print-ready artwork upload for Sign Today.',
};

export default async function ArtworkHubPage() {
  const cmsPage = await getPageBySlugServer('artwork').catch(() => null);
  if (cmsPage && (cmsPage.blocks?.length || 0) > 0) {
    return <CmsPageBlocks page={cmsPage} />;
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-white vb-heading-rule">Artwork</h1>

      <div className="space-y-4">
        <div className="bg-[var(--bg-panel)] border border-white/10 p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <h2 className="text-xl font-bold text-white">Artwork Requirements</h2>
            <p className="text-xs text-[var(--text-soft)]">
              Check accepted file formats, resolution, bleed, and colour setup before exporting print files.
            </p>
          </div>
          <Link
            href="/artwork/requirements"
            className="inline-block px-[13px] py-[10.4px] bg-[var(--bg-raised)] hover:bg-[var(--accent)] text-white text-xs font-semibold rounded-[4.5px] shrink-0 transition-colors"
          >
            View Artwork Requirements
          </Link>
        </div>

        <div className="bg-[var(--bg-panel)] border border-white/10 p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <h2 className="text-xl font-bold text-white">How to Set Up Your Artwork</h2>
            <p className="text-xs text-[var(--text-soft)]">
              Step-by-step setup documentation and downloadable product templates.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 shrink-0">
            <Link
              href="/artwork/setup-guide"
              className="inline-block px-[13px] py-[10.4px] bg-[var(--bg-raised)] hover:bg-[var(--accent)] text-white text-xs font-semibold rounded-[4.5px] transition-colors"
            >
              Read Setup Guide
            </Link>
            <Link
              href="/product-templates"
              className="inline-block px-[13px] py-[10.4px] bg-[var(--bg-raised)] hover:bg-[var(--accent)] text-white text-xs font-semibold rounded-[4.5px] transition-colors"
            >
              Product Templates
            </Link>
          </div>
        </div>

        <div className="bg-[var(--bg-panel)] border border-white/10 p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <h2 className="text-xl font-bold text-white">Upload Your Artwork</h2>
            <p className="text-xs text-[var(--text-soft)]">
              Send print-ready artwork securely to our pre-press desk (up to 50MB direct upload or transfer link).
            </p>
          </div>
          <Link
            href="/quote"
            className="inline-block px-[13px] py-[10.4px] bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold rounded-[4.5px] shrink-0 transition-colors"
          >
            Upload Artwork
          </Link>
        </div>
      </div>
    </div>
  );
}
