import React from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';
import { getPageBySlugServer, getSiteSettingsServer } from '@/lib/db.server';
import {
  getBreadcrumbSchema,
  resolveBusinessProfile,
  toAbsoluteUrl,
} from '@/lib/geo-aeo-schemas';
import { CmsPageBlocks } from '@/components/storefront/CmsPageBlocks';

export const revalidate = 300;

export const metadata: Metadata = {
  title: 'About Sign Today | Large-Format Signage & Banner Printing London (E7 8JF)',
  description:
    'Learn about Sign Today at 75 Green Street, London E7 8JF — fast trade large-format printing, banners, displays and rigid signage with store pickup and fast London delivery.',
  alternates: { canonical: '/about' },
};

export default async function AboutPage() {
  const [cmsPage, settings] = await Promise.all([
    getPageBySlugServer('about').catch(() => null),
    getSiteSettingsServer().catch(() => undefined),
  ]);

  const profile = resolveBusinessProfile(settings);
  const aboutGraph = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'AboutPage',
        name: `About ${profile.businessName}`,
        url: toAbsoluteUrl('/about'),
        mainEntity: { '@id': `${toAbsoluteUrl('/')}#business` },
      },
      getBreadcrumbSchema([
        { name: 'Home', path: '/' },
        { name: 'About Us', path: '/about' },
      ]),
    ],
  };

  if (cmsPage && (cmsPage.blocks?.length || 0) > 0) {
    return (
      <>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(aboutGraph) }}
        />
        <CmsPageBlocks page={cmsPage} />
      </>
    );
  }

  const html = settings?.pageContents?.about?.trim();

  return (
    <div className="bg-[var(--bg-panel)] border border-white/10 p-6 space-y-4">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(aboutGraph) }}
      />
      <h1 className="text-2xl font-bold text-white vb-heading-rule">
        About {profile.businessName}
      </h1>
      {html ? (
        <div
          className="vb-rich-text text-sm leading-relaxed"
          dangerouslySetInnerHTML={{ __html: html }}
        />
      ) : (
        <div className="space-y-3 text-sm text-[#d1d1d1] leading-relaxed">
          <p>
            <strong className="text-white">{profile.businessName}</strong> is a London large-format
            signage, banner, and exhibition display printing specialist based at{' '}
            <strong className="text-white">{profile.addressDisplay}</strong>. We produce
            high-impact PVC banners, mesh banners, roller banners, rigid signs (Foamboard, ACM /
            Dibond, Correx), outdoor flags, and self-adhesive vinyl graphics for businesses, sign
            makers, agencies, and event organisers.
          </p>
          <p>
            Whether you need rapid in-store pickup from our East London print hub at 75 Green
            Street (E7 8JF) or fast courier delivery across Central, East, North, South, and West
            London and mainland UK, our team focuses on sharp print quality, reliable trade
            pricing, and fast turnaround.
          </p>
        </div>
      )}
      <div className="p-3.5 bg-[var(--bg-page)] border border-white/10 text-xs text-[var(--text-soft)] space-y-1">
        <div>
          <strong className="text-white">London Print Hub &amp; Store Pickup:</strong>{' '}
          {profile.addressDisplay}
        </div>
        <div>
          <strong className="text-white">Service Area:</strong> {profile.serviceArea}
        </div>
      </div>
      <div className="pt-2 flex flex-wrap gap-3">
        <Link
          href="/all-products"
          className="px-[13px] py-[10.4px] bg-[var(--accent)] text-white text-xs font-semibold rounded-[4.5px]"
        >
          Browse Catalog
        </Link>
        <Link
          href="/delivery"
          className="px-[13px] py-[10.4px] bg-[var(--bg-raised)] text-white text-xs font-semibold rounded-[4.5px]"
        >
          London Delivery &amp; Pickup
        </Link>
        <Link
          href="/contact-us"
          className="px-[13px] py-[10.4px] bg-[var(--bg-raised)] text-white text-xs font-semibold rounded-[4.5px]"
        >
          Contact Us
        </Link>
      </div>
    </div>
  );
}
