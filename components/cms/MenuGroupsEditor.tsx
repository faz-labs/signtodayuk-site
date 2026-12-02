'use client';

import React, { useState } from 'react';
import { CategoryMenuGroup, CategoryMenuItem, Product } from '@/lib/types';
import { ArrowUp, ArrowDown, Plus, Trash } from '@phosphor-icons/react';

interface SubcategoriesEditorProps {
  subcategories: string[];
  subcategoryColumns: Record<string, number>;
  categoryName?: string;
  products?: Product[];
  onChange: (nextSubcategories: string[], nextColumns: Record<string, number>) => void;
}

export function SubcategoriesEditor({
  subcategories,
  subcategoryColumns,
  categoryName = '',
  products = [],
  onChange,
}: SubcategoriesEditorProps) {
  const [newSubName, setNewSubName] = useState('');

  const addSubcategory = () => {
    const trimmed = newSubName.trim();
    if (!trimmed) return;
    const exists = subcategories.some((s) => s.toLowerCase() === trimmed.toLowerCase());
    if (exists) {
      setNewSubName('');
      return;
    }
    const nextSubs = [...subcategories, trimmed];
    const defaultCol = ((nextSubs.length - 1) % 3) + 1;
    onChange(nextSubs, { ...subcategoryColumns, [trimmed]: defaultCol });
    setNewSubName('');
  };

  const removeSubcategory = (idx: number) => {
    const removed = subcategories[idx];
    const nextSubs = subcategories.filter((_, i) => i !== idx);
    const nextCols = { ...subcategoryColumns };
    if (removed) delete nextCols[removed];
    onChange(nextSubs, nextCols);
  };

  const moveSubcategory = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= subcategories.length) return;
    const copy = [...subcategories];
    const [item] = copy.splice(idx, 1);
    copy.splice(target, 0, item);
    onChange(copy, subcategoryColumns);
  };

  const renameSubcategory = (idx: number, nextName: string) => {
    const prevName = subcategories[idx];
    const nextSubs = subcategories.map((s, i) => (i === idx ? nextName : s));
    const nextCols = { ...subcategoryColumns };
    if (prevName && prevName !== nextName) {
      const col = nextCols[prevName];
      delete nextCols[prevName];
      if (col && nextName.trim()) {
        nextCols[nextName] = col;
      }
    }
    onChange(nextSubs, nextCols);
  };

  const setColumn = (subName: string, col: number) => {
    onChange(subcategories, { ...subcategoryColumns, [subName]: col });
  };

  const getProductCount = (subName: string) => {
    const normSub = subName.trim().toLowerCase();
    const normCat = categoryName.trim().toLowerCase();
    if (!normSub) return 0;
    return products.filter(
      (p) =>
        (!normCat || p.category.trim().toLowerCase() === normCat) &&
        (p.subcategory || '').trim().toLowerCase() === normSub
    ).length;
  };

  return (
    <div className="pt-3 border-t border-slate-100 space-y-3">
      <div>
        <div className="text-xs font-bold text-slate-900">
          Subcategories &amp; Mega Menu Columns
        </div>
        <div className="text-[11px] text-slate-500">
          Create subcategories under this category and pick which hover column (1–4) each appears in. Assign products to these subcategories in Product Setup.
        </div>
      </div>

      {/* Add subcategory input */}
      <div className="flex items-center gap-2">
        <input
          type="text"
          value={newSubName}
          onChange={(e) => setNewSubName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              addSubcategory();
            }
          }}
          placeholder="e.g. Banner-Grade, Banner Products, Fabric, Rigid, Point-of-Sale"
          className="flex-1 h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs text-slate-900"
        />
        <button
          type="button"
          onClick={addSubcategory}
          className="inline-flex items-center gap-1 h-9 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs font-bold text-white cursor-pointer shrink-0"
        >
          <Plus weight="bold" className="h-3.5 w-3.5" />
          Add Subcategory
        </button>
      </div>

      {subcategories.length === 0 ? (
        <div className="p-3 rounded-xl bg-slate-50 border border-dashed border-slate-200 text-[11px] text-slate-500 text-center">
          No subcategories added yet. Add subcategories above to group products under headings in the hover menu.
        </div>
      ) : (
        <div className="space-y-2">
          {subcategories.map((sub, idx) => {
            const count = getProductCount(sub);
            const colValue = subcategoryColumns[sub] || ((idx % 3) + 1);
            return (
              <div
                key={`sub-${idx}`}
                className="flex flex-wrap items-center gap-2 p-2.5 rounded-xl border border-slate-200 bg-slate-50"
              >
                <input
                  type="text"
                  value={sub}
                  onChange={(e) => renameSubcategory(idx, e.target.value)}
                  placeholder="Subcategory name"
                  className="flex-1 min-w-[160px] h-8 px-2.5 rounded-lg border border-slate-200 bg-white text-xs font-bold text-slate-900"
                />
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-600">
                  {count} {count === 1 ? 'product' : 'products'}
                </span>
                <select
                  value={colValue}
                  onChange={(e) => setColumn(sub, Number(e.target.value))}
                  className="h-8 px-2 rounded-lg border border-slate-200 bg-white text-[11px] font-semibold text-slate-700"
                  title="Hover menu column"
                >
                  <option value={1}>Column 1</option>
                  <option value={2}>Column 2</option>
                  <option value={3}>Column 3</option>
                  <option value={4}>Column 4</option>
                </select>
                <button
                  type="button"
                  onClick={() => moveSubcategory(idx, -1)}
                  disabled={idx === 0}
                  className="p-1.5 rounded bg-white border border-slate-200 text-slate-600 disabled:opacity-30 cursor-pointer"
                  title="Move up"
                >
                  <ArrowUp className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => moveSubcategory(idx, 1)}
                  disabled={idx === subcategories.length - 1}
                  className="p-1.5 rounded bg-white border border-slate-200 text-slate-600 disabled:opacity-30 cursor-pointer"
                  title="Move down"
                >
                  <ArrowDown className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => removeSubcategory(idx)}
                  className="p-1.5 rounded bg-white border border-rose-200 text-rose-600 hover:bg-rose-50 cursor-pointer"
                  title="Remove subcategory"
                >
                  <Trash className="h-3.5 w-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

interface MenuGroupsEditorProps {
  groups: CategoryMenuGroup[];
  onChange: (next: CategoryMenuGroup[]) => void;
}

export function MenuGroupsEditor({ groups, onChange }: MenuGroupsEditorProps) {
  const addGroup = () => {
    onChange([
      ...groups,
      {
        title: `Column ${groups.length + 1}`,
        order: groups.length + 1,
        items: [{ label: '', productSlug: '', isNew: false }],
      },
    ]);
  };

  const removeGroup = (idx: number) => {
    const next = groups.filter((_, i) => i !== idx).map((g, i) => ({ ...g, order: i + 1 }));
    onChange(next);
  };

  const moveGroup = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= groups.length) return;
    const copy = [...groups];
    const [item] = copy.splice(idx, 1);
    copy.splice(target, 0, item);
    onChange(copy.map((g, i) => ({ ...g, order: i + 1 })));
  };

  const updateGroupTitle = (idx: number, title: string) => {
    onChange(groups.map((g, i) => (i === idx ? { ...g, title } : g)));
  };

  const addItem = (gIdx: number) => {
    onChange(
      groups.map((g, i) =>
        i === gIdx ? { ...g, items: [...g.items, { label: '', productSlug: '', isNew: false }] } : g
      )
    );
  };

  const updateItem = (gIdx: number, iIdx: number, patch: Partial<CategoryMenuItem>) => {
    onChange(
      groups.map((g, i) =>
        i === gIdx
          ? { ...g, items: g.items.map((it, j) => (j === iIdx ? { ...it, ...patch } : it)) }
          : g
      )
    );
  };

  const removeItem = (gIdx: number, iIdx: number) => {
    onChange(
      groups.map((g, i) =>
        i === gIdx ? { ...g, items: g.items.filter((_, j) => j !== iIdx) } : g
      )
    );
  };

  return (
    <div className="pt-3 border-t border-slate-100 space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <div className="text-xs font-bold text-slate-900">Mega Menu Columns (Groups)</div>
          <div className="text-[11px] text-slate-500">
            Configure 3–5 columns shown when hovering this category in the top navigation bar.
          </div>
        </div>
        <button
          type="button"
          onClick={addGroup}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-800 cursor-pointer"
        >
          <Plus weight="bold" className="h-3.5 w-3.5" />
          Add Column
        </button>
      </div>

      {groups.length === 0 ? (
        <div className="p-3 rounded-xl bg-slate-50 border border-dashed border-slate-200 text-[11px] text-slate-500 text-center">
          No mega menu columns configured yet. Click &quot;Add Column&quot; to create grouped product links.
        </div>
      ) : (
        <div className="space-y-3">
          {groups.map((group, gIdx) => (
            <div key={gIdx} className="p-3 rounded-xl border border-slate-200 bg-slate-50 space-y-2.5">
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={group.title}
                  onChange={(e) => updateGroupTitle(gIdx, e.target.value)}
                  placeholder="Column heading (e.g. Banner-Grade)"
                  className="flex-1 h-8 px-2.5 rounded-lg border border-slate-200 bg-white text-xs font-bold text-slate-900"
                />
                <button
                  type="button"
                  onClick={() => moveGroup(gIdx, -1)}
                  disabled={gIdx === 0}
                  className="p-1.5 rounded bg-white border border-slate-200 text-slate-600 disabled:opacity-30 cursor-pointer"
                  title="Move up"
                >
                  <ArrowUp className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => moveGroup(gIdx, 1)}
                  disabled={gIdx === groups.length - 1}
                  className="p-1.5 rounded bg-white border border-slate-200 text-slate-600 disabled:opacity-30 cursor-pointer"
                  title="Move down"
                >
                  <ArrowDown className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => removeGroup(gIdx)}
                  className="p-1.5 rounded bg-white border border-rose-200 text-rose-600 hover:bg-rose-50 cursor-pointer"
                  title="Remove column"
                >
                  <Trash className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="space-y-1.5 pl-2 border-l-2 border-slate-200">
                {group.items.map((item, iIdx) => (
                  <div key={iIdx} className="flex flex-wrap items-center gap-1.5">
                    <input
                      type="text"
                      value={item.label}
                      onChange={(e) => updateItem(gIdx, iIdx, { label: e.target.value })}
                      placeholder="Link label"
                      className="flex-1 min-w-[120px] h-8 px-2 rounded border border-slate-200 bg-white text-[11px]"
                    />
                    <input
                      type="text"
                      value={item.productSlug || item.url || ''}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (val.startsWith('/') || val.startsWith('http')) {
                          updateItem(gIdx, iIdx, { url: val, productSlug: '' });
                        } else {
                          updateItem(gIdx, iIdx, { productSlug: val, url: '' });
                        }
                      }}
                      placeholder="product-slug or /url"
                      className="flex-1 min-w-[120px] h-8 px-2 rounded border border-slate-200 bg-white text-[11px]"
                    />
                    <label className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-700 cursor-pointer px-1">
                      <input
                        type="checkbox"
                        checked={Boolean(item.isNew)}
                        onChange={(e) => updateItem(gIdx, iIdx, { isNew: e.target.checked })}
                      />
                      NEW
                    </label>
                    <button
                      type="button"
                      onClick={() => removeItem(gIdx, iIdx)}
                      className="p-1 text-rose-500 hover:text-rose-700 cursor-pointer"
                      title="Remove link"
                    >
                      <Trash className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() => addItem(gIdx)}
                  className="text-[11px] font-bold text-blue-600 hover:underline cursor-pointer pt-0.5"
                >
                  + Add Link Item
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
