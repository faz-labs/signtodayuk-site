import React from 'react';
import type { Metadata } from 'next';
import { getSiteSettingsServer } from '@/lib/db.server';
import { isPlaceholderValue, sanitizePhoneForHref } from '@/lib/siteSettings';
import { isStoreOpenLondon } from '@/lib/turnaround';
import { ContactForm } from '@/components/storefront/ContactForm';

export const revalidate = 300;

export const metadata: Metadata = {
  title: 'Contact Us',
  description: 'Contact the Sign Today trade desk for quotes, artwork assistance, and delivery enquiries.',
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
  const openStatus = isStoreOpenLondon(
    resolvedSettings.openingHours,
    new Date(),
    resolvedSettings.bankHolidays
  );

  const phoneDisplay = !isPlaceholderValue(resolvedSettings.phone) ? resolvedSettings.phone : '';
  const phoneHref = sanitizePhoneForHref(resolvedSettings.phone);
  const addressDisplay = !isPlaceholderValue(resolvedSettings.address)
    ? resolvedSettings.address
    : '';
  const salesEmail = !isPlaceholderValue(resolvedSettings.emails?.sales)
    ? resolvedSettings.emails.sales
    : '';
  const artworkEmail = !isPlaceholderValue(resolvedSettings.emails?.artwork)
    ? resolvedSettings.emails.artwork
    : '';

  return (
    <div className="space-y-5">
      <div className="bg-[var(--bg-card-2)] border border-white/10 p-5 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-2xl font-extrabold text-white">Contact Us</h1>
          <span
            className={`px-2 py-0.5 text-[11px] font-extrabold rounded-xs ${
              openStatus.isOpen
                ? 'bg-[var(--success)] text-[#1a2200]'
                : 'bg-[var(--danger)] text-white'
            }`}
          >
            {openStatus.statusText} NOW
          </span>
        </div>
        <p className="text-[13px] text-[var(--text-muted)]">
          Get in touch with {resolvedSettings.businessName || 'Sign Today'} for trade pricing, artwork queries, or express turnaround availability.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
        <div className="md:col-span-7">
          <ContactForm defaultSubject={subject || 'General Enquiry'} />
        </div>

        <div className="md:col-span-5 space-y-4">
          <div className="bg-[var(--bg-card-2)] border border-white/10 p-4 space-y-2.5 text-xs">
            <h2 className="text-[16px] font-bold text-white border-b border-white/15 pb-1.5">
              Trade Desk Details
            </h2>
            {phoneDisplay && (
              <div>
                <span className="text-[var(--text-subtle)] block">Telephone</span>
                <a
                  href={`tel:${phoneHref}`}
                  data-loc="contact_page"
                  className="font-bold text-[var(--accent)] text-sm hover:underline"
                >
                  {phoneDisplay}
                </a>
              </div>
            )}
            {salesEmail && (
              <div>
                <span className="text-[var(--text-subtle)] block">Sales Email</span>
                <a href={`mailto:${salesEmail}`} className="font-bold text-white hover:text-[var(--accent)]">
                  {salesEmail}
                </a>
              </div>
            )}
            {artworkEmail && (
              <div>
                <span className="text-[var(--text-subtle)] block">Artwork / Trade Email</span>
                <a href={`mailto:${artworkEmail}`} className="font-bold text-white hover:text-[var(--accent)]">
                  {artworkEmail}
                </a>
              </div>
            )}
            {addressDisplay && (
              <div>
                <span className="text-[var(--text-subtle)] block">Address</span>
                <p className="text-[var(--text-muted)] font-semibold">{addressDisplay}</p>
              </div>
            )}
          </div>

          <div className="bg-[var(--bg-card-2)] border border-white/10 p-4 space-y-2 text-xs">
            <h3 className="text-[14.3px] font-bold text-white border-b border-white/15 pb-1.5">
              Opening Hours (UK Time)
            </h3>
            <ul className="space-y-1">
              {(resolvedSettings.openingHours || []).map((entry) => (
                <li key={entry.day} className="flex justify-between text-[var(--text-muted)]">
                  <span className="font-semibold text-white">{entry.day}</span>
                  <span>{entry.closed ? 'Closed' : `${entry.open} – ${entry.close}`}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="bg-[var(--bg-panel)] border border-white/10 p-6 text-center text-xs text-[var(--text-subtle)]">
            {addressDisplay ? (
              <div className="space-y-2">
                <div className="font-bold text-white">Location Map</div>
                <p>{addressDisplay}</p>
              </div>
            ) : (
              <div>Location map will appear once the business address is configured in Site Settings.</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
