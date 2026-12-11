'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  CategoryConfig,
  NavColumn,
  NavGroup,
  NavItem,
  NavLink,
  NavLinkTarget,
  Product,
  SearchIndexEntry,
  SiteSettings,
} from '@/lib/types';
import { isPlaceholderValue } from '@/lib/siteSettings';
import { toCdnUrl } from '@/lib/cdn';
import { InfoBarDispatchResult } from '@/lib/turnaround';
import { slugify } from '@/lib/utils';
import { useStorefront } from './StorefrontContext';
import { Calculator, ChevronDown, Menu, Search, Upload, X } from 'lucide-react';

interface HeaderShellProps {
  navigation?: NavItem[];
  categories: CategoryConfig[];
  products: Product[];
  settings: SiteSettings;
  dispatchInfo?: InfoBarDispatchResult | null;
}

export function HeaderShell({
  navigation = [],
  categories,
  products,
  settings,
  dispatchInfo,
}: HeaderShellProps) {
  const pathname = usePathname() || '/';
  const router = useRouter();
  const { breadcrumbs, openCalculator } = useStorefront();

  const [hoveredNavId, setHoveredNavId] = useState<string | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [expandedMobileId, setExpandedMobileId] = useState<string | null>(null);
  const [isSticky, setIsSticky] = useState(false);

  // Track sticky state so navbar logo appears in the sticky nav bar once scrolled past header
  useEffect(() => {
    const onScroll = () => setIsSticky(window.scrollY > 96);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Header live search state
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<SearchIndexEntry[]>([]);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchLoading, setSearchLoading] = useState(false);
  const searchContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const q = searchQuery.trim();
    if (q.length < 2) {
      setSearchResults([]);
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setSearchLoading(true);
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`, {
          signal: controller.signal,
        });
        if (res.ok) {
          const data = await res.json();
          setSearchResults(Array.isArray(data.results) ? data.results : []);
        }
      } catch {
        // Abort or offline
      } finally {
        setSearchLoading(false);
      }
    }, 180);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [searchQuery]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        searchContainerRef.current &&
        !searchContainerRef.current.contains(e.target as Node)
      ) {
        setSearchOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Lock body scroll when mobile off-canvas drawer is open
  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.body.style.overflow = mobileOpen ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [mobileOpen]);

  const resolveTargetHref = (t?: NavLinkTarget): string => {
    if (!t) return '#';
    if (t.url) return t.url;
    const id = (t.id || '').trim();
    switch (t.type) {
      case 'product':
      case 'material':
        return id ? `/product/${encodeURIComponent(id)}` : '/all-products';
      case 'category':
        return id ? `/category/${encodeURIComponent(id)}` : '/all-products';
      case 'page':
        return id ? `/pages/${id.replace(/^\/+/, '').replace(/^pages\//, '')}` : '/';
      default:
        return id || '#';
    }
  };

  const resolveLinkHref = (link: NavLink): string => resolveTargetHref(link.target);

  // Build Category -> Subcategories -> Products mega menu columns cleanly across 1-4 columns
  const buildCategoryColumns = useMemo(() => {
    const activeProducts = (products || []).filter(
      (p) => p && p.isActive !== false && p.title
    );

    return (cat: CategoryConfig): NavColumn[] => {
      const catSlug = cat.slug || slugify(cat.name);
      const catHref = `/category/${encodeURIComponent(catSlug)}`;

      const catProducts = activeProducts.filter(
        (p) => (p.category || '').trim().toLowerCase() === cat.name.trim().toLowerCase()
      );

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
          type: 'product',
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

      if (groups.length === 0 && Array.isArray(cat.menuGroups) && cat.menuGroups.length > 0) {
        (cat.menuGroups || [])
          .slice()
          .sort((a, b) => (a.order ?? 99) - (b.order ?? 99))
          .forEach((g) => {
            groups.push({
              heading: g.title,
              headingHref: catHref,
              links: g.items.map((item) => ({
                label: item.label,
                badge: item.isNew ? ('new' as const) : null,
                target: item.url
                  ? { type: 'url', url: item.url }
                  : { type: 'product', id: item.productSlug },
              })),
            });
          });
      }

      if (groups.length === 0) return [];

      const buckets: NavGroup[][] = [[], [], [], []];
      const subCols = cat.subcategoryColumns || {};
      const defaultColCount = Math.min(4, Math.max(1, groups.length >= 4 ? 4 : groups.length));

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

  const activeNavItems = useMemo<NavItem[]>(() => {
    const cmsNav = (navigation || [])
      .filter((n) => n && n.isActive !== false && n.label)
      .sort((a, b) => (a.order ?? 99) - (b.order ?? 99));

    if (cmsNav.length > 0) {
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
        const columns = buildCategoryColumns(cat);

        generated.push({
          id: `cat-${cat.id || catSlug}`,
          label: cat.name,
          href: `/category/${encodeURIComponent(catSlug)}`,
          position: cat.navSide === 'right' ? 'right' : 'left',
          order: idx + 1,
          isActive: true,
          menuType: columns.length > 0 ? 'mega' : 'none',
          columns,
        });
      });

    generated.push(
      {
        id: 'artwork',
        label: 'Artwork',
        href: '/pages/artwork-requirements',
        position: 'left',
        order: 90,
        isActive: true,
        menuType: 'dropdown',
        dropdownLinks: [
          {
            label: 'Artwork Requirements',
            target: { type: 'page', id: 'artwork-requirements' },
          },
          {
            label: 'Artwork Templates',
            target: { type: 'page', id: 'artwork-templates' },
          },
          {
            label: 'Artwork Set-Up Guide',
            target: { type: 'page', id: 'artwork-set-up-guide' },
          },
        ],
      },
      {
        id: 'contact',
        label: 'Contact',
        href: settings.contactHref || '/contact',
        position: 'left',
        order: 95,
        isActive: true,
        menuType: 'none',
      }
    );

    return generated;
  }, [navigation, categories, buildCategoryColumns, settings.contactHref]);

  const leftItems = useMemo(
    () => activeNavItems.filter((n) => n.position !== 'right'),
    [activeNavItems]
  );

  const hoveredItem = useMemo(
    () => activeNavItems.find((n) => n.id === hoveredNavId) || null,
    [activeNavItems, hoveredNavId]
  );

  // Spec A5 & UI Spec §9: No breadcrumb bar on Home OR on Category pages
  const isCategoryRoute =
    pathname.startsWith('/category/') || pathname.startsWith('/products/');
  const autoBreadcrumbs = useMemo(() => {
    if (pathname === '/' || isCategoryRoute) return [];
    if (breadcrumbs && breadcrumbs.length > 0) return breadcrumbs;
    const segments = pathname.split('/').filter(Boolean);
    const crumbs: Array<{ label: string; href?: string }> = [{ label: 'Home', href: '/' }];
    let acc = '';
    segments.forEach((seg, idx) => {
      acc += `/${seg}`;
      if (seg === 'pages' || seg === 'product') return;
      const label = decodeURIComponent(seg)
        .replace(/-/g, ' ')
        .replace(/\b\w/g, (ch) => ch.toUpperCase());
      crumbs.push({
        label,
        href: idx < segments.length - 1 ? acc : undefined,
      });
    });
    return crumbs.length > 1 ? crumbs : [];
  }, [pathname, isCategoryRoute, breadcrumbs]);

  const isNavItemActive = (item: NavItem) => {
    const href = item.href || '/';
    if (href === '/') return pathname === '/';
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const infoBarEnabled = settings.infoBar?.enabled !== false && Boolean(dispatchInfo?.text);
  const accountSlot = settings.accountSlot;
  const uploadLink = settings.uploadLink;
  const headerCta = settings.headerCta;

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchResults.length > 0) {
      const first = searchResults[0];
      setSearchOpen(false);
      router.push(`/product/${encodeURIComponent(first.slug || first.id)}`);
    }
  };

  return (
    <>
      {/* 1. Top Info Bar (28px, --c-secondary, 1px --line bottom border) */}
      {infoBarEnabled && dispatchInfo && (
        <div className="bg-[var(--c-secondary)] border-b border-[var(--line)] text-white">
          <div className="max-w-[1520px] mx-auto px-4 sm:px-6 lg:px-8 min-h-[28px] py-1 flex flex-wrap items-center justify-center sm:justify-between gap-2 text-[11px] sm:text-xs">
            <div className="flex flex-wrap items-center justify-center gap-2">
              <span className="text-[#e6e6e6] font-normal">{dispatchInfo.text}</span>
              {dispatchInfo.expressEnabled && (
                <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-[var(--success)] text-white text-[10px] font-bold uppercase tracking-wider leading-none">
                  {dispatchInfo.expressLabel || 'EXPRESS AVAILABLE'}
                </span>
              )}
            </div>
            {settings.phone && !isPlaceholderValue(settings.phone) && (
              <a
                href={`tel:${settings.phone.replace(/[^0-9+]/g, '')}`}
                data-loc="header"
                className="hidden sm:inline-flex items-center text-xs font-semibold text-[var(--c-primary)] hover:underline"
              >
                {settings.phone}
              </a>
            )}
          </div>
        </div>
      )}

      {/* 2. White Logo Bar (71px, Logo left, 43px orange-bordered Search centre, Configurable CTA right) */}
      <div className="bg-white text-[#13171b] border-b border-[#e5e5e5]">
        <div className="max-w-[1520px] mx-auto px-4 sm:px-6 lg:px-8 min-h-[71px] py-2 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-3 shrink-0">
            {settings.logoUrl && !isPlaceholderValue(settings.logoUrl) ? (
              <img
                src={toCdnUrl(settings.logoUrl)}
                alt={settings.businessName || 'Sign Today'}
                loading="eager"
                fetchPriority="high"
                decoding="async"
                className="h-11 sm:h-[52px] w-auto object-contain"
              />
            ) : (
              <div className="bg-[var(--c-secondary-dark)] text-white font-bold px-3.5 py-2 text-lg tracking-tight leading-none rounded-[4px]">
                {settings.businessName || 'SIGN TODAY'}
              </div>
            )}
          </Link>

          {/* Centre Search Box (43px high, 2.7px --c-primary border, radius 4px, orange button right) */}
          <div ref={searchContainerRef} className="hidden md:block flex-1 max-w-[540px] relative">
            <form
              onSubmit={handleSearchSubmit}
              className="flex h-[43px] rounded-[4px] border-[2.7px] border-[var(--c-primary)] bg-white overflow-hidden"
            >
              <input
                type="search"
                value={searchQuery}
                onFocus={() => setSearchOpen(true)}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setSearchOpen(true);
                }}
                placeholder="Search products, banners, flags, materials..."
                className="flex-1 px-3 text-[13px] text-[#1a1a1a] placeholder:text-[#767676] focus:outline-hidden bg-transparent"
              />
              <button
                type="submit"
                aria-label="Search catalog"
                className="w-[46px] bg-[var(--c-primary)] hover:bg-[var(--c-primary-dark)] text-[#13171b] flex items-center justify-center shrink-0 cursor-pointer transition-colors"
              >
                <Search className="h-4 w-4 stroke-[2.5]" />
              </button>
            </form>

            {/* Live Search Results Dropdown */}
            {searchOpen && searchQuery.trim().length >= 2 && (
              <div className="absolute left-0 right-0 top-full mt-1 rounded-[4px] bg-[var(--c-secondary)] border border-white/15 shadow-2xl z-50 max-h-[420px] overflow-y-auto divide-y divide-white/10">
                {searchLoading ? (
                  <div className="p-3 text-xs text-[#cccccc]">Searching catalog...</div>
                ) : searchResults.length === 0 ? (
                  <div className="p-3 text-xs text-[#cccccc]">
                    No products found matching &quot;{searchQuery.trim()}&quot;.
                  </div>
                ) : (
                  searchResults.map((item) => (
                    <Link
                      key={item.id}
                      href={`/product/${encodeURIComponent(item.slug || item.id)}`}
                      onClick={() => {
                        setSearchOpen(false);
                        setSearchQuery('');
                      }}
                      className="flex items-center gap-3 p-2.5 hover:bg-white/5 transition-colors"
                    >
                      {item.imageUrl ? (
                        <img
                          src={toCdnUrl(item.imageUrl)}
                          alt={item.title}
                          loading="lazy"
                          decoding="async"
                          className="h-10 w-10 rounded-[4px] object-cover bg-[var(--c-secondary-dark)] shrink-0"
                        />
                      ) : (
                        <div className="h-10 w-10 rounded-[4px] bg-[var(--c-secondary-dark)] shrink-0" />
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="text-[13px] font-bold text-[var(--c-primary)] truncate">
                          {item.title}
                        </div>
                        <div className="text-[11px] text-[#cccccc] truncate">{item.category}</div>
                      </div>
                      {item.cardPriceLabel && (
                        <span className="text-xs font-bold text-[var(--c-primary)] shrink-0">
                          {item.cardPriceLabel}
                        </span>
                      )}
                    </Link>
                  ))
                )}
              </div>
            )}
          </div>

          {/* Right Slot (replaces Trade Log In / Register) + Mobile Menu button */}
          <div className="flex items-center gap-3 shrink-0">
            {accountSlot?.enabled !== false && (
              <Link
                href={accountSlot?.href || '/quote'}
                className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[4px] border border-[#d1d1d1] hover:border-[var(--c-primary)] text-[13px] font-semibold text-[#13171b] hover:text-[var(--c-primary-dark)] transition-colors"
              >
                {accountSlot?.label || 'Request a Quote'}
              </Link>
            )}

            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="min-[900px]:hidden p-2 rounded-[4px] bg-[var(--c-secondary-dark)] text-white cursor-pointer"
            >
              <Menu className="h-5 w-5" />
            </button>
          </div>
        </div>
      </div>

      {/* 3. Main Nav Bar (35px, --c-secondary-dark, 1px --c-primary bottom border, sticky) */}
      <nav
        className="sticky top-0 z-40 bg-[var(--c-secondary-dark)] border-b border-[var(--c-primary)] shadow-md"
        onMouseLeave={() => setHoveredNavId(null)}
      >
        <div className="max-w-[1520px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="hidden min-[900px]:flex items-center justify-between text-[13px] min-h-[38px]">
            {/* Left items (with compact navbar logo when scrolled into sticky state) */}
            <div className="flex items-center flex-wrap">
              {isSticky && settings.logoUrl && !isPlaceholderValue(settings.logoUrl) && (
                <Link
                  href="/"
                  aria-label={settings.businessName || 'Sign Today'}
                  className="shrink-0 mr-3 py-1 flex items-center"
                >
                  <img
                    src={toCdnUrl(settings.logoUrl)}
                    alt={settings.businessName || 'Sign Today'}
                    loading="eager"
                    decoding="async"
                    className="h-7 w-auto object-contain"
                  />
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
                      className={`inline-flex items-center gap-1 px-[14px] py-[9px] transition-colors whitespace-nowrap leading-[1.3] ${
                        active
                          ? 'bg-[var(--c-secondary)] text-[var(--c-primary)] font-semibold'
                          : 'text-white hover:bg-[var(--c-secondary)] hover:text-[var(--c-primary)]'
                      }`}
                    >
                      <span>{item.label}</span>
                      {hasMenu && <ChevronDown className="h-3 w-3 opacity-80" />}
                    </Link>

                    {/* Plain vertical dropdown (e.g. Artwork) */}
                    {item.menuType === 'dropdown' &&
                      hoveredNavId === item.id &&
                      (item.dropdownLinks?.length || 0) > 0 && (
                        <div className="vb-menu-enter absolute left-0 top-full min-w-[260px] bg-[var(--c-secondary)] border-t border-[var(--c-primary)] border-b-2 border-b-[var(--c-primary)] shadow-2xl z-50 rounded-b-[4px]">
                          <ul className="divide-y divide-[var(--line)] py-1">
                            {item.dropdownLinks!.map((lnk, idx) => (
                              <li key={`${lnk.label}-${idx}`}>
                                <Link
                                  href={resolveLinkHref(lnk)}
                                  onClick={() => setHoveredNavId(null)}
                                  className="flex items-center justify-between px-3.5 py-2 text-[13px] text-[#e6e6e6] hover:bg-white/5 hover:text-[var(--c-primary)] transition-colors"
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

            {/* Right items: Artwork Upload + Orange Price Calculator Button */}
            <div className="flex items-center gap-2 shrink-0 py-1">
              {uploadLink?.enabled !== false && (
                <Link
                  href={uploadLink?.href || '/upload-artwork'}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[13px] text-[#e6e6e6] hover:text-[var(--c-primary)] transition-colors whitespace-nowrap"
                >
                  <Upload className="h-3.5 w-3.5" />
                  <span>{uploadLink?.label || 'Artwork Upload'}</span>
                </Link>
              )}

              {headerCta?.enabled !== false &&
                (headerCta?.action === 'link' && headerCta.href ? (
                  <Link
                    href={headerCta.href}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[4px] bg-[var(--c-primary)] hover:bg-[var(--c-primary-dark)] text-[#13171b] text-[13px] font-bold transition-colors whitespace-nowrap"
                  >
                    <Calculator className="h-3.5 w-3.5" />
                    <span>{headerCta.label || 'Price Calculator'}</span>
                  </Link>
                ) : (
                  <button
                    type="button"
                    onClick={() => openCalculator()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[4px] bg-[var(--c-primary)] hover:bg-[var(--c-primary-dark)] text-[#13171b] text-[13px] font-bold cursor-pointer transition-colors whitespace-nowrap"
                  >
                    <Calculator className="h-3.5 w-3.5" />
                    <span>{headerCta?.label || 'Price Calculator'}</span>
                  </button>
                ))}
            </div>
          </div>

          {/* Mobile compact bar inside sticky nav */}
          <div className="flex min-[900px]:hidden items-center justify-between py-1.5 gap-2">
            {isSticky && settings.logoUrl && !isPlaceholderValue(settings.logoUrl) && (
              <Link
                href="/"
                aria-label={settings.businessName || 'Sign Today'}
                className="shrink-0 flex items-center"
              >
                <img
                  src={toCdnUrl(settings.logoUrl)}
                  alt={settings.businessName || 'Sign Today'}
                  loading="eager"
                  decoding="async"
                  className="h-6 w-auto object-contain"
                />
              </Link>
            )}
            <button
              type="button"
              onClick={() => openCalculator()}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-[4px] bg-[var(--c-primary)] text-[#13171b] text-xs font-bold cursor-pointer"
            >
              <Calculator className="h-3.5 w-3.5" />
              <span>{headerCta?.label || 'Price Calculator'}</span>
            </button>
            <Link
              href={uploadLink?.href || '/upload-artwork'}
              className="px-3 py-1.5 rounded-[4px] bg-[var(--c-secondary)] border border-white/15 text-xs font-semibold text-white"
            >
              {uploadLink?.label || 'Artwork Upload'}
            </Link>
          </div>
        </div>

        {/* Desktop 4-Column Mega Menu Panel (--c-secondary, content width) */}
        {hoveredItem &&
          hoveredItem.menuType === 'mega' &&
          (hoveredItem.columns?.length || 0) > 0 &&
          (() => {
            const visibleCols = (hoveredItem.columns || []).filter(
              (c) => (c.groups?.length || 0) > 0
            );
            if (visibleCols.length === 0) return null;
            const gridColsClass =
              visibleCols.length === 1
                ? 'grid-cols-1 max-w-lg'
                : visibleCols.length === 2
                ? 'grid-cols-2 max-w-5xl'
                : visibleCols.length === 3
                ? 'grid-cols-3'
                : 'grid-cols-4';
            return (
              <div className="vb-menu-enter hidden min-[900px]:block absolute left-0 right-0 top-full z-50">
                <div className="max-w-[1520px] mx-auto px-4 sm:px-6 lg:px-8">
                  <div className="bg-[var(--c-secondary)] border-x border-b-2 border-x-[var(--line)] border-b-[var(--c-primary)] shadow-2xl rounded-b-[4px] px-7 py-6">
                    <div className={`grid ${gridColsClass} gap-8`}>
                      {visibleCols.map((col, colIdx) => (
                        <div key={colIdx} className="space-y-5">
                          {col.groups.map((group) => {
                            const headingHref = group.headingTarget
                              ? resolveTargetHref(group.headingTarget)
                              : group.headingHref;
                            return (
                              <div key={group.heading}>
                                {headingHref && headingHref !== '#' ? (
                                  <Link
                                    href={headingHref}
                                    onClick={() => setHoveredNavId(null)}
                                    className="block text-[13px] font-bold text-white pb-1.5 mb-1.5 border-b border-[var(--line)] hover:text-[var(--c-primary)] transition-colors"
                                  >
                                    {group.heading}
                                  </Link>
                                ) : (
                                  <div className="text-[13px] font-bold text-white pb-1.5 mb-1.5 border-b border-[var(--line)]">
                                    {group.heading}
                                  </div>
                                )}
                                {group.links.length > 0 ? (
                                  <ul className="space-y-0.5">
                                    {group.links.map((lnk, lIdx) => (
                                      <li key={`${lnk.label}-${lIdx}`}>
                                        <Link
                                          href={resolveLinkHref(lnk)}
                                          onClick={() => setHoveredNavId(null)}
                                          className="flex items-center justify-between gap-2 py-1 text-[12.5px] text-[#cccccc] hover:text-[var(--c-primary)] transition-colors"
                                        >
                                          <span>{lnk.label}</span>
                                          {lnk.badge === 'new' && (
                                            <span className="px-1.5 py-0.5 text-[10px] font-bold uppercase bg-[var(--success)] text-white rounded-[2px] leading-none shrink-0">
                                              NEW
                                            </span>
                                          )}
                                        </Link>
                                      </li>
                                    ))}
                                  </ul>
                                ) : (
                                  <div className="py-1 text-[11px] text-white/40 italic">
                                    View category
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}
      </nav>

      {/* 4. Mobile Off-Canvas Drawer with rgba(0,0,0,.55) Page Shade (Part A2) */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 min-[900px]:hidden flex">
          <div
            className="fixed inset-0 bg-black/55 backdrop-blur-[1px]"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-[85%] max-w-[340px] bg-[var(--c-secondary)] text-white h-full flex flex-col shadow-2xl">
            <div className="flex items-center justify-between px-4 py-3 bg-[var(--c-secondary-dark)] border-b border-[var(--c-primary)]">
              <span className="text-sm font-bold text-white">
                {settings.businessName || 'Sign Today'}
              </span>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close menu"
                className="p-1.5 rounded-[4px] hover:bg-white/10 text-white cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Mobile search inside drawer */}
            <div className="p-3 border-b border-[var(--line)]">
              <form
                onSubmit={(e) => {
                  handleSearchSubmit(e);
                  setMobileOpen(false);
                }}
                className="flex h-10 rounded-[4px] border-2 border-[var(--c-primary)] bg-white overflow-hidden"
              >
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search products..."
                  className="flex-1 px-2.5 text-xs text-[#1a1a1a] focus:outline-hidden"
                />
                <button
                  type="submit"
                  className="w-10 bg-[var(--c-primary)] text-[#13171b] flex items-center justify-center"
                >
                  <Search className="h-4 w-4" />
                </button>
              </form>
              {searchQuery.trim().length >= 2 && searchResults.length > 0 && (
                <div className="mt-2 space-y-1 max-h-40 overflow-y-auto">
                  {searchResults.slice(0, 6).map((r) => (
                    <Link
                      key={r.id}
                      href={`/product/${encodeURIComponent(r.slug || r.id)}`}
                      onClick={() => setMobileOpen(false)}
                      className="block px-2 py-1.5 rounded bg-[var(--c-secondary-dark)] text-xs text-[var(--c-primary)] font-semibold truncate"
                    >
                      {r.title}
                    </Link>
                  ))}
                </div>
              )}
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-[var(--line)]">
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
                        className="text-[13px] font-bold text-white flex-1"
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
                      <div className="bg-[var(--c-secondary-dark)] px-4 py-3 space-y-3">
                        {dropdownLinks.map((lnk, idx) => (
                          <Link
                            key={idx}
                            href={resolveLinkHref(lnk)}
                            onClick={() => setMobileOpen(false)}
                            className="block text-xs text-[#e6e6e6] py-1"
                          >
                            {lnk.label}
                          </Link>
                        ))}
                        {allGroups.map((group) => {
                          const headingHref = group.headingTarget
                            ? resolveTargetHref(group.headingTarget)
                            : group.headingHref;
                          return (
                            <div key={group.heading}>
                              {headingHref && headingHref !== '#' ? (
                                <Link
                                  href={headingHref}
                                  onClick={() => setMobileOpen(false)}
                                  className="block text-xs font-bold text-[var(--c-primary)] mb-1"
                                >
                                  {group.heading}
                                </Link>
                              ) : (
                                <div className="text-xs font-bold text-[var(--c-primary)] mb-1">
                                  {group.heading}
                                </div>
                              )}
                              <ul className="space-y-1 pl-2">
                                {group.links.map((lnk, idx) => (
                                  <li key={idx}>
                                    <Link
                                      href={resolveLinkHref(lnk)}
                                      onClick={() => setMobileOpen(false)}
                                      className="inline-flex items-center gap-1.5 text-xs text-[#cccccc] py-0.5"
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
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </aside>
        </div>
      )}

      {/* 5. Optional CMS Announcement Strip */}
      {settings.announcement && !isPlaceholderValue(settings.announcement) && (
        <div className="bg-[var(--c-secondary)] text-[#e6e6e6] text-xs py-1.5 px-4 text-center border-b border-[var(--line)]">
          {settings.announcement}
        </div>
      )}

      {/* 6. Orange Breadcrumb Bar inside 1440px content container (hidden on Home & Category pages per A2/A5) */}
      {autoBreadcrumbs.length > 0 && (
        <div className="max-w-[1520px] mx-auto px-4 sm:px-6 lg:px-8 w-full">
          <div className="bg-[var(--c-primary)] text-white rounded-b-[4px] px-4 py-2 text-[13px] flex flex-wrap items-center gap-2">
            {autoBreadcrumbs.map((crumb, idx) => (
              <React.Fragment key={`${crumb.label}-${idx}`}>
                {idx > 0 && <span className="opacity-75">/</span>}
                {crumb.href ? (
                  <Link href={crumb.href} className="hover:underline font-normal">
                    {crumb.label}
                  </Link>
                ) : (
                  <span className="font-semibold">{crumb.label}</span>
                )}
              </React.Fragment>
            ))}
          </div>
        </div>
      )}
    </>
  );
}
