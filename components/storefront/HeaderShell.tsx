'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { CategoryConfig, Product, SiteSettings } from '@/lib/types';
import { DEFAULT_NAV_CATEGORIES, isPlaceholderValue } from '@/lib/siteSettings';
import { slugify } from '@/lib/utils';
import { useStorefront } from './StorefrontContext';
import { ChevronDown, Menu, X, Mail } from 'lucide-react';

interface HeaderShellProps {
  categories: CategoryConfig[];
  products: Product[];
  settings: SiteSettings;
}

const RIGHT_NAV_ITEMS = [
  { label: 'Artwork', href: '/artwork-guides' },
  { label: 'Reseller Resources', href: '/reseller-resources' },
  { label: 'FAQs', href: '/faqs' },
  { label: 'Contact', href: '/contact-us' },
];

export function HeaderShell({ categories, products, settings }: HeaderShellProps) {
  const pathname = usePathname() || '/';
  const { breadcrumbs } = useStorefront();
  const [hoveredCat, setHoveredCat] = useState<string | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [expandedMobileCat, setExpandedMobileCat] = useState<string | null>(null);

  // Merge CMS nav categories with Venture Banners structure fallback when empty
  const navCategories = useMemo(() => {
    const activeCats = (categories || []).filter(
      (c) => c && c.name && c.showInNav !== false && c.navSide !== 'right'
    );
    const source = activeCats.length > 0 ? activeCats : DEFAULT_NAV_CATEGORIES;
    return [...source].sort((a, b) => (a.navOrder ?? 99) - (b.navOrder ?? 99));
  }, [categories]);

  const activeCategoryObj = useMemo(
    () => navCategories.find((c) => c.name === hoveredCat) || null,
    [navCategories, hoveredCat]
  );

  const salesEmail = !isPlaceholderValue(settings.emails?.sales)
    ? settings.emails.sales
    : !isPlaceholderValue(settings.emails?.artwork)
    ? settings.emails.artwork
    : '';

  const phoneDisplay = !isPlaceholderValue(settings.phone) ? settings.phone : '';

  // Derive default breadcrumbs on inner pages if page didn't set custom breadcrumbs
  const autoBreadcrumbs = useMemo(() => {
    if (pathname === '/') return [];
    if (breadcrumbs && breadcrumbs.length > 0) return breadcrumbs;
    const segments = pathname.split('/').filter(Boolean);
    const crumbs: Array<{ label: string; href?: string }> = [{ label: 'Home', href: '/' }];
    let acc = '';
    segments.forEach((seg, idx) => {
      acc += `/${seg}`;
      const label = decodeURIComponent(seg)
        .replace(/-/g, ' ')
        .replace(/\b\w/g, (ch) => ch.toUpperCase());
      crumbs.push({
        label,
        href: idx < segments.length - 1 ? acc : undefined,
      });
    });
    return crumbs;
  }, [pathname, breadcrumbs]);

  const getProductHref = (slugOrUrl?: string) => {
    if (!slugOrUrl) return '/all-products';
    if (slugOrUrl.startsWith('/') || slugOrUrl.startsWith('http')) return slugOrUrl;
    const matched = products.find((p) => p.slug === slugOrUrl || p.id === slugOrUrl);
    if (matched?.kind === 'material') return `/materials/${encodeURIComponent(slugOrUrl)}`;
    return `/product/${encodeURIComponent(slugOrUrl)}`;
  };

  return (
    <>
      {/* 1. White Logo Strip */}
      <div className="bg-[var(--header-strip)] text-[#2c2d30] border-b border-slate-200">
        <div className="max-w-[1260px] mx-auto px-3 sm:px-4 py-2.5 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5 shrink-0">
            {settings.logoUrl && !isPlaceholderValue(settings.logoUrl) ? (
              <img
                src={settings.logoUrl}
                alt={settings.businessName || 'Sign Today'}
                className="h-10 sm:h-12 w-auto object-contain"
              />
            ) : (
              <div className="flex items-center gap-2">
                <div className="bg-[var(--bg-panel)] text-white font-extrabold px-2.5 py-1.5 text-lg tracking-tight leading-none rounded-xs">
                  SIGN<span className="text-[var(--accent)]">TODAY</span>
                </div>
                {settings.tradeOnly && (
                  <span className="hidden sm:inline-block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Trade Large-Format Print
                  </span>
                )}
              </div>
            )}
          </Link>

          <div className="flex items-center gap-4 text-xs">
            {phoneDisplay && (
              <a
                href={`tel:${phoneDisplay.replace(/[^0-9+]/g, '')}`}
                data-loc="header"
                className="hidden sm:inline-flex items-center font-bold text-[#2c2d30] hover:text-[var(--accent)] transition-colors"
              >
                {phoneDisplay}
              </a>
            )}
            {salesEmail && (
              <a
                href={`mailto:${salesEmail}`}
                className="inline-flex items-center gap-1.5 font-semibold text-[#2c2d30] hover:text-[var(--accent)] transition-colors"
              >
                <Mail className="h-3.5 w-3.5 text-[var(--accent)]" />
                <span className="truncate max-w-[200px] sm:max-w-none">{salesEmail}</span>
              </a>
            )}
            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-label="Toggle navigation menu"
              className="lg:hidden p-1.5 rounded bg-[var(--bg-panel)] text-white cursor-pointer"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>
      </div>

      {/* 2. Sticky Dark Navigation Bar with Orange Bottom Border */}
      <nav
        className="sticky top-0 z-40 bg-[var(--bg-panel)] border-b-[3px] border-[var(--accent)] shadow-md"
        onMouseLeave={() => setHoveredCat(null)}
      >
        <div className="max-w-[1260px] mx-auto px-3 sm:px-4">
          {/* Desktop Navigation */}
          <div className="hidden lg:flex items-center justify-between text-[12px] font-bold">
            {/* Left items: Home + CMS Categories */}
            <div className="flex items-center">
              <Link
                href="/"
                className={`px-3 py-2.5 transition-colors whitespace-nowrap ${
                  pathname === '/'
                    ? 'bg-[var(--accent)] text-white'
                    : 'text-[var(--text)] hover:bg-[var(--bg-card)] hover:text-white'
                }`}
              >
                Home
              </Link>

              {navCategories.map((cat) => {
                const catSlug = cat.slug || slugify(cat.name);
                const catHref = `/category/${encodeURIComponent(cat.name)}`;
                const isActive =
                  pathname.toLowerCase().includes(`/category/${catSlug}`) ||
                  pathname.toLowerCase().includes(`/category/${encodeURIComponent(cat.name).toLowerCase()}`) ||
                  (cat.name.toLowerCase() === 'materials' && pathname.startsWith('/materials'));

                const hasGroups = Array.isArray(cat.menuGroups) && cat.menuGroups.length > 0;
                const hasProducts = products.some(
                  (p) => p.category.toLowerCase() === cat.name.toLowerCase()
                );

                return (
                  <div
                    key={cat.name}
                    onMouseEnter={() => setHoveredCat(hasGroups || hasProducts ? cat.name : null)}
                    className="relative"
                  >
                    <Link
                      href={catHref}
                      className={`inline-flex items-center gap-1 px-3 py-2.5 transition-colors whitespace-nowrap ${
                        isActive || hoveredCat === cat.name
                          ? 'bg-[var(--accent)] text-white'
                          : 'text-[var(--text)] hover:bg-[var(--bg-card)] hover:text-white'
                      }`}
                    >
                      <span>{cat.name}</span>
                      {(hasGroups || hasProducts) && (
                        <ChevronDown className="h-3 w-3 opacity-75" />
                      )}
                    </Link>
                  </div>
                );
              })}
            </div>

            {/* Right items */}
            <div className="flex items-center">
              {RIGHT_NAV_ITEMS.map((item) => {
                const isActive = pathname === item.href || pathname.startsWith(`${item.href}/`);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onMouseEnter={() => setHoveredCat(null)}
                    className={`px-3 py-2.5 transition-colors whitespace-nowrap ${
                      isActive
                        ? 'bg-[var(--accent)] text-white'
                        : 'text-[var(--text-muted)] hover:bg-[var(--bg-card)] hover:text-white'
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </div>
          </div>
        </div>

        {/* Full-Width Desktop Mega Menu Panel */}
        {activeCategoryObj && (
          <div className="hidden lg:block absolute left-0 right-0 top-full bg-[var(--bg-card)] border-t border-black/20 border-b-[3px] border-b-[var(--accent)] shadow-2xl z-50">
            <div className="max-w-[1260px] mx-auto px-4 py-5">
              {activeCategoryObj.menuGroups && activeCategoryObj.menuGroups.length > 0 ? (
                <div
                  className="grid gap-6"
                  style={{
                    gridTemplateColumns: `repeat(${Math.min(
                      5,
                      Math.max(3, activeCategoryObj.menuGroups.length)
                    )}, minmax(0, 1fr))`,
                  }}
                >
                  {[...activeCategoryObj.menuGroups]
                    .sort((a, b) => (a.order ?? 99) - (b.order ?? 99))
                    .map((group) => (
                      <div key={group.title}>
                        <div className="text-[13px] font-bold text-white border-b border-white/15 pb-1.5 mb-2">
                          {group.title}
                        </div>
                        <ul className="space-y-1.5">
                          {group.items.map((item, idx) => (
                            <li key={`${item.label}-${idx}`}>
                              <Link
                                href={getProductHref(item.url || item.productSlug)}
                                onClick={() => setHoveredCat(null)}
                                className="inline-flex items-center gap-1.5 text-[12px] text-[var(--text-muted)] hover:text-[var(--accent)] transition-colors"
                              >
                                <span>{item.label}</span>
                                {item.isNew && (
                                  <span className="px-1.5 py-0.5 text-[9px] font-extrabold uppercase bg-[var(--success)] text-[#1f2400] rounded-xs leading-none">
                                    NEW
                                  </span>
                                )}
                              </Link>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                </div>
              ) : (
                <div className="grid grid-cols-4 gap-4">
                  {products
                    .filter((p) => p.category.toLowerCase() === activeCategoryObj.name.toLowerCase())
                    .slice(0, 12)
                    .map((prod) => (
                      <Link
                        key={prod.id || prod.slug}
                        href={
                          prod.kind === 'material'
                            ? `/materials/${encodeURIComponent(prod.slug)}`
                            : `/product/${encodeURIComponent(prod.slug)}`
                        }
                        onClick={() => setHoveredCat(null)}
                        className="inline-flex items-center gap-1.5 text-[12px] text-[var(--text-muted)] hover:text-[var(--accent)]"
                      >
                        <span>{prod.title}</span>
                        {prod.isNew && (
                          <span className="px-1.5 py-0.5 text-[9px] font-extrabold uppercase bg-[var(--success)] text-[#1f2400] rounded-xs leading-none">
                            NEW
                          </span>
                        )}
                      </Link>
                    ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Mobile Accordion Drawer */}
        {mobileOpen && (
          <div className="lg:hidden bg-[var(--bg-card)] border-t border-white/10 max-h-[80vh] overflow-y-auto">
            <div className="divide-y divide-white/10">
              <Link
                href="/"
                onClick={() => setMobileOpen(false)}
                className="block px-4 py-3 text-sm font-bold text-white hover:bg-[var(--accent)]"
              >
                Home
              </Link>
              {navCategories.map((cat) => {
                const isExpanded = expandedMobileCat === cat.name;
                const hasGroups = Array.isArray(cat.menuGroups) && cat.menuGroups.length > 0;
                return (
                  <div key={cat.name}>
                    <div className="flex items-center justify-between px-4 py-3">
                      <Link
                        href={`/category/${encodeURIComponent(cat.name)}`}
                        onClick={() => setMobileOpen(false)}
                        className="text-sm font-bold text-white flex-1"
                      >
                        {cat.name}
                      </Link>
                      {hasGroups && (
                        <button
                          type="button"
                          onClick={() => setExpandedMobileCat(isExpanded ? null : cat.name)}
                          className="p-1 text-white cursor-pointer"
                          aria-label={`Expand ${cat.name}`}
                        >
                          <ChevronDown
                            className={`h-4 w-4 transition-transform ${isExpanded ? 'rotate-180' : ''}`}
                          />
                        </button>
                      )}
                    </div>
                    {isExpanded && hasGroups && (
                      <div className="bg-[var(--bg-card-2)] px-4 py-2.5 space-y-3">
                        {cat.menuGroups!.map((group) => (
                          <div key={group.title}>
                            <div className="text-xs font-bold text-[var(--accent)] mb-1">
                              {group.title}
                            </div>
                            <ul className="space-y-1 pl-2">
                              {group.items.map((item, idx) => (
                                <li key={idx}>
                                  <Link
                                    href={getProductHref(item.url || item.productSlug)}
                                    onClick={() => setMobileOpen(false)}
                                    className="inline-flex items-center gap-1.5 text-xs text-[var(--text-muted)] py-0.5"
                                  >
                                    <span>{item.label}</span>
                                    {item.isNew && (
                                      <span className="px-1 py-0.5 text-[9px] font-bold bg-[var(--success)] text-[#1f2400] rounded-xs leading-none">
                                        NEW
                                      </span>
                                    )}
                                  </Link>
                                </li>
                              ))}
                            </ul>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
              {RIGHT_NAV_ITEMS.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className="block px-4 py-3 text-sm font-bold text-[var(--text-muted)] hover:bg-[var(--accent)] hover:text-white"
                >
                  {item.label}
                </Link>
              ))}
            </div>
          </div>
        )}
      </nav>

      {/* 3. Optional CMS Announcement Strip */}
      {settings.announcement && !isPlaceholderValue(settings.announcement) && (
        <div className="bg-[#232528] text-[var(--text-muted)] text-xs py-1.5 px-4 text-center border-b border-white/10">
          {settings.announcement}
        </div>
      )}

      {/* 4. Orange Breadcrumb Bar on inner pages */}
      {autoBreadcrumbs.length > 0 && (
        <div className="bg-[var(--accent)] text-white">
          <div className="max-w-[1260px] mx-auto px-3 sm:px-4 py-1.5 text-[12px] font-semibold flex flex-wrap items-center gap-1.5">
            {autoBreadcrumbs.map((crumb, idx) => (
              <React.Fragment key={`${crumb.label}-${idx}`}>
                {idx > 0 && <span className="opacity-80">&raquo;</span>}
                {crumb.href ? (
                  <Link href={crumb.href} className="hover:underline">
                    {crumb.label}
                  </Link>
                ) : (
                  <span className="font-bold">{crumb.label}</span>
                )}
              </React.Fragment>
            ))}
          </div>
        </div>
      )}
    </>
  );
}
