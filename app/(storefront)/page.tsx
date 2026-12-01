import React from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';
import {
  getHeroSlides,
  getLandingSections,
  getProducts,
  getReviews,
} from '@/lib/db';
import { getSiteSettingsServer } from '@/lib/db.server';
import { Product } from '@/lib/types';
import { isPlaceholderValue } from '@/lib/siteSettings';
import { HomeHeroBanner } from '@/components/storefront/HomeHeroBanner';
import { ProductTile } from '@/components/storefront/ProductTile';
import { HomeTestimonialsRotator } from '@/components/storefront/HomeTestimonialsRotator';

export const revalidate = 60;

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getSiteSettingsServer().catch(() => null);
  return {
    title: settings?.seo?.metaTitle || settings?.businessName || 'Sign Today',
    ...(settings?.seo?.metaDescription ? { description: settings.seo.metaDescription } : {}),
  };
}

export default async function HomePage() {
  const [sections, products, heroSlides, reviews, settings] = await Promise.all([
    getLandingSections().catch(() => []),
    getProducts().catch(() => []),
    getHeroSlides().catch(() => []),
    getReviews().catch(() => []),
    getSiteSettingsServer().catch(() => undefined),
  ]);

  const resolvedSettings =
    settings || (await import('@/lib/siteSettings')).DEFAULT_SITE_SETTINGS;

  const activeSections = (sections || [])
    .filter((s) => s.isActive !== false)
    .sort((a, b) => (a.order ?? 99) - (b.order ?? 99));

  const featuredProducts = (products || []).filter((p) => p.isFeatured);
  const fallbackGridProducts =
    featuredProducts.length > 0 ? featuredProducts : (products || []).slice(0, 12);

  const resolveSectionProducts = (section: typeof activeSections[number]): Product[] => {
    if (section.sourceType === 'products' && Array.isArray(section.productIds)) {
      const idSet = new Set(section.productIds);
      return products.filter((p) => (p.id && idSet.has(p.id)) || idSet.has(p.slug));
    }
    if (section.categoryName) {
      return products.filter(
        (p) => p.category.toLowerCase() === section.categoryName!.toLowerCase()
      );
    }
    return [];
  };

  const tradeLinks = resolvedSettings.tradeBlockLinks || [];
  const trustLogos = (resolvedSettings.trustLogos || []).filter((l) => l.imageUrl);
  const showTradeColumn =
    Boolean(resolvedSettings.tradeBlockTitle) ||
    tradeLinks.length > 0 ||
    Boolean(resolvedSettings.tradePromo?.enabled);

  return (
    <div className="space-y-5">
      {/* 1. Promo Hero Banner */}
      <HomeHeroBanner slides={heroSlides} />

      {/* 2. Dynamic CMS Landing Sections */}
      {activeSections.length > 0 ? (
        activeSections.map((section) => {
          if (section.type === 'single_image' && section.imageUrl) {
            const inner = (
              <div className="bg-[var(--bg-panel)] border border-white/10 overflow-hidden">
                {section.showSectionHeader && section.title && (
                  <div className="px-4 py-2 border-b border-white/10">
                    <h2 className="text-xl font-bold text-white">{section.title}</h2>
                  </div>
                )}
                <img
                  src={section.imageUrl}
                  alt={section.title || 'Banner'}
                  className="w-full h-auto object-cover"
                />
              </div>
            );
            return section.buttonUrl ? (
              <Link key={section.id || section.title} href={section.buttonUrl} className="block">
                {inner}
              </Link>
            ) : (
              <div key={section.id || section.title}>{inner}</div>
            );
          }

          if (section.type === 'split_banner') {
            return (
              <section
                key={section.id || section.title}
                className="border border-white/10 p-5 grid grid-cols-1 md:grid-cols-12 gap-4 items-center"
                style={{ backgroundColor: section.backgroundColor || 'var(--bg-panel)' }}
              >
                <div
                  className={`md:col-span-7 space-y-2 ${
                    section.layoutDirection === 'image_left' ? 'md:order-2' : ''
                  }`}
                >
                  {section.badgeText && (
                    <span className="inline-block px-2 py-0.5 bg-[var(--accent)] text-white text-[10px] font-black uppercase">
                      {section.badgeText}
                    </span>
                  )}
                  <h2 className="text-xl font-bold text-white">{section.title}</h2>
                  {section.subtitle && (
                    <p className="text-sm text-[var(--text-muted)]">{section.subtitle}</p>
                  )}
                  {section.buttonText && section.buttonUrl && (
                    <Link
                      href={section.buttonUrl}
                      className="inline-block px-4 py-2 bg-[var(--accent)] text-white text-xs font-bold rounded-xs"
                    >
                      {section.buttonText}
                    </Link>
                  )}
                </div>
                {section.imageUrl && (
                  <div
                    className={`md:col-span-5 ${
                      section.layoutDirection === 'image_left' ? 'md:order-1' : ''
                    }`}
                  >
                    <img
                      src={section.imageUrl}
                      alt={section.title}
                      className="w-full max-h-56 object-contain mx-auto"
                    />
                  </div>
                )}
              </section>
            );
          }

          const items = resolveSectionProducts(section);
          if (items.length === 0) return null;
          return (
            <section key={section.id || section.title} className="space-y-2">
              {section.title && (
                <div className="flex items-baseline justify-between border-b border-white/15 pb-1.5">
                  <h2 className="text-xl font-bold text-white">{section.title}</h2>
                  {section.subtitle && (
                    <span className="text-xs text-[var(--text-subtle)]">{section.subtitle}</span>
                  )}
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-0">
                {items.map((prod) => (
                  <ProductTile key={prod.id || prod.slug} product={prod} />
                ))}
              </div>
            </section>
          );
        })
      ) : fallbackGridProducts.length > 0 ? (
        <section className="space-y-2">
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-0">
            {fallbackGridProducts.map((prod) => (
              <ProductTile key={prod.id || prod.slug} product={prod} />
            ))}
          </div>
        </section>
      ) : (
        <section className="bg-[var(--bg-card-2)] border border-white/10 p-6 text-center space-y-2">
          <h2 className="text-xl font-bold text-white">Product Catalog</h2>
          <p className="text-xs text-[var(--text-muted)]">
            Add products and landing sections in the CMS Dashboard to display them here.
          </p>
        </section>
      )}

      {/* 3. Client Trust Logos (only shown when uploaded in CMS Site Settings) */}
      {trustLogos.length > 0 && (
        <section className="bg-[var(--bg-panel)] border border-white/10 p-4 space-y-3">
          <h3 className="text-sm font-bold text-white text-center">
            Trusted to print on behalf of our Trade customers for:
          </h3>
          <div className="flex flex-wrap items-center justify-center gap-6 py-1">
            {trustLogos.map((logo, idx) => (
              <img
                key={logo.id || idx}
                src={logo.imageUrl}
                alt={logo.name || 'Trade client'}
                className="h-8 sm:h-10 w-auto object-contain grayscale opacity-80 hover:grayscale-0 hover:opacity-100 transition-all"
              />
            ))}
          </div>
        </section>
      )}

      {/* 4. Two-Column Block: Testimonials + CMS-managed Trade Block */}
      <section className={`grid grid-cols-1 ${showTradeColumn ? 'md:grid-cols-2' : ''} gap-4`}>
        <HomeTestimonialsRotator reviews={reviews} />

        {showTradeColumn && (
          <div className="bg-[var(--bg-card-2)] p-4 sm:p-5 border border-white/10 space-y-4">
            {resolvedSettings.tradeBlockTitle && (
              <h2 className="text-xl font-bold text-white border-b border-white/15 pb-2">
                {resolvedSettings.tradeBlockTitle}
              </h2>
            )}

            {tradeLinks.length > 0 && (
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1.5 text-xs">
                {tradeLinks.map((lnk, idx) => (
                  <li key={`${lnk.href}-${idx}`}>
                    <Link
                      href={lnk.href}
                      className="text-[var(--accent)] hover:underline font-semibold"
                    >
                      &raquo; {lnk.label}
                    </Link>
                  </li>
                ))}
              </ul>
            )}

            {resolvedSettings.tradePromo?.enabled && (
              <div className="bg-[var(--bg-panel)] p-3.5 border border-white/10 flex flex-col sm:flex-row items-start sm:items-center gap-3">
                {resolvedSettings.tradePromo.imageUrl &&
                  !isPlaceholderValue(resolvedSettings.tradePromo.imageUrl) && (
                    <img
                      src={resolvedSettings.tradePromo.imageUrl}
                      alt={resolvedSettings.tradePromo.title || 'Promo'}
                      className="w-20 h-20 object-cover shrink-0 rounded-xs"
                    />
                  )}
                <div className="flex-1 space-y-1.5">
                  {resolvedSettings.tradePromo.title && (
                    <h3 className="text-sm font-bold text-white">
                      {resolvedSettings.tradePromo.title}
                    </h3>
                  )}
                  {resolvedSettings.tradePromo.description && (
                    <p className="text-xs text-[var(--text-muted)]">
                      {resolvedSettings.tradePromo.description}
                    </p>
                  )}
                  {resolvedSettings.tradePromo.buttonText && resolvedSettings.tradePromo.buttonUrl && (
                    <Link
                      href={resolvedSettings.tradePromo.buttonUrl}
                      className="inline-block px-3.5 py-1.5 bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-bold rounded-xs"
                    >
                      {resolvedSettings.tradePromo.buttonText}
                    </Link>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
