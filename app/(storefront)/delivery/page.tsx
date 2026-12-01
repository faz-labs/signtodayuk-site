import React from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';
import { getSiteSettingsServer } from '@/lib/db.server';
import { getNextDispatchInfo } from '@/lib/turnaround';

export const revalidate = 300;

export const metadata: Metadata = {
  title: 'Delivery & Turnaround',
};

export default async function DeliveryPage() {
  const settings = await getSiteSettingsServer().catch(() => undefined);
  const resolved = settings || (await import('@/lib/siteSettings')).DEFAULT_SITE_SETTINGS;
  const hasCutoff = Boolean(resolved.dispatchCutoff?.trim());
  const dispatchInfo = hasCutoff
    ? getNextDispatchInfo({
        dispatchCutoff: resolved.dispatchCutoff,
        bankHolidays: resolved.bankHolidays,
      })
    : null;
  const html = resolved.pageContents?.delivery?.trim();

  return (
    <div className="bg-[var(--bg-card-2)] border border-white/10 p-5 sm:p-6 space-y-4">
      <h1 className="text-2xl sm:text-3xl font-black text-white border-b border-white/15 pb-2">
        Delivery &amp; Turnaround
      </h1>

      {dispatchInfo && (
        <div className="p-4 bg-[var(--bg-panel)] border-l-4 border-[var(--accent)] space-y-1">
          <div className="text-xs font-bold uppercase text-[var(--accent)]">
            Current Dispatch Window
          </div>
          <p className="text-sm font-bold text-white">{dispatchInfo.headline}</p>
        </div>
      )}

      {html ? (
        <div className="vb-rich-text text-sm leading-relaxed" dangerouslySetInnerHTML={{ __html: html }} />
      ) : (
        <p className="text-xs text-[var(--text-subtle)]">
          Delivery details have not been added yet. Configure them in CMS → Site Settings.
        </p>
      )}

      <div className="p-4 bg-[var(--bg-panel)] border border-white/10 flex items-center justify-between gap-3">
        <div>
          <div className="text-xs font-bold text-white">Express Turnaround</div>
          {resolved.expressMessage && (
            <p className="text-xs text-[var(--text-muted)]">{resolved.expressMessage}</p>
          )}
        </div>
        <span
          className={`px-2.5 py-1 text-[11px] font-black rounded-xs shrink-0 ${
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
        Request Quote
      </Link>
    </div>
  );
}
