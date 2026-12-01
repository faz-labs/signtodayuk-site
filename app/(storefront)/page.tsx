import React from 'react';
import Link from 'next/link';
import {
  getCategories,
  getHeroSlides,
  getLandingSections,
  getProducts,
  getReviews,
} from '@/lib/db';
import { getSiteSettingsServer } from '@/lib/db.server';
import { isPlaceholderValue } from '@/lib/siteSettings';
import { slugify } from '@/lib/utils';
import { DynamicSection, Product } from '@/lib/types';
import { HomeHeroBanner } from '@/components/storefront/HomeHeroBanner';
import { ProductTile } from '@/components/storefront/ProductTile';
import { HomeTestimonialsRotator } from '@/components/storefront/HomeTestimonialsRotator';

export const revalidate = 60;

export default async function StorefrontHomePage() {
  const [heroSlides, sections, products, categories, reviews, settings] = await Promise.all([
    getHeroSlides().catch(() => []),
    getLandingSections().catch(() => []),
    getProducts().catch(() => []),
    getCategories().catch(() => []),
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
    featuredProducts.length > 0 ? featuredProducts.slice(0, 16) : (products || []).slice(0, 16);

  const resolveSectionProducts = (section: DynamicSection): Product[] => {
    if (section.sourceType === 'new_items') {
      return products.filter((p) => p.isNew);
    }
    if (section.sourceType === 'products' && Array.isArray(section.productIds)) {
      const idSet = new Set(section.productIds);
      return products.filter((p) => (p.id && idSet.has(p.id)) || idSet.has(p.slug));
    }
    if (section.categoryName) {
      return products.filter(
        (p) => p.category.toLowerCase() === section.categoryName!.toLowerCase()
      );
    }
    return featuredProducts.length > 0 ? featuredProducts : products;
  };

  const tradeLinks = resolvedSettings.tradeBlockLinks || [];
  const trustLogos = (resolvedSettings.trustLogos || []).filter((l) => l.imageUrl);
  const showTradeColumn =
    Boolean(resolvedSettings.tradeBlockTitle) ||
    tradeLinks.length > 0 ||
    Boolean(resolvedSettings.tradePromo?.enabled);

  const hasCustomLogoStrip = activeSections.some((s) => s.type === 'logo_strip');
  const hasCustomTestimonialBlock = activeSections.some(
    (s) => s.type === 'testimonial_and_links'
  );

  const renderTradeColumn = () => (
    <div className="space-y-4">
      <h2 className="text-xl font-bold text-white vb-heading-rule">
        {resolvedSettings.tradeBlockTitle || 'Adding Large-Format Print to Your Business'}
      </h2>

      {tradeLinks.length > 0 && (
        <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 text-xs">
          {tradeLinks.map((lnk, idx) => (
            <li key={`${lnk.href}-${idx}`}>
              <Link href={lnk.href} className="vb-link font-semibold">
                {lnk.label}
              </Link>
            </li>
          ))}
        </ul>
      )}

      {resolvedSettings.tradePromo?.enabled && (
        <div className="bg-[var(--bg-panel)] p-4 border border-white/10 flex flex-col sm:flex-row items-start sm:items-center gap-4">
          {resolvedSettings.tradePromo.imageUrl &&
            !isPlaceholderValue(resolvedSettings.tradePromo.imageUrl) && (
              <img
                src={resolvedSettings.tradePromo.imageUrl}
                alt={resolvedSettings.tradePromo.title || 'Promo'}
                className="w-24 h-24 object-cover shrink-0 rounded-xs"
              />
            )}
          <div className="flex-1 space-y-2">
            {resolvedSettings.tradePromo.title && (
              <h3 className="text-base font-bold text-white">
                {resolvedSettings.tradePromo.title}
              </h3>
            )}
            {resolvedSettings.tradePromo.description && (
              <p className="text-xs text-[var(--text-soft)]">
                {resolvedSettings.tradePromo.description}
              </p>
            )}
            {resolvedSettings.tradePromo.buttonText && resolvedSettings.tradePromo.buttonUrl && (
              <Link
                href={resolvedSettings.tradePromo.buttonUrl}
                className="inline-block px-[13px] py-[10.4px] bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold rounded-[4.5px] transition-colors"
              >
                {resolvedSettings.tradePromo.buttonText}
              </Link>
            )}
          </div>
        </div>
      )}
    </div>
  );

  const tileGridClass =
    'grid grid-cols-1 min-[600px]:grid-cols-2 min-[900px]:grid-cols-3 min-[1200px]:grid-cols-4 gap-4';

  return (
    <div className="space-y-8">
      {/* 1. Hero Slideshow */}
      <HomeHeroBanner slides={heroSlides} />

      {/* 2. Dynamic CMS Landing Sections */}
      {activeSections.length > 0 ? (
        activeSections.map((section) => {
          if (section.type === 'logo_strip') {
            const logos =
              (section.logoStripItems || []).filter((l) => l.imageUrl).length > 0
                ? section.logoStripItems!.filter((l) => l.imageUrl)
                : trustLogos.map((t) => ({ imageUrl: t.imageUrl, alt: t.name, url: '' }));
            if (logos.length === 0) return null;

            return (
              <section key={section.id || section.title} className="space-y-4">
                {section.title && (
                  <h2 className="text-xl font-bold text-white vb-heading-rule">
                    {section.title}
                  </h2>
                )}
                <div className="bg-[var(--bg-panel)] border border-white/10 p-5 flex flex-wrap items-center justify-center gap-8">
                  {logos.map((logo, idx) =>
                    logo.url ? (
                      <Link key={idx} href={logo.url} className="block">
                        <img
                          src={logo.imageUrl}
                          alt={logo.alt || 'Client logo'}
                          className="h-10 sm:h-12 w-auto object-contain opacity-85 hover:opacity-100 transition-opacity"
                        />
                      </Link>
                    ) : (
                      <img
                        key={idx}
                        src={logo.imageUrl}
                        alt={logo.alt || 'Client logo'}
                        className="h-10 sm:h-12 w-auto object-contain opacity-85 hover:opacity-100 transition-opacity"
                      />
                    )
                  )}
                </div>
              </section>
            );
          }

          if (section.type === 'testimonial_and_links') {
            return (
              <section
                key={section.id || section.title}
                className={`grid grid-cols-1 ${showTradeColumn ? 'md:grid-cols-2' : ''} gap-6`}
              >
                <HomeTestimonialsRotator
                  reviews={reviews}
                  buttonText={section.testimonialButtonText || 'See what others say about us'}
                  buttonUrl={section.testimonialButtonUrl || '/reviews'}
                />
                {showTradeColumn && renderTradeColumn()}
              </section>
            );
          }

          if (section.type === 'single_image' && section.imageUrl) {
            const inner = (
              <div className="bg-[var(--bg-panel)] border border-white/10 overflow-hidden">
                {section.showSectionHeader && section.title && (
                  <div className="px-4 py-2.5 border-b border-white/10">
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
                className="border border-white/10 p-6 grid grid-cols-1 md:grid-cols-12 gap-5 items-center"
                style={{ backgroundColor: section.backgroundColor || 'var(--bg-panel)' }}
              >
                <div
                  className={`md:col-span-7 space-y-2.5 ${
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
                    <p className="text-sm text-[var(--text-soft)]">{section.subtitle}</p>
                  )}
                  {section.buttonText && section.buttonUrl && (
                    <Link
                      href={section.buttonUrl}
                      className="inline-block px-[13px] py-[10.4px] bg-[var(--accent)] text-white text-xs font-semibold rounded-[4.5px]"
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
                      className="w-full max-h-60 object-contain mx-auto"
                    />
                  </div>
                )}
              </section>
            );
          }

          if (section.type === 'tile_grid_4') {
            const limit = (section.rows || 4) * 4;
            if (Array.isArray(section.tileItems) && section.tileItems.length > 0) {
              const tiles = section.tileItems.slice(0, section.maxTiles || limit);
              return (
                <section key={section.id || section.title} className="space-y-4">
                  {section.title && (
                    <h2 className="text-xl font-bold text-white vb-heading-rule">
                      {section.title}
                    </h2>
                  )}
                  <div className={tileGridClass}>
                    {tiles.map((tile, idx) => {
                      if (tile.targetType === 'category') {
                        const cat = categories.find(
                          (c) =>
                            c.id === tile.targetId ||
                            (c.slug || slugify(c.name)) === tile.targetId ||
                            c.name.toLowerCase() === (tile.targetId || '').toLowerCase()
                        );
                        const slug = cat?.slug || slugify(cat?.name || tile.targetId || 'catalog');
                        const href =
                          tile.url ||
                          (cat?.kind === 'material'
                            ? `/materials/${encodeURIComponent(slug)}`
                            : `/products/${encodeURIComponent(slug)}`);
                        return (
                          <ProductTile
                            key={`tile-cat-${idx}`}
                            titleOverride={tile.titleOverride || cat?.name || tile.targetId}
                            descriptionOverride={tile.descriptionOverride || cat?.description}
                            imageOverride={tile.imageOverride || cat?.imageUrl}
                            hrefOverride={href}
                            badgeNewOverride={tile.badgeNew}
                          />
                        );
                      }
                      const prod = products.find(
                        (p) => p.id === tile.targetId || p.slug === tile.targetId
                      );
                      return (
                        <ProductTile
                          key={`tile-prod-${prod?.id || tile.targetId || idx}`}
                          product={prod}
                          titleOverride={tile.titleOverride}
                          descriptionOverride={tile.descriptionOverride}
                          imageOverride={tile.imageOverride}
                          hrefOverride={tile.url}
                          badgeNewOverride={tile.badgeNew}
                        />
                      );
                    })}
                  </div>
                </section>
              );
            }

            const items = resolveSectionProducts(section).slice(0, section.maxTiles || limit);
            if (items.length === 0) return null;
            return (
              <section key={section.id || section.title} className="space-y-4">
                {section.title && (
                  <h2 className="text-xl font-bold text-white vb-heading-rule">
                    {section.title}
                  </h2>
                )}
                <div className={tileGridClass}>
                  {items.map((prod) => (
                    <ProductTile key={prod.id || prod.slug} product={prod} />
                  ))}
                </div>
              </section>
            );
          }

          // Existing Print Today types ('grid_8_tiles', 'horizontal_scroll')
          const items = resolveSectionProducts(section);
          if (items.length === 0) return null;
          return (
            <section key={section.id || section.title} className="space-y-4">
              {section.title && (
                <div className="flex items-baseline justify-between vb-heading-rule">
                  <h2 className="text-xl font-bold text-white">{section.title}</h2>
                  {section.subtitle && (
                    <span className="text-xs text-[var(--text-muted)]">{section.subtitle}</span>
                  )}
                </div>
              )}
              <div className={tileGridClass}>
                {items.map((prod) => (
                  <ProductTile key={prod.id || prod.slug} product={prod} />
                ))}
              </div>
            </section>
          );
        })
      ) : fallbackGridProducts.length > 0 ? (
        <section className="space-y-4">
          <div className={tileGridClass}>
            {fallbackGridProducts.map((prod) => (
              <ProductTile key={prod.id || prod.slug} product={prod} />
            ))}
          </div>
        </section>
      ) : (
        <section className="bg-[var(--bg-panel)] border border-white/10 p-8 text-center space-y-2">
          <h2 className="text-xl font-bold text-white">Product Catalog</h2>
          <p className="text-xs text-[var(--text-soft)]">
            Add products and landing sections in the CMS Dashboard to display them here.
          </p>
        </section>
      )}

      {/* 3. Client Trust Logos (default block when not supplied by a custom logo_strip section) */}
      {!hasCustomLogoStrip && trustLogos.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-xl font-bold text-white vb-heading-rule">
            Trusted to print for
          </h2>
          <div className="bg-[var(--bg-panel)] border border-white/10 p-5 flex flex-wrap items-center justify-center gap-8">
            {trustLogos.map((logo, idx) => (
              <img
                key={logo.id || idx}
                src={logo.imageUrl}
                alt={logo.name || 'Trade client'}
                className="h-10 sm:h-12 w-auto object-contain opacity-85 hover:opacity-100 transition-opacity"
              />
            ))}
          </div>
        </section>
      )}

      {/* 4. Two-Column Block: Testimonials + Trade Column (default when no custom testimonial_and_links section) */}
      {!hasCustomTestimonialBlock && (
        <section className={`grid grid-cols-1 ${showTradeColumn ? 'md:grid-cols-2' : ''} gap-6`}>
          <HomeTestimonialsRotator reviews={reviews} />
          {showTradeColumn && renderTradeColumn()}
        </section>
      )}
    </div>
  );
}
