import React from 'react';
import { getCategories, getProducts } from '@/lib/db';
import {
  getBlogPostsServer,
  getNavigationServer,
  getSiteSettingsServer,
} from '@/lib/db.server';
import { formatInfoBarDispatch } from '@/lib/turnaround';
import { toProductCardSummary } from '@/lib/cdn';
import { CallMeProvider } from '@/components/storefront/CallMeContext';
import { StorefrontProvider } from '@/components/storefront/StorefrontContext';
import { HeaderShell } from '@/components/storefront/HeaderShell';
import { Footer } from '@/components/storefront/Footer';
import { CallMeModal } from '@/components/storefront/CallMeModal';
import { FloatingWhatsApp } from '@/components/storefront/FloatingWhatsApp';
import { PriceCalculatorDrawer } from '@/components/storefront/PriceCalculatorDrawer';
import { SeasonalSnow } from '@/components/storefront/SeasonalSnow';

export const revalidate = 300;

function isValidHexColor(val?: string): val is string {
  return Boolean(val && /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(val.trim()));
}

export default async function StorefrontLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [categories, navigation, products, settings] = await Promise.all([
    getCategories().catch(() => []),
    getNavigationServer().catch(() => []),
    getProducts().catch(() => []),
    getSiteSettingsServer().catch(() => undefined),
  ]);

  const resolvedSettings =
    settings || (await import('@/lib/siteSettings')).DEFAULT_SITE_SETTINGS;

  const latestPosts = resolvedSettings.showBlogInFooter
    ? await getBlogPostsServer(false).catch(() => [])
    : [];
  const latestPost = latestPosts[0] || null;

  const dispatchInfo =
    resolvedSettings.infoBar?.enabled !== false
      ? formatInfoBarDispatch(
          resolvedSettings.infoBar,
          resolvedSettings.bankHolidays || [],
          new Date()
        )
      : null;

  const customAccent = isValidHexColor(resolvedSettings.accentColour)
    ? resolvedSettings.accentColour.trim()
    : undefined;

  // Slim product projection for header mega-menu auto-fill so every page response stays tiny on Vercel
  const headerProducts = (products || []).map(toProductCardSummary);

  return (
    <CallMeProvider>
      <StorefrontProvider settings={resolvedSettings}>
        <div
          className="flex min-h-screen flex-col bg-[var(--bg-page)] text-[var(--text)] overflow-x-hidden"
          style={
            customAccent
              ? ({
                  '--c-primary': customAccent,
                  '--accent': customAccent,
                } as React.CSSProperties)
              : undefined
          }
        >
          <HeaderShell
            navigation={navigation}
            categories={categories}
            products={headerProducts}
            settings={resolvedSettings}
            dispatchInfo={dispatchInfo}
          />

          {/* Centred wide 1520px content container matching header, homepage & footer */}
          <div className="flex-1 w-full max-w-[1520px] mx-auto px-4 sm:px-6 lg:px-8 py-5">
            <main className="w-full min-w-0">{children}</main>
          </div>

          <Footer settings={resolvedSettings} latestPost={latestPost} />
          <PriceCalculatorDrawer />
          <SeasonalSnow effect={resolvedSettings.seasonalEffect} />
          <CallMeModal />
          <FloatingWhatsApp />
        </div>
      </StorefrontProvider>
    </CallMeProvider>
  );
}
