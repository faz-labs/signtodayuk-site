import React from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';
import { getPageBySlugServer, getSiteSettingsServer } from '@/lib/db.server';
import { getNextDispatchInfo } from '@/lib/turnaround';
import {
  DEFAULT_BUSINESS_LOCATION,
  getBreadcrumbSchema,
  resolveBusinessProfile,
} from '@/lib/geo-aeo-schemas';
import { CmsPageBlocks } from '@/components/storefront/CmsPageBlocks';

export const revalidate = 300;

export const metadata: Metadata = {
  title: 'Fast London Delivery & Store Pickup (75 Green Street, E7 8JF)',
  description:
    'In-store pickup at 75 Green Street, London E7 8JF plus fast same-day, express and next-day signage & banner delivery across all of London city and nationwide UK.',
  alternates: { canonical: '/delivery' },
};

export default async function DeliveryPage() {
  const [cmsPage, settings] = await Promise.all([
    getPageBySlugServer('delivery').catch(() => null),
    getSiteSettingsServer().catch(() => undefined),
  ]);

  const breadcrumbJsonLd = getBreadcrumbSchema([
    { name: 'Home', path: '/' },
    { name: 'Delivery & Turnaround', path: '/delivery' },
  ]);

  if (cmsPage && (cmsPage.blocks?.length || 0) > 0) {
    return (
      <>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
        />
        <CmsPageBlocks page={cmsPage} />
      </>
    );
  }

  const resolved = settings || (await import('@/lib/siteSettings')).DEFAULT_SITE_SETTINGS;
  const profile = resolveBusinessProfile(resolved);
  const hasCutoff = Boolean(resolved.dispatchCutoff?.trim());
  const dispatchInfo = hasCutoff
    ? getNextDispatchInfo({
        dispatchCutoff: resolved.dispatchCutoff,
        bankHolidays: resolved.bankHolidays,
      })
    : null;
  const html = resolved.pageContents?.delivery?.trim();

  return (
    <div className="bg-[var(--bg-panel)] border border-white/10 p-6 space-y-5">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />
      <h1 className="text-2xl font-bold text-white vb-heading-rule">
        Delivery, Turnaround &amp; London Store Pickup
      </h1>

      {dispatchInfo && (
        <div className="p-4 bg-[var(--bg-page)] border-l-4 border-[var(--accent)] space-y-1">
          <div className="text-xs font-bold uppercase text-[var(--accent)]">
            Current Dispatch Window
          </div>
          <p className="text-sm font-bold text-white">{dispatchInfo.headline}</p>
        </div>
      )}

      {html ? (
        <div
          className="vb-rich-text text-sm leading-relaxed"
          dangerouslySetInnerHTML={{ __html: html }}
        />
      ) : (
        <div className="space-y-5 text-sm text-[#d1d1d1] leading-relaxed">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 rounded-[4px] bg-[var(--bg-page)] border border-white/10 space-y-2">
              <h2 className="text-base font-bold text-white">
                In-Store Pickup — London E7 8JF
              </h2>
              <p className="text-xs text-[#cccccc] leading-relaxed">
                Collect your finished banners, roller banners, rigid boards, and displays directly
                from our London print hub at{' '}
                <strong className="text-white">{profile.addressDisplay}</strong> (Forest Gate /
                Upton Park, East London).
              </p>
              <a
                href={profile.mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-block text-xs font-bold text-[var(--c-primary)] hover:underline"
              >
                Get Directions to {DEFAULT_BUSINESS_LOCATION.shortAddress} &rarr;
              </a>
            </div>

            <div className="p-4 rounded-[4px] bg-[var(--bg-page)] border border-white/10 space-y-2">
              <h2 className="text-base font-bold text-white">
                Fast Delivery Across All of London &amp; UK
              </h2>
              <p className="text-xs text-[#cccccc] leading-relaxed">
                We provide fast same-day / express courier delivery across every area of London —
                including East London (Stratford, Canary Wharf, Hackney, Ilford, Barking), Central
                London (City of London, Shoreditch, Westminster), North, South, and West London —
                plus tracked overnight UK courier delivery and white-label trade drop shipping.
              </p>
            </div>
          </div>

          <div className="p-4 rounded-[4px] bg-[var(--bg-page)] border border-white/10 space-y-1.5">
            <h2 className="text-sm font-bold text-white">
              London Venues, Offices &amp; Site Deliveries
            </h2>
            <p className="text-xs text-[#cccccc] leading-relaxed">
              Need urgent signage delivered straight to an office, retail store, construction site,
              or London exhibition venue (ExCeL London, Olympia London, Business Design Centre)?
              Contact our trade desk or order directly on WhatsApp for priority dispatch.
            </p>
          </div>

          <div className="flex flex-wrap gap-3 pt-1">
            <Link
              href="/quote"
              className="px-4 py-2 bg-[var(--c-primary)] hover:bg-[var(--c-primary-dark)] text-[#13171b] text-xs font-bold rounded-[4px]"
            >
              Request Express Quote
            </Link>
            <Link
              href="/contact-us"
              className="px-4 py-2 bg-[var(--c-secondary)] hover:bg-white/10 text-white text-xs font-bold rounded-[4px] border border-white/15"
            >
              Contact Trade Desk
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
