import React from 'react';
import Link from 'next/link';
import { SiteSettings } from '@/lib/types';
import { isPlaceholderValue, sanitizePhoneForHref } from '@/lib/siteSettings';
import { isStoreOpenLondon } from '@/lib/turnaround';

interface FooterProps {
  settings: SiteSettings;
}

export function Footer({ settings }: FooterProps) {
  const showPayments =
    Boolean(settings.showPaymentLogos) || process.env.NEXT_PUBLIC_ENABLE_BASKET === 'true';

  const currentYear = new Date().getFullYear();
  const openStatus = isStoreOpenLondon(settings.openingHours, new Date(), settings.bankHolidays);

  const phoneDisplay = !isPlaceholderValue(settings.phone) ? settings.phone : '';
  const phoneHref = sanitizePhoneForHref(settings.phone);
  const salesEmail = !isPlaceholderValue(settings.emails?.sales) ? settings.emails.sales : '';
  const addressDisplay = !isPlaceholderValue(settings.address) ? settings.address : '';

  return (
    <footer className="bg-[var(--bg-nav)] text-[var(--text-soft)] border-t-[3px] border-[var(--accent)] mt-8">
      <div className="max-w-[1456px] mx-auto px-4 sm:px-8 py-8 space-y-6">
        {/* Row 1: Footer Columns (Blog omitted per owner decision) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {/* Column 1: About Our Service */}
          <div className="space-y-2.5">
            <h3 className="text-sm font-bold text-white border-b-2 border-[var(--line)] pb-1.5">
              About Our Service
            </h3>
            <ul className="space-y-1.5 text-xs">
              {(settings.footerLinks?.aboutService || []).map((item, idx) => (
                <li key={`${item.href}-${idx}`}>
                  <Link
                    href={item.href}
                    className="text-[var(--text-soft)] hover:text-[var(--accent)] transition-colors"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 2: Reseller Resources */}
          <div className="space-y-2.5">
            <h3 className="text-sm font-bold text-white border-b-2 border-[var(--line)] pb-1.5">
              Reseller Resources
            </h3>
            <ul className="space-y-1.5 text-xs">
              {(settings.footerLinks?.resellerResources || []).map((item, idx) => (
                <li key={`${item.href}-${idx}`}>
                  <Link
                    href={item.href}
                    className="text-[var(--text-soft)] hover:text-[var(--accent)] transition-colors"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 3: Contact / Opening Hours OR Secure Payments when live */}
          {showPayments ? (
            <div className="space-y-2.5">
              <h3 className="text-sm font-bold text-white border-b-2 border-[var(--line)] pb-1.5">
                Secure Payments
              </h3>
              <p className="text-xs text-[var(--text-soft)]">
                Online card payments processed securely.
              </p>
              <div className="flex flex-wrap gap-2 text-xs font-bold text-white">
                <span className="px-2 py-1 bg-[var(--bg-panel)] rounded-xs">VISA</span>
                <span className="px-2 py-1 bg-[var(--bg-panel)] rounded-xs">Mastercard</span>
                <span className="px-2 py-1 bg-[var(--bg-panel)] rounded-xs">Powered by Stripe</span>
              </div>
            </div>
          ) : (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between border-b-2 border-[var(--line)] pb-1.5">
                <h3 className="text-sm font-bold text-white">Contact &amp; Opening Hours</h3>
                {(settings.openingHours || []).length > 0 && (
                  <span
                    className={`px-1.5 py-0.5 text-[10px] font-black rounded-xs ${
                      openStatus.isOpen
                        ? 'bg-[var(--success)] text-white'
                        : 'bg-[var(--danger)] text-white'
                    }`}
                  >
                    {openStatus.statusText}
                  </span>
                )}
              </div>
              <div className="space-y-1.5 text-xs text-[var(--text-soft)]">
                {phoneDisplay && (
                  <div>
                    Tel:{' '}
                    <a
                      href={`tel:${phoneHref}`}
                      data-loc="footer"
                      className="text-[var(--accent)] font-bold hover:underline"
                    >
                      {phoneDisplay}
                    </a>
                  </div>
                )}
                {salesEmail && (
                  <div>
                    Email:{' '}
                    <a
                      href={`mailto:${salesEmail}`}
                      className="text-[var(--accent)] hover:underline"
                    >
                      {salesEmail}
                    </a>
                  </div>
                )}
                {addressDisplay && <p className="text-[var(--text-muted)]">{addressDisplay}</p>}
                {(settings.openingHours || []).length > 0 && (
                  <ul className="pt-1 space-y-0.5 text-[11px] text-[var(--text-muted)]">
                    {settings.openingHours.slice(0, 5).map((entry) => (
                      <li key={entry.day} className="flex justify-between gap-2">
                        <span>{entry.day}</span>
                        <span>{entry.closed ? 'Closed' : `${entry.open} – ${entry.close}`}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Row 2: Legal & Company Block (company no, VAT no, policy links moved from dropped sidebar) */}
        <div className="pt-5 border-t border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs text-[var(--text-muted)]">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            {(settings.footerLinks?.legalLinks || []).map((item, idx) => (
              <Link
                key={`${item.href}-${idx}`}
                href={item.href}
                className="text-[var(--text-soft)] hover:text-[var(--accent)] transition-colors"
              >
                {item.label}
              </Link>
            ))}
          </div>

          <div className="sm:text-right space-y-0.5">
            <div className="text-[var(--text-soft)]">
              &copy; {currentYear}{' '}
              {!isPlaceholderValue(settings.legalName)
                ? settings.legalName
                : settings.businessName || 'Sign Today'}
              . All rights reserved.
            </div>
            <div className="flex flex-wrap sm:justify-end gap-x-3 gap-y-0.5">
              {!isPlaceholderValue(settings.companyNo) && (
                <span>Company No: {settings.companyNo}</span>
              )}
              {!isPlaceholderValue(settings.vatNo) && <span>VAT No: {settings.vatNo}</span>}
              {!isPlaceholderValue(settings.address) && <span>{settings.address}</span>}
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
