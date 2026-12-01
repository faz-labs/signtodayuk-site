'use client';

import React, { useState } from 'react';
import {
  ArtworkTemplateRow,
  PerSqmFinish,
  PricingMode,
  ProductContentSection,
  ProductGalleryItem,
  ProductOptionGroup,
  ProductSpecTable,
  ProductVariantItem,
  ProfitPotentialRow,
  ProfitTableConfig,
} from '@/lib/types';
import { getAdminAuthHeaders } from '@/lib/auth-context';
import { slugify } from '@/lib/utils';
import { Plus, Trash, UploadSimple } from '@phosphor-icons/react';

export interface VentureProductState {
  kind: 'product' | 'material';
  pricingMode: PricingMode;
  pricePerSqm: string;
  minChargeGbp: string;
  minChargeSqm: string;
  maxWidthMm: string;
  maxHeightMm: string;
  fromPrice: string;
  fromPriceSuffix: string;
  isNew: boolean;
  isFeatured: boolean;
  strapline: string;
  tagline: string;
  logoImageUrl: string;
  titleLogoUrl: string;
  tileImageUrl: string;
  tileDescription: string;
  setupGuideUrl: string;
  templateNotesHtml: string;
  overviewRichText: string;
  usesRichText: string;
  noticeRichText: string;
  overviewBullets: string[];
  whatYouGet: string[];
  gallery: ProductGalleryItem[];
  optionGroups: ProductOptionGroup[];
  finishes: PerSqmFinish[];
  variants: ProductVariantItem[];
  specTable: ProductSpecTable;
  contentSections: ProductContentSection[];
  alternativesIntroHtml: string;
  alternativesProductIds: string;
  relatedProductIds: string;
  artworkTemplates: ArtworkTemplateRow[];
  profitTable: ProfitTableConfig;
}

export const DEFAULT_VENTURE_PRODUCT_STATE: VentureProductState = {
  kind: 'product',
  pricingMode: 'tiers',
  pricePerSqm: '',
  minChargeGbp: '',
  minChargeSqm: '',
  maxWidthMm: '',
  maxHeightMm: '',
  fromPrice: '',
  fromPriceSuffix: '',
  isNew: false,
  isFeatured: false,
  strapline: '',
  tagline: '',
  logoImageUrl: '',
  titleLogoUrl: '',
  tileImageUrl: '',
  tileDescription: '',
  setupGuideUrl: '',
  templateNotesHtml: '',
  overviewRichText: '',
  usesRichText: '',
  noticeRichText: '',
  overviewBullets: [],
  whatYouGet: [],
  gallery: [],
  optionGroups: [],
  finishes: [],
  variants: [],
  specTable: { rows: [], values: {} },
  contentSections: [],
  alternativesIntroHtml: '',
  alternativesProductIds: '',
  relatedProductIds: '',
  artworkTemplates: [],
  profitTable: { enabled: false, rows: [] },
};

type SubTabId = 'core' | 'gallery' | 'options' | 'content' | 'specs' | 'templates' | 'profit';

interface VentureProductFieldsProps {
  state: VentureProductState;
  onChange: (next: VentureProductState) => void;
}

export function VentureProductFields({ state, onChange }: VentureProductFieldsProps) {
  const [subTab, setSubTab] = useState<SubTabId>('core');
  const patch = (partial: Partial<VentureProductState>) => onChange({ ...state, ...partial });

  const uploadAsset = async (file: File): Promise<string> => {
    const formData = new FormData();
    formData.append('files', file);
    const headers = await getAdminAuthHeaders();
    const res = await fetch('/api/upload', { method: 'POST', headers, body: formData });
    const data = await res.json();
    if (!res.ok || !data.urls?.[0]) {
      throw new Error(data.error || 'Upload failed.');
    }
    return data.urls[0];
  };

  const uploadPresignedFile = async (file: File): Promise<string> => {
    const headers = await getAdminAuthHeaders();
    const presignRes = await fetch('/api/upload/presign', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify({
        fileName: file.name,
        fileType: file.type || 'application/octet-stream',
        fileSize: file.size,
        folder: 'templates',
      }),
    });
    const presign = await presignRes.json();
    if (!presignRes.ok) {
      throw new Error(presign.error || 'Failed to prepare file upload.');
    }
    const putRes = await fetch(presign.uploadUrl, {
      method: 'PUT',
      headers: { 'Content-Type': file.type || 'application/octet-stream' },
      body: file,
    });
    if (!putRes.ok) {
      throw new Error('Failed to upload template file to S3.');
    }
    return presign.downloadUrl || presign.key;
  };

  const isMaterial = state.kind === 'material';
  const tabs: Array<{ id: SubTabId; label: string }> = [
    { id: 'core', label: 'Basics & Tiles' },
    { id: 'gallery', label: 'Gallery Captions' },
    { id: 'options', label: isMaterial ? 'Per-m² & Finishes' : 'Options & Variants' },
    { id: 'content', label: 'Content & Sections' },
    ...(!isMaterial ? [{ id: 'specs' as const, label: 'Spec Table' }] : []),
    ...(!isMaterial ? [{ id: 'templates' as const, label: 'Templates' }] : []),
    ...(!isMaterial ? [{ id: 'profit' as const, label: 'Profit Table' }] : []),
  ];

  const activeTab: SubTabId = tabs.some((t) => t.id === subTab) ? subTab : 'core';

  return (
    <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
        <div>
          <h4 className="text-xs font-black uppercase tracking-wider text-slate-900">
            Storefront Layout, Gallery, Variants, Finishes &amp; Specs
          </h4>
          <p className="text-[11px] text-slate-500">
            Switch between Product (hardware) and Material (per m² calculator &amp; finishes).
          </p>
        </div>

        <div className="flex items-center gap-3">
          <label className="flex items-center gap-1.5 text-xs font-bold text-slate-800 cursor-pointer">
            <input
              type="checkbox"
              checked={state.isFeatured}
              onChange={(e) => patch({ isFeatured: e.target.checked })}
            />
            Featured Tile
          </label>
          <label className="flex items-center gap-1.5 text-xs font-bold text-emerald-700 cursor-pointer">
            <input
              type="checkbox"
              checked={state.isNew}
              onChange={(e) => patch({ isNew: e.target.checked })}
            />
            &ldquo;NEW&rdquo; Ribbon
          </label>
        </div>
      </div>

      {/* Tab Bar */}
      <div className="flex flex-wrap gap-1.5">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSubTab(t.id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
              activeTab === t.id
                ? 'bg-[#012169] text-white'
                : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* 1. Basics & Tile Overrides */}
      {activeTab === 'core' && (
        <div className="space-y-3 bg-white p-3.5 rounded-xl border border-slate-200">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Kind</label>
              <select
                value={state.kind}
                onChange={(e) => {
                  const k = e.target.value as 'product' | 'material';
                  patch({ kind: k, ...(k === 'material' ? { pricingMode: 'per_sqm' } : {}) });
                }}
                className="w-full h-9 px-2.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold"
              >
                <option value="product">Hardware Product</option>
                <option value="material">Material (Per m²)</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Pricing Mode</label>
              <select
                value={state.pricingMode}
                onChange={(e) => patch({ pricingMode: e.target.value as PricingMode })}
                className="w-full h-9 px-2.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold"
              >
                <option value="tiers">Quantity Tiers</option>
                <option value="matrix">2D Price Matrix</option>
                <option value="per_sqm">Per Square Metre (£/m²)</option>
                <option value="variants">Variant List</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Tagline (H2 Light)</label>
              <input
                type="text"
                value={state.tagline || state.strapline}
                onChange={(e) => patch({ tagline: e.target.value, strapline: e.target.value })}
                placeholder="Centred subheading under H1 / Wordmark"
                className="w-full h-9 px-2.5 rounded-lg border border-slate-200 text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Title Wordmark Logo URL</label>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={state.titleLogoUrl || state.logoImageUrl}
                  onChange={(e) =>
                    patch({ titleLogoUrl: e.target.value, logoImageUrl: e.target.value })
                  }
                  placeholder="Optional wordmark image instead of H1"
                  className="flex-1 h-9 px-2.5 rounded-lg border border-slate-200 text-xs"
                />
                <label className="inline-flex items-center px-2.5 h-9 rounded-lg bg-slate-100 border border-slate-200 text-xs font-bold cursor-pointer">
                  <UploadSimple className="h-3.5 w-3.5" />
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      try {
                        const url = await uploadAsset(f);
                        patch({ titleLogoUrl: url, logoImageUrl: url });
                      } catch (err: any) {
                        alert(err.message);
                      }
                    }}
                  />
                </label>
              </div>
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Grid Tile Image Override</label>
              <input
                type="text"
                value={state.tileImageUrl}
                onChange={(e) => patch({ tileImageUrl: e.target.value })}
                placeholder="Optional override for homepage/category tile"
                className="w-full h-9 px-2.5 rounded-lg border border-slate-200 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Grid Tile Short Description</label>
              <input
                type="text"
                value={state.tileDescription}
                onChange={(e) => patch({ tileDescription: e.target.value })}
                placeholder="1–2 line summary for tiles"
                className="w-full h-9 px-2.5 rounded-lg border border-slate-200 text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                Related Product IDs / Slugs (comma-separated, max 4 shown)
              </label>
              <input
                type="text"
                value={state.relatedProductIds}
                onChange={(e) => patch({ relatedProductIds: e.target.value })}
                placeholder="e.g. orient-banner, frontier-banner"
                className="w-full h-9 px-2.5 rounded-lg border border-slate-200 text-xs font-mono"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                Setup Guide URL
              </label>
              <input
                type="text"
                value={state.setupGuideUrl}
                onChange={(e) => patch({ setupGuideUrl: e.target.value })}
                placeholder="/artwork/setup-guide"
                className="w-full h-9 px-2.5 rounded-lg border border-slate-200 text-xs"
              />
            </div>
          </div>
        </div>
      )}

      {/* 2. Gallery Captions & Variant Links */}
      {activeTab === 'gallery' && (
        <div className="bg-white p-3.5 rounded-xl border border-slate-200 space-y-2.5">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-xs font-black text-slate-900">Product Gallery Captions &amp; Variant Links</div>
              <div className="text-[11px] text-slate-500">
                Link each image to a caption (shown under main gallery) and optional variant ID.
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                patch({
                  gallery: [...state.gallery, { url: '', caption: '', variantId: '' }],
                })
              }
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-100 text-xs font-bold cursor-pointer"
            >
              <Plus className="h-3 w-3" /> Add Gallery Row
            </button>
          </div>
          {state.gallery.map((item, idx) => (
            <div key={idx} className="grid grid-cols-1 sm:grid-cols-4 gap-2 items-center bg-slate-50 p-2 rounded-lg">
              <input
                type="text"
                value={item.url}
                onChange={(e) =>
                  patch({
                    gallery: state.gallery.map((g, i) => (i === idx ? { ...g, url: e.target.value } : g)),
                  })
                }
                placeholder="Image URL *"
                className="h-8 px-2 rounded border border-slate-200 bg-white text-[11px]"
              />
              <input
                type="text"
                value={item.caption || ''}
                onChange={(e) =>
                  patch({
                    gallery: state.gallery.map((g, i) =>
                      i === idx ? { ...g, caption: e.target.value } : g
                    ),
                  })
                }
                placeholder="Caption (e.g. Raptor 850mm)"
                className="h-8 px-2 rounded border border-slate-200 bg-white text-[11px]"
              />
              <input
                type="text"
                value={item.variantId || ''}
                onChange={(e) =>
                  patch({
                    gallery: state.gallery.map((g, i) =>
                      i === idx ? { ...g, variantId: e.target.value } : g
                    ),
                  })
                }
                placeholder="Linked Variant ID / Name"
                className="h-8 px-2 rounded border border-slate-200 bg-white text-[11px]"
              />
              <div className="flex items-center justify-end gap-1.5">
                <label className="px-2 py-1 rounded bg-white border border-slate-200 text-[10px] font-bold cursor-pointer">
                  Upload
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      try {
                        const url = await uploadAsset(f);
                        patch({
                          gallery: state.gallery.map((g, i) => (i === idx ? { ...g, url } : g)),
                        });
                      } catch (err: any) {
                        alert(err.message);
                      }
                    }}
                  />
                </label>
                <button
                  type="button"
                  onClick={() => patch({ gallery: state.gallery.filter((_, i) => i !== idx) })}
                  className="text-rose-600 p-1 cursor-pointer"
                >
                  <Trash className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* 3. Material Per-SQM + Finishes OR Hardware Option Groups + Variants */}
      {activeTab === 'options' && (
        <div className="space-y-4">
          {isMaterial ? (
            <div className="p-3.5 rounded-xl bg-white border border-slate-200 space-y-3">
              <div className="text-xs font-black text-slate-900">Material Per-Square-Metre Limits &amp; Pricing</div>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Price Per m² (£)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={state.pricePerSqm}
                    onChange={(e) => patch({ pricePerSqm: e.target.value })}
                    className="w-full h-9 px-2.5 rounded-lg border border-slate-200 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Min Charge (£)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={state.minChargeGbp}
                    onChange={(e) => patch({ minChargeGbp: e.target.value })}
                    className="w-full h-9 px-2.5 rounded-lg border border-slate-200 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Min Billable Area (m²)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={state.minChargeSqm}
                    onChange={(e) => patch({ minChargeSqm: e.target.value })}
                    className="w-full h-9 px-2.5 rounded-lg border border-slate-200 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Max Width (mm)</label>
                  <input
                    type="number"
                    value={state.maxWidthMm}
                    onChange={(e) => patch({ maxWidthMm: e.target.value })}
                    className="w-full h-9 px-2.5 rounded-lg border border-slate-200 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Max Height (mm)</label>
                  <input
                    type="number"
                    value={state.maxHeightMm}
                    onChange={(e) => patch({ maxHeightMm: e.target.value })}
                    className="w-full h-9 px-2.5 rounded-lg border border-slate-200 text-xs"
                  />
                </div>
              </div>

              <div className="space-y-2 pt-2 border-t border-slate-100">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-800">Available Finishes</span>
                  <button
                    type="button"
                    onClick={() =>
                      patch({
                        finishes: [
                          ...state.finishes,
                          {
                            id: `fin-${Date.now()}`,
                            name: '',
                            description: '',
                            diagramUrl: '',
                            surchargeType: 'none',
                            surchargeValue: 0,
                          },
                        ],
                      })
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-100 text-xs font-bold cursor-pointer"
                  >
                    <Plus className="h-3 w-3" /> Add Finish
                  </button>
                </div>
                {state.finishes.map((fin, idx) => (
                  <div key={idx} className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 space-y-2">
                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                      <input
                        type="text"
                        value={fin.name}
                        onChange={(e) =>
                          patch({
                            finishes: state.finishes.map((f, i) =>
                              i === idx ? { ...f, name: e.target.value } : f
                            ),
                          })
                        }
                        placeholder="Finish Title (e.g. Hems & Eyelets)"
                        className="h-8 px-2 rounded border border-slate-200 bg-white text-[11px] font-bold"
                      />
                      <select
                        value={fin.surchargeType || 'none'}
                        onChange={(e) =>
                          patch({
                            finishes: state.finishes.map((f, i) =>
                              i === idx
                                ? { ...f, surchargeType: e.target.value as PerSqmFinish['surchargeType'] }
                                : f
                            ),
                          })
                        }
                        className="h-8 px-2 rounded border border-slate-200 bg-white text-[11px]"
                      >
                        <option value="none">No extra charge</option>
                        <option value="per_sqm">Surcharge £ / m²</option>
                        <option value="per_item">Surcharge £ / item</option>
                        <option value="percent">Surcharge %</option>
                      </select>
                      <input
                        type="number"
                        step="0.01"
                        value={fin.surchargeValue ?? 0}
                        onChange={(e) =>
                          patch({
                            finishes: state.finishes.map((f, i) =>
                              i === idx ? { ...f, surchargeValue: parseFloat(e.target.value) || 0 } : f
                            ),
                          })
                        }
                        placeholder="Value"
                        className="h-8 px-2 rounded border border-slate-200 bg-white text-[11px]"
                      />
                      <div className="flex gap-1 items-center">
                        <input
                          type="text"
                          value={fin.diagramUrl || fin.imageUrl || ''}
                          onChange={(e) =>
                            patch({
                              finishes: state.finishes.map((f, i) =>
                                i === idx ? { ...f, diagramUrl: e.target.value, imageUrl: e.target.value } : f
                              ),
                            })
                          }
                          placeholder="Diagram URL"
                          className="flex-1 h-8 px-2 rounded border border-slate-200 bg-white text-[11px]"
                        />
                        <label className="px-2 py-1 rounded bg-white border border-slate-200 text-[10px] font-bold cursor-pointer">
                          Up
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={async (e) => {
                              const f = e.target.files?.[0];
                              if (!f) return;
                              try {
                                const url = await uploadAsset(f);
                                patch({
                                  finishes: state.finishes.map((fi, i) =>
                                    i === idx ? { ...fi, diagramUrl: url, imageUrl: url } : fi
                                  ),
                                });
                              } catch (err: any) {
                                alert(err.message);
                              }
                            }}
                          />
                        </label>
                        <button
                          type="button"
                          onClick={() => patch({ finishes: state.finishes.filter((_, i) => i !== idx) })}
                          className="p-1 text-rose-600 cursor-pointer"
                        >
                          <Trash className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                    <input
                      type="text"
                      value={fin.description || ''}
                      onChange={(e) =>
                        patch({
                          finishes: state.finishes.map((f, i) =>
                            i === idx ? { ...f, description: e.target.value } : f
                          ),
                        })
                      }
                      placeholder="Short explanation of this finish..."
                      className="w-full h-8 px-2 rounded border border-slate-200 bg-white text-[11px]"
                    />
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Option Pill Groups */}
              <div className="p-3.5 rounded-xl bg-white border border-slate-200 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-xs font-black text-slate-900">Option Pill Groups (Filter Variants)</div>
                    <div className="text-[11px] text-slate-500">
                      e.g. Material = Flag Polyester / AirMesh, Shape = Curved / Straight.
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      patch({
                        optionGroups: [
                          ...state.optionGroups,
                          { id: `grp-${Date.now()}`, label: 'Option Group', options: [] },
                        ],
                      })
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-100 text-xs font-bold cursor-pointer"
                  >
                    <Plus className="h-3 w-3" /> Add Option Group
                  </button>
                </div>

                {state.optionGroups.map((grp, gIdx) => (
                  <div key={grp.id} className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 space-y-2">
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={grp.label}
                        onChange={(e) =>
                          patch({
                            optionGroups: state.optionGroups.map((g, i) =>
                              i === gIdx ? { ...g, label: e.target.value } : g
                            ),
                          })
                        }
                        placeholder="Group Label (e.g. Material)"
                        className="flex-1 h-8 px-2 rounded border border-slate-200 bg-white text-xs font-bold"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          patch({ optionGroups: state.optionGroups.filter((_, i) => i !== gIdx) })
                        }
                        className="text-rose-600 text-xs font-bold cursor-pointer"
                      >
                        Remove
                      </button>
                    </div>
                    <input
                      type="text"
                      value={grp.options.map((o) => o.label).join(', ')}
                      onChange={(e) => {
                        const opts = e.target.value
                          .split(',')
                          .map((s) => s.trim())
                          .filter(Boolean)
                          .map((label) => ({ id: slugify(label) || label, label }));
                        patch({
                          optionGroups: state.optionGroups.map((g, i) =>
                            i === gIdx ? { ...g, options: opts } : g
                          ),
                        });
                      }}
                      placeholder="Comma-separated pills: Flag Polyester, AirMesh"
                      className="w-full h-8 px-2 rounded border border-slate-200 bg-white text-[11px]"
                    />
                  </div>
                ))}
              </div>

              {/* Stacked Clickable Variants Table */}
              <div className="p-3.5 rounded-xl bg-white border border-slate-200 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-xs font-black text-slate-900">Product Variants (Stacked Rows)</div>
                    <div className="text-[11px] text-slate-500">
                      Each row shows Bold Name + Description inline + Price (£), filterable by option pills above.
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      patch({
                        variants: [
                          ...state.variants,
                          {
                            id: `var-${Date.now()}`,
                            name: '',
                            description: '',
                            priceGbp: 0,
                            optionValues: {},
                            sku: '',
                            isActive: true,
                          },
                        ],
                      })
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-100 text-xs font-bold cursor-pointer"
                  >
                    <Plus className="h-3 w-3" /> Add Variant
                  </button>
                </div>

                {state.variants.map((v, vIdx) => (
                  <div key={v.id || vIdx} className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 space-y-2">
                    <div className="grid grid-cols-1 sm:grid-cols-5 gap-2 items-center">
                      <input
                        type="text"
                        value={v.name}
                        onChange={(e) =>
                          patch({
                            variants: state.variants.map((item, i) =>
                              i === vIdx ? { ...item, name: e.target.value } : item
                            ),
                          })
                        }
                        placeholder="Variant Name (e.g. Raptor 1000)"
                        className="h-8 px-2 rounded border border-slate-200 bg-white text-[11px] font-bold"
                      />
                      <input
                        type="text"
                        value={v.description || ''}
                        onChange={(e) =>
                          patch({
                            variants: state.variants.map((item, i) =>
                              i === vIdx ? { ...item, description: e.target.value } : item
                            ),
                          })
                        }
                        placeholder="Short description"
                        className="sm:col-span-2 h-8 px-2 rounded border border-slate-200 bg-white text-[11px]"
                      />
                      <input
                        type="number"
                        step="0.01"
                        value={v.priceGbp}
                        onChange={(e) =>
                          patch({
                            variants: state.variants.map((item, i) =>
                              i === vIdx ? { ...item, priceGbp: parseFloat(e.target.value) || 0 } : item
                            ),
                          })
                        }
                        placeholder="Price £"
                        className="h-8 px-2 rounded border border-slate-200 bg-white text-[11px]"
                      />
                      <div className="flex items-center justify-between gap-2">
                        <input
                          type="text"
                          value={v.sku || ''}
                          onChange={(e) =>
                            patch({
                              variants: state.variants.map((item, i) =>
                                i === vIdx ? { ...item, sku: e.target.value } : item
                              ),
                            })
                          }
                          placeholder="SKU"
                          className="w-20 h-8 px-2 rounded border border-slate-200 bg-white text-[10px] font-mono"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            patch({ variants: state.variants.filter((_, i) => i !== vIdx) })
                          }
                          className="p-1 text-rose-600 cursor-pointer"
                        >
                          <Trash className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    {state.optionGroups.length > 0 && (
                      <div className="flex flex-wrap gap-2 pt-1">
                        {state.optionGroups.map((grp) => (
                          <select
                            key={grp.id}
                            value={v.optionValues?.[grp.id] || ''}
                            onChange={(e) =>
                              patch({
                                variants: state.variants.map((item, i) =>
                                  i === vIdx
                                    ? {
                                        ...item,
                                        optionValues: {
                                          ...(item.optionValues || {}),
                                          [grp.id]: e.target.value,
                                        },
                                      }
                                    : item
                                ),
                              })
                            }
                            className="h-7 px-2 rounded border border-slate-200 bg-white text-[11px]"
                          >
                            <option value="">{grp.label}: Any</option>
                            {grp.options.map((opt) => (
                              <option key={opt.id} value={opt.id}>
                                {grp.label}: {opt.label}
                              </option>
                            ))}
                          </select>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* 4. Rich Content, Bullets, What You Get, Alternatives & Free-Form Sections */}
      {activeTab === 'content' && (
        <div className="p-3.5 rounded-xl bg-white border border-slate-200 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                Product Overview Bullets (one per line, inline HTML links allowed)
              </label>
              <textarea
                rows={4}
                value={state.overviewBullets.join('\n')}
                onChange={(e) =>
                  patch({
                    overviewBullets: e.target.value
                      .split('\n')
                      .map((s) => s.trim())
                      .filter(Boolean),
                  })
                }
                className="w-full p-2.5 rounded-lg border border-slate-200 text-xs font-mono"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                What You Get Bullets (one per line)
              </label>
              <textarea
                rows={4}
                value={state.whatYouGet.join('\n')}
                onChange={(e) =>
                  patch({
                    whatYouGet: e.target.value
                      .split('\n')
                      .map((s) => s.trim())
                      .filter(Boolean),
                  })
                }
                className="w-full p-2.5 rounded-lg border border-slate-200 text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                {isMaterial ? 'Material Overview HTML' : 'Product Overview HTML'}
              </label>
              <textarea
                rows={4}
                value={state.overviewRichText}
                onChange={(e) => patch({ overviewRichText: e.target.value })}
                className="w-full p-2.5 rounded-lg border border-slate-200 text-xs font-mono"
              />
            </div>
            {isMaterial ? (
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Uses for Material HTML
                </label>
                <textarea
                  rows={4}
                  value={state.usesRichText}
                  onChange={(e) => patch({ usesRichText: e.target.value })}
                  className="w-full p-2.5 rounded-lg border border-slate-200 text-xs font-mono"
                />
              </div>
            ) : (
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Alternative Products Intro HTML &amp; Slugs
                </label>
                <textarea
                  rows={2}
                  value={state.alternativesIntroHtml}
                  onChange={(e) => patch({ alternativesIntroHtml: e.target.value })}
                  placeholder="Optional intro paragraph..."
                  className="w-full p-2 rounded-lg border border-slate-200 text-xs font-mono mb-1.5"
                />
                <input
                  type="text"
                  value={state.alternativesProductIds}
                  onChange={(e) => patch({ alternativesProductIds: e.target.value })}
                  placeholder="Comma-separated product slugs/IDs"
                  className="w-full h-8 px-2.5 rounded-lg border border-slate-200 text-xs font-mono"
                />
              </div>
            )}
          </div>

          {isMaterial && (
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Notice HTML</label>
              <textarea
                rows={2}
                value={state.noticeRichText}
                onChange={(e) => patch({ noticeRichText: e.target.value })}
                className="w-full p-2 rounded-lg border border-slate-200 text-xs font-mono"
              />
            </div>
          )}

          {/* Free-Form Content Sections */}
          <div className="space-y-2 pt-2 border-t border-slate-100">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-800">
                Free-Form Sections (e.g. Market Notes, Notice)
              </span>
              <button
                type="button"
                onClick={() =>
                  patch({
                    contentSections: [
                      ...state.contentSections,
                      { title: '', html: '', order: state.contentSections.length + 1 },
                    ],
                  })
                }
                className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-100 text-xs font-bold cursor-pointer"
              >
                <Plus className="h-3 w-3" /> Add Section
              </button>
            </div>
            {state.contentSections.map((sec, idx) => (
              <div key={idx} className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5">
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={sec.title}
                    onChange={(e) =>
                      patch({
                        contentSections: state.contentSections.map((s, i) =>
                          i === idx ? { ...s, title: e.target.value } : s
                        ),
                      })
                    }
                    placeholder="Section Title"
                    className="flex-1 h-8 px-2 rounded border border-slate-200 bg-white text-xs font-bold"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      patch({
                        contentSections: state.contentSections.filter((_, i) => i !== idx),
                      })
                    }
                    className="text-rose-600 px-2 text-xs cursor-pointer"
                  >
                    Remove
                  </button>
                </div>
                <textarea
                  rows={3}
                  value={sec.html}
                  onChange={(e) =>
                    patch({
                      contentSections: state.contentSections.map((s, i) =>
                        i === idx ? { ...s, html: e.target.value } : s
                      ),
                    })
                  }
                  placeholder="<p>Rich HTML text...</p>"
                  className="w-full p-2 rounded border border-slate-200 bg-white text-xs font-mono"
                />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 5. Specification Table Editor */}
      {activeTab === 'specs' && !isMaterial && (
        <div className="p-3.5 rounded-xl bg-white border border-slate-200 space-y-3">
          <div className="text-xs font-black text-slate-900">Specification Table (Rows = Spec Names, Columns = Variants)</div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                Spec Row Labels (one per line, e.g. Overall Width, Weight)
              </label>
              <textarea
                rows={5}
                value={(state.specTable.rows || []).join('\n')}
                onChange={(e) => {
                  const rows = e.target.value
                    .split('\n')
                    .map((s) => s.trim())
                    .filter(Boolean);
                  patch({ specTable: { ...state.specTable, rows } });
                }}
                className="w-full p-2.5 rounded-lg border border-slate-200 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                Column Values JSON (Record&lt;VariantName, string[]&gt;)
              </label>
              <textarea
                rows={5}
                defaultValue={JSON.stringify(state.specTable.values || {}, null, 2)}
                onBlur={(e) => {
                  try {
                    const parsed = JSON.parse(e.target.value);
                    if (parsed && typeof parsed === 'object') {
                      patch({ specTable: { ...state.specTable, values: parsed } });
                    }
                  } catch {}
                }}
                placeholder='{"Raptor 800": ["815mm", "2.8kg"], "Raptor 1000": ["1015mm", "3.4kg"]}'
                className="w-full p-2.5 rounded-lg border border-slate-200 text-xs font-mono"
              />
            </div>
          </div>
        </div>
      )}

      {/* 6. Artwork Templates */}
      {activeTab === 'templates' && !isMaterial && (
        <div className="p-3.5 rounded-xl bg-white border border-slate-200 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-black text-slate-900">Artwork Templates (INDD / AI / EPS / PDF)</span>
            <button
              type="button"
              onClick={() =>
                patch({
                  artworkTemplates: [
                    ...state.artworkTemplates,
                    { variantName: '', indd: '', ai: '', eps: '', pdf: '' },
                  ],
                })
              }
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-100 text-xs font-bold cursor-pointer"
            >
              <Plus className="h-3 w-3" /> Add Template Row
            </button>
          </div>
          {state.artworkTemplates.map((tpl, idx) => (
            <div key={idx} className="grid grid-cols-1 sm:grid-cols-6 gap-2 items-center bg-slate-50 p-2 rounded-lg">
              <input
                type="text"
                value={tpl.variantName}
                onChange={(e) =>
                  patch({
                    artworkTemplates: state.artworkTemplates.map((t, i) =>
                      i === idx ? { ...t, variantName: e.target.value } : t
                    ),
                  })
                }
                placeholder="Variant Name"
                className="h-8 px-2 rounded border border-slate-200 bg-white text-[11px]"
              />
              {(['indd', 'ai', 'eps', 'pdf'] as const).map((fmt) => (
                <div key={fmt} className="flex items-center gap-1">
                  <input
                    type="text"
                    value={tpl[fmt] || ''}
                    onChange={(e) =>
                      patch({
                        artworkTemplates: state.artworkTemplates.map((t, i) =>
                          i === idx ? { ...t, [fmt]: e.target.value } : t
                        ),
                      })
                    }
                    placeholder={fmt.toUpperCase()}
                    className="w-full h-8 px-1.5 rounded border border-slate-200 bg-white text-[10px]"
                  />
                  <label className="px-1.5 py-1 bg-white border border-slate-200 rounded text-[10px] font-bold cursor-pointer">
                    ↑
                    <input
                      type="file"
                      className="hidden"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        try {
                          const url = await uploadPresignedFile(f);
                          patch({
                            artworkTemplates: state.artworkTemplates.map((t, i) =>
                              i === idx ? { ...t, [fmt]: url } : t
                            ),
                          });
                        } catch (err: any) {
                          alert(err.message);
                        }
                      }}
                    />
                  </label>
                </div>
              ))}
              <button
                type="button"
                onClick={() =>
                  patch({ artworkTemplates: state.artworkTemplates.filter((_, i) => i !== idx) })
                }
                className="p-1 text-rose-600 justify-self-end cursor-pointer"
              >
                <Trash className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
          <div>
            <label className="block text-[11px] font-bold text-slate-700 mb-1">
              Template Notes HTML (below templates table)
            </label>
            <textarea
              rows={2}
              value={state.templateNotesHtml}
              onChange={(e) => patch({ templateNotesHtml: e.target.value })}
              className="w-full p-2 rounded-lg border border-slate-200 text-xs font-mono"
            />
          </div>
        </div>
      )}

      {/* 7. Trade Profit Table (Hidden by default per owner Q2) */}
      {activeTab === 'profit' && !isMaterial && (
        <div className="p-3.5 rounded-xl bg-white border border-slate-200 space-y-2.5">
          <div className="flex items-center justify-between">
            <label className="flex items-center gap-2 text-xs font-black text-slate-900 cursor-pointer">
              <input
                type="checkbox"
                checked={state.profitTable.enabled}
                onChange={(e) =>
                  patch({ profitTable: { ...state.profitTable, enabled: e.target.checked } })
                }
              />
              Show Profit Potential Table on this Product Page (Hidden by default)
            </label>
            {state.profitTable.enabled && (
              <button
                type="button"
                onClick={() =>
                  patch({
                    profitTable: {
                      ...state.profitTable,
                      rows: [
                        ...state.profitTable.rows,
                        { variantName: '', internet: 0, average: 0, localRetail: 0 },
                      ],
                    },
                  })
                }
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-100 text-xs font-bold cursor-pointer"
              >
                <Plus className="h-3 w-3" /> Add Profit Row
              </button>
            )}
          </div>
          {state.profitTable.enabled &&
            state.profitTable.rows.map((row, idx) => (
              <div key={idx} className="grid grid-cols-1 sm:grid-cols-5 gap-2 items-center bg-slate-50 p-2 rounded-lg">
                <input
                  type="text"
                  value={row.variantName}
                  onChange={(e) => {
                    const rows: ProfitPotentialRow[] = state.profitTable.rows.map((r, i) =>
                      i === idx ? { ...r, variantName: e.target.value } : r
                    );
                    patch({ profitTable: { ...state.profitTable, rows } });
                  }}
                  placeholder="Variant Name"
                  className="h-8 px-2 rounded border border-slate-200 bg-white text-[11px]"
                />
                {(['internet', 'average', 'localRetail'] as const).map((field) => (
                  <input
                    key={field}
                    type="number"
                    step="0.01"
                    value={row[field]}
                    onChange={(e) => {
                      const rows: ProfitPotentialRow[] = state.profitTable.rows.map((r, i) =>
                        i === idx ? { ...r, [field]: parseFloat(e.target.value) || 0 } : r
                      );
                      patch({ profitTable: { ...state.profitTable, rows } });
                    }}
                    placeholder={`${field} £`}
                    className="h-8 px-2 rounded border border-slate-200 bg-white text-[11px]"
                  />
                ))}
                <button
                  type="button"
                  onClick={() =>
                    patch({
                      profitTable: {
                        ...state.profitTable,
                        rows: state.profitTable.rows.filter((_, i) => i !== idx),
                      },
                    })
                  }
                  className="p-1 text-rose-600 justify-self-end cursor-pointer"
                >
                  <Trash className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
        </div>
      )}
    </div>
  );
}
