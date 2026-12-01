'use client';

import React from 'react';
import {
  ArtworkTemplateRow,
  PerSqmFinish,
  PricingMode,
  ProductVariantItem,
  ProfitPotentialRow,
  ProfitTableConfig,
} from '@/lib/types';
import { getAdminAuthHeaders } from '@/lib/auth-context';
import { Plus, Trash, UploadSimple } from '@phosphor-icons/react';

export interface VentureProductState {
  kind: 'product' | 'material';
  pricingMode: PricingMode;
  pricePerSqm: string;
  minChargeGbp: string;
  fromPrice: string;
  fromPriceSuffix: string;
  isNew: boolean;
  isFeatured: boolean;
  strapline: string;
  logoImageUrl: string;
  setupGuideUrl: string;
  overviewRichText: string;
  usesRichText: string;
  finishes: PerSqmFinish[];
  variants: ProductVariantItem[];
  artworkTemplates: ArtworkTemplateRow[];
  profitTable: ProfitTableConfig;
}

export const DEFAULT_VENTURE_PRODUCT_STATE: VentureProductState = {
  kind: 'product',
  pricingMode: 'tiers',
  pricePerSqm: '',
  minChargeGbp: '',
  fromPrice: '',
  fromPriceSuffix: '',
  isNew: false,
  isFeatured: false,
  strapline: '',
  logoImageUrl: '',
  setupGuideUrl: '',
  overviewRichText: '',
  usesRichText: '',
  finishes: [],
  variants: [],
  artworkTemplates: [],
  profitTable: { enabled: false, rows: [] },
};

interface VentureProductFieldsProps {
  state: VentureProductState;
  onChange: (next: VentureProductState) => void;
}

export function VentureProductFields({ state, onChange }: VentureProductFieldsProps) {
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

  return (
    <div className="p-4 sm:p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 pb-3">
        <div>
          <h3 className="text-sm font-black text-slate-900">
            Trade Storefront, Per-SQM, Variants &amp; Templates
          </h3>
          <p className="text-[11px] text-slate-500">
            Configure product/material type, pricing mode, tile display badges, artwork templates, and profit tables.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={state.isNew}
              onChange={(e) => patch({ isNew: e.target.checked })}
            />
            NEW Ribbon
          </label>
          <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={state.isFeatured}
              onChange={(e) => patch({ isFeatured: e.target.checked })}
            />
            Featured Tile
          </label>
        </div>
      </div>

      {/* Type, Pricing Mode, Tile Display */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div>
          <label className="block text-[11px] font-bold text-slate-700 mb-1">Kind</label>
          <select
            value={state.kind}
            onChange={(e) => patch({ kind: e.target.value as 'product' | 'material' })}
            className="w-full h-9 px-2.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold"
          >
            <option value="product">Product (e.g. Roller Banner)</option>
            <option value="material">Material (e.g. Standard PVC)</option>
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
            <option value="per_sqm">Per Square Metre (£/sqm)</option>
            <option value="variants">Variant Radio List</option>
          </select>
        </div>
        <div>
          <label className="block text-[11px] font-bold text-slate-700 mb-1">Tile &quot;From&quot; Price (£)</label>
          <input
            type="number"
            step="0.01"
            value={state.fromPrice}
            onChange={(e) => patch({ fromPrice: e.target.value })}
            placeholder="e.g. 10.50"
            className="w-full h-9 px-2.5 rounded-lg border border-slate-200 bg-white text-xs"
          />
        </div>
        <div>
          <label className="block text-[11px] font-bold text-slate-700 mb-1">Price Suffix</label>
          <input
            type="text"
            value={state.fromPriceSuffix}
            onChange={(e) => patch({ fromPriceSuffix: e.target.value })}
            placeholder="e.g. per square metre"
            className="w-full h-9 px-2.5 rounded-lg border border-slate-200 bg-white text-xs"
          />
        </div>
      </div>

      {/* Strapline, Logo Image, Setup Guide */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label className="block text-[11px] font-bold text-slate-700 mb-1">Strapline</label>
          <input
            type="text"
            value={state.strapline}
            onChange={(e) => patch({ strapline: e.target.value })}
            placeholder="Short subheading below H1"
            className="w-full h-9 px-2.5 rounded-lg border border-slate-200 bg-white text-xs"
          />
        </div>
        <div>
          <label className="block text-[11px] font-bold text-slate-700 mb-1">Product Title Logo Image URL</label>
          <div className="flex gap-1.5">
            <input
              type="text"
              value={state.logoImageUrl}
              onChange={(e) => patch({ logoImageUrl: e.target.value })}
              placeholder="Optional logo badge URL"
              className="flex-1 h-9 px-2.5 rounded-lg border border-slate-200 bg-white text-xs"
            />
            <label className="inline-flex items-center px-2.5 h-9 rounded-lg bg-white border border-slate-200 text-xs font-bold cursor-pointer">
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
                    patch({ logoImageUrl: url });
                  } catch (err: any) {
                    alert(err.message);
                  }
                }}
              />
            </label>
          </div>
        </div>
        <div>
          <label className="block text-[11px] font-bold text-slate-700 mb-1">Artwork Setup Guide URL</label>
          <input
            type="text"
            value={state.setupGuideUrl}
            onChange={(e) => patch({ setupGuideUrl: e.target.value })}
            placeholder="/artwork-guides/..."
            className="w-full h-9 px-2.5 rounded-lg border border-slate-200 bg-white text-xs"
          />
        </div>
      </div>

      {/* Per-SQM Pricing & Finishes */}
      {(state.pricingMode === 'per_sqm' || state.kind === 'material') && (
        <div className="p-3.5 rounded-xl bg-white border border-slate-200 space-y-3">
          <div className="text-xs font-black text-slate-900">Per-Square-Metre Material Pricing</div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Price Per Sqm (£)</label>
              <input
                type="number"
                step="0.01"
                value={state.pricePerSqm}
                onChange={(e) => patch({ pricePerSqm: e.target.value })}
                placeholder="e.g. 10.50"
                className="w-full h-9 px-2.5 rounded-lg border border-slate-200 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Minimum Order Charge (£)</label>
              <input
                type="number"
                step="0.01"
                value={state.minChargeGbp}
                onChange={(e) => patch({ minChargeGbp: e.target.value })}
                placeholder="e.g. 15.00"
                className="w-full h-9 px-2.5 rounded-lg border border-slate-200 text-xs"
              />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-slate-700">Available Finishes</span>
              <button
                type="button"
                onClick={() =>
                  patch({
                    finishes: [
                      ...state.finishes,
                      { name: '', description: '', surchargeGbp: 0, surchargePerSqm: 0, imageUrl: '' },
                    ],
                  })
                }
                className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-100 text-[11px] font-bold cursor-pointer"
              >
                <Plus className="h-3 w-3" /> Add Finish
              </button>
            </div>
            {state.finishes.map((fin, idx) => (
              <div key={idx} className="grid grid-cols-1 sm:grid-cols-5 gap-2 items-center bg-slate-50 p-2 rounded-lg">
                <input
                  type="text"
                  value={fin.name}
                  onChange={(e) =>
                    patch({
                      finishes: state.finishes.map((f, i) => (i === idx ? { ...f, name: e.target.value } : f)),
                    })
                  }
                  placeholder="Finish name (e.g. Hem & Eyelets)"
                  className="h-8 px-2 rounded border border-slate-200 bg-white text-[11px]"
                />
                <input
                  type="number"
                  step="0.01"
                  value={fin.surchargeGbp ?? 0}
                  onChange={(e) =>
                    patch({
                      finishes: state.finishes.map((f, i) =>
                        i === idx ? { ...f, surchargeGbp: parseFloat(e.target.value) || 0 } : f
                      ),
                    })
                  }
                  placeholder="Flat £"
                  className="h-8 px-2 rounded border border-slate-200 bg-white text-[11px]"
                />
                <input
                  type="number"
                  step="0.01"
                  value={fin.surchargePerSqm ?? 0}
                  onChange={(e) =>
                    patch({
                      finishes: state.finishes.map((f, i) =>
                        i === idx ? { ...f, surchargePerSqm: parseFloat(e.target.value) || 0 } : f
                      ),
                    })
                  }
                  placeholder="£/sqm"
                  className="h-8 px-2 rounded border border-slate-200 bg-white text-[11px]"
                />
                <input
                  type="text"
                  value={fin.imageUrl || ''}
                  onChange={(e) =>
                    patch({
                      finishes: state.finishes.map((f, i) => (i === idx ? { ...f, imageUrl: e.target.value } : f)),
                    })
                  }
                  placeholder="Image URL"
                  className="h-8 px-2 rounded border border-slate-200 bg-white text-[11px]"
                />
                <button
                  type="button"
                  onClick={() => patch({ finishes: state.finishes.filter((_, i) => i !== idx) })}
                  className="p-1.5 text-rose-600 justify-self-end cursor-pointer"
                >
                  <Trash className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Variants List (Raptor-style radio rows) */}
      <div className="p-3.5 rounded-xl bg-white border border-slate-200 space-y-2">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-xs font-black text-slate-900">Product Variants (Radio Selector List)</div>
            <div className="text-[11px] text-slate-500">
              Used when Pricing Mode = &quot;Variant Radio List&quot; (e.g. 800mm, 850mm, 1000mm Raptor Banner).
            </div>
          </div>
          <button
            type="button"
            onClick={() =>
              patch({
                variants: [...state.variants, { name: '', description: '', priceGbp: 0, sizeLabel: '' }],
              })
            }
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-100 text-[11px] font-bold cursor-pointer"
          >
            <Plus className="h-3 w-3" /> Add Variant
          </button>
        </div>
        {state.variants.map((v, idx) => (
          <div key={idx} className="grid grid-cols-1 sm:grid-cols-5 gap-2 items-center bg-slate-50 p-2 rounded-lg">
            <input
              type="text"
              value={v.name}
              onChange={(e) =>
                patch({
                  variants: state.variants.map((it, i) => (i === idx ? { ...it, name: e.target.value } : it)),
                })
              }
              placeholder="Variant name (e.g. 850mm)"
              className="h-8 px-2 rounded border border-slate-200 bg-white text-[11px]"
            />
            <input
              type="text"
              value={v.description || ''}
              onChange={(e) =>
                patch({
                  variants: state.variants.map((it, i) => (i === idx ? { ...it, description: e.target.value } : it)),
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
                  variants: state.variants.map((it, i) =>
                    i === idx ? { ...it, priceGbp: parseFloat(e.target.value) || 0 } : it
                  ),
                })
              }
              placeholder="Price (£)"
              className="h-8 px-2 rounded border border-slate-200 bg-white text-[11px]"
            />
            <button
              type="button"
              onClick={() => patch({ variants: state.variants.filter((_, i) => i !== idx) })}
              className="p-1.5 text-rose-600 justify-self-end cursor-pointer"
            >
              <Trash className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>

      {/* Overview & Uses Rich Text */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div>
          <label className="block text-[11px] font-bold text-slate-700 mb-1">
            Product / Material Overview (HTML or plain text)
          </label>
          <textarea
            rows={3}
            value={state.overviewRichText}
            onChange={(e) => patch({ overviewRichText: e.target.value })}
            placeholder="Detailed bullet points or HTML overview..."
            className="w-full p-2.5 rounded-lg border border-slate-200 bg-white text-xs"
          />
        </div>
        <div>
          <label className="block text-[11px] font-bold text-slate-700 mb-1">
            Uses / Applications (for Materials, HTML or plain text)
          </label>
          <textarea
            rows={3}
            value={state.usesRichText}
            onChange={(e) => patch({ usesRichText: e.target.value })}
            placeholder="Ideal applications, indoor/outdoor suitability..."
            className="w-full p-2.5 rounded-lg border border-slate-200 bg-white text-xs"
          />
        </div>
      </div>

      {/* Artwork Templates Table */}
      <div className="p-3.5 rounded-xl bg-white border border-slate-200 space-y-2">
        <div className="flex items-center justify-between">
          <div className="text-xs font-black text-slate-900">Artwork Templates (INDD / AI / EPS / PDF)</div>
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
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-100 text-[11px] font-bold cursor-pointer"
          >
            <Plus className="h-3 w-3" /> Add Template Row
          </button>
        </div>
        {state.artworkTemplates.map((row, idx) => (
          <div key={idx} className="p-2.5 rounded-lg bg-slate-50 space-y-2 border border-slate-200">
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={row.variantName}
                onChange={(e) =>
                  patch({
                    artworkTemplates: state.artworkTemplates.map((r, i) =>
                      i === idx ? { ...r, variantName: e.target.value } : r
                    ),
                  })
                }
                placeholder="Size / Variant name (must match variant for highlight)"
                className="flex-1 h-8 px-2 rounded border border-slate-200 bg-white text-[11px] font-semibold"
              />
              <button
                type="button"
                onClick={() =>
                  patch({ artworkTemplates: state.artworkTemplates.filter((_, i) => i !== idx) })
                }
                className="p-1 text-rose-600 cursor-pointer"
              >
                <Trash className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {(['indd', 'ai', 'eps', 'pdf'] as const).map((fmt) => (
                <div key={fmt} className="flex gap-1 items-center">
                  <input
                    type="text"
                    value={row[fmt] || ''}
                    onChange={(e) =>
                      patch({
                        artworkTemplates: state.artworkTemplates.map((r, i) =>
                          i === idx ? { ...r, [fmt]: e.target.value } : r
                        ),
                      })
                    }
                    placeholder={`${fmt.toUpperCase()} URL`}
                    className="w-full h-7 px-2 rounded border border-slate-200 bg-white text-[10px]"
                  />
                  <label className="px-1.5 h-7 inline-flex items-center rounded bg-white border border-slate-200 text-[10px] font-bold cursor-pointer shrink-0">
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
                            artworkTemplates: state.artworkTemplates.map((r, i) =>
                              i === idx ? { ...r, [fmt]: url } : r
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
            </div>
          </div>
        ))}
      </div>

      {/* Profit Potential Table */}
      <div className="p-3.5 rounded-xl bg-white border border-slate-200 space-y-2">
        <div className="flex items-center justify-between">
          <label className="flex items-center gap-2 text-xs font-black text-slate-900 cursor-pointer">
            <input
              type="checkbox"
              checked={state.profitTable.enabled}
              onChange={(e) =>
                patch({ profitTable: { ...state.profitTable, enabled: e.target.checked } })
              }
            />
            Enable Trade &quot;Profit Potential&quot; Table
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
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-100 text-[11px] font-bold cursor-pointer"
            >
              <Plus className="h-3 w-3" /> Add Profit Row
            </button>
          )}
        </div>
        {state.profitTable.enabled &&
          state.profitTable.rows.map((row: ProfitPotentialRow, idx: number) => (
            <div key={idx} className="grid grid-cols-2 sm:grid-cols-5 gap-2 items-center bg-slate-50 p-2 rounded-lg">
              <input
                type="text"
                value={row.variantName}
                onChange={(e) =>
                  patch({
                    profitTable: {
                      ...state.profitTable,
                      rows: state.profitTable.rows.map((r, i) =>
                        i === idx ? { ...r, variantName: e.target.value } : r
                      ),
                    },
                  })
                }
                placeholder="Variant"
                className="h-8 px-2 rounded border border-slate-200 bg-white text-[11px]"
              />
              <input
                type="number"
                step="0.01"
                value={row.internet}
                onChange={(e) =>
                  patch({
                    profitTable: {
                      ...state.profitTable,
                      rows: state.profitTable.rows.map((r, i) =>
                        i === idx ? { ...r, internet: parseFloat(e.target.value) || 0 } : r
                      ),
                    },
                  })
                }
                placeholder="Internet (£)"
                className="h-8 px-2 rounded border border-slate-200 bg-white text-[11px]"
              />
              <input
                type="number"
                step="0.01"
                value={row.average}
                onChange={(e) =>
                  patch({
                    profitTable: {
                      ...state.profitTable,
                      rows: state.profitTable.rows.map((r, i) =>
                        i === idx ? { ...r, average: parseFloat(e.target.value) || 0 } : r
                      ),
                    },
                  })
                }
                placeholder="Average (£)"
                className="h-8 px-2 rounded border border-slate-200 bg-white text-[11px]"
              />
              <input
                type="number"
                step="0.01"
                value={row.localRetail}
                onChange={(e) =>
                  patch({
                    profitTable: {
                      ...state.profitTable,
                      rows: state.profitTable.rows.map((r, i) =>
                        i === idx ? { ...r, localRetail: parseFloat(e.target.value) || 0 } : r
                      ),
                    },
                  })
                }
                placeholder="Local Retail (£)"
                className="h-8 px-2 rounded border border-slate-200 bg-white text-[11px]"
              />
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
    </div>
  );
}
