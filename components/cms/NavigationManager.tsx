'use client';

import React, { useEffect, useState } from 'react';
import {
  CategoryConfig,
  CmsPage,
  NavGroup,
  NavItem,
  NavLink,
  Product,
} from '@/lib/types';
import {
  deleteAdminNavItem,
  fetchAdminNavItemsSafe,
} from './cmsNavHelpers';
import { Button } from '@/components/ui/Button';
import {
  ArrowDown,
  ArrowUp,
  FloppyDisk,
  Plus,
  Trash,
  CheckCircle,
  ListBullets,
} from '@phosphor-icons/react';

interface NavigationManagerProps {
  products: Product[];
  categories: CategoryConfig[];
  pages?: CmsPage[];
}

export function NavigationManager({
  products,
  categories,
  pages = [],
}: NavigationManagerProps) {
  const [items, setItems] = useState<NavItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pickerSearch, setPickerSearch] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const data = await fetchAdminNavItemsSafe();
      setItems(data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const flash = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 3500);
  };

  const handleAddNavItem = () => {
    const order = items.length + 1;
    const newItem: NavItem = {
      id: `nav-${Date.now()}`,
      label: 'New Menu Item',
      href: '/',
      position: 'left',
      order,
      isActive: true,
      menuType: 'none',
      dropdownLinks: [],
      columns: [],
    };
    setItems((prev) => [...prev, newItem]);
  };

  const updateItem = (idx: number, patch: Partial<NavItem>) => {
    setItems((prev) => {
      const next = [...prev];
      next[idx] = { ...next[idx], ...patch };
      return next;
    });
  };

  const moveItem = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= items.length) return;
    setItems((prev) => {
      const next = [...prev];
      const [moved] = next.splice(idx, 1);
      next.splice(target, 0, moved);
      return next.map((n, i) => ({ ...n, order: i + 1 }));
    });
  };

  const handleSaveItem = async (item: NavItem) => {
    setSavingId(item.id);
    try {
      const { saveAdminNavItem } = await import('@/lib/contentCollections');
      const saved = await saveAdminNavItem(item);
      setItems((prev) => prev.map((it) => (it.id === item.id ? saved : it)));
      flash(`Saved "${saved.label}" & revalidated storefront navigation.`);
    } catch (err: any) {
      alert(err?.message || 'Failed to save navigation item.');
    } finally {
      setSavingId(null);
    }
  };

  const handleDelete = async (id: string, label: string) => {
    if (!window.confirm(`Delete navigation item "${label}"?`)) return;
    try {
      await deleteAdminNavItem(id);
      setItems((prev) => prev.filter((it) => it.id !== id));
      flash(`Deleted "${label}".`);
    } catch (err: any) {
      alert(err?.message || 'Failed to delete navigation item.');
    }
  };

  const linkChoices = React.useMemo(() => {
    const q = pickerSearch.toLowerCase().trim();
    const list: Array<{ label: string; type: NavLink['target']['type']; id: string }> = [
      ...products.map((p) => ({
        label: `${p.kind === 'material' ? '[Material]' : '[Product]'} ${p.title}`,
        type: (p.kind === 'material' ? 'material' : 'product') as NavLink['target']['type'],
        id: p.slug || p.id || '',
      })),
      ...categories.map((c) => ({
        label: `[Category] ${c.name}`,
        type: 'category' as const,
        id: c.slug || c.name,
      })),
      ...pages.map((pg) => ({
        label: `[Page] ${pg.title}`,
        type: 'page' as const,
        id: pg.slug,
      })),
      { label: '[Page] Artwork Hub', type: 'page', id: 'artwork' },
      { label: '[Page] Artwork Requirements', type: 'page', id: 'artwork/requirements' },
      { label: '[Page] Setup Guide', type: 'page', id: 'artwork/setup-guide' },
      { label: '[Page] Upload Artwork', type: 'page', id: 'quote' },
      { label: '[Page] FAQs', type: 'page', id: 'faqs' },
      { label: '[Page] Contact Us', type: 'page', id: 'contact-us' },
    ];
    if (!q) return list.slice(0, 60);
    return list.filter((x) => x.label.toLowerCase().includes(q)).slice(0, 60);
  }, [products, categories, pages, pickerSearch]);

  const addGroupToColumn = (itemIdx: number, colIdx: number) => {
    const item = items[itemIdx];
    const cols = [...(item.columns || [{ groups: [] }, { groups: [] }, { groups: [] }, { groups: [] }])];
    while (cols.length < 4) cols.push({ groups: [] });
    cols[colIdx] = {
      groups: [...(cols[colIdx]?.groups || []), { heading: 'New Group', links: [] }],
    };
    updateItem(itemIdx, { columns: cols });
  };

  const addLinkToGroup = (itemIdx: number, colIdx: number, grpIdx: number) => {
    const item = items[itemIdx];
    const cols = [...(item.columns || [])];
    const groups: NavGroup[] = [...(cols[colIdx]?.groups || [])];
    groups[grpIdx] = {
      ...groups[grpIdx],
      links: [
        ...(groups[grpIdx].links || []),
        { label: 'New Link', target: { type: 'url', url: '/all-products' }, badge: null },
      ],
    };
    cols[colIdx] = { groups };
    updateItem(itemIdx, { columns: cols });
  };

  return (
    <div className="space-y-6 font-sans">
      <div className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-wrap items-center justify-between gap-4 shadow-xs">
        <div>
          <h2 className="text-base font-black text-slate-900 flex items-center gap-2">
            <ListBullets weight="bold" className="h-5 w-5 text-[#012169]" />
            <span>Top Navigation &amp; 4-Column Mega Menus</span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Controls the storefront header navigation bar, dropdowns, and 4-column mega menus.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={pickerSearch}
            onChange={(e) => setPickerSearch(e.target.value)}
            placeholder="Filter link picker targets..."
            className="h-9 px-3 rounded-xl border border-slate-200 text-xs bg-slate-50"
          />
          <Button variant="uk-blue" size="sm" onClick={handleAddNavItem}>
            <Plus weight="bold" className="h-4 w-4 mr-1" />
            <span>Add Menu Item</span>
          </Button>
        </div>
      </div>

      {notice && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800 flex items-center gap-2">
          <CheckCircle weight="fill" className="h-4 w-4 text-emerald-600" />
          <span>{notice}</span>
        </div>
      )}

      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-xs text-slate-500">
          Loading navigation items...
        </div>
      ) : items.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-2">
          <p className="text-sm font-bold text-slate-800">No Navigation Items Configured Yet</p>
          <p className="text-xs text-slate-500">
            While empty, the storefront automatically builds navigation from Categories. Click &ldquo;Add Menu Item&rdquo; to manage dedicated mega menus and dropdowns here.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {items.map((item, idx) => (
            <div
              key={item.id}
              className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4 shadow-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
                <div className="grid grid-cols-1 sm:grid-cols-5 gap-2.5 flex-1">
                  <input
                    type="text"
                    value={item.label}
                    onChange={(e) => updateItem(idx, { label: e.target.value })}
                    placeholder="Menu Label"
                    className="h-9 px-3 rounded-lg border border-slate-200 text-xs font-bold"
                  />
                  <input
                    type="text"
                    value={item.href || ''}
                    onChange={(e) => updateItem(idx, { href: e.target.value })}
                    placeholder="/products/roller-banners"
                    className="h-9 px-3 rounded-lg border border-slate-200 text-xs font-mono"
                  />
                  <select
                    value={item.position}
                    onChange={(e) =>
                      updateItem(idx, { position: e.target.value as 'left' | 'right' })
                    }
                    className="h-9 px-2.5 rounded-lg border border-slate-200 text-xs bg-white"
                  >
                    <option value="left">Left Side</option>
                    <option value="right">Right Side</option>
                  </select>
                  <select
                    value={item.menuType}
                    onChange={(e) =>
                      updateItem(idx, {
                        menuType: e.target.value as NavItem['menuType'],
                      })
                    }
                    className="h-9 px-2.5 rounded-lg border border-slate-200 text-xs bg-white"
                  >
                    <option value="none">Direct Link (No Menu)</option>
                    <option value="dropdown">Plain Dropdown</option>
                    <option value="mega">4-Column Mega Menu</option>
                  </select>
                  <label className="flex items-center gap-2 text-xs font-bold text-slate-700 px-2">
                    <input
                      type="checkbox"
                      checked={item.isActive !== false}
                      onChange={(e) => updateItem(idx, { isActive: e.target.checked })}
                    />
                    Active
                  </label>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => moveItem(idx, -1)}
                    className="p-2 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer"
                    title="Move up"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveItem(idx, 1)}
                    className="p-2 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer"
                    title="Move down"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                  <Button
                    size="sm"
                    variant="uk-blue"
                    isLoading={savingId === item.id}
                    onClick={() => handleSaveItem(item)}
                  >
                    <FloppyDisk weight="bold" className="h-3.5 w-3.5 mr-1" />
                    Save
                  </Button>
                  <button
                    type="button"
                    onClick={() => handleDelete(item.id, item.label)}
                    className="p-2 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                    title="Delete item"
                  >
                    <Trash className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Plain Dropdown Editor */}
              {item.menuType === 'dropdown' && (
                <div className="space-y-2 bg-slate-50 p-3 rounded-xl border border-slate-200">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-800">Dropdown Links</span>
                    <button
                      type="button"
                      onClick={() =>
                        updateItem(idx, {
                          dropdownLinks: [
                            ...(item.dropdownLinks || []),
                            { label: 'New Link', target: { type: 'page', id: 'artwork' }, badge: null },
                          ],
                        })
                      }
                      className="text-xs font-bold text-[#012169] cursor-pointer"
                    >
                      + Add Link
                    </button>
                  </div>
                  {(item.dropdownLinks || []).map((lnk, lIdx) => (
                    <div key={lIdx} className="grid grid-cols-1 sm:grid-cols-4 gap-2 items-center">
                      <input
                        type="text"
                        value={lnk.label}
                        onChange={(e) => {
                          const next = [...(item.dropdownLinks || [])];
                          next[lIdx] = { ...next[lIdx], label: e.target.value };
                          updateItem(idx, { dropdownLinks: next });
                        }}
                        placeholder="Link text"
                        className="h-8 px-2.5 rounded border border-slate-200 text-xs bg-white"
                      />
                      <select
                        value=""
                        onChange={(e) => {
                          const [tType, ...rest] = e.target.value.split('::');
                          const tId = rest.join('::');
                          if (!tType) return;
                          const next = [...(item.dropdownLinks || [])];
                          next[lIdx] = {
                            ...next[lIdx],
                            target: { type: tType as NavLink['target']['type'], id: tId },
                          };
                          updateItem(idx, { dropdownLinks: next });
                        }}
                        className="h-8 px-2 rounded border border-slate-200 text-xs bg-white"
                      >
                        <option value="">Pick target ({lnk.target?.type}:{lnk.target?.id || 'url'})</option>
                        {linkChoices.map((ch, cIdx) => (
                          <option key={cIdx} value={`${ch.type}::${ch.id}`}>
                            {ch.label}
                          </option>
                        ))}
                      </select>
                      <input
                        type="text"
                        value={lnk.target?.url || ''}
                        onChange={(e) => {
                          const next = [...(item.dropdownLinks || [])];
                          next[lIdx] = {
                            ...next[lIdx],
                            target: {
                              type: 'url',
                              url: e.target.value,
                            },
                          };
                          updateItem(idx, { dropdownLinks: next });
                        }}
                        placeholder="Or custom URL (/quote)"
                        className="h-8 px-2.5 rounded border border-slate-200 text-xs bg-white font-mono"
                      />
                      <div className="flex items-center justify-between gap-2">
                        <label className="text-[11px] flex items-center gap-1">
                          <input
                            type="checkbox"
                            checked={lnk.badge === 'new'}
                            onChange={(e) => {
                              const next = [...(item.dropdownLinks || [])];
                              next[lIdx] = {
                                ...next[lIdx],
                                badge: e.target.checked ? 'new' : null,
                              };
                              updateItem(idx, { dropdownLinks: next });
                            }}
                          />
                          NEW badge
                        </label>
                        <button
                          type="button"
                          onClick={() => {
                            const next = (item.dropdownLinks || []).filter((_, i) => i !== lIdx);
                            updateItem(idx, { dropdownLinks: next });
                          }}
                          className="text-rose-600 text-xs font-bold cursor-pointer"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* 4-Column Mega Menu Editor */}
              {item.menuType === 'mega' && (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
                  {[0, 1, 2, 3].map((colIdx) => {
                    const col = item.columns?.[colIdx] || { groups: [] };
                    return (
                      <div
                        key={colIdx}
                        className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-black uppercase text-slate-600">
                            Column {colIdx + 1}
                          </span>
                          <button
                            type="button"
                            onClick={() => addGroupToColumn(idx, colIdx)}
                            className="text-[11px] font-bold text-[#012169] cursor-pointer"
                          >
                            + Group
                          </button>
                        </div>

                        {(col.groups || []).map((grp, grpIdx) => (
                          <div
                            key={grpIdx}
                            className="bg-white p-2.5 rounded-lg border border-slate-200 space-y-2"
                          >
                            <div className="flex items-center gap-1">
                              <input
                                type="text"
                                value={grp.heading}
                                onChange={(e) => {
                                  const cols = [...(item.columns || [])];
                                  const groups = [...(cols[colIdx]?.groups || [])];
                                  groups[grpIdx] = { ...groups[grpIdx], heading: e.target.value };
                                  cols[colIdx] = { groups };
                                  updateItem(idx, { columns: cols });
                                }}
                                placeholder="Group Heading"
                                className="flex-1 h-7 px-2 rounded border border-slate-200 text-xs font-bold"
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  const cols = [...(item.columns || [])];
                                  const groups = (cols[colIdx]?.groups || []).filter(
                                    (_, g) => g !== grpIdx
                                  );
                                  cols[colIdx] = { groups };
                                  updateItem(idx, { columns: cols });
                                }}
                                className="text-rose-500 text-xs px-1 cursor-pointer"
                                title="Delete group"
                              >
                                ×
                              </button>
                            </div>

                            {/* Group Heading Category/Page Link Target (Part B2) */}
                            <select
                              value={
                                grp.headingTarget
                                  ? `${grp.headingTarget.type}:${grp.headingTarget.id || grp.headingTarget.url || ''}`
                                  : ''
                              }
                              onChange={(e) => {
                                const val = e.target.value;
                                const cols = [...(item.columns || [])];
                                const groups = [...(cols[colIdx]?.groups || [])];
                                if (!val) {
                                  groups[grpIdx] = { ...groups[grpIdx], headingTarget: undefined };
                                } else {
                                  const [tType, ...rest] = val.split(':');
                                  const tId = rest.join(':');
                                  groups[grpIdx] = {
                                    ...groups[grpIdx],
                                    headingTarget: {
                                      type: tType as 'category' | 'page' | 'product' | 'url',
                                      id: tType === 'url' ? undefined : tId,
                                      url: tType === 'url' ? tId : undefined,
                                    },
                                  };
                                }
                                cols[colIdx] = { groups };
                                updateItem(idx, { columns: cols });
                              }}
                              className="w-full h-7 px-2 rounded border border-slate-200 bg-slate-50 text-[10px] text-slate-700"
                              title="Destination when clicking this group heading"
                            >
                              <option value="">Heading link: (None — text only)</option>
                              <optgroup label="Categories (/category/...)">
                                {categories.map((cat) => {
                                  const slugVal =
                                    cat.slug || cat.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
                                  return (
                                    <option key={cat.name} value={`category:${slugVal}`}>
                                      Category: {cat.name}
                                    </option>
                                  );
                                })}
                              </optgroup>
                              {pages.length > 0 && (
                                <optgroup label="Pages (/pages/...)">
                                  {pages.map((pg) => (
                                    <option key={pg.slug} value={`page:${pg.slug}`}>
                                      Page: {pg.title}
                                    </option>
                                  ))}
                                </optgroup>
                              )}
                            </select>

                            {(grp.links || []).map((lnk, lIdx) => (
                              <div key={lIdx} className="space-y-1 p-1.5 bg-slate-50 rounded border border-slate-100">
                                <div className="flex items-center gap-1">
                                  <input
                                    type="text"
                                    value={lnk.label}
                                    onChange={(e) => {
                                      const cols = [...(item.columns || [])];
                                      const groups = [...(cols[colIdx]?.groups || [])];
                                      const links = [...groups[grpIdx].links];
                                      links[lIdx] = { ...links[lIdx], label: e.target.value };
                                      groups[grpIdx] = { ...groups[grpIdx], links };
                                      cols[colIdx] = { groups };
                                      updateItem(idx, { columns: cols });
                                    }}
                                    placeholder="Link label"
                                    className="flex-1 h-7 px-2 rounded border border-slate-200 text-[11px]"
                                  />
                                  <label className="text-[10px] flex items-center gap-0.5 shrink-0">
                                    <input
                                      type="checkbox"
                                      checked={lnk.badge === 'new'}
                                      onChange={(e) => {
                                        const cols = [...(item.columns || [])];
                                        const groups = [...(cols[colIdx]?.groups || [])];
                                        const links = [...groups[grpIdx].links];
                                        links[lIdx] = {
                                          ...links[lIdx],
                                          badge: e.target.checked ? 'new' : null,
                                        };
                                        groups[grpIdx] = { ...groups[grpIdx], links };
                                        cols[colIdx] = { groups };
                                        updateItem(idx, { columns: cols });
                                      }}
                                    />
                                    NEW
                                  </label>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const cols = [...(item.columns || [])];
                                      const groups = [...(cols[colIdx]?.groups || [])];
                                      const links = groups[grpIdx].links.filter((_, li) => li !== lIdx);
                                      groups[grpIdx] = { ...groups[grpIdx], links };
                                      cols[colIdx] = { groups };
                                      updateItem(idx, { columns: cols });
                                    }}
                                    className="text-rose-500 text-xs px-1 cursor-pointer"
                                  >
                                    ×
                                  </button>
                                </div>
                                <select
                                  value=""
                                  onChange={(e) => {
                                    const [tType, ...rest] = e.target.value.split('::');
                                    const tId = rest.join('::');
                                    if (!tType) return;
                                    const cols = [...(item.columns || [])];
                                    const groups = [...(cols[colIdx]?.groups || [])];
                                    const links = [...groups[grpIdx].links];
                                    links[lIdx] = {
                                      ...links[lIdx],
                                      target: { type: tType as NavLink['target']['type'], id: tId },
                                    };
                                    groups[grpIdx] = { ...groups[grpIdx], links };
                                    cols[colIdx] = { groups };
                                    updateItem(idx, { columns: cols });
                                  }}
                                  className="w-full h-7 px-1.5 rounded border border-slate-200 text-[10px] bg-white"
                                >
                                  <option value="">
                                    Target: {lnk.target?.type}:{lnk.target?.id || lnk.target?.url || 'unset'}
                                  </option>
                                  {linkChoices.map((ch, cIdx) => (
                                    <option key={cIdx} value={`${ch.type}::${ch.id}`}>
                                      {ch.label}
                                    </option>
                                  ))}
                                </select>
                                <input
                                  type="text"
                                  value={lnk.target?.url || ''}
                                  onChange={(e) => {
                                    const cols = [...(item.columns || [])];
                                    const groups = [...(cols[colIdx]?.groups || [])];
                                    const links = [...groups[grpIdx].links];
                                    links[lIdx] = {
                                      ...links[lIdx],
                                      target: { type: 'url', url: e.target.value },
                                    };
                                    groups[grpIdx] = { ...groups[grpIdx], links };
                                    cols[colIdx] = { groups };
                                    updateItem(idx, { columns: cols });
                                  }}
                                  placeholder="Or custom URL"
                                  className="w-full h-6 px-2 rounded border border-slate-200 text-[10px] font-mono bg-white"
                                />
                              </div>
                            ))}

                            <button
                              type="button"
                              onClick={() => addLinkToGroup(idx, colIdx, grpIdx)}
                              className="w-full py-1 rounded border border-dashed border-slate-300 text-[10px] font-bold text-slate-600 hover:border-[#012169] cursor-pointer"
                            >
                              + Add Link
                            </button>
                          </div>
                        ))}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
