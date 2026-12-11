import React from 'react';
import type { Metadata } from 'next';
import { getSiteSettingsServer } from '@/lib/db.server';
import { sanitizePhoneForHref } from '@/lib/siteSettings';
import { isStoreOpenLondon } from '@/lib/turnaround';
import {
  getBreadcrumbSchema,
  resolveBusinessProfile,
  toAbsoluteUrl,
} from '@/lib/geo-aeo-schemas';
import { ContactForm } from '@/components/storefront/ContactForm';
import { ContactMapClient } from '@/components/storefront/ContactMapClient';

export const revalidate = 300;

export const metadata: Metadata = {
  title: 'Contact Us | 75 Green Street, London E7 8JF — Store Pickup & Fast London Delivery',
  description:
    'Visit Sign Today at 75 Green Street, London E7 8JF for store pickup or contact our London trade desk for fast banner & signage delivery across all of London.',
  alternates: { canonical: '/contact-us' },
};

export default async function ContactUsPage({
  searchParams,
}: {
  searchParams: Promise<{ subject?: string }>;
}) {
  const [{ subject }, settings] = await Promise.all([
    searchParams,
    getSiteSettingsServer().catch(() => undefined),
  ]);

  const resolvedSettings =
    settings || (await import('@/lib/siteSettings')).DEFAULT_SITE_SETTINGS;
  const profile = resolveBusinessProfile(resolvedSettings);
  const openStatus = isStoreOpenLondon(
    resolvedSettings.openingHours,
    new Date(),
    resolvedSettings.bankHolidays
  );

  const phoneDisplay = profile.phone;
  const phoneHref = sanitizePhoneForHref(resolvedSettings.phone);
  const addressDisplay = profile.addressDisplay;
  const salesEmail = profile.salesEmail;
  const artworkEmail = profile.artworkEmail;
  const geoLat = String(profile.geoLat);
  const geoLng = String(profile.geoLng);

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
    <div className="space-y-6">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(contactGraph) }}
      />
      <div className="flex flex-wrap items-center justify-between gap-3 vb-heading-rule">
        <h1 className="text-2xl font-bold text-white">Contact Us</h1>
        {(resolvedSettings.openingHours || []).length > 0 && (
          <span
            className={`px-2.5 py-1 text-xs font-black rounded-xs uppercase ${
              openStatus.isOpen
                ? 'bg-[var(--success)] text-white'
                : 'bg-[var(--danger)] text-white'
            }`}
          >
            {openStatus.statusText}
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Status, Email, Address, Phone, Open Hours table, Coordinates (Spec A8) */}
        <div className="lg:col-span-5 space-y-5">
          <div className="bg-[var(--bg-panel)] border border-white/10 p-5 space-y-3 text-xs">
            <h2 className="text-xl font-bold text-white vb-heading-rule">
              Trade Desk &amp; Store Pickup
            </h2>

            {salesEmail && (
              <div>
                <span className="text-[var(--text-muted)] block">Sales Email</span>
                <a href={`mailto:${salesEmail}`} className="vb-link font-bold text-sm">
                  {salesEmail}
                </a>
              </div>
            )}

            {artworkEmail && (
              <div>
                <span className="text-[var(--text-muted)] block">Artwork Email</span>
                <a href={`mailto:${artworkEmail}`} className="vb-link font-bold text-sm">
                  {artworkEmail}
                </a>
              </div>
            )}

            {phoneDisplay && (
              <div>
                <span className="text-[var(--text-muted)] block">Telephone</span>
                <a
                  href={`tel:${phoneHref}`}
                  data-loc="contact_page"
                  className="vb-link font-bold text-sm"
                >
                  {phoneDisplay}
                </a>
              </div>
            )}

            {addressDisplay && (
              <div>
                <span className="text-[var(--text-muted)] block">
                  Store Pickup &amp; Print Hub Address
                </span>
                <p className="text-[var(--text-soft)] font-semibold whitespace-pre-line">
                  {addressDisplay}
                </p>
              </div>
            )}

            <div>
              <span className="text-[var(--text-muted)] block">Delivery &amp; Collection</span>
              <p className="text-[var(--text-soft)] leading-relaxed">{profile.serviceArea}</p>
            </div>

            {geoLat && geoLng && (
              <div>
                <span className="text-[var(--text-muted)] block">Co-ordinates</span>
                <p className="text-[var(--text-soft)] font-mono">
                  {geoLat}, {geoLng}
                </p>
              </div>
            )}
          </div>

          <div className="bg-[var(--bg-panel)] border border-white/10 p-5 space-y-3 text-xs">
            <h2 className="text-xl font-bold text-white vb-heading-rule">Open Hours</h2>
            {(resolvedSettings.openingHours || []).length > 0 ? (
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[var(--bg-th)] text-white">
                    <th className="px-3 py-1.5 font-bold">Day</th>
                    <th className="px-3 py-1.5 font-bold text-right">Hours</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {resolvedSettings.openingHours.map((entry) => (
                    <tr key={entry.day} className="bg-[var(--bg-panel)]">
                      <td className="px-3 py-1.5 font-semibold text-white">{entry.day}</td>
                      <td className="px-3 py-1.5 text-right text-[var(--text-soft)]">
                        {entry.closed ? 'Closed' : `${entry.open} – ${entry.close}`}
                      </td>
                    </tr>
                  ))}
                  {resolvedSettings.bankHolidayNote && (
                    <tr className="bg-[var(--bg-panel)]">
                      <td className="px-3 py-1.5 font-semibold text-white">Bank Holidays</td>
                      <td className="px-3 py-1.5 text-right text-[var(--text-soft)]">
                        {resolvedSettings.bankHolidayNote}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            ) : (
              <p className="text-[var(--text-muted)]">
                Fast trade ordering available online and via WhatsApp. Contact us for same-day
                collection hours at 75 Green Street, London E7 8JF.
              </p>
            )}
          </div>
        </div>

        {/* Right Column: Where to Find Us + Driving Directions + Contact Form (Spec A8) */}
        <div className="lg:col-span-7 space-y-5">
          <ContactMapClient
            address={addressDisplay}
            geoLat={geoLat}
            geoLng={geoLng}
            mapEmbedUrl={resolvedSettings.mapEmbedUrl}
          />
          <ContactForm defaultSubject={subject || 'General Enquiry'} />
        </div>
      </div>
    </div>
  );
}
