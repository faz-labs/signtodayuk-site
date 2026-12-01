import React from 'react';
import type { Metadata } from 'next';
import { getPageBySlugServer, getSiteSettingsServer } from '@/lib/db.server';
import { getNextDispatchInfo } from '@/lib/turnaround';
import { CmsPageBlocks } from '@/components/storefront/CmsPageBlocks';

export const revalidate = 300;

export const metadata: Metadata = {
  title: 'Delivery & Turnaround',
};

export default async function DeliveryPage() {
  const [cmsPage, settings] = await Promise.all([
    getPageBySlugServer('delivery').catch(() => null),
    getSiteSettingsServer().catch(() => undefined),
  ]);

  if (cmsPage && (cmsPage.blocks?.length || 0) > 0) {
    return <CmsPageBlocks page={cmsPage} />;
  }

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
    <div className="bg-[var(--bg-panel)] border border-white/10 p-6 space-y-4">
      <h1 className="text-2xl font-bold text-white vb-heading-rule">
        Delivery &amp; Turnaround
      </h1>

      {dispatchInfo && (
        <div className="p-4 bg-[var(--bg-page)] border-l-4 border-[var(--accent)] space-y-1">
          <div className="text-xs font-bold uppercase text-[var(--accent)]">
            Current Dispatch Window
          </div>
          <p className="text-sm font-bold text-white">{dispatchInfo.headline}</p>
        </div>
      )}

      {html ? (
        <div className="vb-rich-text text-sm leading-relaxed" dangerouslySetInnerHTML={{ __html: html }} />
      ) : (
        <p className="text-xs text-[var(--text-muted)]">
          Delivery details have not been added yet. Configure them in CMS &rarr; Pages or Site Settings.
        </p>
      )}
    </div>
  );
}
