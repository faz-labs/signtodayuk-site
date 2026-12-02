'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { CategoryConfig, NavColumn, NavGroup, NavItem, NavLink, Product, SiteSettings } from '@/lib/types';
import { isPlaceholderValue } from '@/lib/siteSettings';
import { slugify } from '@/lib/utils';
import { useStorefront } from './StorefrontContext';
import { ChevronDown, Menu, X, Mail } from 'lucide-react';

interface HeaderShellProps {
  navigation?: NavItem[];
  categories: CategoryConfig[];
  products: Product[];
  settings: SiteSettings;
}

export function HeaderShell({
  navigation = [],
  categories,
  products,
  settings,
}: HeaderShellProps) {
  const pathname = usePathname() || '/';
  const { breadcrumbs } = useStorefront();
  const [hoveredNavId, setHoveredNavId] = useState<string | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [expandedMobileId, setExpandedMobileId] = useState<string | null>(null);
  const [isScrolled, setIsScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setIsScrolled(window.scrollY > 82);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const resolveLinkHref = (link: NavLink): string => {
    const t = link.target;
    if (!t) return '#';
    if (t.url) return t.url;
    const id = t.id || '';
    switch (t.type) {
      case 'product':
        return id ? `/product/${encodeURIComponent(id)}` : '/all-products';
      case 'material':
        return id ? `/materials/${encodeURIComponent(id)}` : '/materials';
      case 'category':
        return id ? `/products/${encodeURIComponent(id)}` : '/all-products';
      case 'page':
        return id ? `/${id.replace(/^\/+/, '')}` : '/';
      default:
        return id || '#';
    }
  };

  // Build Category -> Subcategories -> Products mega menu columns cleanly across 1-4 columns
  const buildCategoryColumns = useMemo(() => {
    const activeProducts = (products || []).filter(
      (p) => p && p.isActive !== false && p.title
    );

    return (cat: CategoryConfig): NavColumn[] => {
      const catSlug = cat.slug || slugify(cat.name);
      const catHref =
        cat.kind === 'material'
          ? `/materials/${encodeURIComponent(catSlug)}`
          : `/products/${encodeURIComponent(catSlug)}`;

      const catProducts = activeProducts.filter(
        (p) => (p.category || '').trim().toLowerCase() === cat.name.trim().toLowerCase()
      );

      // Gather ordered unique subcategory names: explicit CMS subcategories first, then product subcategories
      const subOrder: string[] = [];
      (cat.subcategories || []).forEach((s) => {
        const trimmed = s.trim();
        if (trimmed && !subOrder.some((x) => x.toLowerCase() === trimmed.toLowerCase())) {
          subOrder.push(trimmed);
        }
      });
      catProducts.forEach((p) => {
        const sub = (p.subcategory || '').trim();
        if (sub && !subOrder.some((x) => x.toLowerCase() === sub.toLowerCase())) {
          subOrder.push(sub);
        }
      });

      const toProductNavLink = (p: Product): NavLink => ({
        label: p.title,
        badge: p.isNew ? ('new' as const) : null,
        target: {
          type: p.kind === 'material' || cat.kind === 'material' ? 'material' : 'product',
          id: p.slug || p.id,
        },
      });

      const groups: NavGroup[] = [];
      const assignedProductIds = new Set<string>();

      subOrder.forEach((subName) => {
        const matching = catProducts.filter((p) => {
          const matches = (p.subcategory || '').trim().toLowerCase() === subName.toLowerCase();
          if (matches) assignedProductIds.add(p.id || p.slug);
          return matches;
        });
        groups.push({
          heading: subName,
          headingHref: `${catHref}#${slugify(subName)}`,
          links: matching.map(toProductNavLink),
        });
      });

      // Fallback bucket for products in this category without a subcategory assigned
      const uncategorized = catProducts.filter(
        (p) => !assignedProductIds.has(p.id || p.slug)
      );
      if (uncategorized.length > 0) {
        groups.push({
          heading: subOrder.length > 0 ? 'Other Products' : cat.name,
          headingHref: catHref,
          links: uncategorized.map(toProductNavLink),
        });
      }

      // Legacy manual menuGroups fallback only when neither subcategories nor products exist yet
      if (groups.length === 0 && Array.isArray(cat.menuGroups) && cat.menuGroups.length > 0) {
        (cat.menuGroups || [])
          .slice()
          .sort((a, b) => (a.order ?? 99) - (b.order ?? 99))
          .forEach((g) => {
            groups.push({
              heading: g.title,
              links: g.items.map((item) => {
                const matched = activeProducts.find(
                  (p) => p.slug === item.productSlug || p.id === item.productSlug
                );
                const targetType: NavLink['target']['type'] = item.url
                  ? 'url'
                  : matched?.kind === 'material'
                  ? 'material'
                  : 'product';
                return {
                  label: item.label,
                  badge: item.isNew ? ('new' as const) : null,
                  target: {
                    type: targetType,
                    id: item.productSlug,
                    url: item.url,
                  },
                };
              }),
            });
          });
      }

      if (groups.length === 0) return [];

      // Place groups into explicit CMS columns (1-4) or auto-distribute evenly across up to 4 columns
      const buckets: NavGroup[][] = [[], [], [], []];
      const subCols = cat.subcategoryColumns || {};
      const defaultColCount = Math.min(4, Math.max(1, groups.length >= 4 ? 3 : groups.length));

      groups.forEach((g, gIdx) => {
        const explicitCol = subCols[g.heading];
        const colIdx =
          explicitCol && explicitCol >= 1 && explicitCol <= 4
            ? explicitCol - 1
            : gIdx % defaultColCount;
        buckets[colIdx].push(g);
      });

      return buckets
        .filter((colGroups) => colGroups.length > 0)
        .map((colGroups) => ({ groups: colGroups }));
    };
  }, [products]);

  // Use CMS navigation collection when populated; fallback gracefully to CMS categories + headerRightLinks
  const activeNavItems = useMemo<NavItem[]>(() => {
    const cmsNav = (navigation || [])
      .filter((n) => n && n.isActive !== false && n.label)
      .sort((a, b) => (a.order ?? 99) - (b.order ?? 99));

    if (cmsNav.length > 0) {
      // Enrich CMS nav items that reference a Category when their columns are empty
      return cmsNav.map((item) => {
        const hasConfiguredColumns = (item.columns || []).some((c) => (c.groups?.length || 0) > 0);
        if (hasConfiguredColumns || item.menuType === 'dropdown') return item;
        const matchedCat = (categories || []).find(
          (c) =>
            c.name.toLowerCase() === item.label.trim().toLowerCase() ||
            item.href?.endsWith(`/${c.slug || slugify(c.name)}`)
        );
        if (!matchedCat) return item;
        const autoCols = buildCategoryColumns(matchedCat);
        if (autoCols.length === 0) return item;
        return {
          ...item,
          menuType: 'mega' as const,
          columns: autoCols,
        };
      });
    }

    const generated: NavItem[] = [
      {
        id: 'home',
        label: 'Home',
        href: '/',
        position: 'left',
        order: 0,
        isActive: true,
        menuType: 'none',
      },
    ];

    (categories || [])
      .filter((c) => c && c.name && c.showInNav !== false)
      .sort((a, b) => (a.navOrder ?? a.order ?? 99) - (b.navOrder ?? b.order ?? 99))
      .forEach((cat, idx) => {
        const catSlug = cat.slug || slugify(cat.name);
        const catHref =
          cat.kind === 'material'
            ? `/materials/${encodeURIComponent(catSlug)}`
            : `/products/${encodeURIComponent(catSlug)}`;
        const columns = buildCategoryColumns(cat);

        generated.push({
          id: `cat-${cat.id || catSlug}`,
          label: cat.name,
          href: catHref,
          position: cat.navSide === 'right' ? 'right' : 'left',
          order: idx + 1,
          isActive: true,
          menuType: columns.length > 0 ? 'mega' : 'none',
          columns,
        });
      });

    (settings.headerRightLinks || [])
      .filter((l) => l.label && l.href)
      .forEach((lnk, idx) => {
        generated.push({
          id: `right-${idx}`,
          label: lnk.label,
          href: lnk.href,
          position: 'right',
          order: 100 + idx,
          isActive: true,
          menuType: 'none',
        });
      });

    return generated;
  }, [navigation, categories, buildCategoryColumns, settings.headerRightLinks]);

  const leftItems = useMemo(
    () => activeNavItems.filter((n) => n.position !== 'right'),
    [activeNavItems]
  );
  const rightItems = useMemo(
    () => activeNavItems.filter((n) => n.position === 'right'),
    [activeNavItems]
  );

  const hoveredItem = useMemo(
    () => activeNavItems.find((n) => n.id === hoveredNavId) || null,
    [activeNavItems, hoveredNavId]
  );

  const salesEmail = !isPlaceholderValue(settings.emails?.sales)
    ? settings.emails.sales
    : !isPlaceholderValue(settings.emails?.artwork)
    ? settings.emails.artwork
    : '';

  const phoneDisplay = !isPlaceholderValue(settings.phone) ? settings.phone : '';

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

  const isNavItemActive = (item: NavItem) => {
    const href = item.href || '/';
    if (href === '/') return pathname === '/';
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  return (
    <>
      {/* 1. White Logo Strip (~82px height) */}
      <div className="bg-[var(--header-strip)] text-[var(--bg-panel)] border-b border-slate-200">
        <div className="w-full px-4 sm:px-8 lg:px-10 min-h-[82px] py-2 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-3 shrink-0">
            {settings.logoUrl && !isPlaceholderValue(settings.logoUrl) ? (
              <img
                src={settings.logoUrl}
                alt={settings.businessName || 'Sign Today'}
                className="h-14 sm:h-[70px] w-auto object-contain"
              />
            ) : (
              <div className="bg-[var(--bg-panel)] text-white font-black px-3 py-2 text-xl tracking-tight leading-none rounded-xs">
                {settings.businessName || 'SIGN TODAY'}
              </div>
            )}
          </Link>

          <div className="flex items-center gap-5 text-sm">
            {phoneDisplay && (
              <a
                href={`tel:${phoneDisplay.replace(/[^0-9+]/g, '')}`}
                data-loc="header"
                className="hidden sm:inline-flex items-center font-bold text-[var(--bg-panel)] hover:text-[var(--accent)] transition-colors"
              >
                {phoneDisplay}
              </a>
            )}
            {salesEmail && (
              <a
                href={`mailto:${salesEmail}`}
                className="inline-flex items-center gap-1.5 font-semibold text-[var(--bg-panel)] hover:text-[var(--accent)] transition-colors"
              >
                <Mail className="h-4 w-4 text-[var(--accent)] shrink-0" />
                <span className="truncate max-w-[210px] sm:max-w-none">{salesEmail}</span>
              </a>
            )}
            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-label="Toggle navigation menu"
              className="min-[900px]:hidden p-2 rounded bg-[var(--bg-nav)] text-white cursor-pointer"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>
      </div>

      {/* 2. Sticky Dark Navigation Bar (#242628, 3px orange bottom border) */}
      <nav
        className="sticky top-0 z-40 bg-[var(--bg-nav)] border-b-[3px] border-[var(--accent)] shadow-md"
        onMouseLeave={() => setHoveredNavId(null)}
      >
        <div className="w-full px-4 sm:px-8 lg:px-10">
          <div className="hidden min-[900px]:flex items-center justify-between text-xs font-semibold min-h-[42px]">
            {/* Left items (with compact square logo icon when sticky scrolled) */}
            <div className="flex items-center flex-wrap">
              {isScrolled && (
                <Link
                  href="/"
                  className="mr-1.5 flex items-center justify-center shrink-0"
                  title={settings.businessName || 'Sign Today'}
                >
                  {settings.logoIconUrl && !isPlaceholderValue(settings.logoIconUrl) ? (
                    <img
                      src={settings.logoIconUrl}
                      alt={settings.businessName || 'Sign Today'}
                      className="h-7 w-7 object-contain rounded-xs"
                    />
                  ) : (
                    <span className="h-7 w-7 rounded-xs bg-[var(--accent)] text-white font-black text-xs flex items-center justify-center">
                      {(settings.businessName || 'ST').slice(0, 2).toUpperCase()}
                    </span>
                  )}
                </Link>
              )}

              {leftItems.map((item) => {
                const active = isNavItemActive(item) || hoveredNavId === item.id;
                const hasMenu =
                  (item.menuType === 'mega' && (item.columns?.length || 0) > 0) ||
                  (item.menuType === 'dropdown' && (item.dropdownLinks?.length || 0) > 0);
                return (
                  <div
                    key={item.id}
                    onMouseEnter={() => setHoveredNavId(hasMenu ? item.id : null)}
                    className="relative"
                  >
                    <Link
                      href={item.href || '/'}
                      className={`inline-flex items-center gap-1 px-[13px] py-[10.4px] transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-[var(--accent)] text-white'
                          : 'text-white hover:bg-[var(--bg-raised)]'
                      }`}
                    >
                      <span>{item.label}</span>
                      {hasMenu && <ChevronDown className="h-3 w-3 opacity-80" />}
                    </Link>

                    {/* Plain vertical dropdown (e.g. Artwork) */}
                    {item.menuType === 'dropdown' &&
                      hoveredNavId === item.id &&
                      (item.dropdownLinks?.length || 0) > 0 && (
                        <div className="absolute left-0 top-full min-w-[220px] bg-[var(--bg-raised)] border-b-[3px] border-b-[var(--accent)] shadow-2xl z-50">
                          <ul className="divide-y divide-white/10 py-1">
                            {item.dropdownLinks!.map((lnk, idx) => (
                              <li key={`${lnk.label}-${idx}`}>
                                <Link
                                  href={resolveLinkHref(lnk)}
                                  onClick={() => setHoveredNavId(null)}
                                  className="flex items-center justify-between px-3 py-2 text-xs font-normal text-[var(--text-soft)] hover:bg-white hover:text-[var(--bg-nav)] transition-colors"
                                >
                                  <span>{lnk.label}</span>
                                  {lnk.badge === 'new' && (
                                    <span className="px-1.5 py-0.5 text-[10px] font-bold uppercase bg-[var(--success)] text-white rounded-[2px] leading-none">
                                      NEW
                                    </span>
                                  )}
                                </Link>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                  </div>
                );
              })}
            </div>

            {/* Right items */}
            {rightItems.length > 0 && (
              <div className="flex items-center">
                {rightItems.map((item) => {
                  const active = isNavItemActive(item) || hoveredNavId === item.id;
                  const hasMenu =
                    item.menuType === 'dropdown' && (item.dropdownLinks?.length || 0) > 0;
                  return (
                    <div
                      key={item.id}
                      onMouseEnter={() => setHoveredNavId(hasMenu ? item.id : null)}
                      className="relative"
                    >
                      <Link
                        href={item.href || '/'}
                        className={`inline-flex items-center gap-1 px-[13px] py-[10.4px] transition-colors whitespace-nowrap ${
                          active
                            ? 'bg-[var(--accent)] text-white'
                            : 'text-[var(--text-soft)] hover:bg-[var(--bg-raised)] hover:text-white'
                        }`}
                      >
                        <span>{item.label}</span>
                        {hasMenu && <ChevronDown className="h-3 w-3 opacity-80" />}
                      </Link>

                      {hasMenu && hoveredNavId === item.id && (
                        <div className="absolute right-0 top-full min-w-[220px] bg-[var(--bg-raised)] border-b-[3px] border-b-[var(--accent)] shadow-2xl z-50">
                          <ul className="divide-y divide-white/10 py-1">
                            {item.dropdownLinks!.map((lnk, idx) => (
                              <li key={`${lnk.label}-${idx}`}>
                                <Link
                                  href={resolveLinkHref(lnk)}
                                  onClick={() => setHoveredNavId(null)}
                                  className="flex items-center justify-between px-3 py-2 text-xs font-normal text-[var(--text-soft)] hover:bg-white hover:text-[var(--bg-nav)] transition-colors"
                                >
                                  <span>{lnk.label}</span>
                                  {lnk.badge === 'new' && (
                                    <span className="px-1.5 py-0.5 text-[10px] font-bold uppercase bg-[var(--success)] text-white rounded-[2px] leading-none">
                                      NEW
                                    </span>
                                  )}
                                </Link>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Full-Width Mega Menu Panel */}
        {hoveredItem &&
          hoveredItem.menuType === 'mega' &&
          (hoveredItem.columns?.length || 0) > 0 && (() => {
            const visibleCols = (hoveredItem.columns || []).filter(
              (c) => (c.groups?.length || 0) > 0
            );
            if (visibleCols.length === 0) return null;
            const gridColsClass =
              visibleCols.length === 1
                ? 'grid-cols-1 max-w-sm'
                : visibleCols.length === 2
                ? 'grid-cols-2 max-w-3xl'
                : visibleCols.length === 3
                ? 'grid-cols-3'
                : 'grid-cols-4';
            return (
              <div className="hidden min-[900px]:block absolute left-0 right-0 top-full bg-[var(--bg-raised)] border-t border-black/20 border-b-[3px] border-b-[var(--accent)] shadow-2xl z-50">
                <div className="w-full px-4 sm:px-8 lg:px-10 py-[17px]">
                  <div className={`grid ${gridColsClass} gap-8`}>
                    {visibleCols.map((col, colIdx) => (
                      <div key={colIdx} className="space-y-5">
                        {col.groups.map((group) => (
                          <div key={group.heading}>
                            {group.headingHref ? (
                              <Link
                                href={group.headingHref}
                                onClick={() => setHoveredNavId(null)}
                                className="block text-sm font-bold text-white pb-1.5 mb-1 border-b border-white/20 hover:text-[var(--accent)] transition-colors"
                              >
                                {group.heading}
                              </Link>
                            ) : (
                              <div className="text-sm font-bold text-white pb-1.5 mb-1 border-b border-white/20">
                                {group.heading}
                              </div>
                            )}
                            {group.links.length > 0 ? (
                              <ul className="divide-y divide-white/10">
                                {group.links.map((lnk, lIdx) => (
                                  <li key={`${lnk.label}-${lIdx}`}>
                                    <Link
                                      href={resolveLinkHref(lnk)}
                                      onClick={() => setHoveredNavId(null)}
                                      className="flex items-center justify-between gap-2 px-2 py-1.5 text-xs font-normal text-[var(--text-soft)] hover:bg-white hover:text-[var(--bg-nav)] transition-colors"
                                    >
                                      <span>{lnk.label}</span>
                                      {lnk.badge === 'new' && (
                                        <span className="px-[4.7px] py-[3.5px] text-[10px] font-bold uppercase bg-[var(--success)] text-white rounded-[2px] leading-none shrink-0">
                                          NEW
                                        </span>
                                      )}
                                    </Link>
                                  </li>
                                ))}
                              </ul>
                            ) : (
                              <div className="px-2 py-1.5 text-[11px] text-white/45 italic">
                                Products coming soon
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            );
          })()}

        {/* Mobile (<900px) Accordion Drawer */}
        {mobileOpen && (
          <div className="min-[900px]:hidden bg-[var(--bg-raised)] border-t border-white/10 max-h-[80vh] overflow-y-auto">
            <div className="divide-y divide-white/10">
              {activeNavItems.map((item) => {
                const isExpanded = expandedMobileId === item.id;
                const allGroups =
                  item.menuType === 'mega'
                    ? (item.columns || []).flatMap((c) => c.groups || [])
                    : [];
                const dropdownLinks = item.menuType === 'dropdown' ? item.dropdownLinks || [] : [];
                const hasChildren = allGroups.length > 0 || dropdownLinks.length > 0;

                return (
                  <div key={item.id}>
                    <div className="flex items-center justify-between px-4 py-3">
                      <Link
                        href={item.href || '/'}
                        onClick={() => setMobileOpen(false)}
                        className="text-sm font-bold text-white flex-1"
                      >
                        {item.label}
                      </Link>
                      {hasChildren && (
                        <button
                          type="button"
                          onClick={() => setExpandedMobileId(isExpanded ? null : item.id)}
                          className="p-1 text-white cursor-pointer"
                          aria-label={`Expand ${item.label}`}
                        >
                          <ChevronDown
                            className={`h-4 w-4 transition-transform ${
                              isExpanded ? 'rotate-180' : ''
                            }`}
                          />
                        </button>
                      )}
                    </div>
                    {isExpanded && hasChildren && (
                      <div className="bg-[var(--bg-panel)] px-4 py-3 space-y-3">
                        {dropdownLinks.map((lnk, idx) => (
                          <Link
                            key={idx}
                            href={resolveLinkHref(lnk)}
                            onClick={() => setMobileOpen(false)}
                            className="block text-xs text-[var(--text-soft)] py-1"
                          >
                            {lnk.label}
                          </Link>
                        ))}
                        {allGroups.map((group) => (
                          <div key={group.heading}>
                            <div className="text-xs font-bold text-[var(--accent)] mb-1">
                              {group.heading}
                            </div>
                            <ul className="space-y-1 pl-2">
                              {group.links.map((lnk, idx) => (
                                <li key={idx}>
                                  <Link
                                    href={resolveLinkHref(lnk)}
                                    onClick={() => setMobileOpen(false)}
                                    className="inline-flex items-center gap-1.5 text-xs text-[var(--text-soft)] py-0.5"
                                  >
                                    <span>{lnk.label}</span>
                                    {lnk.badge === 'new' && (
                                      <span className="px-1 py-0.5 text-[9px] font-bold bg-[var(--success)] text-white rounded-[2px] leading-none">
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
            </div>
          </div>
        )}
      </nav>

      {/* 3. Optional CMS Announcement Strip */}
      {settings.announcement && !isPlaceholderValue(settings.announcement) && (
        <div className="bg-[#232528] text-[var(--text-soft)] text-xs py-1.5 px-4 text-center border-b border-white/10">
          {settings.announcement}
        </div>
      )}

      {/* 4. Accent Breadcrumb Bar on inner pages */}
      {autoBreadcrumbs.length > 0 && (
        <div className="bg-[var(--accent)] text-white">
          <div className="w-full px-4 sm:px-8 lg:px-10 min-h-[37px] py-1.5 text-xs font-semibold flex flex-wrap items-center gap-1.5">
            {autoBreadcrumbs.map((crumb, idx) => (
              <React.Fragment key={`${crumb.label}-${idx}`}>
                {idx > 0 && <span className="opacity-85">&raquo;</span>}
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
