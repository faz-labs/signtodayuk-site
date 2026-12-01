'use client';

import React from 'react';
import { CategoryMenuGroup, CategoryMenuItem } from '@/lib/types';
import { ArrowUp, ArrowDown, Plus, Trash } from '@phosphor-icons/react';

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
