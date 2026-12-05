import React from 'react';
import type { Metadata } from 'next';
import { getSiteSettingsServer } from '@/lib/db.server';
import { DEFAULT_SITE_SETTINGS, isPlaceholderValue, sanitizePhoneForHref } from '@/lib/siteSettings';
import { ContactFormClient } from '@/components/storefront/ContactFormClient';

export const revalidate = 60;

export const metadata: Metadata = {
  title: 'Contact Us',
};

export default async function ContactPage() {
  const settings = (await getSiteSettingsServer().catch(() => null)) || DEFAULT_SITE_SETTINGS;
  const phoneDisplay = !isPlaceholderValue(settings.phone) ? settings.phone : '';
  const phoneHref = sanitizePhoneForHref(settings.phone);
  const salesEmail = !isPlaceholderValue(settings.emails?.sales) ? settings.emails.sales : '';
  const address = !isPlaceholderValue(settings.address) ? settings.address : '';
  const mapUrl = !isPlaceholderValue(settings.mapEmbedUrl) ? settings.mapEmbedUrl : '';

  return (
    <div className="space-y-8">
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
            <h2 className="text-lg font-bold text-white">Trade Desk Details</h2>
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
                <div className="text-xs text-[#9aa0a6]">Address</div>
                <p className="text-[#eeeeee] whitespace-pre-line">{address}</p>
              </div>
            )}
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
                title="Location Map"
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
