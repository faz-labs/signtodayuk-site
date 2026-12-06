'use client';

import React, { useState } from 'react';
import {
  Product,
  ProductDownloadItem,
  ProductPageSection,
  ProductPageSectionType,
  ProductVariantItem,
  ProfitTableConfig,
} from '@/lib/types';
import { getAdminAuthHeaders } from '@/lib/auth-context';
import { ProductPicker } from './ProductFormTabs';
import { uploadImageFile } from './VentureProductFields';
import { ArrowDown, ArrowUp, Copy, Eye, EyeSlash, Plus, Trash, UploadSimple } from '@phosphor-icons/react';

/* -------------------------------------------------------------------------- */
/* Downloads / Resources Editor (Both Hardware & Material — Spec §3.7)        */
/* -------------------------------------------------------------------------- */
interface DownloadsEditorProps {
  downloads: ProductDownloadItem[];
  onChange: (next: ProductDownloadItem[]) => void;
}

export function DownloadsEditor({ downloads, onChange }: DownloadsEditorProps) {
  const [uploadingIdx, setUploadingIdx] = useState<number | null>(null);

  const uploadResourceFile = async (idx: number, file: File) => {
    setUploadingIdx(idx);
    try {
      const headers = await getAdminAuthHeaders();
      const presignRes = await fetch('/api/upload/presign', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify({
          fileName: file.name,
          fileType: file.type || 'application/pdf',
          fileSize: file.size,
          folder: 'templates',
        }),
      });
      const presign = await presignRes.json();
      if (!presignRes.ok) throw new Error(presign.error || 'Upload failed.');
      const putRes = await fetch(presign.uploadUrl, {
        method: 'PUT',
        headers: { 'Content-Type': file.type || 'application/pdf' },
        body: file,
      });
      if (!putRes.ok) throw new Error('S3 upload failed.');
      const ext = file.name.split('.').pop()?.toLowerCase() || 'pdf';
      onChange(
        downloads.map((d, i) =>
          i === idx
            ? {
                ...d,
                label: d.label || file.name.replace(/\.[^/.]+$/, ''),
                url: presign.downloadUrl || presign.key,
                sizeBytes: file.size,
                type: ext,
              }
            : d
        )
      );
    } catch (err: any) {
      alert(err?.message || 'File upload failed.');
    } finally {
      setUploadingIdx(null);
    }
  };

  const addDownload = () => {
    onChange([
      ...downloads,
      { id: `dl_${Date.now()}`, label: '', url: '', sizeBytes: 0, type: 'pdf' },
    ]);
  };

  const moveItem = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= downloads.length) return;
    const copy = [...downloads];
    const [item] = copy.splice(idx, 1);
    copy.splice(target, 0, item);
    onChange(copy);
  };

  return (
    <div className="space-y-3 pt-4 border-t border-slate-200">
      <div className="flex items-center justify-between gap-2">
        <div>
          <div className="text-xs font-bold text-slate-900">Downloads / Resources</div>
          <div className="text-[11px] text-slate-500">
            Spec sheets, brochures, or product collections shown in the left column table (File | Size | Download).
          </div>
        </div>
        <button
          type="button"
          onClick={addDownload}
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#012169] text-white text-xs font-bold cursor-pointer"
        >
          <Plus weight="bold" className="h-3.5 w-3.5" />
          Add Resource
        </button>
      </div>

      {downloads.length === 0 ? (
        <div className="p-3 rounded-xl border border-dashed border-slate-200 text-xs text-slate-500 text-center">
          No downloads attached yet.
        </div>
      ) : (
        <div className="space-y-2">
          {downloads.map((dl, idx) => (
            <div
              key={dl.id}
              className="p-2.5 rounded-xl border border-slate-200 bg-white flex flex-wrap items-center gap-2"
            >
              <input
                type="text"
                value={dl.label}
                onChange={(e) =>
                  onChange(downloads.map((d, i) => (i === idx ? { ...d, label: e.target.value } : d)))
                }
                placeholder="File label (e.g. Raptor Spec Sheet)"
                className="flex-1 min-w-[160px] h-8 px-2.5 rounded-lg border border-slate-200 text-xs font-bold"
              />
              <input
                type="text"
                value={dl.url}
                onChange={(e) =>
                  onChange(downloads.map((d, i) => (i === idx ? { ...d, url: e.target.value } : d)))
                }
                placeholder="File URL"
                className="flex-1 min-w-[160px] h-8 px-2.5 rounded-lg border border-slate-200 text-[11px]"
              />
              <label className="inline-flex items-center gap-1 px-2.5 h-8 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[11px] font-bold cursor-pointer">
                <UploadSimple className="h-3.5 w-3.5" />
                <span>{uploadingIdx === idx ? 'Uploading...' : 'Upload'}</span>
                <input
                  type="file"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) uploadResourceFile(idx, file);
                    e.target.value = '';
                  }}
                />
              </label>
              <button
                type="button"
                onClick={() => moveItem(idx, -1)}
                disabled={idx === 0}
                className="p-1 rounded border border-slate-200 disabled:opacity-30 cursor-pointer"
              >
                <ArrowUp className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={() => moveItem(idx, 1)}
                disabled={idx === downloads.length - 1}
                className="p-1 rounded border border-slate-200 disabled:opacity-30 cursor-pointer"
              >
                <ArrowDown className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={() => onChange(downloads.filter((_, i) => i !== idx))}
                className="p-1 rounded border border-rose-200 text-rose-600 hover:bg-rose-50 cursor-pointer"
              >
                <Trash className="h-3 w-3" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Hardware: Profit Potential Tab (Spec §3.8, Default Off)                    */
/* -------------------------------------------------------------------------- */
interface ProfitTabProps {
  variants: ProductVariantItem[];
  profitTable: ProfitTableConfig;
  onChange: (next: ProfitTableConfig) => void;
}

export function ProfitTab({ variants, profitTable, onChange }: ProfitTabProps) {
  const rows = profitTable.rows || [];

  const syncFromVariants = () => {
    const existingByName = new Map(rows.map((r) => [r.variantName.toLowerCase(), r]));
    const nextRows = variants
      .filter((v) => v.name.trim())
      .map((v) => {
        const existing = existingByName.get(v.name.trim().toLowerCase());
        if (existing) return { ...existing, variantId: v.id || existing.variantId };
        return {
          variantId: v.id,
          variantName: v.name.trim(),
          internet: 0,
          average: 0,
          localRetail: 0,
        };
      });
    onChange({ ...profitTable, rows: nextRows });
  };

  const updateRow = (idx: number, patch: Partial<ProfitTableConfig['rows'][number]>) => {
    onChange({
      ...profitTable,
      rows: rows.map((r, i) => (i === idx ? { ...r, ...patch } : r)),
    });
  };

  return (
    <div className="space-y-4">
      <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3">
        <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-900 cursor-pointer">
          <input
            type="checkbox"
            checked={Boolean(profitTable.enabled)}
            onChange={(e) => onChange({ ...profitTable, enabled: e.target.checked })}
          />
          Show Profit Potential tables on storefront (default off)
        </label>
        {variants.length > 0 && (
          <button
            type="button"
            onClick={syncFromVariants}
            className="px-3 py-1.5 rounded-lg bg-[#012169] text-white text-xs font-bold cursor-pointer"
          >
            Sync Rows from Variants ({variants.length})
          </button>
        )}
      </div>

      <div className="text-[11px] text-slate-500">
        Enter retail reference prices (&quot;You Charge&quot;). The storefront automatically computes Your Profit = Reference &minus; Trade Price.
      </div>

      {rows.length === 0 ? (
        <div className="p-4 rounded-xl border border-dashed border-slate-200 text-xs text-slate-500 text-center">
          No profit rows yet. Click &quot;Sync Rows from Variants&quot;.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="w-full text-xs border-collapse">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="p-2.5 text-left font-bold">Variant</th>
                <th className="p-2.5 text-left font-bold">Trade Cost</th>
                <th className="p-2.5 text-left font-bold">Internet Price (£)</th>
                <th className="p-2.5 text-left font-bold">Average Price (£)</th>
                <th className="p-2.5 text-left font-bold">Local Retail (£)</th>
                <th className="p-2.5 w-10"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((row, idx) => {
                const matched = variants.find(
                  (v) => v.name.toLowerCase() === row.variantName.toLowerCase()
                );
                const cost = matched?.priceGbp || 0;
                return (
                  <tr key={`${row.variantName}-${idx}`}>
                    <td className="p-2 font-bold text-slate-900">{row.variantName}</td>
                    <td className="p-2 text-slate-500 font-semibold">£{cost.toFixed(2)}</td>
                    {(['internet', 'average', 'localRetail'] as const).map((field) => {
                      const val = row[field] || 0;
                      const profit = Math.max(0, val - cost);
                      return (
                        <td key={field} className="p-2">
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            value={val}
                            onChange={(e) =>
                              updateRow(idx, { [field]: parseFloat(e.target.value) || 0 })
                            }
                            className="w-24 h-8 px-2 rounded border border-slate-200 text-xs font-bold"
                          />
                          {val > 0 && (
                            <div className="text-[10px] font-bold text-emerald-700 mt-0.5">
                              +£{profit.toFixed(2)} profit
                            </div>
                          )}
                        </td>
                      );
                    })}
                    <td className="p-2 text-center">
                      <button
                        type="button"
                        onClick={() =>
                          onChange({ ...profitTable, rows: rows.filter((_, i) => i !== idx) })
                        }
                        className="text-rose-500 hover:text-rose-700 cursor-pointer"
                      >
                        <Trash className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Ordered 12-Type Content Sections Builder (Spec §3.5)                       */
/* -------------------------------------------------------------------------- */
const SECTION_TYPE_LABELS: Record<ProductPageSectionType, string> = {
  description: 'Product Description (Bullets + Statement + HTML)',
  bullets: 'Bullets List (What You Get / Uses)',
  numbered: 'Numbered List (Assembly Recommendations)',
  richText: 'Rich Text (Notice / Advisories / Free Section)',
  specTable: 'Specification Table (from Spec tab)',
  profit: 'Profit Potential (from Profit tab)',
  alternatives: 'Alternative Products (Intro + Picker)',
  replacementGraphics: 'Replacement Graphics (Auto + Intro)',
  image: 'Diagram Image + Table (Dimensions)',
  imageCaptionRows: 'Image + Caption Rows (Base Options)',
  finishes: 'Finishes Available (from Price & Finishes tab)',
  related: 'Related Products (Max 4, off by default)',
  video: 'Product Videos (MP4 / WebM / YouTube / Vimeo)',
};

interface OrderedSectionsEditorProps {
  sections: ProductPageSection[];
  isMaterial: boolean;
  productIdOrSlug?: string;
  allProducts: Product[];
  onChange: (next: ProductPageSection[]) => void;
}

export function OrderedSectionsEditor({
  sections,
  isMaterial,
  productIdOrSlug,
  allProducts,
  onChange,
}: OrderedSectionsEditorProps) {
  const [newType, setNewType] = useState<ProductPageSectionType>('richText');
  const [uploadingVideoKey, setUploadingVideoKey] = useState<string | null>(null);

  const uploadVideoFilePresigned = async (file: File): Promise<string> => {
    const headers = await getAdminAuthHeaders();
    const ext = file.name.split('.').pop()?.toLowerCase() || 'mp4';
    const fallbackMime = ext === 'webm' ? 'video/webm' : 'video/mp4';
    const presignRes = await fetch('/api/upload/presign', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify({
        fileName: file.name,
        fileType: file.type || fallbackMime,
        fileSize: file.size,
        folder: 'videos',
      }),
    });
    const presign = await presignRes.json();
    if (!presignRes.ok) {
      throw new Error(presign.error || 'Could not authorize video upload.');
    }
    const putRes = await fetch(presign.uploadUrl, {
      method: 'PUT',
      headers: { 'Content-Type': presign.contentType || file.type || fallbackMime },
      body: file,
    });
    if (!putRes.ok) {
      throw new Error('Direct S3 video upload failed.');
    }
    return presign.publicUrl || presign.downloadUrl || presign.key;
  };

  const addSection = (type: ProductPageSectionType) => {
    const newSec: ProductPageSection = {
      id: `psec_${Date.now()}`,
      type,
      title:
        type === 'description'
          ? 'Product Description'
          : type === 'specTable'
          ? 'Specification'
          : type === 'profit'
          ? 'Profit Potential'
          : type === 'alternatives'
          ? 'Have You Seen Our Alternative Products?'
          : type === 'replacementGraphics'
          ? 'Replacement Graphics'
          : type === 'finishes'
          ? 'Finishes Available'
          : type === 'imageCaptionRows'
          ? 'Base Options'
          : type === 'related'
          ? 'Related Products'
          : type === 'video'
          ? 'Assembly Demonstration'
          : '',
      isVisible: true,
      items: type === 'bullets' || type === 'numbered' || type === 'description' ? [] : undefined,
      rows: type === 'imageCaptionRows' ? [{ imageUrl: '', caption: '', backgroundColour: '' }] : undefined,
      productIds: type === 'alternatives' || type === 'related' || type === 'replacementGraphics' ? [] : undefined,
      videos:
        type === 'video'
          ? [{ url: '', posterUrl: '', caption: '', autoplayMuted: false, loop: false, showDownload: false }]
          : undefined,
      layout: type === 'video' ? 'single' : undefined,
    };
    onChange([...sections, newSec]);
  };

  const updateSection = (idx: number, patch: Partial<ProductPageSection>) => {
    onChange(sections.map((s, i) => (i === idx ? { ...s, ...patch } : s)));
  };

  const moveSection = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= sections.length) return;
    const copy = [...sections];
    const [moved] = copy.splice(idx, 1);
    copy.splice(target, 0, moved);
    onChange(copy);
  };

  const duplicateSection = (idx: number) => {
    const src = sections[idx];
    if (!src) return;
    const copy = [...sections];
    copy.splice(idx + 1, 0, {
      ...src,
      id: `psec_${Date.now()}`,
      title: src.title ? `${src.title} (Copy)` : '',
    });
    onChange(copy);
  };

  const allowedTypes: ProductPageSectionType[] = isMaterial
    ? ['description', 'video', 'bullets', 'finishes', 'richText', 'image', 'numbered', 'related']
    : [
        'description',
        'video',
        'profit',
        'bullets',
        'specTable',
        'alternatives',
        'replacementGraphics',
        'image',
        'imageCaptionRows',
        'numbered',
        'richText',
        'related',
      ];

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-slate-50 border border-slate-200">
        <div className="text-xs font-bold text-slate-800">
          Ordered Product Page Sections (drag/reorder controls exact storefront order)
        </div>
        <div className="flex items-center gap-2">
          <select
            value={newType}
            onChange={(e) => setNewType(e.target.value as ProductPageSectionType)}
            className="h-8 px-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold"
          >
            {allowedTypes.map((t) => (
              <option key={t} value={t}>
                {SECTION_TYPE_LABELS[t]}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => addSection(newType)}
            className="inline-flex items-center gap-1 px-3 h-8 rounded-lg bg-[#012169] text-white text-xs font-bold cursor-pointer"
          >
            <Plus weight="bold" className="h-3.5 w-3.5" />
            Add Section
          </button>
        </div>
      </div>

      {sections.map((sec, idx) => (
        <div
          key={sec.id}
          className={`p-3.5 rounded-xl border space-y-2.5 ${
            sec.isVisible ? 'border-slate-200 bg-white' : 'border-slate-200 bg-slate-50 opacity-65'
          }`}
        >
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-2 py-0.5 rounded bg-slate-100 text-[10px] font-bold uppercase text-slate-600">
              {sec.type}
            </span>
            <input
              type="text"
              value={sec.title || ''}
              onChange={(e) => updateSection(idx, { title: e.target.value })}
              placeholder="Section Heading"
              className="flex-1 min-w-[160px] h-8 px-2.5 rounded-lg border border-slate-200 text-xs font-bold"
            />
            <button
              type="button"
              onClick={() => updateSection(idx, { isVisible: !sec.isVisible })}
              className="p-1.5 rounded border border-slate-200 text-slate-600 cursor-pointer"
              title={sec.isVisible ? 'Hide section' : 'Show section'}
            >
              {sec.isVisible ? <Eye className="h-3.5 w-3.5" /> : <EyeSlash className="h-3.5 w-3.5" />}
            </button>
            <button
              type="button"
              onClick={() => moveSection(idx, -1)}
              disabled={idx === 0}
              className="p-1.5 rounded border border-slate-200 disabled:opacity-30 cursor-pointer"
            >
              <ArrowUp className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => moveSection(idx, 1)}
              disabled={idx === sections.length - 1}
              className="p-1.5 rounded border border-slate-200 disabled:opacity-30 cursor-pointer"
            >
              <ArrowDown className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => duplicateSection(idx)}
              className="p-1.5 rounded border border-slate-200 text-slate-600 cursor-pointer"
              title="Duplicate"
            >
              <Copy className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onChange(sections.filter((_, i) => i !== idx))}
              className="p-1.5 rounded border border-rose-200 text-rose-600 hover:bg-rose-50 cursor-pointer"
            >
              <Trash className="h-3.5 w-3.5" />
            </button>
          </div>

          {sec.type === 'description' && (
            <div className="space-y-2">
              <textarea
                rows={3}
                value={(sec.items || []).join('\n')}
                onChange={(e) => updateSection(idx, { items: e.target.value.split('\n') })}
                placeholder="Bullet points (one per line, inline <a> links allowed)"
                className="w-full px-2.5 py-2 rounded-lg border border-slate-200 text-xs"
              />
              <input
                type="text"
                value={sec.statement || ''}
                onChange={(e) => updateSection(idx, { statement: e.target.value })}
                placeholder="Optional bold one-line statement"
                className="w-full h-8 px-2.5 rounded-lg border border-slate-200 text-xs font-semibold"
              />
              <textarea
                rows={3}
                value={sec.html || ''}
                onChange={(e) => updateSection(idx, { html: e.target.value })}
                placeholder="<p>Paragraphs and optional <h3>Sub-sections</h3>...</p>"
                className="w-full px-2.5 py-2 rounded-lg border border-slate-200 text-xs font-mono"
              />
            </div>
          )}

          {(sec.type === 'bullets' || sec.type === 'numbered') && (
            <textarea
              rows={3}
              value={(sec.items || []).join('\n')}
              onChange={(e) => updateSection(idx, { items: e.target.value.split('\n') })}
              placeholder="One item per line"
              className="w-full px-2.5 py-2 rounded-lg border border-slate-200 text-xs"
            />
          )}

          {sec.type === 'richText' && (
            <textarea
              rows={3}
              value={sec.html || ''}
              onChange={(e) => updateSection(idx, { html: e.target.value })}
              placeholder="<p>Rich HTML text...</p>"
              className="w-full px-2.5 py-2 rounded-lg border border-slate-200 text-xs font-mono"
            />
          )}

          {(sec.type === 'alternatives' || sec.type === 'replacementGraphics') && (
            <div className="space-y-2">
              <textarea
                rows={2}
                value={sec.html || ''}
                onChange={(e) => updateSection(idx, { html: e.target.value })}
                placeholder="Intro paragraph (optional)"
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs"
              />
              <ProductPicker
                allProducts={allProducts}
                selectedIds={sec.productIds || []}
                onChange={(next) => updateSection(idx, { productIds: next })}
                excludeId={productIdOrSlug}
                placeholder="Optional manual product links..."
              />
            </div>
          )}

          {sec.type === 'related' && (
            <ProductPicker
              allProducts={allProducts}
              selectedIds={sec.productIds || []}
              onChange={(next) => updateSection(idx, { productIds: next.slice(0, 4) })}
              max={4}
              excludeId={productIdOrSlug}
              placeholder="Pick up to 4 related products..."
            />
          )}

          {sec.type === 'video' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-bold text-slate-600">Layout:</span>
                  <select
                    value={sec.layout || 'single'}
                    onChange={(e) =>
                      updateSection(idx, { layout: e.target.value as 'single' | 'grid' })
                    }
                    className="h-7 px-2 rounded border border-slate-200 bg-white text-[11px] font-bold"
                  >
                    <option value="single">Single (Full-width stack)</option>
                    <option value="grid">Grid (Highlight clips)</option>
                  </select>
                </div>
                <span className="text-[10px] text-slate-500">
                  Direct S3 presigned upload supports MP4/WebM up to 200 MB, or paste a YouTube/Vimeo link.
                </span>
              </div>

              <textarea
                rows={2}
                value={sec.html || ''}
                onChange={(e) => updateSection(idx, { html: e.target.value })}
                placeholder="Optional intro HTML above videos..."
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs"
              />

              {(sec.videos || []).map((vid, vIdx, arr) => {
                const uploadKey = `${sec.id}-${vIdx}`;
                return (
                  <div
                    key={vIdx}
                    className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-slate-700">
                        Video #{vIdx + 1}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={vIdx === 0}
                          onClick={() => {
                            const copy = [...(sec.videos || [])];
                            const [moved] = copy.splice(vIdx, 1);
                            copy.splice(vIdx - 1, 0, moved);
                            updateSection(idx, { videos: copy });
                          }}
                          className="p-1 rounded border border-slate-200 bg-white disabled:opacity-30 cursor-pointer"
                          title="Move up"
                        >
                          <ArrowUp className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          disabled={vIdx === arr.length - 1}
                          onClick={() => {
                            const copy = [...(sec.videos || [])];
                            const [moved] = copy.splice(vIdx, 1);
                            copy.splice(vIdx + 1, 0, moved);
                            updateSection(idx, { videos: copy });
                          }}
                          className="p-1 rounded border border-slate-200 bg-white disabled:opacity-30 cursor-pointer"
                          title="Move down"
                        >
                          <ArrowDown className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateSection(idx, {
                              videos: (sec.videos || []).filter((_, k) => k !== vIdx),
                            })
                          }
                          className="p-1 rounded border border-rose-200 text-rose-600 bg-white cursor-pointer"
                          title="Remove video"
                        >
                          <Trash className="h-3 w-3" />
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <input
                        type="text"
                        value={vid.url}
                        onChange={(e) =>
                          updateSection(idx, {
                            videos: (sec.videos || []).map((item, k) =>
                              k === vIdx ? { ...item, url: e.target.value } : item
                            ),
                          })
                        }
                        placeholder="Video URL (.mp4, .webm, YouTube, or Vimeo)"
                        className="flex-1 min-w-[200px] h-8 px-2.5 rounded border border-slate-200 bg-white text-[11px]"
                      />
                      <label className="inline-flex items-center gap-1 px-2.5 h-8 rounded border border-slate-200 bg-slate-900 text-white text-[11px] font-bold cursor-pointer">
                        <UploadSimple className="h-3.5 w-3.5" />
                        <span>
                          {uploadingVideoKey === uploadKey ? 'Uploading video...' : 'Upload MP4/WebM'}
                        </span>
                        <input
                          type="file"
                          accept="video/mp4,video/webm,.mp4,.webm"
                          className="hidden"
                          onChange={async (e) => {
                            const file = e.target.files?.[0];
                            if (!file) return;
                            setUploadingVideoKey(uploadKey);
                            try {
                              const url = await uploadVideoFilePresigned(file);
                              updateSection(idx, {
                                videos: (sec.videos || []).map((item, k) =>
                                  k === vIdx ? { ...item, url } : item
                                ),
                              });
                            } catch (err: any) {
                              alert(err?.message || 'Video upload failed.');
                            } finally {
                              setUploadingVideoKey(null);
                              e.target.value = '';
                            }
                          }}
                        />
                      </label>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <input
                        type="text"
                        value={vid.posterUrl || ''}
                        onChange={(e) =>
                          updateSection(idx, {
                            videos: (sec.videos || []).map((item, k) =>
                              k === vIdx ? { ...item, posterUrl: e.target.value } : item
                            ),
                          })
                        }
                        placeholder="Poster image URL (optional thumbnail shown before play)"
                        className="flex-1 min-w-[180px] h-8 px-2.5 rounded border border-slate-200 bg-white text-[11px]"
                      />
                      <label className="inline-flex items-center gap-1 px-2.5 h-8 rounded border border-slate-200 bg-white hover:bg-slate-100 text-[11px] font-bold cursor-pointer">
                        <UploadSimple className="h-3.5 w-3.5" />
                        <span>Upload Poster</span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={async (e) => {
                            const file = e.target.files?.[0];
                            if (!file) return;
                            try {
                              const url = await uploadImageFile(file);
                              updateSection(idx, {
                                videos: (sec.videos || []).map((item, k) =>
                                  k === vIdx ? { ...item, posterUrl: url } : item
                                ),
                              });
                            } catch (err: any) {
                              alert(err?.message || 'Poster upload failed.');
                            } finally {
                              e.target.value = '';
                            }
                          }}
                        />
                      </label>
                    </div>

                    <input
                      type="text"
                      value={vid.caption || ''}
                      onChange={(e) =>
                        updateSection(idx, {
                          videos: (sec.videos || []).map((item, k) =>
                            k === vIdx ? { ...item, caption: e.target.value } : item
                          ),
                        })
                      }
                      placeholder="Caption (optional)"
                      className="w-full h-8 px-2.5 rounded border border-slate-200 bg-white text-[11px]"
                    />

                    <div className="flex flex-wrap gap-4 pt-1">
                      <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(vid.autoplayMuted)}
                          onChange={(e) =>
                            updateSection(idx, {
                              videos: (sec.videos || []).map((item, k) =>
                                k === vIdx ? { ...item, autoplayMuted: e.target.checked } : item
                              ),
                            })
                          }
                        />
                        <span>Autoplay muted (only when visible)</span>
                      </label>
                      <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(vid.loop)}
                          onChange={(e) =>
                            updateSection(idx, {
                              videos: (sec.videos || []).map((item, k) =>
                                k === vIdx ? { ...item, loop: e.target.checked } : item
                              ),
                            })
                          }
                        />
                        <span>Loop</span>
                      </label>
                      <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(vid.showDownload)}
                          onChange={(e) =>
                            updateSection(idx, {
                              videos: (sec.videos || []).map((item, k) =>
                                k === vIdx ? { ...item, showDownload: e.target.checked } : item
                              ),
                            })
                          }
                        />
                        <span>Show &ldquo;Download video&rdquo; button</span>
                      </label>
                    </div>
                  </div>
                );
              })}

              <button
                type="button"
                onClick={() =>
                  updateSection(idx, {
                    videos: [
                      ...(sec.videos || []),
                      {
                        url: '',
                        posterUrl: '',
                        caption: '',
                        autoplayMuted: false,
                        loop: false,
                        showDownload: false,
                      },
                    ],
                  })
                }
                className="text-xs font-bold text-[#012169] hover:underline cursor-pointer"
              >
                + Add Another Video
              </button>
            </div>
          )}

          {sec.type === 'image' && (
            <div className="flex gap-2">
              <input
                type="text"
                value={sec.imageUrl || ''}
                onChange={(e) => updateSection(idx, { imageUrl: e.target.value })}
                placeholder="Diagram image URL"
                className="flex-1 h-8 px-2.5 rounded-lg border border-slate-200 text-xs"
              />
              <label className="inline-flex items-center gap-1 px-2.5 h-8 rounded-lg border border-slate-200 bg-slate-50 text-xs font-bold cursor-pointer">
                <UploadSimple className="h-3.5 w-3.5" />
                <span>Upload</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    try {
                      const url = await uploadImageFile(file);
                      updateSection(idx, { imageUrl: url });
                    } catch {}
                    e.target.value = '';
                  }}
                />
              </label>
            </div>
          )}

          {sec.type === 'imageCaptionRows' && (
            <div className="space-y-2">
              <textarea
                rows={2}
                value={sec.html || ''}
                onChange={(e) => updateSection(idx, { html: e.target.value })}
                placeholder="Optional intro HTML (e.g. Base Options overview)"
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs"
              />
              {(sec.rows || []).map((row, rIdx) => (
                <div key={rIdx} className="flex flex-wrap items-center gap-2 p-2 rounded-lg bg-slate-50 border border-slate-200">
                  <input
                    type="text"
                    value={row.imageUrl}
                    onChange={(e) =>
                      updateSection(idx, {
                        rows: (sec.rows || []).map((r, k) =>
                          k === rIdx ? { ...r, imageUrl: e.target.value } : r
                        ),
                      })
                    }
                    placeholder="Image URL"
                    className="flex-1 min-w-[140px] h-7 px-2 rounded border border-slate-200 bg-white text-[11px]"
                  />
                  <input
                    type="text"
                    value={row.caption}
                    onChange={(e) =>
                      updateSection(idx, {
                        rows: (sec.rows || []).map((r, k) =>
                          k === rIdx ? { ...r, caption: e.target.value } : r
                        ),
                      })
                    }
                    placeholder="Caption (e.g. Cross Brace & Weight Bag)"
                    className="flex-1 min-w-[160px] h-7 px-2 rounded border border-slate-200 bg-white text-[11px]"
                  />
                  <input
                    type="text"
                    value={row.backgroundColour || ''}
                    onChange={(e) =>
                      updateSection(idx, {
                        rows: (sec.rows || []).map((r, k) =>
                          k === rIdx ? { ...r, backgroundColour: e.target.value } : r
                        ),
                      })
                    }
                    placeholder="Bg hex (#fff)"
                    className="w-24 h-7 px-2 rounded border border-slate-200 bg-white text-[11px]"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      updateSection(idx, {
                        rows: (sec.rows || []).filter((_, k) => k !== rIdx),
                      })
                    }
                    className="p-1 text-rose-500 cursor-pointer"
                  >
                    <Trash className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
              <button
                type="button"
                onClick={() =>
                  updateSection(idx, {
                    rows: [...(sec.rows || []), { imageUrl: '', caption: '', backgroundColour: '' }],
                  })
                }
                className="text-xs font-bold text-[#012169] hover:underline cursor-pointer"
              >
                + Add Image &amp; Caption Row
              </button>
            </div>
          )}

          {(sec.type === 'specTable' || sec.type === 'profit' || sec.type === 'finishes') && (
            <div className="text-[11px] text-slate-500 italic">
              Data populated automatically from the corresponding tab; reorder this block to control where it appears on the page.
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
