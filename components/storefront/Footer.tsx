import React from 'react';
import Link from 'next/link';
import { BlogPost, SiteSettings } from '@/lib/types';
import { isPlaceholderValue, sanitizePhoneForHref } from '@/lib/siteSettings';
import { isStoreOpenLondon } from '@/lib/turnaround';

interface FooterProps {
  settings: SiteSettings;
  latestPost?: BlogPost | null;
}

export function Footer({ settings, latestPost }: FooterProps) {
  const showPayments =
    Boolean(settings.showPaymentLogos) || process.env.NEXT_PUBLIC_ENABLE_BASKET === 'true';
  const showBlog = Boolean(settings.showBlogInFooter);

  const currentYear = new Date().getFullYear();
  const openStatus = isStoreOpenLondon(settings.openingHours, new Date(), settings.bankHolidays);

  const phoneDisplay = !isPlaceholderValue(settings.phone) ? settings.phone : '';
  const phoneHref = sanitizePhoneForHref(settings.phone);
  const salesEmail = !isPlaceholderValue(settings.emails?.sales) ? settings.emails.sales : '';
  const addressDisplay = !isPlaceholderValue(settings.address) ? settings.address : '';
  const footerLogo =
    (settings.logoFooterUrl && !isPlaceholderValue(settings.logoFooterUrl)
      ? settings.logoFooterUrl
      : settings.logoUrl && !isPlaceholderValue(settings.logoUrl)
      ? settings.logoUrl
      : '') || '';

  const policyLinks =
    (settings.policyLinks && settings.policyLinks.length > 0
      ? settings.policyLinks
      : settings.footerLinks?.legalLinks) || [];

  const socialItems = [
    { key: 'facebook', label: 'Facebook', url: settings.socialLinks?.facebook },
    { key: 'x', label: 'X', url: settings.socialLinks?.x },
    { key: 'linkedin', label: 'LinkedIn', url: settings.socialLinks?.linkedin },
    { key: 'instagram', label: 'Instagram', url: settings.socialLinks?.instagram },
    ...(showBlog ? [{ key: 'rss', label: 'RSS', url: '/blog' }] : []),
  ].filter((s) => s.url && !isPlaceholderValue(s.url));

  const colCountClass = showBlog
    ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4'
    : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3';

  return (
    <footer className="bg-[var(--c-secondary)] text-[#cccccc] border-t border-[var(--line)] mt-12">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-10 space-y-8">
        {/* Top Row: Logo + Social Icons (Part A2) */}
        <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-[var(--line)]">
          <Link href="/" className="flex items-center gap-3">
            {footerLogo ? (
              <img
                src={footerLogo}
                alt={settings.businessName || 'Sign Today'}
                className="h-10 w-auto object-contain"
              />
            ) : (
              <span className="text-lg font-bold text-white tracking-tight">
                {settings.businessName || 'SIGN TODAY'}
              </span>
            )}
          </Link>

          {socialItems.length > 0 && (
            <div className="flex items-center gap-2">
              {socialItems.map((s) => (
                <a
                  key={s.key}
                  href={s.url}
                  target={s.url?.startsWith('http') ? '_blank' : undefined}
                  rel={s.url?.startsWith('http') ? 'noopener noreferrer' : undefined}
                  className="px-2.5 py-1.5 rounded-[4px] bg-[var(--c-secondary-dark)] border border-white/10 text-xs font-semibold text-white hover:border-[var(--c-primary)] hover:text-[var(--c-primary)] transition-colors"
                >
                  {s.label}
                </a>
              ))}
            </div>
          )}
        </div>

        {/* Columns Row (3 or 4 columns depending on Blog toggle) */}
        <div className={`grid ${colCountClass} gap-8`}>
          {/* Column 1 (optional): From Our Blog */}
          {showBlog && (
            <div className="space-y-3">
              <h3 className="text-sm font-bold text-white border-b border-[var(--line)] pb-2">
                From Our Blog
              </h3>
              {latestPost ? (
                <div className="space-y-1.5">
                  <Link
                    href={`/blog/${encodeURIComponent(latestPost.slug || latestPost.id || '')}`}
                    className="block text-[13px] font-bold text-[var(--c-primary)] hover:underline"
                  >
                    {latestPost.title}
                  </Link>
                  {latestPost.excerpt && (
                    <p className="text-xs text-[#cccccc] line-clamp-3 leading-relaxed">
                      {latestPost.excerpt}
                    </p>
                  )}
                </div>
              ) : (
                <p className="text-xs text-[#9aa0a6]">
                  Visit our{' '}
                  <Link href="/blog" className="text-[var(--c-primary)] hover:underline">
                    latest updates
                  </Link>
                  .
                </p>
              )}
            </div>
          )}

          {/* Column 2: About Our Service */}
          <div className="space-y-3">
            <h3 className="text-sm font-bold text-white border-b border-[var(--line)] pb-2">
              About Our Service
            </h3>
            <ul className="space-y-2 text-[13px]">
              {(settings.footerLinks?.aboutService || []).map((item, idx) => (
                <li key={`${item.href}-${idx}`}>
                  <Link
                    href={item.href}
                    className="text-[#cccccc] hover:text-[var(--c-primary)] transition-colors"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 3: Reseller Resources */}
          <div className="space-y-3">
            <h3 className="text-sm font-bold text-white border-b border-[var(--line)] pb-2">
              Reseller Resources
            </h3>
            <ul className="space-y-2 text-[13px]">
              {(settings.footerLinks?.resellerResources || []).map((item, idx) => (
                <li key={`${item.href}-${idx}`}>
                  <Link
                    href={item.href}
                    className="text-[#cccccc] hover:text-[var(--c-primary)] transition-colors"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 4: Secure Payments (when live) OR Contact & Opening Hours */}
          {showPayments ? (
            <div className="space-y-3">
              <h3 className="text-sm font-bold text-white border-b border-[var(--line)] pb-2">
                Secure Payments
              </h3>
              <p className="text-xs text-[#cccccc]">
                Online card payments processed securely.
              </p>
              <div className="flex flex-wrap gap-2 text-xs font-bold text-white">
                <span className="px-2.5 py-1 bg-[var(--c-secondary-dark)] rounded-[4px] border border-white/10">
                  Stripe
                </span>
                <span className="px-2.5 py-1 bg-[var(--c-secondary-dark)] rounded-[4px] border border-white/10">
                  VISA
                </span>
                <span className="px-2.5 py-1 bg-[var(--c-secondary-dark)] rounded-[4px] border border-white/10">
                  Mastercard
                </span>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between border-b border-[var(--line)] pb-2">
                <h3 className="text-sm font-bold text-white">Contact &amp; Opening Hours</h3>
                {(settings.openingHours || []).length > 0 && (
                  <span
                    className={`px-2 py-0.5 text-[10px] font-bold rounded-[4px] ${
                      openStatus.isOpen
                        ? 'bg-[var(--success)] text-white'
                        : 'bg-[var(--danger)] text-white'
                    }`}
                  >
                    {openStatus.statusText}
                  </span>
                )}
              </div>
              <div className="space-y-1.5 text-[13px] text-[#cccccc]">
                {phoneDisplay && (
                  <div>
                    Tel:{' '}
                    <a
                      href={`tel:${phoneHref}`}
                      data-loc="footer"
                      className="text-[var(--c-primary)] font-bold hover:underline"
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
                      className="text-[var(--c-primary)] hover:underline"
                    >
                      {salesEmail}
                    </a>
                  </div>
                )}
                {addressDisplay && <p className="text-xs text-[#b8bdc4]">{addressDisplay}</p>}
                {(settings.openingHours || []).length > 0 && (
                  <ul className="pt-1 space-y-0.5 text-xs text-[#b8bdc4]">
                    {settings.openingHours.slice(0, 7).map((entry) => (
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

        {/* Bottom Legal Line + Policy Links + Copyright */}
        <div className="pt-6 border-t border-[var(--line)] space-y-2.5 text-xs text-[#9aa0a6]">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="space-y-1">
              {!isPlaceholderValue(settings.legalName) && (
                <div>
                  {settings.businessName || 'Sign Today'} is a trading name of {settings.legalName}.
                </div>
              )}
              <div className="flex flex-wrap gap-x-4 gap-y-0.5">
                {!isPlaceholderValue(settings.companyNo) && (
                  <span>Company Reg: {settings.companyNo}</span>
                )}
                {!isPlaceholderValue(settings.vatNo) && <span>VAT No: {settings.vatNo}</span>}
              </div>
            </div>

            {policyLinks.length > 0 && (
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                {policyLinks.map((item, idx) => (
                  <Link
                    key={`${item.href}-${idx}`}
                    href={item.href}
                    className="text-[#cccccc] hover:text-[var(--c-primary)] transition-colors"
                  >
                    {item.label}
                  </Link>
                ))}
              </div>
            )}
          </div>

          <div className="text-[11px] text-[#9aa0a6]">
            &copy; {currentYear}{' '}
            {!isPlaceholderValue(settings.legalName)
              ? settings.legalName
              : settings.businessName || 'Sign Today'}
            . All rights reserved.
          </div>
        </div>
      </div>
    </footer>
  );
}
