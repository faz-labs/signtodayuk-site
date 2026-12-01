import React from 'react';
import type { Metadata } from 'next';
import { getPageBySlugServer, getSiteSettingsServer } from '@/lib/db.server';
import { isPlaceholderValue } from '@/lib/siteSettings';
import { CmsPageBlocks } from '@/components/storefront/CmsPageBlocks';

export const revalidate = 300;

export const metadata: Metadata = {
  title: 'Company Information',
};

export default async function CompanyInfoPage() {
  const [cmsPage, settings] = await Promise.all([
    getPageBySlugServer('company-info').catch(() => null),
    getSiteSettingsServer().catch(() => undefined),
  ]);

  if (cmsPage && (cmsPage.blocks?.length || 0) > 0) {
    return <CmsPageBlocks page={cmsPage} />;
  }

  const businessName = settings?.businessName || 'Sign Today';
  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold text-white vb-heading-rule">Company Information</h1>
      <div className="bg-[var(--bg-panel)] border border-white/10 p-6 space-y-2.5 text-sm text-[var(--text-soft)]">
        <div>
          <strong className="text-white">Trading Name:</strong> {businessName}
        </div>
        {!isPlaceholderValue(settings?.legalName) && (
          <div>
            <strong className="text-white">Legal Name:</strong> {settings!.legalName}
          </div>
        )}
        {!isPlaceholderValue(settings?.companyNo) && (
          <div>
            <strong className="text-white">Company Number:</strong> {settings!.companyNo}
          </div>
        )}
        {!isPlaceholderValue(settings?.vatNo) && (
          <div>
            <strong className="text-white">VAT Number:</strong> {settings!.vatNo}
          </div>
        )}
        {!isPlaceholderValue(settings?.address) && (
          <div>
            <strong className="text-white">Registered Address:</strong> {settings!.address}
          </div>
        )}
      </div>
    </div>
  );
}
