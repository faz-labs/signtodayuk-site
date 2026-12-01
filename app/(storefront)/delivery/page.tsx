import React from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';
import { getSiteSettingsServer } from '@/lib/db.server';
import { getNextDispatchInfo } from '@/lib/turnaround';

export const revalidate = 300;

export const metadata: Metadata = {
  title: 'Delivery & Turnaround',
  description: 'Overnight dispatch schedule, daily cut-off times, and express turnaround options.',
};

export default async function DeliveryPage() {
  const settings = await getSiteSettingsServer().catch(() => undefined);
  const resolved = settings || (await import('@/lib/siteSettings')).DEFAULT_SITE_SETTINGS;
  const dispatchInfo = getNextDispatchInfo({
    dispatchCutoff: resolved.dispatchCutoff,
    bankHolidays: resolved.bankHolidays,
  });

  return (
    <div className="bg-[var(--bg-card-2)] border border-white/10 p-5 sm:p-6 space-y-4">
      <h1 className="text-2xl font-extrabold text-white border-b border-white/15 pb-2">
        Delivery &amp; Turnaround
      </h1>

      <div className="p-4 bg-[var(--bg-panel)] border-l-4 border-[var(--accent)] space-y-1">
        <div className="text-xs font-bold uppercase text-[var(--accent)]">
          Current Overnight Dispatch Window
        </div>
        <p className="text-[14px] font-bold text-white">{dispatchInfo.headline}</p>
      </div>

      <div className="space-y-2 text-[13px] text-[var(--text-muted)] leading-relaxed">
        <p>
          Orders with approved print-ready artwork placed before our daily cut-off ({resolved.dispatchCutoff || '15:00'}) on working days (Monday to Friday, excluding UK bank holidays) are scheduled for overnight courier dispatch.
        </p>
        <p>
          All product and calculator prices are quoted excluding delivery and VAT (+ Delivery and VAT).
        </p>
      </div>

      <div className="p-4 bg-[var(--bg-panel)] border border-white/10 flex items-center justify-between gap-3">
        <div>
          <div className="text-xs font-bold text-white">Express Turnaround</div>
          <p className="text-xs text-[var(--text-muted)]">
            {resolved.expressMessage || 'Contact our trade desk to check urgent express capacity.'}
          </p>
        </div>
        <span
          className={`px-2.5 py-1 text-[11px] font-extrabold rounded-xs shrink-0 ${
            resolved.expressAvailable
              ? 'bg-[var(--success)] text-[#1a2200]'
              : 'bg-[var(--danger)] text-white'
          }`}
        >
          {resolved.expressAvailable ? 'AVAILABLE' : 'UNAVAILABLE'}
        </span>
      </div>

      <Link
        href="/quote"
        className="inline-block px-4 py-2 bg-[var(--accent)] text-white text-xs font-bold rounded-xs"
      >
        Request Quote &amp; Delivery Estimate
      </Link>
    </div>
  );
}
