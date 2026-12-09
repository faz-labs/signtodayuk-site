'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  FinishLibraryItem,
  MaterialFinishOption,
  MaterialFinishSection,
  PerSqmFinish,
  Product,
  ProductGalleryItem,
  ProductOptionGroup,
  ProductVariantItem,
} from '@/lib/types';
import { getAdminAuthHeaders } from '@/lib/auth-context';
import { convertAndOptimizeImage } from '@/lib/image-optimizer';
import { slugify } from '@/lib/utils';
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  CloudArrowUp,
  Copy,
  Plus,
  Trash,
  UploadSimple,
  WarningCircle,
  X,
} from '@phosphor-icons/react';

/* -------------------------------------------------------------------------- */
/* Reusable Searchable Product Picker                                         */
/* -------------------------------------------------------------------------- */
interface ProductPickerProps {
  allProducts: Product[];
  selectedIds: string[];
  onChange: (nextIds: string[]) => void;
  max?: number;
  single?: boolean;
  excludeId?: string;
  placeholder?: string;
}

export function ProductPicker({
  allProducts,
  selectedIds,
  onChange,
  max,
  single = false,
  excludeId,
  placeholder = 'Search products by name or slug...',
}: ProductPickerProps) {
  const [queryText, setQueryText] = useState('');
  const [dropdownOpen, setDropdownOpen] = useState(false);

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);

  const candidates = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    return (allProducts || [])
      .filter((p) => {
        const pid = p.id || p.slug;
        if (!pid) return false;
        if (excludeId && (p.id === excludeId || p.slug === excludeId)) return false;
        if (selectedSet.has(pid) || (p.slug && selectedSet.has(p.slug))) return false;
        if (!q) return true;
        return (
          p.title.toLowerCase().includes(q) ||
          (p.slug || '').toLowerCase().includes(q) ||
          (p.category || '').toLowerCase().includes(q)
        );
      })
      .slice(0, 12);
  }, [allProducts, excludeId, queryText, selectedSet]);

  const resolveProductLabel = (idOrSlug: string) => {
    const match = allProducts.find((p) => p.id === idOrSlug || p.slug === idOrSlug);
    return match ? `${match.title} (/${match.slug})` : idOrSlug;
  };

  const addSelection = (prod: Product) => {
    const val = prod.id || prod.slug;
    if (!val) return;
    if (single) {
      onChange([val]);
      setQueryText('');
      setDropdownOpen(false);
      return;
    }
    if (max && selectedIds.length >= max) return;
    if (!selectedIds.includes(val)) {
      onChange([...selectedIds, val]);
    }
    setQueryText('');
    setDropdownOpen(false);
  };

  const moveItem = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= selectedIds.length) return;
    const copy = [...selectedIds];
    const [item] = copy.splice(idx, 1);
    copy.splice(target, 0, item);
    onChange(copy);
  };

  const removeItem = (idx: number) => {
    onChange(selectedIds.filter((_, i) => i !== idx));
  };

  return (
    <div className="space-y-2">
      <div className="relative">
        <input
          type="text"
          value={queryText}
          onFocus={() => setDropdownOpen(true)}
          onBlur={() => setTimeout(() => setDropdownOpen(false), 180)}
          onChange={(e) => {
            setQueryText(e.target.value);
            setDropdownOpen(true);
          }}
          disabled={Boolean(max && selectedIds.length >= max && !single)}
          placeholder={
            max && selectedIds.length >= max && !single
              ? `Maximum ${max} products selected`
              : placeholder
          }
          className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs text-slate-900 disabled:bg-slate-50"
        />
        {dropdownOpen && candidates.length > 0 && (
          <div className="absolute left-0 right-0 top-full mt-1 max-h-52 overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-xl z-40 divide-y divide-slate-100">
            {candidates.map((prod) => (
              <button
                key={prod.id || prod.slug}
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  addSelection(prod);
                }}
                className="w-full px-3 py-2 text-left hover:bg-slate-50 flex items-center justify-between gap-2 cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-900 truncate">{prod.title}</div>
                  <div className="text-[10px] text-slate-400 truncate">
                    {prod.category} · /{prod.slug}
                  </div>
                </div>
                <span className="text-[10px] font-bold text-blue-600 shrink-0">Select</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {selectedIds.length > 0 && (
        <div className="space-y-1.5">
          {selectedIds.map((id, idx) => (
            <div
              key={`${id}-${idx}`}
              className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs"
            >
              <span className="font-semibold text-slate-800 truncate flex-1">
                {resolveProductLabel(id)}
              </span>
              {!single && (
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => moveItem(idx, -1)}
                    disabled={idx === 0}
                    className="p-1 rounded bg-white border border-slate-200 text-slate-600 disabled:opacity-30 cursor-pointer"
                    title="Move up"
                  >
                    <ArrowUp className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveItem(idx, 1)}
                    disabled={idx === selectedIds.length - 1}
                    className="p-1 rounded bg-white border border-slate-200 text-slate-600 disabled:opacity-30 cursor-pointer"
                    title="Move down"
                  >
                    <ArrowDown className="h-3 w-3" />
                  </button>
                </div>
              )}
              <button
                type="button"
                onClick={() => removeItem(idx)}
                className="p-1 rounded text-rose-500 hover:bg-rose-50 cursor-pointer"
                title="Remove"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Merged Gallery Tab                                                         */
/* -------------------------------------------------------------------------- */
interface GalleryTabProps {
  gallery: ProductGalleryItem[];
  variants: ProductVariantItem[];
  isMaterial: boolean;
  onChange: (next: ProductGalleryItem[]) => void;
}

export function GalleryTab({ gallery, variants, isMaterial, onChange }: GalleryTabProps) {
  const [isUploading, setIsUploading] = useState(false);
  const [manualUrl, setManualUrl] = useState('');
  const [uploadError, setUploadError] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const uploadFiles = async (files: File[]) => {
    if (files.length === 0) return;
    setIsUploading(true);
    setUploadError('');
    try {
      const formData = new FormData();
      for (const file of files) {
        if (!file.type.startsWith('image/')) continue;
        const optimized = await convertAndOptimizeImage(file, 1600, 0.85);
        formData.append('files', optimized);
      }
      const headers = await getAdminAuthHeaders();
      const res = await fetch('/api/upload', { method: 'POST', headers, body: formData });
      const data = await res.json();
      if (!res.ok || !Array.isArray(data.urls)) {
        throw new Error(data.error || 'Image upload failed.');
      }
      const appended: ProductGalleryItem[] = data.urls.map((url: string, i: number) => ({
        id: `img-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
        url,
        caption: '',
        variantId: '',
      }));
      onChange([...gallery, ...appended]);
    } catch (err: any) {
      setUploadError(err.message || 'Failed to upload image.');
    } finally {
      setIsUploading(false);
    }
  };

  const moveImage = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= gallery.length) return;
    const copy = [...gallery];
    const [item] = copy.splice(idx, 1);
    copy.splice(target, 0, item);
    onChange(copy);
  };

  const updateItem = (idx: number, patchItem: Partial<ProductGalleryItem>) => {
    onChange(gallery.map((g, i) => (i === idx ? { ...g, ...patchItem } : g)));
  };

  const removeItem = (idx: number) => {
    onChange(gallery.filter((_, i) => i !== idx));
  };

  const addManualUrl = () => {
    const url = manualUrl.trim();
    if (!url) return;
    onChange([
      ...gallery,
      {
        id: `img-${Date.now()}`,
        url,
        caption: '',
        variantId: '',
      },
    ]);
    setManualUrl('');
  };

  return (
    <div className="space-y-4">
      <div
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          const dropped = Array.from(e.dataTransfer.files || []);
          uploadFiles(dropped);
        }}
        className="p-5 rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 hover:bg-slate-100/70 transition-colors text-center space-y-2"
      >
        <CloudArrowUp weight="duotone" className="h-8 w-8 text-[#012169] mx-auto" />
        <div className="text-xs font-bold text-slate-800">
          {isUploading ? 'Optimising & uploading to S3...' : 'Drag & drop product photos or click to browse'}
        </div>
        <div className="text-[11px] text-slate-500">
          The first image is used as the default main image on the product page.
        </div>
        <div>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={(e) => {
              const files = Array.from(e.target.files || []);
              uploadFiles(files);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isUploading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#012169] hover:bg-[#022a85] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
          >
            <UploadSimple weight="bold" className="h-4 w-4" />
            <span>{isUploading ? 'Uploading...' : 'Select Photos'}</span>
          </button>
        </div>
      </div>

      {uploadError && (
        <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-center gap-2">
          <WarningCircle weight="fill" className="h-4 w-4 shrink-0" />
          <span>{uploadError}</span>
        </div>
      )}

      <div className="flex gap-2">
        <input
          type="text"
          value={manualUrl}
          onChange={(e) => setManualUrl(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              addManualUrl();
            }
          }}
          placeholder="Or paste an existing image URL (https://...)"
          className="flex-1 h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs"
        />
        <button
          type="button"
          onClick={addManualUrl}
          className="px-3 h-9 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-800 cursor-pointer"
        >
          + Add URL
        </button>
      </div>

      {gallery.length === 0 ? (
        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-500 text-center">
          No gallery images added yet.
        </div>
      ) : (
        <div className="space-y-2.5">
          {gallery.map((item, idx) => (
            <div
              key={item.id || `${item.url}-${idx}`}
              className="p-3 rounded-xl border border-slate-200 bg-white flex flex-col sm:flex-row sm:items-center gap-3"
            >
              <div className="flex items-center gap-2.5 shrink-0">
                <img
                  src={item.url}
                  alt={item.caption || `Image ${idx + 1}`}
                  className="h-14 w-14 rounded-lg object-cover border border-slate-200 bg-slate-100"
                />
                {idx === 0 && (
                  <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                    Main
                  </span>
                )}
              </div>

              <div className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-2">
                <input
                  type="text"
                  value={item.caption || ''}
                  onChange={(e) => updateItem(idx, { caption: e.target.value })}
                  placeholder="Caption shown below image (optional)"
                  className="h-9 px-2.5 rounded-lg border border-slate-200 text-xs"
                />
                {!isMaterial && (
                  <select
                    value={item.variantId || ''}
                    onChange={(e) => updateItem(idx, { variantId: e.target.value })}
                    className="h-9 px-2.5 rounded-lg border border-slate-200 bg-white text-xs text-slate-800"
                    title="Show this photo automatically when variant is selected"
                  >
                    <option value="">Show when variant selected: (None)</option>
                    {variants.map((v, vIdx) => {
                      const val = v.id || v.name;
                      return (
                        <option key={`${val}-${vIdx}`} value={val}>
                          Variant: {v.name || `Variant #${vIdx + 1}`}
                        </option>
                      );
                    })}
                  </select>
                )}
              </div>

              <div className="flex items-center gap-1 shrink-0 self-end sm:self-center">
                <button
                  type="button"
                  onClick={() => moveImage(idx, -1)}
                  disabled={idx === 0}
                  className="p-1.5 rounded bg-slate-50 border border-slate-200 text-slate-600 disabled:opacity-30 cursor-pointer"
                  title="Move up"
                >
                  <ArrowUp className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => moveImage(idx, 1)}
                  disabled={idx === gallery.length - 1}
                  className="p-1.5 rounded bg-slate-50 border border-slate-200 text-slate-600 disabled:opacity-30 cursor-pointer"
                  title="Move down"
                >
                  <ArrowDown className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => removeItem(idx)}
                  className="p-1.5 rounded bg-white border border-rose-200 text-rose-600 hover:bg-rose-50 cursor-pointer"
                  title="Remove image"
                >
                  <Trash className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Hardware: Options & Variants Tab                                           */
/* -------------------------------------------------------------------------- */
const SUGGESTED_OPTION_GROUP_LABELS = [
  'Material',
  'Printed Sides',
  'Type',
  'Shape',
  'Height',
  'Kit Type',
  'Top Corners',
  'Barrier Width',
  'Graphic Sides',
  'Shell Width',
  'Walls',
];

interface OptionsVariantsTabProps {
  optionGroups: ProductOptionGroup[];
  variants: ProductVariantItem[];
  defaultVariantId?: string;
  gallery: ProductGalleryItem[];
  quoteOnly: boolean;
  onChange: (
    nextGroups: ProductOptionGroup[],
    nextVariants: ProductVariantItem[],
    nextDefaultVariantId?: string
  ) => void;
}

export function OptionsVariantsTab({
  optionGroups,
  variants,
  defaultVariantId = '',
  gallery,
  quoteOnly,
  onChange,
}: OptionsVariantsTabProps) {
  const [newValInputs, setNewValInputs] = useState<Record<string, string>>({});
  const [selectedRowKeys, setSelectedRowKeys] = useState<Record<string, boolean>>({});
  const [bulkPercent, setBulkPercent] = useState<string>('10');

  const activeGroups = optionGroups.filter((g) => g.label.trim() && g.options.length > 0);

  const addGroup = (presetLabel = '') => {
    if (optionGroups.length >= 3) return;
    const id = `grp_${Date.now()}_${optionGroups.length}`;
    onChange(
      [
        ...optionGroups,
        { id, label: presetLabel || `Option ${optionGroups.length + 1}`, options: [] },
      ],
      variants
    );
  };

  const removeGroup = (gIdx: number) => {
    const removed = optionGroups[gIdx];
    const nextGroups = optionGroups.filter((_, i) => i !== gIdx);
    const nextVariants = variants.map((v) => {
      if (!v.optionValues || !removed) return v;
      const copy = { ...v.optionValues };
      delete copy[removed.id];
      return { ...v, optionValues: copy };
    });
    onChange(nextGroups, nextVariants);
  };

  const moveGroup = (gIdx: number, dir: -1 | 1) => {
    const target = gIdx + dir;
    if (target < 0 || target >= optionGroups.length) return;
    const copy = [...optionGroups];
    const [item] = copy.splice(gIdx, 1);
    copy.splice(target, 0, item);
    onChange(copy, variants);
  };

  const addOptionValue = (grpId: string) => {
    const raw = (newValInputs[grpId] || '').trim();
    if (!raw) return;
    const parts = raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const nextGroups = optionGroups.map((g) => {
      if (g.id !== grpId) return g;
      const existingLower = new Set(g.options.map((o) => o.label.toLowerCase()));
      const additions = parts
        .filter((p) => !existingLower.has(p.toLowerCase()))
        .map((label) => ({
          id: `${slugify(label)}_${Math.random().toString(36).slice(2, 6)}`,
          label,
        }));
      return { ...g, options: [...g.options, ...additions] };
    });
    setNewValInputs((prev) => ({ ...prev, [grpId]: '' }));
    onChange(nextGroups, variants);
  };

  const removeOptionValue = (grpId: string, optId: string) => {
    const nextGroups = optionGroups.map((g) =>
      g.id === grpId ? { ...g, options: g.options.filter((o) => o.id !== optId) } : g
    );
    const nextVariants = variants.map((v) => {
      if (v.optionValues?.[grpId] === optId) {
        const copy = { ...v.optionValues };
        delete copy[grpId];
        return { ...v, optionValues: copy };
      }
      return v;
    });
    onChange(nextGroups, nextVariants);
  };

  const generateAllVariants = () => {
    if (activeGroups.length === 0) return;
    let combos: Array<Record<string, { id: string; label: string }>> = [{}];
    for (const grp of activeGroups) {
      const next: Array<Record<string, { id: string; label: string }>> = [];
      for (const base of combos) {
        for (const opt of grp.options) {
          next.push({ ...base, [grp.id]: opt });
        }
      }
      combos = next;
    }

    const generated: ProductVariantItem[] = combos.map((combo, idx) => {
      const optMap: Record<string, string> = {};
      const labels: string[] = [];
      activeGroups.forEach((grp) => {
        optMap[grp.id] = combo[grp.id].id;
        labels.push(combo[grp.id].label);
      });
      // Match existing variant by optionValues to preserve price/description/SKU/image
      const existing = variants.find((v) =>
        activeGroups.every((grp) => v.optionValues?.[grp.id] === optMap[grp.id])
      );
      if (existing) {
        return { ...existing, order: idx };
      }
      return {
        id: `var-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
        name: labels.join(' — '),
        description: '',
        priceGbp: 0,
        optionValues: optMap,
        isActive: true,
        order: idx,
      };
    });

    onChange(optionGroups, generated);
  };

  const applyBulkPercent = () => {
    const pct = parseFloat(bulkPercent);
    if (isNaN(pct)) return;
    const hasExplicitSelection = Object.values(selectedRowKeys).some(Boolean);
    const factor = Math.max(0.01, 1 + pct / 100);
    const nextVariants = variants.map((v, idx) => {
      const key = v.id || `idx_${idx}`;
      const shouldUpdate = hasExplicitSelection ? Boolean(selectedRowKeys[key]) : v.isActive !== false;
      if (!shouldUpdate) return v;
      const nextTiers = Array.isArray(v.tiers)
        ? v.tiers.map((t) =>
            typeof t.price === 'number' && t.price > 0
              ? { ...t, price: Math.max(0.01, Number((t.price * factor).toFixed(2))) }
              : t
          )
        : v.tiers;
      return {
        ...v,
        priceGbp:
          typeof v.priceGbp === 'number' && v.priceGbp > 0
            ? Math.max(0.01, Number((v.priceGbp * factor).toFixed(2)))
            : v.priceGbp,
        ...(nextTiers !== undefined ? { tiers: nextTiers } : {}),
      };
    });
    onChange(optionGroups, nextVariants);
  };

  const addVariant = () => {
    const defaultOpts: Record<string, string> = {};
    activeGroups.forEach((g) => {
      if (g.options[0]) defaultOpts[g.id] = g.options[0].id;
    });
    onChange(optionGroups, [
      ...variants,
      {
        id: `var-${Date.now()}`,
        name: '',
        description: '',
        priceGbp: 0,
        sku: '',
        optionValues: defaultOpts,
        isActive: true,
        order: variants.length,
      },
    ]);
  };

  const duplicateVariant = (idx: number) => {
    const src = variants[idx];
    if (!src) return;
    const copy = [...variants];
    copy.splice(idx + 1, 0, {
      ...src,
      id: `var-${Date.now()}`,
      name: `${src.name} (Copy)`,
      optionValues: src.optionValues ? { ...src.optionValues } : {},
    });
    onChange(
      optionGroups,
      copy.map((v, i) => ({ ...v, order: i }))
    );
  };

  const moveVariant = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= variants.length) return;
    const copy = [...variants];
    const [item] = copy.splice(idx, 1);
    copy.splice(target, 0, item);
    onChange(
      optionGroups,
      copy.map((v, i) => ({ ...v, order: i }))
    );
  };

  // Validation: duplicate names & missing option combinations
  const duplicateNames = useMemo(() => {
    const seen = new Set<string>();
    const dupes = new Set<string>();
    variants.forEach((v) => {
      const norm = v.name.trim().toLowerCase();
      if (!norm) return;
      if (seen.has(norm)) dupes.add(v.name.trim());
      seen.add(norm);
    });
    return Array.from(dupes);
  }, [variants]);

  const missingCombinationCount = useMemo(() => {
    if (activeGroups.length === 0) return 0;
    let combos: Array<Record<string, string>> = [{}];
    for (const grp of activeGroups) {
      if (combos.length > 200) break;
      const next: Array<Record<string, string>> = [];
      for (const base of combos) {
        for (const opt of grp.options) {
          next.push({ ...base, [grp.id]: opt.id });
        }
      }
      combos = next;
    }
    const activeVars = variants.filter((v) => v.isActive !== false);
    return combos.filter(
      (c) =>
        !activeVars.some((v) =>
          activeGroups.every((grp) => v.optionValues?.[grp.id] === c[grp.id])
        )
    ).length;
  }, [activeGroups, variants]);

  return (
    <div className="space-y-6">
      {/* Option Groups (0 to 3) */}
      <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-xs font-bold text-slate-900">
              Option Filter Groups (0 to 3)
            </div>
            <div className="text-[11px] text-slate-500">
              Add pill filters (e.g. Material, Printed Sides, Type) that filter the variant list on the product page.
            </div>
          </div>
          <button
            type="button"
            onClick={() => addGroup()}
            disabled={optionGroups.length >= 3}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#012169] text-white text-xs font-bold disabled:opacity-40 cursor-pointer"
          >
            <Plus weight="bold" className="h-3.5 w-3.5" />
            Add Option Group
          </button>
        </div>

        {/* Suggested labels quick add */}
        {optionGroups.length < 3 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[10px] font-bold uppercase text-slate-400 mr-1">
              Quick add:
            </span>
            {SUGGESTED_OPTION_GROUP_LABELS.filter(
              (lbl) => !optionGroups.some((g) => g.label.toLowerCase() === lbl.toLowerCase())
            )
              .slice(0, 7)
              .map((lbl) => (
                <button
                  key={lbl}
                  type="button"
                  onClick={() => addGroup(lbl)}
                  className="px-2 py-0.5 rounded-md bg-white border border-slate-200 hover:border-[#012169] text-[10px] font-semibold text-slate-700 cursor-pointer"
                >
                  + {lbl}
                </button>
              ))}
          </div>
        )}

        {optionGroups.map((grp, gIdx) => (
          <div key={grp.id} className="p-3 rounded-xl bg-white border border-slate-200 space-y-2.5">
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={grp.label}
                onChange={(e) =>
                  onChange(
                    optionGroups.map((g, i) => (i === gIdx ? { ...g, label: e.target.value } : g)),
                    variants
                  )
                }
                placeholder="Group name (e.g. Material)"
                className="flex-1 h-8 px-2.5 rounded-lg border border-slate-200 text-xs font-bold"
              />
              <button
                type="button"
                onClick={() => moveGroup(gIdx, -1)}
                disabled={gIdx === 0}
                className="p-1.5 rounded border border-slate-200 text-slate-600 disabled:opacity-30 cursor-pointer"
              >
                <ArrowUp className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={() => moveGroup(gIdx, 1)}
                disabled={gIdx === optionGroups.length - 1}
                className="p-1.5 rounded border border-slate-200 text-slate-600 disabled:opacity-30 cursor-pointer"
              >
                <ArrowDown className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={() => removeGroup(gIdx)}
                className="p-1.5 rounded border border-rose-200 text-rose-600 hover:bg-rose-50 cursor-pointer"
              >
                <Trash className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {grp.options.map((opt) => (
                <span
                  key={opt.id}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 border border-slate-200 text-[11px] font-semibold text-slate-800"
                >
                  {opt.label}
                  <button
                    type="button"
                    onClick={() => removeOptionValue(grp.id, opt.id)}
                    className="text-slate-400 hover:text-rose-600 cursor-pointer"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={newValInputs[grp.id] || ''}
                onChange={(e) =>
                  setNewValInputs((prev) => ({ ...prev, [grp.id]: e.target.value }))
                }
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addOptionValue(grp.id);
                  }
                }}
                placeholder="Add values (comma-separated, e.g. Polyester, AirMesh)"
                className="flex-1 h-8 px-2.5 rounded-lg border border-slate-200 text-xs"
              />
              <button
                type="button"
                onClick={() => addOptionValue(grp.id)}
                className="px-3 h-8 rounded-lg bg-slate-900 text-white text-xs font-bold cursor-pointer"
              >
                Add Values
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Helpers & Bulk Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={addVariant}
            className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold cursor-pointer"
          >
            <Plus weight="bold" className="h-3.5 w-3.5" />
            Add Variant
          </button>
          {activeGroups.length > 0 && (
            <button
              type="button"
              onClick={generateAllVariants}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-blue-50 border border-blue-200 text-[#012169] text-xs font-bold hover:bg-blue-100 cursor-pointer"
            >
              Generate variants ({activeGroups.reduce((acc, g) => acc * g.options.length, 1)})
            </button>
          )}
        </div>

        {!quoteOnly && variants.length > 0 && (
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] font-semibold text-slate-600">Bulk % price adjust:</span>
            <input
              type="number"
              step="0.1"
              value={bulkPercent}
              onChange={(e) => setBulkPercent(e.target.value)}
              className="w-16 h-8 px-2 rounded-lg border border-slate-200 text-xs font-bold"
            />
            <button
              type="button"
              onClick={applyBulkPercent}
              className="px-2.5 h-8 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-800 cursor-pointer"
            >
              Apply %
            </button>
          </div>
        )}
      </div>

      {duplicateNames.length > 0 && (
        <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800 flex items-center gap-2">
          <WarningCircle weight="fill" className="h-4 w-4 shrink-0" />
          <span>Duplicate variant names detected: {duplicateNames.join(', ')}</span>
        </div>
      )}

      {missingCombinationCount > 0 && (
        <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800 flex items-center gap-2">
          <WarningCircle weight="fill" className="h-4 w-4 shrink-0" />
          <span>
            {missingCombinationCount} option combination(s) have no active variant. Shoppers selecting those pills will see &quot;No option available&quot;.
          </span>
        </div>
      )}

      {/* Variants Table */}
      {variants.length === 0 ? (
        <div className="p-5 rounded-xl border border-dashed border-slate-200 text-center text-xs text-slate-500">
          No variants configured yet. Click &quot;Add Variant&quot; or set Option Groups above and click &quot;Generate variants&quot;.
        </div>
      ) : (
        <div className="space-y-2.5">
          {variants.map((variant, vIdx) => {
            const rowKey = variant.id || `idx_${vIdx}`;
            return (
              <div
                key={rowKey}
                className={`p-3 rounded-xl border space-y-2.5 ${
                  variant.isActive !== false
                    ? 'border-slate-200 bg-white'
                    : 'border-slate-200 bg-slate-50 opacity-75'
                }`}
              >
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="checkbox"
                    checked={Boolean(selectedRowKeys[rowKey])}
                    onChange={(e) =>
                      setSelectedRowKeys((prev) => ({ ...prev, [rowKey]: e.target.checked }))
                    }
                    title="Select row for bulk price edit"
                  />
                  <input
                    type="text"
                    value={variant.name}
                    onChange={(e) =>
                      onChange(
                        optionGroups,
                        variants.map((v, i) => (i === vIdx ? { ...v, name: e.target.value } : v))
                      )
                    }
                    placeholder="Variant name * (e.g. 850mm Raptor)"
                    className="flex-1 min-w-[160px] h-8 px-2.5 rounded-lg border border-slate-200 text-xs font-bold"
                  />
                  {!quoteOnly && (
                    <div className="flex items-center gap-1">
                      <span className="text-xs font-bold text-slate-500">£</span>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={variant.priceGbp}
                        onChange={(e) =>
                          onChange(
                            optionGroups,
                            variants.map((v, i) =>
                              i === vIdx
                                ? { ...v, priceGbp: parseFloat(e.target.value) || 0 }
                                : v
                            )
                          )
                        }
                        placeholder="0.00"
                        className="w-24 h-8 px-2 rounded-lg border border-slate-200 text-xs font-bold"
                      />
                    </div>
                  )}
                  <input
                    type="text"
                    value={variant.sku || ''}
                    onChange={(e) =>
                      onChange(
                        optionGroups,
                        variants.map((v, i) => (i === vIdx ? { ...v, sku: e.target.value } : v))
                      )
                    }
                    placeholder="SKU (optional)"
                    className="w-28 h-8 px-2 rounded-lg border border-slate-200 text-xs"
                  />
                  <label className="inline-flex items-center gap-1 text-[11px] font-bold text-[#012169] cursor-pointer" title="Pre-selected default variant on product page">
                    <input
                      type="radio"
                      name="defaultProductVariant"
                      checked={
                        defaultVariantId
                          ? defaultVariantId === (variant.id || variant.name)
                          : vIdx === 0
                      }
                      onChange={() =>
                        onChange(optionGroups, variants, variant.id || variant.name)
                      }
                    />
                    Default
                  </label>
                  <label className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={variant.isActive !== false}
                      onChange={(e) =>
                        onChange(
                          optionGroups,
                          variants.map((v, i) =>
                            i === vIdx ? { ...v, isActive: e.target.checked } : v
                          )
                        )
                      }
                    />
                    Active
                  </label>
                  <button
                    type="button"
                    onClick={() => moveVariant(vIdx, -1)}
                    disabled={vIdx === 0}
                    className="p-1 rounded border border-slate-200 text-slate-600 disabled:opacity-30 cursor-pointer"
                    title="Move up"
                  >
                    <ArrowUp className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveVariant(vIdx, 1)}
                    disabled={vIdx === variants.length - 1}
                    className="p-1 rounded border border-slate-200 text-slate-600 disabled:opacity-30 cursor-pointer"
                    title="Move down"
                  >
                    <ArrowDown className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => duplicateVariant(vIdx)}
                    className="p-1 rounded border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
                    title="Duplicate variant row"
                  >
                    <Copy className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onChange(
                        optionGroups,
                        variants.filter((_, i) => i !== vIdx)
                      )
                    }
                    className="p-1 rounded border border-rose-200 text-rose-600 hover:bg-rose-50 cursor-pointer"
                    title="Delete variant"
                  >
                    <Trash className="h-3 w-3" />
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-2">
                  <input
                    type="text"
                    value={variant.description || ''}
                    onChange={(e) =>
                      onChange(
                        optionGroups,
                        variants.map((v, i) =>
                          i === vIdx ? { ...v, description: e.target.value } : v
                        )
                      )
                    }
                    placeholder="Short description (e.g. 850mm wide)"
                    className="h-8 px-2.5 rounded-lg border border-slate-200 text-[11px]"
                  />

                  <select
                    value={variant.imageId || ''}
                    onChange={(e) =>
                      onChange(
                        optionGroups,
                        variants.map((v, i) =>
                          i === vIdx ? { ...v, imageId: e.target.value } : v
                        )
                      )
                    }
                    className="h-8 px-2 rounded-lg border border-slate-200 bg-white text-[11px]"
                  >
                    <option value="">Linked Gallery Image: (Default)</option>
                    {gallery.map((g, gIdx) => (
                      <option key={g.id || g.url} value={g.id || g.url}>
                        Image #{gIdx + 1}{g.caption ? `: ${g.caption}` : ''}
                      </option>
                    ))}
                  </select>

                  {activeGroups.map((grp) => (
                    <select
                      key={grp.id}
                      value={variant.optionValues?.[grp.id] || ''}
                      onChange={(e) =>
                        onChange(
                          optionGroups,
                          variants.map((v, i) =>
                            i === vIdx
                              ? {
                                  ...v,
                                  optionValues: {
                                    ...(v.optionValues || {}),
                                    [grp.id]: e.target.value,
                                  },
                                }
                              : v
                          )
                        )
                      }
                      className="h-8 px-2 rounded-lg border border-slate-200 bg-white text-[11px]"
                    >
                      <option value="">{grp.label}: Select...</option>
                      {grp.options.map((opt) => (
                        <option key={opt.id} value={opt.id}>
                          {grp.label}: {opt.label}
                        </option>
                      ))}
                    </select>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Material: Price & Finishes Tab (with Finish Library)                       */
/* -------------------------------------------------------------------------- */
interface PriceFinishesTabProps {
  pricePerSqm: string;
  minChargeGbp: string;
  minChargeSqm: string;
  maxWidthMm: string;
  maxHeightMm: string;
  showPriceMatrix: boolean;
  matrixSizesInput: string;
  finishes: PerSqmFinish[];
  quoteOnly: boolean;
  onPatch: (updates: {
    pricePerSqm?: string;
    minChargeGbp?: string;
    minChargeSqm?: string;
    maxWidthMm?: string;
    maxHeightMm?: string;
    showPriceMatrix?: boolean;
    matrixSizesInput?: string;
    finishes?: PerSqmFinish[];
  }) => void;
}

export function PriceFinishesTab({
  pricePerSqm,
  minChargeGbp,
  minChargeSqm,
  maxWidthMm,
  maxHeightMm,
  showPriceMatrix,
  matrixSizesInput,
  finishes,
  quoteOnly,
  onPatch,
}: PriceFinishesTabProps) {
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [libraryItems, setLibraryItems] = useState<FinishLibraryItem[]>([]);
  const [libraryLoading, setLibraryLoading] = useState(false);

  const loadFinishLibrary = async () => {
    setLibraryLoading(true);
    try {
      const headers = await getAdminAuthHeaders();
      const res = await fetch('/api/admin/content?collection=finish_library', { headers });
      if (res.ok) {
        const data = await res.json();
        setLibraryItems(Array.isArray(data.items) ? data.items : []);
      }
    } catch {
      setLibraryItems([]);
    } finally {
      setLibraryLoading(false);
    }
  };

  useEffect(() => {
    if (libraryOpen) {
      loadFinishLibrary();
    }
  }, [libraryOpen]);

  const uploadDiagram = async (idx: number, file: File) => {
    const formData = new FormData();
    formData.append('files', await convertAndOptimizeImage(file, 1200, 0.85));
    const headers = await getAdminAuthHeaders();
    const res = await fetch('/api/upload', { method: 'POST', headers, body: formData });
    const data = await res.json();
    if (!res.ok || !data.urls?.[0]) {
      throw new Error(data.error || 'Failed to upload diagram');
    }
    onPatch({
      finishes: finishes.map((f, i) => (i === idx ? { ...f, diagramUrl: data.urls[0] } : f)),
    });
  };

  const addFinish = () => {
    onPatch({
      finishes: [
        ...finishes,
        {
          id: `fin_${Date.now()}`,
          name: '',
          description: '',
          diagramUrl: '',
          surchargeType: 'none',
          surchargeValue: 0,
          isDefault: finishes.length === 0,
          order: finishes.length,
        },
      ],
    });
  };

  const copyFromLibrary = (lib: FinishLibraryItem) => {
    onPatch({
      finishes: [
        ...finishes,
        {
          id: `fin_${Date.now()}`,
          name: lib.name,
          description: lib.description || '',
          diagramUrl: lib.diagramUrl || '',
          surchargeType: lib.surchargeType || 'none',
          surchargeValue: lib.surchargeValue ?? 0,
          isDefault: finishes.length === 0,
          order: finishes.length,
        },
      ],
    });
  };

  const saveFinishToLibrary = async (fin: PerSqmFinish) => {
    if (!fin.name.trim()) return;
    try {
      const headers = await getAdminAuthHeaders();
      const sType =
        fin.surchargeType === 'per_sqm' || fin.surchargeType === 'per_item' || fin.surchargeType === 'ask'
          ? fin.surchargeType
          : 'none';
      await fetch('/api/admin/content', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify({
          collection: 'finish_library',
          item: {
            name: fin.name.trim(),
            description: fin.description || '',
            diagramUrl: fin.diagramUrl || '',
            surchargeType: sType,
            surchargeValue: Number(fin.surchargeValue) || 0,
          },
        }),
      });
      await loadFinishLibrary();
    } catch {}
  };

  const moveFinish = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= finishes.length) return;
    const copy = [...finishes];
    const [item] = copy.splice(idx, 1);
    copy.splice(target, 0, item);
    onPatch({ finishes: copy.map((f, i) => ({ ...f, order: i })) });
  };

  return (
    <div className="space-y-5">
      {!quoteOnly && (
        <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50 grid grid-cols-2 sm:grid-cols-5 gap-3">
          <div>
            <label className="block text-[11px] font-bold text-slate-700 mb-1">
              Price / m² (£, ex VAT) *
            </label>
            <input
              type="number"
              step="0.01"
              min="0"
              value={pricePerSqm}
              onChange={(e) => onPatch({ pricePerSqm: e.target.value })}
              placeholder="10.50"
              className="w-full h-9 px-2.5 rounded-lg border border-slate-200 bg-white text-xs font-bold"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-700 mb-1">Min Charge (£)</label>
            <input
              type="number"
              step="0.01"
              min="0"
              value={minChargeGbp}
              onChange={(e) => onPatch({ minChargeGbp: e.target.value })}
              placeholder="0.00"
              className="w-full h-9 px-2.5 rounded-lg border border-slate-200 bg-white text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-700 mb-1">Min Area (m²)</label>
            <input
              type="number"
              step="0.01"
              min="0"
              value={minChargeSqm}
              onChange={(e) => onPatch({ minChargeSqm: e.target.value })}
              placeholder="1.0"
              className="w-full h-9 px-2.5 rounded-lg border border-slate-200 bg-white text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-700 mb-1">Max Width (mm)</label>
            <input
              type="number"
              min="0"
              value={maxWidthMm}
              onChange={(e) => onPatch({ maxWidthMm: e.target.value })}
              placeholder="5000"
              className="w-full h-9 px-2.5 rounded-lg border border-slate-200 bg-white text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-700 mb-1">Max Height (mm)</label>
            <input
              type="number"
              min="0"
              value={maxHeightMm}
              onChange={(e) => onPatch({ maxHeightMm: e.target.value })}
              placeholder="5000"
              className="w-full h-9 px-2.5 rounded-lg border border-slate-200 bg-white text-xs"
            />
          </div>
        </div>
      )}

      {/* 5x5 Price Matrix toggle */}
      {!quoteOnly && (
        <div className="p-3.5 rounded-xl border border-slate-200 bg-white flex flex-wrap items-center justify-between gap-3">
          <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-800 cursor-pointer">
            <input
              type="checkbox"
              checked={showPriceMatrix}
              onChange={(e) => onPatch({ showPriceMatrix: e.target.checked })}
            />
            Show 5×5 Price Matrix (Metres / Feet toggle generated from £/m²)
          </label>
          {showPriceMatrix && (
            <div className="flex items-center gap-2">
              <span className="text-[11px] text-slate-500">Matrix sizes (m):</span>
              <input
                type="text"
                value={matrixSizesInput}
                onChange={(e) => onPatch({ matrixSizesInput: e.target.value })}
                placeholder="1, 2, 3, 4, 5"
                className="w-36 h-8 px-2.5 rounded-lg border border-slate-200 text-xs"
              />
            </div>
          )}
        </div>
      )}

      {/* Finishes Header & Library Drawer */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-xs font-bold text-slate-900">Material Finishes Available</div>
            <div className="text-[11px] text-slate-500">
              Reorder finishes, set one Default radio, or pick/save reusable presets in Finish Library.
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setLibraryOpen((prev) => !prev)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-800 cursor-pointer"
            >
              <BookOpen className="h-3.5 w-3.5 text-[#012169]" />
              Pick from Library
            </button>
            <button
              type="button"
              onClick={addFinish}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#012169] text-white text-xs font-bold cursor-pointer"
            >
              <Plus weight="bold" className="h-3.5 w-3.5" />
              Add Finish
            </button>
          </div>
        </div>

        {libraryOpen && (
          <div className="p-3 rounded-xl bg-blue-50/70 border border-blue-200 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#012169]">Shared Finish Library</span>
              <button
                type="button"
                onClick={() => setLibraryOpen(false)}
                className="text-xs text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                Close
              </button>
            </div>
            {libraryLoading ? (
              <div className="text-xs text-slate-500 py-2">Loading library...</div>
            ) : libraryItems.length === 0 ? (
              <div className="text-xs text-slate-500 py-2">
                Finish Library is empty. Use &quot;Save to Library&quot; on any finish below to store reusable finishes here.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {libraryItems.map((lib) => (
                  <div
                    key={lib.id || lib.name}
                    className="p-2.5 rounded-lg bg-white border border-slate-200 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 truncate">{lib.name}</div>
                      <div className="text-[10px] text-slate-500 truncate">
                        {lib.surchargeType === 'per_sqm'
                          ? `+£${lib.surchargeValue || 0}/m²`
                          : lib.surchargeType === 'per_item'
                          ? `+£${lib.surchargeValue || 0}/item`
                          : lib.surchargeType === 'ask'
                          ? 'Additional charge, ask us'
                          : 'Included (no extra charge)'}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => copyFromLibrary(lib)}
                      className="px-2.5 py-1 rounded bg-[#012169] text-white text-[11px] font-bold shrink-0 cursor-pointer"
                    >
                      + Use
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {finishes.length === 0 ? (
          <div className="p-4 rounded-xl border border-dashed border-slate-200 text-xs text-slate-500 text-center">
            No finishes added yet.
          </div>
        ) : (
          <div className="space-y-2.5">
            {finishes.map((fin, fIdx) => (
              <div
                key={fin.id || `fin_${fIdx}`}
                className="p-3 rounded-xl border border-slate-200 bg-white space-y-2.5"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex items-center gap-1 text-[11px] font-bold text-[#012169] cursor-pointer">
                    <input
                      type="radio"
                      name="defaultMaterialFinish"
                      checked={Boolean(fin.isDefault)}
                      onChange={() =>
                        onPatch({
                          finishes: finishes.map((item, i) => ({
                            ...item,
                            isDefault: i === fIdx,
                          })),
                        })
                      }
                    />
                    Default
                  </label>
                  <input
                    type="text"
                    value={fin.name}
                    onChange={(e) =>
                      onPatch({
                        finishes: finishes.map((item, i) =>
                          i === fIdx ? { ...item, name: e.target.value } : item
                        ),
                      })
                    }
                    placeholder="Finish title * (e.g. Hems & Eyelets)"
                    className="flex-1 min-w-[160px] h-8 px-2.5 rounded-lg border border-slate-200 text-xs font-bold"
                  />
                  <select
                    value={fin.surchargeType || 'none'}
                    onChange={(e) =>
                      onPatch({
                        finishes: finishes.map((item, i) =>
                          i === fIdx
                            ? {
                                ...item,
                                surchargeType: e.target.value as PerSqmFinish['surchargeType'],
                              }
                            : item
                        ),
                      })
                    }
                    className="h-8 px-2 rounded-lg border border-slate-200 bg-white text-xs"
                  >
                    <option value="none">None (Included)</option>
                    <option value="per_sqm">£ per m²</option>
                    <option value="per_item">£ per item</option>
                    <option value="ask">Additional charge, ask us</option>
                  </select>
                  {(fin.surchargeType === 'per_sqm' || fin.surchargeType === 'per_item') && (
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={fin.surchargeValue ?? 0}
                      onChange={(e) =>
                        onPatch({
                          finishes: finishes.map((item, i) =>
                            i === fIdx
                              ? { ...item, surchargeValue: parseFloat(e.target.value) || 0 }
                              : item
                          ),
                        })
                      }
                      placeholder="£"
                      className="w-20 h-8 px-2 rounded-lg border border-slate-200 text-xs font-bold"
                    />
                  )}
                  <button
                    type="button"
                    onClick={() => saveFinishToLibrary(fin)}
                    className="px-2 py-1 rounded border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[10px] font-bold text-slate-700 cursor-pointer"
                    title="Save to shared Finish Library"
                  >
                    Save to Library
                  </button>
                  <button
                    type="button"
                    onClick={() => moveFinish(fIdx, -1)}
                    disabled={fIdx === 0}
                    className="p-1 rounded border border-slate-200 text-slate-600 disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowUp className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveFinish(fIdx, 1)}
                    disabled={fIdx === finishes.length - 1}
                    className="p-1 rounded border border-slate-200 text-slate-600 disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowDown className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onPatch({ finishes: finishes.filter((_, i) => i !== fIdx) })
                    }
                    className="p-1 rounded border border-rose-200 text-rose-600 hover:bg-rose-50 cursor-pointer"
                  >
                    <Trash className="h-3 w-3" />
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={fin.description || ''}
                    onChange={(e) =>
                      onPatch({
                        finishes: finishes.map((item, i) =>
                          i === fIdx ? { ...item, description: e.target.value } : item
                        ),
                      })
                    }
                    placeholder="Finish description"
                    className="h-8 px-2.5 rounded-lg border border-slate-200 text-[11px]"
                  />
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={fin.diagramUrl || ''}
                      onChange={(e) =>
                        onPatch({
                          finishes: finishes.map((item, i) =>
                            i === fIdx ? { ...item, diagramUrl: e.target.value } : item
                          ),
                        })
                      }
                      placeholder="Diagram URL"
                      className="flex-1 h-8 px-2.5 rounded-lg border border-slate-200 text-[11px]"
                    />
                    <label className="inline-flex items-center gap-1 px-2.5 h-8 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[11px] font-semibold cursor-pointer">
                      <UploadSimple className="h-3.5 w-3.5" />
                      <span>Upload</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) uploadDiagram(fIdx, file).catch(() => {});
                          e.target.value = '';
                        }}
                      />
                    </label>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
