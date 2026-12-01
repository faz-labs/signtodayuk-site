import React from 'react';
import { getCategories, getProducts } from '@/lib/db';
import { getNavigationServer, getSiteSettingsServer } from '@/lib/db.server';
import { CallMeProvider } from '@/components/storefront/CallMeContext';
import { StorefrontProvider } from '@/components/storefront/StorefrontContext';
import { HeaderShell } from '@/components/storefront/HeaderShell';
import { Footer } from '@/components/storefront/Footer';
import { CallMeModal } from '@/components/storefront/CallMeModal';
import { FloatingWhatsApp } from '@/components/storefront/FloatingWhatsApp';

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

  const customAccent = isValidHexColor(resolvedSettings.accentColour)
    ? resolvedSettings.accentColour.trim()
    : undefined;

  return (
    <CallMeProvider>
      <StorefrontProvider settings={resolvedSettings}>
        <div
          className="flex min-h-screen flex-col bg-[var(--bg-page)] text-[var(--text)] overflow-x-hidden"
          style={
            customAccent
              ? ({
                  '--accent': customAccent,
                } as React.CSSProperties)
              : undefined
          }
        >
          <HeaderShell
            navigation={navigation}
            categories={categories}
            products={products}
            settings={resolvedSettings}
          />

          {/* Full-width container (~1456px max, 32px desktop gutters / 16px mobile gutters) */}
          <div className="flex-1 w-full max-w-[1456px] mx-auto px-4 sm:px-8 py-5">
            <main className="w-full min-w-0">{children}</main>
          </div>

          <Footer settings={resolvedSettings} />
          <CallMeModal />
          <FloatingWhatsApp />
        </div>
      </StorefrontProvider>
    </CallMeProvider>
  );
}
