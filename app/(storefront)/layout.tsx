import React from 'react';
import { getArtworkGuides, getCategories, getProducts } from '@/lib/db';
import { getSiteSettingsServer } from '@/lib/db.server';
import { CallMeProvider } from '@/components/storefront/CallMeContext';
import { StorefrontProvider } from '@/components/storefront/StorefrontContext';
import { HeaderShell } from '@/components/storefront/HeaderShell';
import { RightSidebar } from '@/components/storefront/RightSidebar';
import { Footer } from '@/components/storefront/Footer';
import { CallMeModal } from '@/components/storefront/CallMeModal';
import { FloatingWhatsApp } from '@/components/storefront/FloatingWhatsApp';

export const revalidate = 300;

export default async function StorefrontLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [categories, products, settings, guides] = await Promise.all([
    getCategories().catch(() => []),
    getProducts().catch(() => []),
    getSiteSettingsServer().catch(() => undefined),
    getArtworkGuides().catch(() => []),
  ]);

  const resolvedSettings = settings || (await import('@/lib/siteSettings')).DEFAULT_SITE_SETTINGS;
  const latestPost =
    (guides || []).find((g) => g.type === 'blog' && g.isPublished !== false) ||
    (guides || [])[0] ||
    null;

  return (
    <CallMeProvider>
      <StorefrontProvider settings={resolvedSettings}>
        <div className="flex min-h-screen flex-col bg-[var(--bg-page)] text-[var(--text)]">
          <HeaderShell
            categories={categories}
            products={products}
            settings={resolvedSettings}
          />

          {/* Two-column layout: ~78% Main Content + ~22% Right Sidebar */}
          <div className="flex-1 w-full max-w-[1260px] mx-auto px-3 sm:px-4 py-4">
            <div className="flex flex-col lg:flex-row items-start gap-4">
              <main className="w-full lg:w-[78%] min-w-0">{children}</main>
              <RightSidebar products={products} settings={resolvedSettings} />
            </div>
          </div>

          <Footer settings={resolvedSettings} latestPost={latestPost} />
          <CallMeModal />
          <FloatingWhatsApp />
        </div>
      </StorefrontProvider>
    </CallMeProvider>
  );
}
