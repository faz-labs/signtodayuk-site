import React from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';
import { getArtworkGuides } from '@/lib/db';

export const revalidate = 60;

export const metadata: Metadata = {
  title: 'Reseller Resources',
  description: 'Trade reseller guides, artwork templates, and large-format print resources from Sign Today.',
};

export default async function ResellerResourcesPage() {
  const guides = await getArtworkGuides().catch(() => []);

  return (
    <div className="space-y-4">
      <div className="bg-[var(--bg-card-2)] border border-white/10 p-5 space-y-2">
        <h1 className="text-2xl font-extrabold text-white">Reseller Resources</h1>
        <p className="text-[13px] text-[var(--text-muted)]">
          Practical guides, artwork templates, and white-label fulfilment information to help print resellers and sign makers grow large-format print revenue.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Link
          href="/artwork-guides"
          className="bg-[var(--bg-panel)] border border-white/10 hover:border-[var(--accent)] p-4 space-y-1.5"
        >
          <h2 className="text-[16px] font-bold text-white">Artwork Setup Guides</h2>
          <p className="text-xs text-[var(--text-muted)]">
            Bleed, resolution, CMYK colour setup, and roller banner cassette rules.
          </p>
        </Link>

        <Link
          href="/product-templates"
          className="bg-[var(--bg-panel)] border border-white/10 hover:border-[var(--accent)] p-4 space-y-1.5"
        >
          <h2 className="text-[16px] font-bold text-white">Product Artwork Templates</h2>
          <p className="text-xs text-[var(--text-muted)]">
            Download INDD, AI, EPS, and PDF templates for stands and displays.
          </p>
        </Link>

        <Link
          href="/delivery"
          className="bg-[var(--bg-panel)] border border-white/10 hover:border-[var(--accent)] p-4 space-y-1.5"
        >
          <h2 className="text-[16px] font-bold text-white">Delivery &amp; Turnaround</h2>
          <p className="text-xs text-[var(--text-muted)]">
            Overnight UK dispatch schedule, daily cut-off times, and white-label shipping.
          </p>
        </Link>

        <Link
          href="/quote"
          className="bg-[var(--bg-panel)] border border-white/10 hover:border-[var(--accent)] p-4 space-y-1.5"
        >
          <h2 className="text-[16px] font-bold text-white">Request a Trade Quote</h2>
          <p className="text-xs text-[var(--text-muted)]">
            Need custom sizes or bulk trade pricing? Submit your specs directly.
          </p>
        </Link>
      </div>

      {guides.length > 0 && (
        <div className="bg-[var(--bg-card-2)] border border-white/10 p-5 space-y-3">
          <h2 className="text-[16px] font-bold text-white border-b border-white/15 pb-1.5">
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
