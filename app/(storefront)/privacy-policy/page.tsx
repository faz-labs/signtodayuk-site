import React from 'react';
import type { Metadata } from 'next';
import { getSiteSettingsServer } from '@/lib/db.server';
import { isPlaceholderValue } from '@/lib/siteSettings';

export const revalidate = 300;

export const metadata: Metadata = {
  title: 'Privacy Policy',
  description: 'Privacy Policy and UK GDPR notice for Sign Today.',
};

export default async function PrivacyPolicyPage() {
  const settings = await getSiteSettingsServer().catch(() => undefined);
  const businessName = settings?.businessName || 'Sign Today';
  const contactEmail = !isPlaceholderValue(settings?.emails?.info)
    ? settings!.emails.info
    : !isPlaceholderValue(settings?.emails?.sales)
    ? settings!.emails.sales
    : '';

  return (
    <div className="bg-[var(--bg-card-2)] border border-white/10 p-5 sm:p-6 space-y-4">
      <h1 className="text-2xl font-extrabold text-white border-b border-white/15 pb-2">
        Privacy Policy
      </h1>
      <div className="space-y-3 text-[13px] text-[var(--text-muted)] leading-relaxed">
        <p>
          {businessName} respects your privacy and handles personal data in accordance with the UK General Data Protection Regulation (UK GDPR) and the Data Protection Act 2018.
        </p>
        <h2 className="text-[16px] font-bold text-white">1. Data We Collect</h2>
        <p>
          When you request a quote, submit a callback request, contact our trade desk, or upload artwork files, we collect your name, business details, email address, phone number, and project specifications solely to fulfil your enquiry or order.
        </p>
        <h2 className="text-[16px] font-bold text-white">2. Artwork &amp; File Storage</h2>
        <p>
          Submitted artwork files and transfer links are stored securely and used exclusively for preflight inspection and print production.
        </p>
        <h2 className="text-[16px] font-bold text-white">3. Your Rights</h2>
        <p>
          You may request access to, correction of, or deletion of your personal data at any time
          {contactEmail ? ` by contacting ${contactEmail}.` : ' via our Contact Us page.'}
        </p>
      </div>
    </div>
  );
}
