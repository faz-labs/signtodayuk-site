import React from 'react';
import Link from 'next/link';
import {
  getCategories,
  getLandingSections,
  getProducts,
} from '@/lib/db';
import { getSiteSettingsServer } from '@/lib/db.server';
import { slugify } from '@/lib/utils';
import { DynamicSection, Product } from '@/lib/types';
import { ProductTile } from '@/components/storefront/ProductTile';
import { CheckCircle2, Factory, ShieldCheck, Truck } from 'lucide-react';

export const revalidate = 60;

function isWithinSchedule(section: DynamicSection): boolean {
  const now = new Date();
  if (section.startDate) {
    const start = new Date(section.startDate);
    if (!isNaN(start.getTime()) && now < start) return false;
  }
  if (section.endDate) {
    const end = new Date(section.endDate);
    if (!isNaN(end.getTime()) && now > end) return false;
  }
  return true;
}

function renderUspIcon(iconName?: string) {
  const norm = (iconName || '').toLowerCase();
  if (norm.includes('truck') || norm.includes('delivery')) {
    return <Truck className="h-6 w-6 text-[var(--c-primary)]" />;
  }
  if (norm.includes('factory') || norm.includes('print') || norm.includes('house')) {
    return <Factory className="h-6 w-6 text-[var(--c-primary)]" />;
  }
  if (norm.includes('shield') || norm.includes('trade') || norm.includes('lock')) {
    return <ShieldCheck className="h-6 w-6 text-[var(--c-primary)]" />;
  }
  return <CheckCircle2 className="h-6 w-6 text-[var(--c-primary)]" />;
}

export default async function StorefrontHomePage() {
  const [sections, products, categories, settings] = await Promise.all([
    getLandingSections().catch(() => []),
    getProducts().catch(() => []),
    getCategories().catch(() => []),
    getSiteSettingsServer().catch(() => undefined),
  ]);

  const resolvedSettings =
    settings || (await import('@/lib/siteSettings')).DEFAULT_SITE_SETTINGS;

  const activeSections = (sections || [])
    .filter((s) => s && s.isActive !== false && isWithinSchedule(s))
    .sort((a, b) => (a.order ?? 99) - (b.order ?? 99));

  const featuredProducts = (products || []).filter((p) => p.isFeatured);
  const newProducts = (products || []).filter((p) => p.isNew);
  const popularGridProducts =
    featuredProducts.length > 0 ? featuredProducts.slice(0, 12) : (products || []).slice(0, 12);

  const resolveSectionProducts = (section: DynamicSection): Product[] => {
    if (section.sourceType === 'new_items') {
      return newProducts;
    }
    if (section.sourceType === 'featured') {
      return featuredProducts;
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

  // Fallback homepage when CMS landing_sections hasn't been configured yet (Part A4 structure)
  if (activeSections.length === 0) {
    const topDepts = (categories || [])
      .filter((c) => c && c.name && c.showInNav !== false)
      .slice(0, 6);
    const trustLogos = (resolvedSettings.trustLogos || []).filter((l) => l.imageUrl);

    return (
      <div className="space-y-12">
        {/* 1. Hero (450px dark gradient) */}
        <section className="relative min-h-[380px] sm:min-h-[440px] rounded-[4px] overflow-hidden bg-gradient-to-r from-[#13171b] via-[#242b33] to-[#2c3540] border border-[var(--line)] flex items-center">
          <div className="p-8 sm:p-12 max-w-2xl space-y-4">
            <div className="vb-eyebrow">WELCOME TO</div>
            <h1 className="text-3xl sm:text-5xl font-bold text-white leading-tight">
              {resolvedSettings.businessName || 'Sign Today'}
            </h1>
            <p className="text-sm sm:text-[15px] text-[#e6e6e6] leading-relaxed">
              Trade large-format signage, roller banners, flags, exhibition stands and custom-printed materials. Configure homepage sections in CMS &rarr; Sections.
            </p>
            <div className="pt-1">
              <Link
                href="/all-products"
                className="inline-block px-5 py-2.5 rounded-[4px] bg-[var(--c-primary)] hover:bg-[var(--c-primary-dark)] text-[#13171b] text-[13px] font-bold transition-colors shadow-md"
              >
                Browse Full Range
              </Link>
            </div>
          </div>
        </section>

        {/* 2. What's New (4 large cards) */}
        {newProducts.length > 0 && (
          <section className="space-y-4">
            <div className="space-y-1">
              <div className="vb-eyebrow">WHAT&apos;S NEW</div>
              <h2 className="vb-section-h2">Some of our latest additions</h2>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {newProducts.slice(0, 4).map((p) => (
                <ProductTile key={p.id || p.slug} product={p} />
              ))}
            </div>
          </section>
        )}

        {/* 3. Shop by Department (6 orange shadowed buttons) */}
        {topDepts.length > 0 && (
          <section className="space-y-4">
            <div className="space-y-1">
              <div className="vb-eyebrow">LOOK THROUGH THE RANGE</div>
              <h2 className="vb-section-h2">Shop by department</h2>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              {topDepts.map((cat) => (
                <Link
                  key={cat.name}
                  href={`/category/${encodeURIComponent(cat.slug || slugify(cat.name))}`}
                  className="px-4 py-3.5 rounded-[4px] bg-[var(--c-primary)] hover:bg-[var(--c-primary-dark)] text-[#13171b] text-[13px] font-bold text-center shadow-lg transition-colors"
                >
                  {cat.name}
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* 4. Popular Products (6-col × 2 rows = 12 cards) */}
        {popularGridProducts.length > 0 && (
          <section className="space-y-4">
            <div className="space-y-1">
              <div className="vb-eyebrow">LOOKING FOR INSPIRATION?</div>
              <h2 className="vb-section-h2">Some of our popular products</h2>
            </div>
            <div className="grid grid-cols-2 min-[600px]:grid-cols-3 min-[900px]:grid-cols-4 min-[1200px]:grid-cols-6 gap-4">
              {popularGridProducts.map((p) => (
                <ProductTile key={p.id || p.slug} product={p} />
              ))}
            </div>
          </section>
        )}

        {/* 5. Trust Logos */}
        {trustLogos.length > 0 && (
          <section className="space-y-4">
            <div className="space-y-1">
              <div className="vb-eyebrow">WE&apos;VE PRINTED FOR…</div>
              <h2 className="vb-section-h2">Trusted to print on behalf of…</h2>
            </div>
            <div className="rounded-[4px] bg-[var(--card-bg)] border border-[var(--line)] p-6 flex flex-wrap items-center justify-around gap-8">
              {trustLogos.map((logo, idx) => (
                <img
                  key={logo.id || idx}
                  src={logo.imageUrl}
                  alt={logo.name}
                  className="h-9 w-auto object-contain opacity-85 hover:opacity-100 transition-opacity"
                />
              ))}
            </div>
          </section>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-12">
      {activeSections.map((section, idx) => {
        const key = section.id || `${section.type}-${idx}`;
        const eyebrow = section.eyebrow;
        const heading = section.heading || section.title;

        /* 1. B5 Hero section with 4 overlapping image cards */
        if (section.type === 'hero') {
          const overlap = (section.overlapCards || []).slice(0, 4);
          return (
            <section key={key} className="space-y-0">
              <div
                className="relative min-h-[380px] sm:min-h-[450px] rounded-[4px] overflow-hidden flex items-center bg-[var(--c-secondary)] border border-[var(--line)]"
                style={
                  section.imageUrl
                    ? {
                        backgroundImage: `linear-gradient(90deg, rgba(19,23,27,0.92) 0%, rgba(19,23,27,0.65) 55%, rgba(19,23,27,0.3) 100%), url(${section.imageUrl})`,
                        backgroundSize: 'cover',
                        backgroundPosition: 'center',
                      }
                    : undefined
                }
              >
                <div className="relative z-10 p-7 sm:p-12 max-w-2xl space-y-3.5">
                  {eyebrow && <div className="vb-eyebrow">{eyebrow}</div>}
                  {heading && (
                    <h1 className="text-3xl sm:text-5xl font-bold text-white leading-tight">
                      {heading}
                    </h1>
                  )}
                  {section.subtitle && (
                    <p className="text-sm sm:text-[15px] text-[#e6e6e6] leading-relaxed">
                      {section.subtitle}
                    </p>
                  )}
                  <div className="flex flex-wrap gap-3 pt-2">
                    {(section.heroButtons && section.heroButtons.length > 0
                      ? section.heroButtons
                      : section.buttonText && section.buttonUrl
                      ? [{ label: section.buttonText, href: section.buttonUrl }]
                      : []
                    ).map((btn, bIdx) => (
                      <Link
                        key={bIdx}
                        href={btn.href}
                        className="px-5 py-2.5 rounded-[4px] bg-[var(--c-primary)] hover:bg-[var(--c-primary-dark)] text-[#13171b] text-[13px] font-bold transition-colors shadow-md"
                      >
                        {btn.label}
                      </Link>
                    ))}
                  </div>
                </div>
              </div>

              {overlap.length > 0 && (
                <div className="relative z-20 -mt-12 px-4 sm:px-6 grid grid-cols-2 lg:grid-cols-4 gap-4">
                  {overlap.map((card, cIdx) => (
                    <Link
                      key={cIdx}
                      href={card.href || '#'}
                      className="group rounded-[4px] overflow-hidden bg-[var(--c-secondary)] border border-white/15 hover:border-[var(--c-primary)] shadow-xl transition-all"
                    >
                      <div className="aspect-[16/10] w-full bg-[var(--c-secondary-dark)] overflow-hidden">
                        {card.imageUrl && (
                          <img
                            src={card.imageUrl}
                            alt={card.title}
                            className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
                          />
                        )}
                      </div>
                      <div className="p-3 text-center text-[13px] font-bold text-white group-hover:text-[var(--c-primary)] transition-colors">
                        {card.title}
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </section>
          );
        }

        /* 2. B5 Feature Cards (4 large cards — e.g. What's New) */
        if (section.type === 'feature_cards') {
          const cols = section.columns || 4;
          const colClass =
            cols === 2
              ? 'grid-cols-1 sm:grid-cols-2'
              : cols === 3
              ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
              : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4';
          const manualCards = section.featureCards || [];
          const resolvedProds = manualCards.length === 0 ? resolveSectionProducts(section).slice(0, cols) : [];
          return (
            <section key={key} className="space-y-4">
              {(eyebrow || heading) && (
                <div className="space-y-1">
                  {eyebrow && <div className="vb-eyebrow">{eyebrow}</div>}
                  {heading && <h2 className="vb-section-h2">{heading}</h2>}
                </div>
              )}
              <div className={`grid ${colClass} gap-5`}>
                {manualCards.length > 0
                  ? manualCards.map((c, cIdx) => (
                      <ProductTile
                        key={cIdx}
                        titleOverride={c.title}
                        descriptionOverride={c.description}
                        imageOverride={c.imageUrl}
                        hrefOverride={c.href}
                        priceLabelOverride=""
                      />
                    ))
                  : resolvedProds.map((p) => (
                      <ProductTile key={p.id || p.slug} product={p} />
                    ))}
              </div>
            </section>
          );
        }

        /* 3. B5 Department Buttons (6 orange buttons with shadow) */
        if (section.type === 'department_buttons') {
          const btns = section.departmentButtons || [];
          if (btns.length === 0) return null;
          return (
            <section key={key} className="space-y-4">
              {(eyebrow || heading) && (
                <div className="space-y-1">
                  {eyebrow && <div className="vb-eyebrow">{eyebrow}</div>}
                  {heading && <h2 className="vb-section-h2">{heading}</h2>}
                </div>
              )}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                {btns.map((b, bIdx) => (
                  <Link
                    key={bIdx}
                    href={b.href || '#'}
                    className="px-4 py-3.5 rounded-[4px] bg-[var(--c-primary)] hover:bg-[var(--c-primary-dark)] text-[#13171b] text-[13px] font-bold text-center shadow-lg transition-colors"
                  >
                    {b.label}
                  </Link>
                ))}
              </div>
            </section>
          );
        }

        /* 4. B5 Product Grid (6-col × 2 rows = 12 cards) + legacy tile_grid_4 fallback */
        if (
          section.type === 'product_grid' ||
          section.type === 'tile_grid_4' ||
          section.type === 'grid_8_tiles' ||
          section.type === 'horizontal_scroll'
        ) {
          const limit = section.maxTiles || (section.rows ? section.rows * (section.columns || 6) : 12);
          const list = resolveSectionProducts(section).slice(0, limit);
          if (list.length === 0) return null;
          return (
            <section key={key} className="space-y-4">
              {(eyebrow || heading) && (
                <div className="space-y-1">
                  {eyebrow && <div className="vb-eyebrow">{eyebrow}</div>}
                  {heading && <h2 className="vb-section-h2">{heading}</h2>}
                </div>
              )}
              <div className="grid grid-cols-2 min-[600px]:grid-cols-3 min-[900px]:grid-cols-4 min-[1200px]:grid-cols-6 gap-4">
                {list.map((p) => (
                  <ProductTile key={p.id || p.slug} product={p} />
                ))}
              </div>
            </section>
          );
        }

        /* 5. B5 USP Row (4 icon items) */
        if (section.type === 'usp_row') {
          const items = section.uspItems || [];
          if (items.length === 0) return null;
          return (
            <section key={key} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {items.map((u, uIdx) => (
                <div
                  key={uIdx}
                  className="p-5 rounded-[4px] bg-[var(--card-bg)] border border-[var(--line)] flex items-center gap-3.5"
                >
                  <div className="h-11 w-11 rounded-[4px] bg-[var(--c-secondary-dark)] flex items-center justify-center shrink-0">
                    {renderUspIcon(u.icon)}
                  </div>
                  <div>
                    <div className="text-[14px] font-bold text-white leading-snug">{u.title}</div>
                    {u.subtitle && <div className="text-xs text-[#cccccc] mt-0.5">{u.subtitle}</div>}
                  </div>
                </div>
              ))}
            </section>
          );
        }

        /* 6. B5 Logo Strip */
        if (section.type === 'logo_strip') {
          const logos = (section.logoStripItems || []).filter((l) => l.imageUrl);
          if (logos.length === 0) return null;
          return (
            <section key={key} className="space-y-4">
              {(eyebrow || heading) && (
                <div className="space-y-1">
                  {eyebrow && <div className="vb-eyebrow">{eyebrow}</div>}
                  {heading && <h2 className="vb-section-h2">{heading}</h2>}
                </div>
              )}
              <div className="rounded-[4px] bg-[var(--card-bg)] border border-[var(--line)] p-6 flex flex-wrap items-center justify-around gap-8">
                {logos.map((logo, lIdx) =>
                  logo.url ? (
                    <a
                      key={lIdx}
                      href={logo.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="opacity-85 hover:opacity-100 transition-opacity"
                    >
                      <img src={logo.imageUrl} alt={logo.alt} className="h-9 w-auto object-contain" />
                    </a>
                  ) : (
                    <img
                      key={lIdx}
                      src={logo.imageUrl}
                      alt={logo.alt}
                      className="h-9 w-auto object-contain opacity-85"
                    />
                  )
                )}
              </div>
            </section>
          );
        }

        /* 7. B5 CTA Band (orange with torn-paper top/bottom edges) */
        if (section.type === 'cta_band') {
          return (
            <section
              key={key}
              className={`${
                section.ctaStyle === 'solid'
                  ? 'rounded-[4px] bg-[var(--c-primary)] text-[#13171b]'
                  : 'vb-torn-band'
              } py-10 px-6 text-center my-6`}
            >
              <div className="max-w-3xl mx-auto space-y-3">
                {eyebrow && (
                  <div className="text-[11px] font-bold uppercase tracking-[3px] text-[#13171b]/80">
                    {eyebrow}
                  </div>
                )}
                {heading && (
                  <h2 className="text-2xl sm:text-3xl font-bold text-[#13171b]">{heading}</h2>
                )}
                {section.buttonText && section.buttonUrl && (
                  <div className="pt-2">
                    <Link
                      href={section.buttonUrl}
                      className="inline-block px-6 py-3 rounded-[4px] bg-[#13171b] hover:bg-[#242b33] text-white text-[13px] font-bold transition-colors shadow-md"
                    >
                      {section.buttonText}
                    </Link>
                  </div>
                )}
              </div>
            </section>
          );
        }

        return null;
      })}
    </div>
  );
}
