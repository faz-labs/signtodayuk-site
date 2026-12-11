import React from 'react';
import Link from 'next/link';
import { BlogPost, SiteSettings } from '@/lib/types';
import { toCdnUrl } from '@/lib/cdn';
import { isPlaceholderValue, sanitizePhoneForHref } from '@/lib/siteSettings';
import { resolveBusinessProfile } from '@/lib/geo-aeo-schemas';
import { isStoreOpenLondon } from '@/lib/turnaround';

interface FooterProps {
  settings: SiteSettings;
  latestPost?: BlogPost | null;
}

function SocialSvg({ network }: { network: string }) {
  switch (network) {
    case 'facebook':
      return (
        <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden="true">
          <path d="M14 13.5h2.5l1-4H14v-2c0-1.03 0-2 2-2h1.5V2.14c-.326-.043-1.557-.14-2.857-.14C11.928 2 10 3.657 10 6.7v2.8H7v4h3V22h4v-8.5z" />
        </svg>
      );
    case 'x':
      return (
        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 fill-current" aria-hidden="true">
          <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
        </svg>
      );
    case 'linkedin':
      return (
        <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden="true">
          <path d="M6.94 5a2 2 0 1 1-4-.002 2 2 0 0 1 4 .002zM7 8.48H3V21h4V8.48zm6.32 0H9.34V21h3.94v-6.57c0-3.66 4.77-4 4.77 0V21H22v-7.93c0-6.17-7.06-5.94-8.72-2.91l.04-1.68z" />
        </svg>
      );
    case 'instagram':
      return (
        <svg viewBox="0 0 24 24" className="h-4 w-4 fill-none stroke-current stroke-[2]" aria-hidden="true">
          <rect x="3" y="3" width="18" height="18" rx="5" />
          <circle cx="12" cy="12" r="4" />
          <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 24 24" className="h-4 w-4 fill-none stroke-current stroke-[2.2]" aria-hidden="true">
          <path d="M4 11a9 9 0 0 1 9 9" />
          <path d="M4 4a16 16 0 0 1 16 16" />
          <circle cx="5" cy="19" r="1.2" fill="currentColor" stroke="none" />
        </svg>
      );
  }
}

export function Footer({ settings, latestPost }: FooterProps) {
  const showPayments =
    Boolean(settings.showPaymentLogos) || process.env.NEXT_PUBLIC_ENABLE_BASKET === 'true';
  const showBlog = Boolean(settings.showBlogInFooter && latestPost);

  const currentYear = new Date().getFullYear();
  const openStatus = isStoreOpenLondon(settings.openingHours, new Date(), settings.bankHolidays);

  const profile = resolveBusinessProfile(settings);
  const phoneDisplay = !isPlaceholderValue(settings.phone) ? settings.phone : '';
  const phoneHref = sanitizePhoneForHref(settings.phone);
  const salesEmail = !isPlaceholderValue(settings.emails?.sales) ? settings.emails.sales : '';
  const addressDisplay = profile.addressDisplay;
  const footerLogo = toCdnUrl(
    (settings.logoIconUrl && !isPlaceholderValue(settings.logoIconUrl)
      ? settings.logoIconUrl
      : settings.logoFooterUrl && !isPlaceholderValue(settings.logoFooterUrl)
      ? settings.logoFooterUrl
      : settings.logoUrl && !isPlaceholderValue(settings.logoUrl)
      ? settings.logoUrl
      : '') || ''
  );

  const aboutLinks = (settings.footerLinks?.aboutService || []).filter(
    (l) => l && l.label?.trim() && l.href?.trim()
  );
  const resellerLinks = (settings.footerLinks?.resellerResources || []).filter(
    (l) => l && l.label?.trim() && l.href?.trim()
  );
  const resellerIntro = (settings.footerResellerIntro || '').trim();
  const policyLinks = (
    settings.policyLinks && settings.policyLinks.length > 0
      ? settings.policyLinks
      : settings.footerLinks?.legalLinks || []
  ).filter((l) => l && l.label?.trim() && l.href?.trim());

  const paymentLogos = (settings.paymentLogos || []).filter((p) => p && p.imageUrl);
  const paymentsText = (settings.paymentsText || '').trim();
  const hasPaymentsContent = Boolean(
    paymentsText ||
      paymentLogos.length > 0 ||
      settings.paymentsTermsUrl ||
      settings.paymentsPrivacyUrl
  );
  const hasContactContent = Boolean(
    phoneDisplay ||
      salesEmail ||
      addressDisplay ||
      (settings.openingHours || []).length > 0
  );

  const hasAboutCol = aboutLinks.length > 0;
  const hasResellerCol = Boolean(resellerIntro || resellerLinks.length > 0);
  const hasFourthCol = showPayments ? hasPaymentsContent : hasContactContent;

  const visibleColCount =
    (showBlog ? 1 : 0) +
    (hasAboutCol ? 1 : 0) +
    (hasResellerCol ? 1 : 0) +
    (hasFourthCol ? 1 : 0);

  const gridClass = (() => {
    if (showBlog && visibleColCount === 4) {
      return 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-[1.6fr_1fr_1fr_1fr]';
    }
    if (showBlog && visibleColCount === 3) {
      return 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr]';
    }
    if (visibleColCount === 3) {
      return 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3';
    }
    if (visibleColCount === 2) {
      return 'grid-cols-1 sm:grid-cols-2';
    }
    return 'grid-cols-1';
  })();

  const socialItems = [
    { key: 'facebook', label: 'Facebook', url: settings.socialLinks?.facebook },
    { key: 'x', label: 'X', url: settings.socialLinks?.x },
    { key: 'linkedin', label: 'LinkedIn', url: settings.socialLinks?.linkedin },
    { key: 'instagram', label: 'Instagram', url: settings.socialLinks?.instagram },
    ...(settings.showBlogInFooter ? [{ key: 'rss', label: 'Blog RSS', url: '/blog' }] : []),
  ].filter((s) => s.url && !isPlaceholderValue(s.url));

  // Split latest blog excerpt into up to 3 paragraphs for VB layout
  const blogParagraphs = latestPost?.excerpt
    ? latestPost.excerpt
        .split(/\n{2,}|\r\n\r\n/)
        .map((p) => p.trim())
        .filter(Boolean)
        .slice(0, 3)
    : [];

  const legalName = !isPlaceholderValue(settings.legalName) ? settings.legalName : '';
  const companyNo = !isPlaceholderValue(settings.companyNo) ? settings.companyNo : '';
  const vatNo = !isPlaceholderValue(settings.vatNo) ? settings.vatNo : '';

  return (
    <footer className="bg-[var(--c-secondary)] text-[#cccccc] border-t border-[var(--line)] mt-12">
      <div className="max-w-[1520px] mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
        {/* Top Row: Logo Left + 32px Round Social Icon Buttons Right (B5) */}
        <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-[var(--line)]">
          <Link href="/" className="flex items-center gap-3">
            {footerLogo ? (
              <img
                src={footerLogo}
                alt={settings.businessName || 'Sign Today'}
                loading="lazy"
                decoding="async"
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
                  aria-label={s.label}
                  title={s.label}
                  target={s.url?.startsWith('http') ? '_blank' : undefined}
                  rel={s.url?.startsWith('http') ? 'noopener noreferrer' : undefined}
                  className="h-8 w-8 rounded-full bg-[var(--c-secondary-dark)] border border-white/10 inline-flex items-center justify-center text-white hover:bg-[var(--c-primary)] hover:border-[var(--c-primary)] hover:text-[#13171b] transition-colors"
                >
                  <SocialSvg network={s.key} />
                </a>
              ))}
            </div>
          )}
        </div>

        {/* Columns Row (only non-empty columns rendered; never empty headings) */}
        {visibleColCount > 0 && (
          <div className={`grid ${gridClass} gap-8`}>
            {/* Column 1: From Our Blog (~40% wider when 4 columns) */}
            {showBlog && latestPost && (
              <div className="space-y-3">
                <h3 className="text-[20px] font-bold text-white leading-tight">
                  From Our Blog
                </h3>
                <div className="space-y-2.5 text-[12px] leading-relaxed text-[#cccccc]">
                  <Link
                    href={`/blog/${encodeURIComponent(latestPost.slug || latestPost.id || '')}`}
                    className="block text-[14px] font-bold text-[var(--c-primary)] hover:underline"
                  >
                    {latestPost.title}
                  </Link>
                  {blogParagraphs.length > 0 ? (
                    blogParagraphs.map((para, pIdx) => (
                      <p key={pIdx}>
                        {para}
                        {pIdx === blogParagraphs.length - 1 && (
                          <>
                            {' '}
                            <Link
                              href={`/blog/${encodeURIComponent(latestPost.slug || latestPost.id || '')}`}
                              className="text-[var(--c-primary)] underline hover:text-white"
                            >
                              Continue reading
                            </Link>
                          </>
                        )}
                      </p>
                    ))
                  ) : (
                    <p>
                      <Link
                        href={`/blog/${encodeURIComponent(latestPost.slug || latestPost.id || '')}`}
                        className="text-[var(--c-primary)] underline hover:text-white"
                      >
                        Continue reading
                      </Link>
                    </p>
                  )}
                  <div className="pt-1">
                    <Link
                      href="/blog"
                      className="text-[12px] text-[var(--c-primary)] underline hover:text-white font-semibold"
                    >
                      More from our blog
                    </Link>
                  </div>
                </div>
              </div>
            )}

            {/* Column 2: About Our Service */}
            {hasAboutCol && (
              <div className="space-y-3">
                <h3 className="text-[20px] font-bold text-white leading-tight">
                  About Our Service
                </h3>
                <ul className="space-y-2 text-[12px]">
                  {aboutLinks.map((item, idx) => (
                    <li key={`${item.href}-${idx}`}>
                      <Link
                        href={item.href}
                        className="text-[var(--c-primary)] underline hover:text-white transition-colors"
                      >
                        {item.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Column 3: Reseller Resources */}
            {hasResellerCol && (
              <div className="space-y-3">
                <h3 className="text-[20px] font-bold text-white leading-tight">
                  Reseller Resources
                </h3>
                {resellerIntro && (
                  <p className="text-[12px] text-[#cccccc] leading-relaxed">{resellerIntro}</p>
                )}
                {resellerLinks.length > 0 && (
                  <ul className="space-y-2 text-[12px]">
                    {resellerLinks.map((item, idx) => (
                      <li key={`${item.href}-${idx}`}>
                        <Link
                          href={item.href}
                          className="text-[var(--c-primary)] underline hover:text-white transition-colors"
                        >
                          {item.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            {/* Column 4: Secure Payments OR Contact & Opening Hours */}
            {hasFourthCol &&
              (showPayments ? (
                <div className="space-y-3">
                  <h3 className="text-[20px] font-bold text-white leading-tight">
                    Secure Payments
                  </h3>
                  {paymentsText && (
                    <p className="text-[12px] text-[#cccccc] leading-relaxed">{paymentsText}</p>
                  )}
                  {(settings.paymentsTermsUrl || settings.paymentsPrivacyUrl) && (
                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-[12px]">
                      {settings.paymentsTermsUrl && (
                        <a
                          href={settings.paymentsTermsUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[var(--c-primary)] underline hover:text-white"
                        >
                          Stripe Terms
                        </a>
                      )}
                      {settings.paymentsPrivacyUrl && (
                        <a
                          href={settings.paymentsPrivacyUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[var(--c-primary)] underline hover:text-white"
                        >
                          Stripe Privacy
                        </a>
                      )}
                    </div>
                  )}
                  {paymentLogos.length > 0 && (
                    <div className="flex flex-wrap items-center gap-3 pt-1">
                      {paymentLogos.map((logo, idx) => (
                        <img
                          key={idx}
                          src={toCdnUrl(logo.imageUrl)}
                          alt={logo.alt || 'Payment method'}
                          loading="lazy"
                          decoding="async"
                          className="h-7 w-auto object-contain"
                        />
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-[20px] font-bold text-white leading-tight">
                      Contact &amp; Hours
                    </h3>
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
                  <div className="space-y-1.5 text-[12px] text-[#cccccc]">
                    {phoneDisplay && (
                      <div>
                        Tel:{' '}
                        <a
                          href={`tel:${phoneHref}`}
                          data-loc="footer"
                          className="text-[var(--c-primary)] underline font-semibold hover:text-white"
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
                          className="text-[var(--c-primary)] underline hover:text-white"
                        >
                          {salesEmail}
                        </a>
                      </div>
                    )}
                    {addressDisplay && <p className="text-[#b8bdc4]">{addressDisplay}</p>}
                    {(settings.openingHours || []).length > 0 && (
                      <ul className="pt-1 space-y-0.5 text-[#b8bdc4]">
                        {settings.openingHours.slice(0, 7).map((entry) => (
                          <li key={entry.day} className="flex justify-between gap-2">
                            <span>{entry.day}</span>
                            <span>
                              {entry.closed ? 'Closed' : `${entry.open} – ${entry.close}`}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              ))}
          </div>
        )}

        {/* Bottom Legal Row + Local London NAP & Copyright */}
        <div className="pt-6 border-t border-[var(--line)] space-y-3 text-[12px] text-[#9aa0a6]">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-white/5 text-[#cccccc]">
            <div>
              <strong className="text-white">{profile.businessName}</strong> —{' '}
              <span>{profile.addressDisplay}</span>
            </div>
            <div className="text-[#b8bdc4]">
              In-Store Pickup ({profile.postalCode}) &middot; Fast Delivery Across All of London &amp; UK
            </div>
          </div>

          {(legalName || companyNo || vatNo || policyLinks.length > 0) && (
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="space-y-0.5">
                {legalName && (
                  <div>
                    {settings.businessName || 'Sign Today'} is a trading name of {legalName}.
                  </div>
                )}
                {(companyNo || vatNo) && (
                  <div className="flex flex-wrap gap-x-3 gap-y-0.5">
                    {companyNo && <span>Company No: {companyNo}.</span>}
                    {vatNo && <span>VAT No: {vatNo}.</span>}
                  </div>
                )}
              </div>

              {policyLinks.length > 0 && (
                <div className="flex flex-wrap gap-x-4 gap-y-1">
                  {policyLinks.map((lnk, idx) => (
                    <Link
                      key={`${lnk.href}-${idx}`}
                      href={lnk.href}
                      className="text-[12px] text-[var(--c-primary)] underline hover:text-white transition-colors"
                    >
                      {lnk.label}
                    </Link>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="text-[11px] text-[#888f96]">
            &copy; {currentYear} {legalName || settings.businessName || 'Sign Today'}. All rights reserved.
          </div>
        </div>
      </div>
    </footer>
  );
}
