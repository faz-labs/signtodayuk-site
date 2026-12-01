import React from 'react';
import Link from 'next/link';
import { ArtworkGuide, SiteSettings } from '@/lib/types';
import { isPlaceholderValue } from '@/lib/siteSettings';

interface FooterProps {
  settings: SiteSettings;
  latestPost?: ArtworkGuide | null;
}

export function Footer({ settings, latestPost }: FooterProps) {
  const showBlog = Boolean(settings.showBlogInFooter);
  const showPayments =
    Boolean(settings.showPaymentLogos) || process.env.NEXT_PUBLIC_ENABLE_BASKET === 'true';

  const currentYear = new Date().getFullYear();

  return (
    <footer className="bg-[var(--bg-panel)] text-[var(--text-muted)] border-t-[3px] border-[var(--accent)] mt-8">
      <div className="max-w-[1260px] mx-auto px-3 sm:px-4 py-8 space-y-6">
        {/* Row 1: Up to 4 Columns */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {/* Column 1: From Our Blog (optional in v1) */}
          {showBlog && (
            <div className="space-y-2.5">
              <h3 className="text-[14px] font-bold text-white border-b border-white/15 pb-1.5">
                From Our Blog
              </h3>
              {latestPost ? (
                <div className="space-y-2">
                  {latestPost.imageUrl && (
                    <img
                      src={latestPost.imageUrl}
                      alt={latestPost.title}
                      className="w-full h-24 object-cover rounded-xs"
                    />
                  )}
                  <Link
                    href={`/artwork-guides/${encodeURIComponent(latestPost.slug)}`}
                    className="block font-bold text-white hover:text-[var(--accent)] text-xs"
                  >
                    {latestPost.title}
                  </Link>
                  <p className="text-[11px] text-[var(--text-subtle)] line-clamp-2">
                    {latestPost.shortDescription}
                  </p>
                  <Link
                    href="/artwork-guides"
                    className="inline-block text-[11px] font-bold text-[var(--accent)] hover:underline"
                  >
                    More from our blog &raquo;
                  </Link>
                </div>
              ) : (
                <Link
                  href="/artwork-guides"
                  className="inline-block text-[12px] text-[var(--accent)] hover:underline"
                >
                  Visit our blog &amp; guides &raquo;
                </Link>
              )}
            </div>
          )}

          {/* Column 2: About Our Service */}
          <div className="space-y-2">
            <h3 className="text-[14px] font-bold text-white border-b border-white/15 pb-1.5">
              About Our Service
            </h3>
            <ul className="space-y-1.5 text-[12px]">
              {(settings.footerLinks?.aboutService || []).map((item, idx) => (
                <li key={`${item.href}-${idx}`}>
                  <Link
                    href={item.href}
                    className="text-[var(--text-muted)] hover:text-[var(--accent)] transition-colors"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 3: Reseller Resources */}
          <div className="space-y-2">
            <h3 className="text-[14px] font-bold text-white border-b border-white/15 pb-1.5">
              Reseller Resources
            </h3>
            <ul className="space-y-1.5 text-[12px]">
              {(settings.footerLinks?.resellerResources || []).map((item, idx) => (
                <li key={`${item.href}-${idx}`}>
                  <Link
                    href={item.href}
                    className="text-[var(--text-muted)] hover:text-[var(--accent)] transition-colors"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 4: Secure Payments (only shown if payments enabled) */}
          {showPayments && (
            <div className="space-y-2">
              <h3 className="text-[14px] font-bold text-white border-b border-white/15 pb-1.5">
                Secure Payments
              </h3>
              <p className="text-[11px] text-[var(--text-subtle)]">
                Online card payments processed securely.
              </p>
              <div className="flex flex-wrap gap-2 text-[11px] font-bold text-white">
                <span className="px-2 py-1 bg-[var(--bg-card-2)] rounded-xs">VISA</span>
                <span className="px-2 py-1 bg-[var(--bg-card-2)] rounded-xs">Mastercard</span>
                <span className="px-2 py-1 bg-[var(--bg-card-2)] rounded-xs">Powered by Stripe</span>
              </div>
            </div>
          )}
        </div>

        {/* Row 2: Legal & Company Block */}
        <div className="pt-5 border-t border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-[11px] text-[var(--text-subtle)]">
          <div className="flex flex-wrap items-center gap-3">
            {(settings.footerLinks?.legalLinks || []).map((item, idx) => (
              <Link
                key={`${item.href}-${idx}`}
                href={item.href}
                className="hover:text-[var(--accent)] transition-colors"
              >
                {item.label}
              </Link>
            ))}
          </div>

          <div className="sm:text-right space-y-0.5">
            <div>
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
