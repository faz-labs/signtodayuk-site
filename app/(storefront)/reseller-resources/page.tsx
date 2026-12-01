import React from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';
import { getArtworkGuides } from '@/lib/db';
import { getSiteSettingsServer } from '@/lib/db.server';

export const revalidate = 60;

export const metadata: Metadata = {
  title: 'Reseller Resources',
};

export default async function ResellerResourcesPage() {
  const [guides, settings] = await Promise.all([
    getArtworkGuides().catch(() => []),
    getSiteSettingsServer().catch(() => undefined),
  ]);
  const html = settings?.pageContents?.resellerResources?.trim();

  return (
    <div className="space-y-4">
      <div className="bg-[var(--bg-card-2)] border border-white/10 p-5 space-y-2">
        <h1 className="text-2xl sm:text-3xl font-black text-white">Reseller Resources</h1>
        {html && (
          <div className="vb-rich-text text-sm leading-relaxed" dangerouslySetInnerHTML={{ __html: html }} />
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Link
          href="/artwork-guides"
          className="bg-[var(--bg-panel)] border border-white/10 hover:border-[var(--accent)] p-4 space-y-1.5"
        >
          <h2 className="text-base font-bold text-white">Artwork Setup Guides</h2>
        </Link>
        <Link
          href="/product-templates"
          className="bg-[var(--bg-panel)] border border-white/10 hover:border-[var(--accent)] p-4 space-y-1.5"
        >
          <h2 className="text-base font-bold text-white">Product Artwork Templates</h2>
        </Link>
        <Link
          href="/delivery"
          className="bg-[var(--bg-panel)] border border-white/10 hover:border-[var(--accent)] p-4 space-y-1.5"
        >
          <h2 className="text-base font-bold text-white">Delivery &amp; Turnaround</h2>
        </Link>
        <Link
          href="/quote"
          className="bg-[var(--bg-panel)] border border-white/10 hover:border-[var(--accent)] p-4 space-y-1.5"
        >
          <h2 className="text-base font-bold text-white">Request a Quote</h2>
        </Link>
      </div>

      {guides.length > 0 && (
        <div className="bg-[var(--bg-card-2)] border border-white/10 p-5 space-y-3">
          <h2 className="text-base font-bold text-white border-b border-white/15 pb-1.5">
            Published Guides &amp; Resources
          </h2>
          <ul className="space-y-2 text-xs">
            {guides.map((g) => (
              <li key={g.id}>
                <Link
                  href={`/artwork-guides/${encodeURIComponent(g.slug)}`}
                  className="text-[var(--accent)] font-bold hover:underline"
                >
                  &raquo; {g.title}
                </Link>
                <span className="text-[var(--text-subtle)] ml-2">{g.shortDescription}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
