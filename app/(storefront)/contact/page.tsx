import React from 'react';
import type { Metadata } from 'next';
import { getSiteSettingsServer } from '@/lib/db.server';
import { DEFAULT_SITE_SETTINGS, isPlaceholderValue, sanitizePhoneForHref } from '@/lib/siteSettings';
import {
  getBreadcrumbSchema,
  resolveBusinessProfile,
  toAbsoluteUrl,
} from '@/lib/geo-aeo-schemas';
import { ContactFormClient } from '@/components/storefront/ContactFormClient';

export const revalidate = 60;

export const metadata: Metadata = {
  title: 'Contact Sign Today | 75 Green Street, London E7 8JF',
  description:
    'Contact Sign Today at 75 Green Street, London E7 8JF for fast signage quotes, artwork help, store pickup, and delivery across all of London.',
  alternates: { canonical: '/contact-us' },
};

export default async function ContactPage() {
  const settings = (await getSiteSettingsServer().catch(() => null)) || DEFAULT_SITE_SETTINGS;
  const profile = resolveBusinessProfile(settings);
  const phoneDisplay = profile.phone;
  const phoneHref = sanitizePhoneForHref(settings.phone);
  const salesEmail = profile.salesEmail;
  const address = profile.addressDisplay;
  const mapUrl = !isPlaceholderValue(settings.mapEmbedUrl)
    ? settings.mapEmbedUrl
    : `https://maps.google.com/maps?q=${encodeURIComponent(address)}&t=&z=15&ie=UTF8&iwloc=&output=embed`;

  const contactGraph = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'ContactPage',
        name: `Contact ${profile.businessName}`,
        url: toAbsoluteUrl('/contact-us'),
        mainEntity: { '@id': `${toAbsoluteUrl('/')}#business` },
      },
      getBreadcrumbSchema([
        { name: 'Home', path: '/' },
        { name: 'Contact Us', path: '/contact-us' },
      ]),
    ],
  };

  return (
    <div className="space-y-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(contactGraph) }}
      />
      <div className="space-y-1">
        <div className="vb-eyebrow">GET IN TOUCH</div>
        <h1 className="text-[28px] font-bold text-white">Contact Us</h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
        <div className="lg:col-span-7">
          <ContactFormClient />
        </div>

        <div className="lg:col-span-5 space-y-5">
          <div className="rounded-[4px] bg-[var(--c-secondary)] border border-[var(--line)] p-6 space-y-4 text-[13px]">
            <h2 className="text-lg font-bold text-white">Trade Desk &amp; Store Pickup</h2>
            {phoneDisplay && (
              <div>
                <div className="text-xs text-[#9aa0a6]">Telephone</div>
                <a
                  href={`tel:${phoneHref}`}
                  data-loc="contact"
                  className="text-base font-bold text-[var(--c-primary)] hover:underline"
                >
                  {phoneDisplay}
                </a>
              </div>
            )}
            {salesEmail && (
              <div>
                <div className="text-xs text-[#9aa0a6]">Email</div>
                <a
                  href={`mailto:${salesEmail}`}
                  className="text-sm font-semibold text-[var(--c-primary)] hover:underline"
                >
                  {salesEmail}
                </a>
              </div>
            )}
            {address && (
              <div>
                <div className="text-xs text-[#9aa0a6]">Store Pickup &amp; Print Hub Address</div>
                <p className="text-[#eeeeee] whitespace-pre-line">{address}</p>
                <a
                  href={profile.mapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-loc="contact_page"
                  className="inline-block mt-1 text-xs font-semibold text-[var(--c-primary)] hover:underline"
                >
                  Open in Google Maps &rarr;
                </a>
              </div>
            )}
            <div>
              <div className="text-xs text-[#9aa0a6]">Delivery &amp; Collection</div>
              <p className="text-[#cccccc] text-xs leading-relaxed">{profile.serviceArea}</p>
            </div>
            {(settings.openingHours || []).length > 0 && (
              <div className="pt-2 border-t border-[var(--line)]">
                <div className="text-xs font-bold text-white mb-2">Opening Hours</div>
                <ul className="space-y-1 text-xs text-[#cccccc]">
                  {settings.openingHours.map((h) => (
                    <li key={h.day} className="flex justify-between">
                      <span>{h.day}</span>
                      <span>{h.closed ? 'Closed' : `${h.open} – ${h.close}`}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {mapUrl && (
            <div className="rounded-[4px] overflow-hidden border border-[var(--line)] bg-[var(--c-secondary)] h-64">
              <iframe
                src={mapUrl}
                title={`Location Map — ${address}`}
                className="w-full h-full border-0"
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
