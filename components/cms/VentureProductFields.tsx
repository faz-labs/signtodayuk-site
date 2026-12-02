'use client';

import React, { useState } from 'react';
import {
  ArtworkTemplateRow,
  PerSqmFinish,
  PricingMode,
  Product,
  ProductContentSection,
  ProductGalleryItem,
  ProductOptionGroup,
  ProductSectionType,
  ProductSpecTable,
  ProductVariantItem,
} from '@/lib/types';
import { getAdminAuthHeaders } from '@/lib/auth-context';
import { convertAndOptimizeImage } from '@/lib/image-optimizer';
import { ProductPicker } from './ProductFormTabs';
import { ArrowDown, ArrowUp, Plus, Trash, UploadSimple } from '@phosphor-icons/react';

export const SPEC_NAME_SUGGESTIONS = [
  'Overall Height',
  'Graphic Height',
  'Overall Width',
  'Graphic Width',
  'Overall Depth',
  'Weight',
  'Visible Graphic Width',
  'Visible Graphic Height',
  'Colour',
  'Standing Height',
  'Graphic Ground Clearance',
  'Set-Up Time',
  'Packaged Weight',
  'Packaged Width',
  'Packaged Height',
  'Packaged Depth',
  'Packaged Diameter',
  'Graphic Panels',
  'Weight Capacity',
  'Frame Depth',
  'Graphic Weight',
  'Capacity',
  'Empty Weight',
  'Filled Weight',
  'People Required',
  'Guarantee',
  'Height To Counter',
  'Header Graphic Size',
  'Base Graphic Size',
  'Pole Sitting Height',
  'Eyelets in Graphic',
  'Beaufort Scale',
];

export interface VentureProductState {
  kind: 'product' | 'material';
  pricingMode: PricingMode;
  pricePerSqm: string;
  minChargeGbp: string;
  minChargeSqm: string;
  maxWidthMm: string;
  maxHeightMm: string;
  showPriceMatrix: boolean;
  matrixSizesInput: string;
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
  replacementFor: string;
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
  alternativesProductIds: string[];
  relatedProductIds: string[];
  artworkTemplates: ArtworkTemplateRow[];
  seoMetaTitle: string;
  seoMetaDescription: string;
  seoOgImage: string;
}

export const DEFAULT_VENTURE_PRODUCT_STATE: VentureProductState = {
  kind: 'product',
  pricingMode: 'variants',
  pricePerSqm: '',
  minChargeGbp: '',
  minChargeSqm: '',
  maxWidthMm: '',
  maxHeightMm: '',
  showPriceMatrix: true,
  matrixSizesInput: '1, 2, 3, 4, 5',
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
  replacementFor: '',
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
  specTable: { rows: [], values: {}, hiddenVariantIds: [] },
  contentSections: [],
  alternativesIntroHtml: '',
  alternativesProductIds: [],
  relatedProductIds: [],
  artworkTemplates: [],
  seoMetaTitle: '',
  seoMetaDescription: '',
  seoOgImage: '',
};

async function uploadImageFile(file: File): Promise<string> {
  const formData = new FormData();
  const optimized = await convertAndOptimizeImage(file, 1600, 0.85);
  formData.append('files', optimized);
  const headers = await getAdminAuthHeaders();
  const res = await fetch('/api/upload', { method: 'POST', headers, body: formData });
  const data = await res.json();
  if (!res.ok || !data.urls?.[0]) {
    throw new Error(data.error || 'Image upload failed.');
  }
  return data.urls[0];
}

async function uploadTemplateFileToS3(file: File): Promise<string> {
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
    throw new Error(presign.error || 'Failed to prepare template upload.');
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
}

/* -------------------------------------------------------------------------- */
/* Content Tab (Both Kinds)                                                   */
/* -------------------------------------------------------------------------- */
interface ContentTabProps {
  title: string;
  isMaterial: boolean;
  productIdOrSlug?: string;
  allProducts: Product[];
  state: VentureProductState;
  onPatch: (partial: Partial<VentureProductState>) => void;
}

export function ContentTab({
  title,
  isMaterial,
  productIdOrSlug,
  allProducts,
  state,
  onPatch,
}: ContentTabProps) {
  const addSection = (type: ProductSectionType = 'richText') => {
    const newSec: ProductContentSection = {
      id: `sec_${Date.now()}`,
      title:
        type === 'numbered'
          ? 'Assembly Recommendations'
          : type === 'imageTable'
          ? 'Measurements'
          : '',
      type,
      html: '',
      items: type === 'bullets' || type === 'numbered' ? [''] : undefined,
      imageUrl: '',
      table: type === 'imageTable' ? [['Size', 'Width', 'Height'], ['', '', '']] : undefined,
      productIds: type === 'linkList' ? [] : undefined,
      order: state.contentSections.length + 1,
    };
    onPatch({ contentSections: [...state.contentSections, newSec] });
  };

  const updateSection = (idx: number, partial: Partial<ProductContentSection>) => {
    onPatch({
      contentSections: state.contentSections.map((s, i) => (i === idx ? { ...s, ...partial } : s)),
    });
  };

  const moveSection = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= state.contentSections.length) return;
    const copy = [...state.contentSections];
    const [item] = copy.splice(idx, 1);
    copy.splice(target, 0, item);
    onPatch({ contentSections: copy.map((s, i) => ({ ...s, order: i + 1 })) });
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">
            {isMaterial ? 'Material Overview Bullets' : 'Product Overview Bullets'}{' '}
            <span className="font-normal text-slate-400">(1 per line, links allowed)</span>
          </label>
          <textarea
            rows={5}
            value={state.overviewBullets.join('\n')}
            onChange={(e) => onPatch({ overviewBullets: e.target.value.split('\n') })}
            placeholder={'Ultra-portable aluminium base\nFull colour print on 440gsm PVC'}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">
            Overview Paragraph(s){' '}
            <span className="font-normal text-slate-400">(Rich text / HTML)</span>
          </label>
          <textarea
            rows={5}
            value={state.overviewRichText}
            onChange={(e) => onPatch({ overviewRichText: e.target.value })}
            placeholder="<p>Detailed overview paragraphs...</p>"
            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-mono"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {!isMaterial ? (
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              What You Get Bullets{' '}
              <span className="font-normal text-slate-400">(1 per line)</span>
            </label>
            <textarea
              rows={4}
              value={state.whatYouGet.join('\n')}
              onChange={(e) => onPatch({ whatYouGet: e.target.value.split('\n') })}
              placeholder={'Printed Graphic\nWeighted Hardware Frame\nPadded Carry Bag'}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
            />
          </div>
        ) : (
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Uses for {title || 'this Material'}{' '}
              <span className="font-normal text-slate-400">(1 bullet per line or HTML)</span>
            </label>
            <textarea
              rows={4}
              value={state.usesRichText}
              onChange={(e) => onPatch({ usesRichText: e.target.value })}
              placeholder={'Building wraps & site hoardings\nOutdoor event banners\nShopfront fascia graphics'}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
            />
          </div>
        )}

        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">
            Notice Box{' '}
            <span className="font-normal text-slate-400">(Rich text / HTML — empty hides)</span>
          </label>
          <textarea
            rows={4}
            value={state.noticeRichText}
            onChange={(e) => onPatch({ noticeRichText: e.target.value })}
            placeholder="<p>Important wind rating, care, or file notes...</p>"
            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-mono"
          />
        </div>
      </div>

      {/* Alternatives (Hardware) & Related Products (Both) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
        {!isMaterial && (
          <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 space-y-2.5">
            <div className="text-xs font-bold text-slate-800">
              Have You Seen Our Alternative Products?
            </div>
            <input
              type="text"
              value={state.alternativesIntroHtml}
              onChange={(e) => onPatch({ alternativesIntroHtml: e.target.value })}
              placeholder="Intro sentence (optional)"
              className="w-full h-8 px-2.5 rounded-lg border border-slate-200 bg-white text-xs"
            />
            <ProductPicker
              allProducts={allProducts}
              selectedIds={state.alternativesProductIds}
              onChange={(next) => onPatch({ alternativesProductIds: next })}
              excludeId={productIdOrSlug}
              placeholder="Pick alternative products..."
            />
          </div>
        )}

        <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 space-y-2.5">
          <div className="text-xs font-bold text-slate-800">
            Related Products <span className="font-normal text-slate-500">(Max 4 tiles)</span>
          </div>
          <ProductPicker
            allProducts={allProducts}
            selectedIds={state.relatedProductIds}
            onChange={(next) => onPatch({ relatedProductIds: next.slice(0, 4) })}
            max={4}
            excludeId={productIdOrSlug}
            placeholder="Pick up to 4 related products..."
          />
        </div>
      </div>

      {/* Repeatable Typed Extra Sections */}
      <div className="pt-3 border-t border-slate-100 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-xs font-bold text-slate-900">Extra Content Sections</div>
            <div className="text-[11px] text-slate-500">
              Add Measurements, Product Dimensions, Assembly Recommendations, or custom editorial blocks.
            </div>
          </div>
          <button
            type="button"
            onClick={() => addSection('richText')}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#012169] text-white text-xs font-bold cursor-pointer"
          >
            <Plus weight="bold" className="h-3.5 w-3.5" />
            Add Section
          </button>
        </div>

        {state.contentSections.map((sec, sIdx) => {
          const secType: ProductSectionType = sec.type || 'richText';
          const tableData =
            Array.isArray(sec.table) && sec.table.length > 0
              ? sec.table
              : [['Column 1', 'Column 2'], ['', '']];

          return (
            <div key={sec.id || `sec_${sIdx}`} className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={sec.title}
                  onChange={(e) => updateSection(sIdx, { title: e.target.value })}
                  placeholder="Section Title (e.g. Assembly Recommendations, Measurements)"
                  className="flex-1 min-w-[180px] h-9 px-2.5 rounded-lg border border-slate-200 bg-white text-xs font-bold"
                />
                <select
                  value={secType}
                  onChange={(e) => {
                    const nextType = e.target.value as ProductSectionType;
                    updateSection(sIdx, {
                      type: nextType,
                      items:
                        nextType === 'bullets' || nextType === 'numbered'
                          ? sec.items || (sec.html ? sec.html.split('\n') : [''])
                          : sec.items,
                      table:
                        nextType === 'imageTable' && (!sec.table || sec.table.length === 0)
                          ? [['Measurement', 'Value'], ['', '']]
                          : sec.table,
                      productIds: nextType === 'linkList' ? sec.productIds || [] : sec.productIds,
                    });
                  }}
                  className="h-9 px-2.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold"
                >
                  <option value="richText">Rich Text / Editorial</option>
                  <option value="bullets">Bulleted List</option>
                  <option value="numbered">Numbered List (Assembly)</option>
                  <option value="imageTable">Diagram Image + Table (Dimensions)</option>
                  <option value="linkList">Product Link List</option>
                </select>
                <button
                  type="button"
                  onClick={() => moveSection(sIdx, -1)}
                  disabled={sIdx === 0}
                  className="p-1.5 rounded bg-white border border-slate-200 text-slate-600 disabled:opacity-30 cursor-pointer"
                >
                  <ArrowUp className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => moveSection(sIdx, 1)}
                  disabled={sIdx === state.contentSections.length - 1}
                  className="p-1.5 rounded bg-white border border-slate-200 text-slate-600 disabled:opacity-30 cursor-pointer"
                >
                  <ArrowDown className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onPatch({
                      contentSections: state.contentSections.filter((_, i) => i !== sIdx),
                    })
                  }
                  className="p-1.5 rounded bg-white border border-rose-200 text-rose-600 hover:bg-rose-50 cursor-pointer"
                >
                  <Trash className="h-3.5 w-3.5" />
                </button>
              </div>

              {secType === 'richText' && (
                <textarea
                  rows={4}
                  value={sec.html || ''}
                  onChange={(e) => updateSection(sIdx, { html: e.target.value })}
                  placeholder="<p>HTML content...</p>"
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-mono"
                />
              )}

              {(secType === 'bullets' || secType === 'numbered') && (
                <textarea
                  rows={4}
                  value={(sec.items || []).join('\n')}
                  onChange={(e) => updateSection(sIdx, { items: e.target.value.split('\n') })}
                  placeholder={
                    secType === 'numbered'
                      ? '1. Unpack carry bag\n2. Twist feet 90 degrees...'
                      : 'Enter one item per line'
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs"
                />
              )}

              {secType === 'imageTable' && (
                <div className="space-y-3">
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={sec.imageUrl || ''}
                      onChange={(e) => updateSection(sIdx, { imageUrl: e.target.value })}
                      placeholder="Diagram image URL"
                      className="flex-1 h-8 px-2.5 rounded-lg border border-slate-200 bg-white text-xs"
                    />
                    <label className="inline-flex items-center gap-1 px-3 h-8 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-xs font-semibold cursor-pointer">
                      <UploadSimple className="h-3.5 w-3.5" />
                      <span>Upload Diagram</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          try {
                            const url = await uploadImageFile(file);
                            updateSection(sIdx, { imageUrl: url });
                          } catch {}
                          e.target.value = '';
                        }}
                      />
                    </label>
                  </div>

                  {/* Interactive simple table */}
                  <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white p-2 space-y-2">
                    <table className="w-full text-xs border-collapse">
                      <tbody>
                        {tableData.map((row, rIdx) => (
                          <tr key={rIdx}>
                            {row.map((cell, cIdx) => (
                              <td key={cIdx} className="p-1">
                                <input
                                  type="text"
                                  value={cell}
                                  onChange={(e) => {
                                    const copy = tableData.map((r) => [...r]);
                                    copy[rIdx][cIdx] = e.target.value;
                                    updateSection(sIdx, { table: copy });
                                  }}
                                  placeholder={rIdx === 0 ? `Header ${cIdx + 1}` : 'Value'}
                                  className={`w-full h-7 px-2 rounded border border-slate-200 text-[11px] ${
                                    rIdx === 0 ? 'font-bold bg-slate-50' : ''
                                  }`}
                                />
                              </td>
                            ))}
                            <td className="p-1 w-8">
                              {tableData.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateSection(sIdx, {
                                      table: tableData.filter((_, i) => i !== rIdx),
                                    })
                                  }
                                  className="text-rose-500 hover:text-rose-700 cursor-pointer"
                                  title="Delete row"
                                >
                                  <Trash className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    <div className="flex gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() =>
                          updateSection(sIdx, {
                            table: [...tableData, new Array(tableData[0].length).fill('')],
                          })
                        }
                        className="px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-200 text-[11px] font-bold cursor-pointer"
                      >
                        + Add Row
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateSection(sIdx, {
                            table: tableData.map((r) => [...r, '']),
                          })
                        }
                        className="px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-200 text-[11px] font-bold cursor-pointer"
                      >
                        + Add Column
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {secType === 'linkList' && (
                <ProductPicker
                  allProducts={allProducts}
                  selectedIds={sec.productIds || []}
                  onChange={(next) => updateSection(sIdx, { productIds: next })}
                  excludeId={productIdOrSlug}
                  placeholder="Pick products to list in this section..."
                />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Hardware: Specification Grid Tab (Visual + Excel TSV Paste)                */
/* -------------------------------------------------------------------------- */
interface SpecificationTabProps {
  variants: ProductVariantItem[];
  specTable: ProductSpecTable;
  onChange: (next: ProductSpecTable) => void;
}

export function SpecificationTab({ variants, specTable, onChange }: SpecificationTabProps) {
  const [newRowName, setNewRowName] = useState('');
  const [pasteBoxOpen, setPasteBoxOpen] = useState(false);
  const [pasteText, setPasteText] = useState('');

  const rows = specTable.rows || [];
  const values = specTable.values || {};
  const hiddenIds = new Set(specTable.hiddenVariantIds || []);

  const columns = variants.length > 0 ? variants : [{ id: 'default', name: 'Standard', priceGbp: 0 }];

  const addSpecRow = (name: string) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    if (rows.some((r) => r.toLowerCase() === trimmed.toLowerCase())) return;
    const nextRows = [...rows, trimmed];
    const nextValues = { ...values };
    columns.forEach((c) => {
      const colKey = c.name || c.id || 'Standard';
      const arr = [...(nextValues[colKey] || [])];
      while (arr.length < nextRows.length) arr.push('');
      nextValues[colKey] = arr;
    });
    onChange({ ...specTable, rows: nextRows, values: nextValues });
    setNewRowName('');
  };

  const removeSpecRow = (rIdx: number) => {
    const nextRows = rows.filter((_, i) => i !== rIdx);
    const nextValues: Record<string, string[]> = {};
    Object.entries(values).forEach(([colKey, arr]) => {
      nextValues[colKey] = arr.filter((_, i) => i !== rIdx);
    });
    onChange({ ...specTable, rows: nextRows, values: nextValues });
  };

  const updateCell = (colKey: string, rIdx: number, val: string) => {
    const existingArr = [...(values[colKey] || [])];
    while (existingArr.length < rows.length) existingArr.push('');
    existingArr[rIdx] = val;
    onChange({ ...specTable, values: { ...values, [colKey]: existingArr } });
  };

  const toggleHideVariant = (variantKey: string) => {
    const nextHidden = new Set(hiddenIds);
    if (nextHidden.has(variantKey)) nextHidden.delete(variantKey);
    else nextHidden.add(variantKey);
    onChange({ ...specTable, hiddenVariantIds: Array.from(nextHidden) });
  };

  const applyTsvPaste = () => {
    const lines = pasteText
      .split(/\r?\n/)
      .map((l) => l.trimEnd())
      .filter(Boolean);
    if (lines.length === 0) return;

    const nextRows: string[] = [...rows];
    const nextValues: Record<string, string[]> = { ...values };
    const visibleCols = columns.filter((c) => !hiddenIds.has(c.id || c.name));

    lines.forEach((line) => {
      const cells = line.split('\t');
      const specName = (cells[0] || '').trim();
      if (!specName) return;
      let rIdx = nextRows.findIndex((r) => r.toLowerCase() === specName.toLowerCase());
      if (rIdx === -1) {
        rIdx = nextRows.length;
        nextRows.push(specName);
      }
      visibleCols.forEach((col, cIdx) => {
        const colKey = col.name || col.id || 'Standard';
        const arr = [...(nextValues[colKey] || [])];
        while (arr.length <= rIdx) arr.push('');
        if (cells[cIdx + 1] !== undefined) {
          arr[rIdx] = cells[cIdx + 1].trim();
        }
        nextValues[colKey] = arr;
      });
    });

    onChange({ ...specTable, rows: nextRows, values: nextValues });
    setPasteText('');
    setPasteBoxOpen(false);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-xs font-bold text-slate-900">Specification Matrix</div>
          <div className="text-[11px] text-slate-500">
            Rows are specification attributes; columns sync automatically with your variants.
          </div>
        </div>
        <button
          type="button"
          onClick={() => setPasteBoxOpen((p) => !p)}
          className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-800 cursor-pointer"
        >
          {pasteBoxOpen ? 'Close Paste Box' : 'Paste from Excel / Sheets'}
        </button>
      </div>

      {pasteBoxOpen && (
        <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 space-y-2">
          <div className="text-[11px] text-[#012169] font-semibold">
            Paste tab-separated rows (`Spec Name &lt;TAB&gt; Variant 1 &lt;TAB&gt; Variant 2...`):
          </div>
          <textarea
            rows={4}
            value={pasteText}
            onChange={(e) => setPasteText(e.target.value)}
            placeholder={'Overall Height\t2100mm\t2100mm\nWeight\t4.2kg\t5.1kg'}
            className="w-full px-2.5 py-2 rounded-lg border border-blue-200 bg-white text-xs font-mono"
          />
          <button
            type="button"
            onClick={applyTsvPaste}
            className="px-3 py-1.5 rounded-lg bg-[#012169] text-white text-xs font-bold cursor-pointer"
          >
            Fill Grid
          </button>
        </div>
      )}

      {/* Add Spec Row + Suggestions */}
      <div className="space-y-2">
        <div className="flex gap-2">
          <input
            type="text"
            value={newRowName}
            onChange={(e) => setNewRowName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                addSpecRow(newRowName);
              }
            }}
            placeholder="Add specification row (e.g. Overall Height, Weight, Set-Up Time)"
            className="flex-1 h-9 px-3 rounded-lg border border-slate-200 text-xs"
          />
          <button
            type="button"
            onClick={() => addSpecRow(newRowName)}
            className="px-3 h-9 rounded-lg bg-slate-900 text-white text-xs font-bold cursor-pointer"
          >
            + Add Row
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1">
          <span className="text-[10px] font-bold uppercase text-slate-400 mr-1">Suggestions:</span>
          {SPEC_NAME_SUGGESTIONS.filter(
            (s) => !rows.some((r) => r.toLowerCase() === s.toLowerCase())
          )
            .slice(0, 12)
            .map((sug) => (
              <button
                key={sug}
                type="button"
                onClick={() => addSpecRow(sug)}
                className="px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-[10px] font-semibold text-slate-700 cursor-pointer"
              >
                + {sug}
              </button>
            ))}
        </div>
      </div>

      {/* Visual Spec Grid */}
      {rows.length === 0 ? (
        <div className="p-4 rounded-xl border border-dashed border-slate-200 text-xs text-slate-500 text-center">
          No specification rows yet. Click a suggestion above or paste from Excel/Sheets.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="w-full text-xs border-collapse">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="p-2.5 text-left font-bold text-slate-800 min-w-[170px]">
                  Specification
                </th>
                {columns.map((col, cIdx) => {
                  const vKey = col.id || col.name;
                  const isHidden = hiddenIds.has(vKey);
                  return (
                    <th key={`${vKey}-${cIdx}`} className="p-2.5 text-left min-w-[140px]">
                      <div className="font-bold text-slate-900 truncate">{col.name || `Variant #${cIdx + 1}`}</div>
                      <label className="inline-flex items-center gap-1 text-[10px] font-normal text-slate-500 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={!isHidden}
                          onChange={() => toggleHideVariant(vKey)}
                        />
                        Show column
                      </label>
                    </th>
                  );
                })}
                <th className="p-2 w-10"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((rowName, rIdx) => (
                <tr key={`${rowName}-${rIdx}`}>
                  <td className="p-2">
                    <input
                      type="text"
                      value={rowName}
                      onChange={(e) => {
                        const copy = [...rows];
                        copy[rIdx] = e.target.value;
                        onChange({ ...specTable, rows: copy });
                      }}
                      className="w-full h-8 px-2 rounded border border-slate-200 font-semibold text-xs"
                    />
                  </td>
                  {columns.map((col, cIdx) => {
                    const colKey = col.name || col.id || 'Standard';
                    const cellVal = values[colKey]?.[rIdx] || '';
                    const isHidden = hiddenIds.has(col.id || col.name);
                    return (
                      <td key={`${colKey}-${cIdx}`} className="p-2">
                        <input
                          type="text"
                          disabled={isHidden}
                          value={cellVal}
                          onChange={(e) => updateCell(colKey, rIdx, e.target.value)}
                          placeholder={isHidden ? 'Hidden' : '—'}
                          className="w-full h-8 px-2 rounded border border-slate-200 text-xs disabled:bg-slate-50 disabled:text-slate-400"
                        />
                      </td>
                    );
                  })}
                  <td className="p-2 text-center">
                    <button
                      type="button"
                      onClick={() => removeSpecRow(rIdx)}
                      className="text-rose-500 hover:text-rose-700 cursor-pointer"
                      title="Remove row"
                    >
                      <Trash className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Hardware: Templates Tab                                                    */
/* -------------------------------------------------------------------------- */
interface TemplatesTabProps {
  variants: ProductVariantItem[];
  templates: ArtworkTemplateRow[];
  templateNotesHtml: string;
  onPatch: (partial: { artworkTemplates?: ArtworkTemplateRow[]; templateNotesHtml?: string }) => void;
}

export function TemplatesTab({
  variants,
  templates,
  templateNotesHtml,
  onPatch,
}: TemplatesTabProps) {
  const [uploadingSlot, setUploadingSlot] = useState<string | null>(null);

  const copyFromVariants = () => {
    const existingLower = new Set(templates.map((t) => t.variantName.trim().toLowerCase()));
    const additions: ArtworkTemplateRow[] = [];
    variants.forEach((v) => {
      const name = v.name.trim();
      if (name && !existingLower.has(name.toLowerCase())) {
        additions.push({ variantId: v.id, variantName: name, label: name });
      }
    });
    if (additions.length > 0) {
      onPatch({ artworkTemplates: [...templates, ...additions] });
    }
  };

  const addTemplateRow = () => {
    const firstVar = variants[0];
    onPatch({
      artworkTemplates: [
        ...templates,
        {
          variantId: firstVar?.id || '',
          variantName: firstVar?.name || '',
          label: firstVar?.name || '',
        },
      ],
    });
  };

  const handleFileUpload = async (
    tIdx: number,
    format: 'indd' | 'ai' | 'eps' | 'pdf',
    file: File
  ) => {
    const slotKey = `${tIdx}_${format}`;
    setUploadingSlot(slotKey);
    try {
      const url = await uploadTemplateFileToS3(file);
      onPatch({
        artworkTemplates: templates.map((row, i) =>
          i === tIdx ? { ...row, [format]: url } : row
        ),
      });
    } catch (err: any) {
      alert(err.message || 'Template upload failed.');
    } finally {
      setUploadingSlot(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-xs font-bold text-slate-900">Artwork Templates (Per Variant)</div>
          <div className="text-[11px] text-slate-500">
            Upload INDD, AI, EPS, and PDF artwork templates to public S3 `templates/`.
          </div>
        </div>
        <div className="flex gap-2">
          {variants.length > 0 && (
            <button
              type="button"
              onClick={copyFromVariants}
              className="px-3 py-1.5 rounded-lg border border-blue-200 bg-blue-50 text-[#012169] text-xs font-bold hover:bg-blue-100 cursor-pointer"
            >
              Copy rows from variants
            </button>
          )}
          <button
            type="button"
            onClick={addTemplateRow}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#012169] text-white text-xs font-bold cursor-pointer"
          >
            <Plus weight="bold" className="h-3.5 w-3.5" />
            Add Row
          </button>
        </div>
      </div>

      {templates.length === 0 ? (
        <div className="p-4 rounded-xl border border-dashed border-slate-200 text-xs text-slate-500 text-center">
          No template rows yet. Click &quot;Copy rows from variants&quot; or &quot;Add Row&quot;.
        </div>
      ) : (
        <div className="space-y-2.5">
          {templates.map((row, tIdx) => (
            <div key={`tpl_${tIdx}`} className="p-3 rounded-xl border border-slate-200 bg-white space-y-2.5">
              <div className="flex items-center gap-2">
                {variants.length > 0 ? (
                  <select
                    value={row.variantName}
                    onChange={(e) => {
                      const chosen = variants.find((v) => v.name === e.target.value);
                      onPatch({
                        artworkTemplates: templates.map((r, i) =>
                          i === tIdx
                            ? {
                                ...r,
                                variantId: chosen?.id || r.variantId,
                                variantName: e.target.value,
                                label: e.target.value,
                              }
                            : r
                        ),
                      });
                    }}
                    className="flex-1 h-8 px-2.5 rounded-lg border border-slate-200 bg-white text-xs font-bold"
                  >
                    <option value="">Select Variant...</option>
                    {row.variantName &&
                      !variants.some((v) => v.name === row.variantName) && (
                        <option value={row.variantName}>{row.variantName}</option>
                      )}
                    {variants.map((v, vIdx) => (
                      <option key={`${v.id || v.name}-${vIdx}`} value={v.name}>
                        {v.name}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    value={row.variantName}
                    onChange={(e) =>
                      onPatch({
                        artworkTemplates: templates.map((r, i) =>
                          i === tIdx
                            ? { ...r, variantName: e.target.value, label: e.target.value }
                            : r
                        ),
                      })
                    }
                    placeholder="Template row name"
                    className="flex-1 h-8 px-2.5 rounded-lg border border-slate-200 text-xs font-bold"
                  />
                )}
                <button
                  type="button"
                  onClick={() =>
                    onPatch({ artworkTemplates: templates.filter((_, i) => i !== tIdx) })
                  }
                  className="p-1.5 rounded border border-rose-200 text-rose-600 hover:bg-rose-50 cursor-pointer"
                >
                  <Trash className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                {(['indd', 'ai', 'eps', 'pdf'] as const).map((fmt) => {
                  const slotKey = `${tIdx}_${fmt}`;
                  const isBusy = uploadingSlot === slotKey;
                  return (
                    <div key={fmt} className="space-y-1">
                      <div className="flex items-center justify-between text-[10px] font-bold uppercase text-slate-500">
                        <span>{fmt}</span>
                        <label className="text-[#012169] hover:underline cursor-pointer">
                          {isBusy ? 'Uploading...' : 'Upload'}
                          <input
                            type="file"
                            className="hidden"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) handleFileUpload(tIdx, fmt, file);
                              e.target.value = '';
                            }}
                          />
                        </label>
                      </div>
                      <input
                        type="text"
                        value={row[fmt] || ''}
                        onChange={(e) =>
                          onPatch({
                            artworkTemplates: templates.map((r, i) =>
                              i === tIdx ? { ...r, [fmt]: e.target.value } : r
                            ),
                          })
                        }
                        placeholder={`${fmt.toUpperCase()} URL`}
                        className="w-full h-8 px-2 rounded-lg border border-slate-200 text-[11px]"
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      <div>
        <label className="block text-xs font-bold text-slate-700 mb-1">
          Template Notes <span className="font-normal text-slate-400">(Rich text / HTML)</span>
        </label>
        <textarea
          rows={3}
          value={templateNotesHtml}
          onChange={(e) => onPatch({ templateNotesHtml: e.target.value })}
          placeholder="Bleed, safe area, or setup reminders shown below template download links..."
          className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
        />
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* SEO Tab (Both Kinds, Blank by Default)                                     */
/* -------------------------------------------------------------------------- */
interface SeoTabProps {
  metaTitle: string;
  metaDescription: string;
  ogImage: string;
  onPatch: (partial: {
    seoMetaTitle?: string;
    seoMetaDescription?: string;
    seoOgImage?: string;
  }) => void;
}

export function SeoTab({ metaTitle, metaDescription, ogImage, onPatch }: SeoTabProps) {
  return (
    <div className="space-y-4">
      <div className="text-[11px] text-slate-500">
        Leave blank to automatically inherit the product title, short description, and main image.
      </div>
      <div>
        <label className="block text-xs font-bold text-slate-700 mb-1">Meta Title</label>
        <input
          type="text"
          value={metaTitle}
          onChange={(e) => onPatch({ seoMetaTitle: e.target.value })}
          placeholder="Optional custom <title>"
          className="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs"
        />
      </div>
      <div>
        <label className="block text-xs font-bold text-slate-700 mb-1">Meta Description</label>
        <textarea
          rows={3}
          value={metaDescription}
          onChange={(e) => onPatch({ seoMetaDescription: e.target.value })}
          placeholder="Optional custom meta description"
          className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
        />
      </div>
      <div>
        <label className="block text-xs font-bold text-slate-700 mb-1">OG Image URL</label>
        <div className="flex gap-2">
          <input
            type="text"
            value={ogImage}
            onChange={(e) => onPatch({ seoOgImage: e.target.value })}
            placeholder="https://..."
            className="flex-1 h-10 px-3 rounded-xl border border-slate-200 text-xs"
          />
          <label className="inline-flex items-center gap-1.5 px-3 h-10 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-bold cursor-pointer">
            <UploadSimple className="h-4 w-4" />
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
                  onPatch({ seoOgImage: url });
                } catch {}
                e.target.value = '';
              }}
            />
          </label>
        </div>
      </div>
    </div>
  );
}

/* Re-export helper for Basics tab single-image S3 uploads */
export { uploadImageFile };
