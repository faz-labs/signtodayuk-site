import React from 'react';
import Link from 'next/link';
import {
  getCategories,
  getLandingSections,
  getProducts,
} from '@/lib/db';
import { getFaqsServer, getNavigationServer, getSiteSettingsServer } from '@/lib/db.server';
import { getFaqSchema, mergeAeoFaqs } from '@/lib/geo-aeo-schemas';
import { toCdnUrl } from '@/lib/cdn';
import { slugify } from '@/lib/utils';
import { DynamicSection, Product } from '@/lib/types';
import { ProductTile } from '@/components/storefront/ProductTile';
import { HeroSlider } from '@/components/storefront/HeroSlider';
import { SectionReveal } from '@/components/storefront/SectionReveal';
import { CalculatorActionButton } from '@/components/storefront/CalculatorActionButton';
import {
  Award,
  BadgePoundSterling,
  CalendarClock,
  CheckCircle2,
  Factory,
  Package,
  Printer,
  ShieldCheck,
  Star,
  Truck,
  Zap,
} from 'lucide-react';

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
  const cls = 'h-10 w-10 text-white stroke-[1.5]';
  if (norm.includes('truck') || norm.includes('delivery') || norm.includes('van')) {
    return <Truck className={cls} />;
  }
  if (norm.includes('factory') || norm.includes('house')) {
    return <Factory className={cls} />;
  }
  if (norm.includes('pound') || norm.includes('price') || norm.includes('trade')) {
    return <BadgePoundSterling className={cls} />;
  }
  if (norm.includes('clock') || norm.includes('calendar') || norm.includes('turnaround')) {
    return <CalendarClock className={cls} />;
  }
  if (norm.includes('shield') || norm.includes('lock')) {
    return <ShieldCheck className={cls} />;
  }
  if (norm.includes('star')) {
    return <Star className={cls} />;
  }
  if (norm.includes('printer') || norm.includes('print')) {
    return <Printer className={cls} />;
  }
  if (norm.includes('package') || norm.includes('box')) {
    return <Package className={cls} />;
  }
  if (norm.includes('zap') || norm.includes('fast')) {
    return <Zap className={cls} />;
  }
  if (norm.includes('award')) {
    return <Award className={cls} />;
  }
  return <CheckCircle2 className={cls} />;
}

function getBandBgClass(band?: DynamicSection['band']): string {
  if (band === 'darker') return 'bg-[#13171b]';
  if (band === 'dark') return 'bg-[var(--c-secondary)]';
  return 'bg-transparent';
}

export default async function StorefrontHomePage() {
  const [sections, products, categories, navigation, settings, cmsFaqs] = await Promise.all([
    getLandingSections().catch(() => []),
    getProducts().catch(() => []),
    getCategories().catch(() => []),
    getNavigationServer().catch(() => []),
    getSiteSettingsServer().catch(() => undefined),
    getFaqsServer(false).catch(() => []),
  ]);

  const resolvedSettings =
    settings || (await import('@/lib/siteSettings')).DEFAULT_SITE_SETTINGS;

  const homepageAeoFaqs = mergeAeoFaqs(
    (cmsFaqs || []).map((f) => ({ question: f.question, answer: f.answerHtml || '' })),
    resolvedSettings
  );
  const homepageFaqJsonLd = homepageAeoFaqs.length > 0 ? getFaqSchema(homepageAeoFaqs) : null;

  const activeSections = (sections || [])
    .filter((s) => s && s.isActive !== false && isWithinSchedule(s))
    .sort((a, b) => (a.order ?? 99) - (b.order ?? 99));

  const featuredProducts = (products || []).filter((p) => p.isFeatured);
  const newProducts = (products || []).filter((p) => p.isNew);
  const popularGridProducts =
    featuredProducts.length > 0 ? featuredProducts.slice(0, 12) : (products || []).slice(0, 12);

  // Build quick lookup maps by ID & slug so picked products preserve exact CMS order (B3)
  const productById = new Map<string, Product>();
  const productBySlug = new Map<string, Product>();
  for (const p of products || []) {
    if (p.id) productById.set(p.id, p);
    if (p.slug) productBySlug.set(p.slug.toLowerCase(), p);
  }

  const navById = new Map((navigation || []).map((n) => [n.id, n]));

  const resolveSectionProducts = (section: DynamicSection): Product[] => {
    if (section.sourceType === 'new_items') {
      return newProducts;
    }
    if (section.sourceType === 'featured') {
      return featuredProducts;
    }
    if (section.sourceType === 'products' && Array.isArray(section.productIds)) {
      const ordered: Product[] = [];
      const seen = new Set<string>();
      for (const rawKey of section.productIds) {
        if (!rawKey) continue;
        const found =
          productById.get(rawKey) || productBySlug.get(rawKey.toLowerCase());
        if (found) {
          const uniq = found.id || found.slug;
          if (!seen.has(uniq)) {
            seen.add(uniq);
            ordered.push(found);
          }
        }
      }
      return ordered;
    }
    if (section.categoryNames && section.categoryNames.length > 0) {
      const catSet = new Set(section.categoryNames.map((c) => c.toLowerCase()));
      return products.filter((p) => catSet.has(p.category.toLowerCase()));
    }
    if (section.categoryName) {
      return products.filter(
        (p) => p.category.toLowerCase() === section.categoryName!.toLowerCase()
      );
    }
    return featuredProducts.length > 0 ? featuredProducts : products;
  };

  // Fallback homepage when CMS landing_sections hasn't been configured yet (B9: no "Configure in CMS" text)
  if (activeSections.length === 0) {
    const topNavDepts = (navigation || [])
      .filter((n) => n && n.isActive !== false && n.menuType === 'mega')
      .sort((a, b) => (a.order ?? 99) - (b.order ?? 99))
      .slice(0, 6);
    const fallbackDepts =
      topNavDepts.length > 0
        ? topNavDepts.map((n) => ({ label: n.label, href: n.href || '/' }))
        : (categories || [])
            .filter((c) => c && c.name && c.showInNav !== false)
            .slice(0, 6)
            .map((c) => ({
              label: c.name,
              href: `/category/${encodeURIComponent(c.slug || slugify(c.name))}`,
            }));
    const trustLogos = (resolvedSettings.trustLogos || []).filter((l) => l.imageUrl);

    return (
      <div className="-mt-5">
        {homepageFaqJsonLd && (
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{ __html: JSON.stringify(homepageFaqJsonLd) }}
          />
        )}
        {/* 1. Full-bleed Hero */}
        <section className="vb-full-bleed relative min-h-[380px] sm:min-h-[450px] bg-gradient-to-r from-[#13171b] via-[#242b33] to-[#2c3540] flex items-center">
          <div className="w-full max-w-[1520px] mx-auto px-4 sm:px-6 lg:px-8 py-12">
            <div className="max-w-[560px] rounded-[4px] bg-[rgba(19,23,27,0.55)] border border-white/10 p-6 sm:p-8 space-y-4">
              <div className="vb-eyebrow">WELCOME TO</div>
              <h1 className="text-[32px] sm:text-[48px] font-bold text-white leading-[1.1]">
                {resolvedSettings.businessName || 'Sign Today'}
              </h1>
              <p className="text-[14px] sm:text-[15px] text-[#e6e6e6] leading-relaxed">
                Trade large-format signage, roller banners, flags, exhibition stands and custom-printed materials.
              </p>
              <div className="pt-1 flex flex-wrap gap-3">
                <Link
                  href="/all-products"
                  className="inline-block px-5 py-2.5 rounded-[4px] bg-[var(--c-primary)] hover:bg-[var(--c-primary-dark)] text-[#13171b] text-[13px] font-bold transition-colors shadow-md"
                >
                  Browse Full Range
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* 2. What's New */}
        {newProducts.length > 0 && (
          <div className="vb-full-bleed py-10">
            <SectionReveal className="max-w-[1520px] mx-auto px-4 sm:px-6 lg:px-8 space-y-4">
              <div className="space-y-1">
                <div className="vb-eyebrow">WHAT&apos;S NEW</div>
                <h2 className="vb-section-h2">Some of our latest additions</h2>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                {newProducts.slice(0, 4).map((p) => (
                  <ProductTile key={p.id || p.slug} product={p} />
                ))}
              </div>
            </SectionReveal>
          </div>
        )}

        {/* 3. Shop by Department (darker band) */}
        {fallbackDepts.length > 0 && (
          <div className="vb-full-bleed bg-[var(--c-secondary)] py-10">
            <SectionReveal className="max-w-[1520px] mx-auto px-4 sm:px-6 lg:px-8 space-y-4">
              <div className="space-y-1">
                <div className="vb-eyebrow">LOOK THROUGH THE RANGE</div>
                <h2 className="vb-section-h2">Shop by department</h2>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                {fallbackDepts.map((dept) => (
                  <Link
                    key={dept.label}
                    href={dept.href}
                    className="px-4 py-3.5 rounded-[4px] bg-[var(--c-primary)] hover:bg-[var(--c-primary-dark)] text-[#13171b] text-[13px] font-bold text-center shadow-lg transition-colors flex items-center justify-center"
                  >
                    {dept.label}
                  </Link>
                ))}
              </div>
            </SectionReveal>
          </div>
        )}

        {/* 4. Popular Products (6-col × 2 rows) */}
        {popularGridProducts.length > 0 && (
          <div className="vb-full-bleed py-10">
            <SectionReveal className="max-w-[1520px] mx-auto px-4 sm:px-6 lg:px-8 space-y-4">
              <div className="space-y-1">
                <div className="vb-eyebrow">LOOKING FOR INSPIRATION?</div>
                <h2 className="vb-section-h2">Some of our popular products</h2>
              </div>
              <div className="grid grid-cols-2 min-[600px]:grid-cols-3 min-[900px]:grid-cols-4 min-[1200px]:grid-cols-6 gap-4">
                {popularGridProducts.map((p) => (
                  <ProductTile key={p.id || p.slug} product={p} />
                ))}
              </div>
            </SectionReveal>
          </div>
        )}

        {/* 5. Trust Logos */}
        {trustLogos.length > 0 && (
          <div className="vb-full-bleed py-10">
            <SectionReveal className="max-w-[1520px] mx-auto px-4 sm:px-6 lg:px-8 space-y-4">
              <div className="space-y-1">
                <div className="vb-eyebrow">WE&apos;VE PRINTED FOR SOME WELL-KNOWN BRANDS</div>
                <h2 className="vb-section-h2">Trusted to print on behalf of our trade customers for...</h2>
              </div>
              <div className="flex flex-wrap items-center justify-around gap-8 py-4">
                {trustLogos.map((logo, idx) => (
                  <img
                    key={logo.id || idx}
                    src={toCdnUrl(logo.imageUrl)}
                    alt={logo.name}
                    loading="lazy"
                    decoding="async"
                    className="h-9 w-auto object-contain brightness-0 invert opacity-85 hover:opacity-100 transition-opacity"
                  />
                ))}
              </div>
            </SectionReveal>
          </div>
        )}
      </div>
    );
  }

  const firstIsHero =
    activeSections[0]?.type === 'hero_slider' || activeSections[0]?.type === 'hero';

  return (
    <div className={firstIsHero ? '-mt-5' : ''}>
      {homepageFaqJsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(homepageFaqJsonLd) }}
        />
      )}
      {activeSections.map((section, idx) => {
        const key = section.id || `${section.type}-${idx}`;
        const eyebrow = section.eyebrow;
        const heading = section.heading || section.title;
        const bandClass = getBandBgClass(section.band);

        /* 0. B1 Hero Slider (always full-bleed with 4 overlapping selector cards) */
        if (section.type === 'hero_slider') {
          return (
            <div key={key} className="pb-6">
              <HeroSlider
                slides={section.heroSlides || []}
                autoAdvanceMs={section.autoAdvanceMs ?? 7000}
              />
            </div>
          );
        }

        /* 1. Single Hero section (always full-bleed) */
        if (section.type === 'hero') {
          const overlap = (section.overlapCards || []).slice(0, 4);
          const buttons =
            section.heroButtons && section.heroButtons.length > 0
              ? section.heroButtons
              : section.buttonText && section.buttonUrl
              ? [{ label: section.buttonText, href: section.buttonUrl, action: 'link' as const }]
              : [];

          return (
            <section key={key} className="vb-full-bleed relative pb-6">
              <div className="relative min-h-[380px] sm:h-[450px] w-full overflow-hidden flex items-center bg-[#13171b]">
                {section.imageUrl && (
                  <img
                    src={toCdnUrl(section.imageUrl)}
                    alt={heading || 'Hero banner'}
                    fetchPriority={idx === 0 ? 'high' : 'auto'}
                    loading={idx === 0 ? 'eager' : 'lazy'}
                    decoding="async"
                    className="absolute inset-0 h-full w-full object-cover object-center"
                  />
                )}
                <div
                  className="absolute inset-0"
                  style={{
                    background:
                      'linear-gradient(90deg, rgba(19,23,27,0.88) 0%, rgba(19,23,27,0.55) 55%, rgba(19,23,27,0.22) 100%)',
                  }}
                />
                <div className="relative z-10 w-full max-w-[1520px] mx-auto px-4 sm:px-6 lg:px-8 pb-8">
                  <div className="max-w-[560px] rounded-[4px] bg-[rgba(19,23,27,0.55)] backdrop-blur-[2px] border border-white/10 p-6 sm:p-7 space-y-3.5 shadow-2xl">
                    {eyebrow && <div className="vb-eyebrow">{eyebrow}</div>}
                    {heading && (
                      <h1 className="text-[30px] sm:text-[48px] font-bold text-white leading-[1.1]">
                        {heading}
                      </h1>
                    )}
                    {(section.body || section.subtitle) && (
                      <p className="text-[14px] sm:text-[15px] text-[#e6e6e6] leading-relaxed">
                        {section.body || section.subtitle}
                      </p>
                    )}
                    {buttons.length > 0 && (
                      <div className="flex flex-wrap gap-3 pt-1.5">
                        {buttons.map((btn, bIdx) =>
                          btn.action === 'calculator' ? (
                            <CalculatorActionButton key={bIdx} label={btn.label} />
                          ) : (
                            <Link
                              key={bIdx}
                              href={btn.href || '/'}
                              className="px-5 py-2.5 rounded-[4px] bg-[var(--c-primary)] hover:bg-[var(--c-primary-dark)] text-[#13171b] text-[13px] font-bold transition-colors shadow-md"
                            >
                              {btn.label}
                            </Link>
                          )
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {overlap.length > 0 && (
                <div className="relative z-20 max-w-[1520px] mx-auto px-4 sm:px-6 lg:px-8 -mt-[52px] grid grid-cols-2 lg:grid-cols-4 gap-4">
                  {overlap.map((card, cIdx) => (
                    <Link
                      key={cIdx}
                      href={card.href || '#'}
                      className="group relative h-[105px] rounded-[4px] overflow-hidden bg-[#13171b] border border-white/25 hover:border-[var(--c-primary)] shadow-xl transition-all"
                    >
                      {card.imageUrl && (
                        <img
                          src={toCdnUrl(card.imageUrl)}
                          alt={card.title}
                          loading="eager"
                          decoding="async"
                          className="h-full w-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                        />
                      )}
                      <div
                        className="absolute inset-0"
                        style={{
                          background:
                            'linear-gradient(180deg, rgba(19,23,27,0.08) 25%, rgba(19,23,27,0.88) 100%)',
                        }}
                      />
                      <div className="absolute inset-x-0 bottom-0 p-2.5 text-[13px] font-bold text-white group-hover:text-[var(--c-primary)] transition-colors">
                        {card.title}
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </section>
          );
        }

        /* 2. Feature Cards (e.g. What's New — 4 large cards) */
        if (section.type === 'feature_cards') {
          const cols = section.columns || 4;
          const colClass =
            cols === 2
              ? 'grid-cols-1 sm:grid-cols-2'
              : cols === 3
              ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
              : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4';
          const manualCards = section.featureCards || [];
          const resolvedProds =
            manualCards.length === 0 ? resolveSectionProducts(section).slice(0, cols) : [];
          if (manualCards.length === 0 && resolvedProds.length === 0) return null;

          return (
            <div key={key} className={`vb-full-bleed ${bandClass} py-10`}>
              <SectionReveal className="max-w-[1520px] mx-auto px-4 sm:px-6 lg:px-8 space-y-4">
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
                          descriptionOverride={c.description || c.subtitle}
                          imageOverride={c.imageUrl}
                          hrefOverride={c.href}
                          priceLabelOverride=""
                        />
                      ))
                    : resolvedProds.map((p) => (
                        <ProductTile key={p.id || p.slug} product={p} />
                      ))}
                </div>
              </SectionReveal>
            </div>
          );
        }

        /* 3. Department Buttons (6 orange buttons in one row) */
        if (section.type === 'department_buttons') {
          const btns = section.departmentButtons || [];
          if (btns.length === 0) return null;
          return (
            <div key={key} className={`vb-full-bleed ${bandClass} py-10`}>
              <SectionReveal className="max-w-[1520px] mx-auto px-4 sm:px-6 lg:px-8 space-y-4">
                {(eyebrow || heading) && (
                  <div className="space-y-1">
                    {eyebrow && <div className="vb-eyebrow">{eyebrow}</div>}
                    {heading && <h2 className="vb-section-h2">{heading}</h2>}
                  </div>
                )}
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                  {btns.map((b, bIdx) => {
                    const linkedNav = b.navItemId ? navById.get(b.navItemId) : undefined;
                    const resolvedHref = linkedNav?.href || b.href || '#';
                    return (
                      <Link
                        key={bIdx}
                        href={resolvedHref}
                        className="px-4 py-3.5 rounded-[4px] bg-[var(--c-primary)] hover:bg-[var(--c-primary-dark)] text-[#13171b] text-[13px] font-bold text-center shadow-lg transition-colors flex items-center justify-center leading-tight"
                      >
                        {b.label || linkedNav?.label}
                      </Link>
                    );
                  })}
                </div>
              </SectionReveal>
            </div>
          );
        }

        /* 4. Product Grid (6-col × 2 rows = 12 cards, preserving picked order) */
        if (
          section.type === 'product_grid' ||
          section.type === 'tile_grid_4' ||
          section.type === 'grid_8_tiles' ||
          section.type === 'horizontal_scroll'
        ) {
          const limit =
            section.maxTiles ||
            (section.rows ? section.rows * (section.columns || 6) : 12);
          const list = resolveSectionProducts(section).slice(0, limit);
          if (list.length === 0) return null;
          return (
            <div key={key} className={`vb-full-bleed ${bandClass} py-10`}>
              <SectionReveal className="max-w-[1520px] mx-auto px-4 sm:px-6 lg:px-8 space-y-4">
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
              </SectionReveal>
            </div>
          );
        }

        /* 5. USP Row (B4: 40px white outline icons, 16px bold title, 13px grey body) */
        if (section.type === 'usp_row') {
          const items = section.uspItems || [];
          if (items.length === 0) return null;
          return (
            <div
              key={key}
              className={`vb-full-bleed ${bandClass} py-10 ${
                section.showDivider ? 'border-y border-white/10' : ''
              }`}
            >
              <SectionReveal className="max-w-[1520px] mx-auto px-4 sm:px-6 lg:px-8 space-y-5">
                {(eyebrow || section.heading) && (
                  <div className="space-y-1">
                    {eyebrow && <div className="vb-eyebrow">{eyebrow}</div>}
                    {section.heading && <h2 className="vb-section-h2">{section.heading}</h2>}
                  </div>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                  {items.map((u, uIdx) => {
                    const text = u.body || u.subtitle || '';
                    return (
                      <div key={uIdx} className="flex flex-col items-start gap-2.5">
                        <div className="shrink-0">{renderUspIcon(u.icon)}</div>
                        <h3 className="text-[16px] font-bold text-white leading-snug">
                          {u.title}
                        </h3>
                        {text && (
                          <p className="text-[13px] text-[#cccccc] leading-relaxed">
                            {text}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </SectionReveal>
            </div>
          );
        }

        /* 6. Brand Logo Strip (B4: optional continuous marquee + white monochrome filter) */
        if (section.type === 'logo_strip') {
          const logos = (section.logoStripItems || []).filter((l) => l.imageUrl);
          if (logos.length === 0) return null;
          const isMarquee = section.animate === 'marquee' || section.logoCarousel === true;
          const isMonochrome = section.monochrome !== false;
          const duration = Math.max(10, Number(section.speedSeconds) || 40);
          const imgClass = `h-9 sm:h-10 w-auto object-contain opacity-85 hover:opacity-100 transition-opacity ${
            isMonochrome ? 'brightness-0 invert' : ''
          }`;

          const renderLogoItem = (
            logo: { imageUrl: string; alt: string; url?: string },
            lIdx: number,
            keyPrefix: string
          ) =>
            logo.url ? (
              <a
                key={`${keyPrefix}-${lIdx}`}
                href={logo.url}
                target="_blank"
                rel="noopener noreferrer"
                className="shrink-0 px-6 flex items-center justify-center"
              >
                <img
                  src={toCdnUrl(logo.imageUrl)}
                  alt={logo.alt}
                  loading="lazy"
                  decoding="async"
                  className={imgClass}
                />
              </a>
            ) : (
              <div
                key={`${keyPrefix}-${lIdx}`}
                className="shrink-0 px-6 flex items-center justify-center"
              >
                <img
                  src={toCdnUrl(logo.imageUrl)}
                  alt={logo.alt}
                  loading="lazy"
                  decoding="async"
                  className={imgClass}
                />
              </div>
            );

          return (
            <div key={key} className={`vb-full-bleed ${bandClass} py-10`}>
              <SectionReveal className="max-w-[1520px] mx-auto px-4 sm:px-6 lg:px-8 space-y-5">
                {(eyebrow || heading) && (
                  <div className="space-y-1">
                    {eyebrow && <div className="vb-eyebrow">{eyebrow}</div>}
                    {heading && <h2 className="vb-section-h2">{heading}</h2>}
                  </div>
                )}

                {isMarquee ? (
                  <div className="vb-marquee-wrap overflow-hidden py-3">
                    <div
                      className="vb-marquee-track items-center"
                      style={{ '--marquee-duration': `${duration}s` } as React.CSSProperties}
                    >
                      <div className="flex items-center shrink-0">
                        {logos.map((logo, lIdx) => renderLogoItem(logo, lIdx, 'a'))}
                      </div>
                      <div className="flex items-center shrink-0" aria-hidden="true">
                        {logos.map((logo, lIdx) => renderLogoItem(logo, lIdx, 'b'))}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center justify-around gap-y-6 py-3">
                    {logos.map((logo, lIdx) => renderLogoItem(logo, lIdx, 's'))}
                  </div>
                )}
              </SectionReveal>
            </div>
          );
        }

        /* 7. CTA Band (full-bleed orange torn-paper or solid band) */
        if (section.type === 'cta_band') {
          const ctaBtns =
            section.ctaButtons && section.ctaButtons.length > 0
              ? section.ctaButtons
              : section.buttonText && section.buttonUrl
              ? [{ label: section.buttonText, href: section.buttonUrl, action: 'link' as const }]
              : [];

          return (
            <section
              key={key}
              className={`vb-full-bleed ${
                section.ctaStyle === 'solid'
                  ? 'bg-[var(--c-primary)] text-[#13171b]'
                  : 'vb-torn-band'
              } py-10 px-6 text-center my-4`}
            >
              <div className="max-w-[1520px] mx-auto space-y-3">
                {eyebrow && (
                  <div className="text-[11px] font-bold uppercase tracking-[3px] text-[#13171b]/80">
                    {eyebrow}
                  </div>
                )}
                {heading && (
                  <h2 className="text-2xl sm:text-3xl font-bold text-[#13171b]">{heading}</h2>
                )}
                {(section.body || section.subtitle) && (
                  <p className="text-sm text-[#13171b]/90 max-w-2xl mx-auto">
                    {section.body || section.subtitle}
                  </p>
                )}
                {ctaBtns.length > 0 && (
                  <div className="pt-2 flex flex-wrap justify-center gap-3">
                    {ctaBtns.map((b, bIdx) =>
                      b.action === 'calculator' ? (
                        <CalculatorActionButton
                          key={bIdx}
                          label={b.label}
                          className="inline-block px-6 py-3 rounded-[4px] bg-[#13171b] hover:bg-[#242b33] text-white text-[13px] font-bold transition-colors shadow-md cursor-pointer"
                        />
                      ) : (
                        <Link
                          key={bIdx}
                          href={b.href || '/contact'}
                          className="inline-block px-6 py-3 rounded-[4px] bg-[#13171b] hover:bg-[#242b33] text-white text-[13px] font-bold transition-colors shadow-md"
                        >
                          {b.label}
                        </Link>
                      )
                    )}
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
