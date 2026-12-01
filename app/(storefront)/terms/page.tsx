import React from 'react';
import type { Metadata } from 'next';
import { getSiteSettingsServer } from '@/lib/db.server';

export const revalidate = 300;

export const metadata: Metadata = {
  title: 'Terms & Conditions',
  description: 'Terms and conditions of trade supply for Sign Today.',
};

export default async function TermsPage() {
  const settings = await getSiteSettingsServer().catch(() => undefined);
  const businessName = settings?.businessName || 'Sign Today';

  return (
    <div className="bg-[var(--bg-card-2)] border border-white/10 p-5 sm:p-6 space-y-4">
      <h1 className="text-2xl font-extrabold text-white border-b border-white/15 pb-2">
        Terms &amp; Conditions
      </h1>
      <div className="space-y-3 text-[13px] text-[var(--text-muted)] leading-relaxed">
        <p>
          All quotes, orders, and print services supplied by {businessName} are subject to UK commercial trading terms.
        </p>
        <h2 className="text-[16px] font-bold text-white">1. Pricing &amp; VAT</h2>
        <p>
          Prices displayed across the website and Price Calculator are in GBP (£) and exclude delivery and VAT unless explicitly stated otherwise.
        </p>
        <h2 className="text-[16px] font-bold text-white">2. Artwork Responsibility</h2>
        <p>
          Customers are responsible for supplying print-ready artwork in CMYK with appropriate bleed and safe margins. Turnaround schedules begin once artwork is approved and payment or trade account terms are confirmed.
        </p>
        <h2 className="text-[16px] font-bold text-white">3. Delivery &amp; Turnaround</h2>
        <p>
          Estimated dispatch dates assume orders and approved artwork are received before the daily cut-off time on working days (excluding weekends and UK bank holidays).
        </p>
      </div>
    </div>
  );
}
