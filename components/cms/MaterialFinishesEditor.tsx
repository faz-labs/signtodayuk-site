'use client';

import React, { useEffect, useState } from 'react';
import {
  FinishLibraryItem,
  MaterialFinishOption,
  MaterialFinishSection,
  MaterialFinishSubField,
} from '@/lib/types';
import { getAdminAuthHeaders } from '@/lib/auth-context';
import { ArrowDown, ArrowUp, BookOpen, Plus, Trash } from '@phosphor-icons/react';

const CALCULATOR_GROUP_PRESETS = [
  'Banner Grade',
  'Fabrics',
  'Rigid',
  'Point-of-Sale',
  'Wallpaper & Vinyl',
];

const QUICK_SECTION_TEMPLATES: Array<{ label: string; section: MaterialFinishSection }> = [
  {
    label: 'Banner Edges (Hems / Pole Pockets / Trimmed)',
    section: {
      id: 'sec-edge-finish',
      title: 'Edge Finish',
      type: 'single',
      required: true,
      perEdge: true,
      order: 0,
      options: [
        {
          id: 'hems',
          title: 'Hems',
          description: 'Reinforced welded hems around the perimeter.',
          showOnPage: true,
          charge: 'none',
          value: 0,
          isDefault: true,
          order: 0,
        },
        {
          id: 'pole-pockets',
          title: 'Pole Pockets',
          description: 'Welded pockets to accept poles or hanging rods.',
          showOnPage: true,
          charge: 'none',
          value: 0,
          order: 1,
          subFields: [
            {
              id: 'pocket_type',
              label: 'Pocket Type',
              type: 'select',
              choices: ['Diameter (of pole) Loose', 'Diameter (of pole) Snug', 'Lay Flat Size'],
              default: 'Diameter (of pole) Loose',
            },
            {
              id: 'pole_diameter',
              label: 'Pole Diameter (mm)',
              type: 'number',
              default: 60,
            },
          ],
        },
        {
          id: 'trimmed',
          title: 'Trimmed',
          description: 'Cut cleanly to exact finished size.',
          showOnPage: true,
          charge: 'none',
          value: 0,
          order: 2,
        },
      ],
    },
  },
  {
    label: 'Banner Extras (Eyelets)',
    section: {
      id: 'sec-extras',
      title: 'Extras',
      type: 'multi',
      required: false,
      perEdge: false,
      order: 1,
      options: [
        {
          id: 'eyelets',
          title: 'Eyelets',
          description: 'Metal eyelets punched around the perimeter for easy hanging.',
          showOnPage: true,
          charge: 'none',
          value: 0,
          isDefault: true,
          order: 0,
          subFields: [
            {
              id: 'placement',
              label: 'Placement',
              type: 'select',
              choices: [
                'Standard spacing',
                'Custom spacing',
                'Custom quantity',
                'Corners only',
                'Other',
              ],
              default: 'Standard spacing',
            },
          ],
        },
      ],
    },
  },
  {
    label: 'Rigid Drilled Holes & Whole Print',
    section: {
      id: 'sec-rigid-holes',
      title: 'Drilled Holes',
      type: 'single',
      required: false,
      perEdge: false,
      order: 0,
      options: [
        {
          id: 'holes-corners',
          title: 'Drilled Holes (5mm Corners Only)',
          description: 'Four 5mm drilled corner holes ready for mounting.',
          showOnPage: true,
          charge: 'per_item',
          value: 2,
          order: 0,
        },
        {
          id: 'holes-custom',
          title: 'Drilled Holes (5mm Custom Positions)',
          description: 'Drilled holes positioned to your specification.',
          showOnPage: true,
          charge: 'ask',
          value: 0,
          order: 1,
        },
      ],
    },
  },
  {
    label: 'Rigid Lamination (Select)',
    section: {
      id: 'sec-lamination',
      title: 'Lamination',
      type: 'select',
      required: false,
      perEdge: false,
      order: 4,
      options: [
        {
          id: 'no-lam',
          title: 'No lamination',
          showOnPage: false,
          charge: 'none',
          value: 0,
          isDefault: true,
          order: 0,
        },
        {
          id: 'gloss-lam',
          title: 'Gloss Lamination',
          description: 'Protective high-gloss overlaminate film.',
          showOnPage: true,
          charge: 'per_sqm',
          value: 9,
          order: 1,
        },
        {
          id: 'dry-wipe-lam',
          title: 'Dry-Wipe Lamination',
          description: 'Write-on/wipe-off dry-erase protective film.',
          showOnPage: true,
          charge: 'ask',
          value: 0,
          order: 2,
        },
      ],
    },
  },
];

interface MaterialFinishesEditorProps {
  pricePerSqm: string;
  calculatorGroup: string;
  minChargeGbp: string;
  minChargeSqm: string;
  maxWidthMm: string;
  maxHeightMm: string;
  allowPerEdgeFinish: boolean;
  eyeletSpacingMm: string;
  finishSections: MaterialFinishSection[];
  quoteOnly: boolean;
  onPatch: (updates: {
    pricePerSqm?: string;
    calculatorGroup?: string;
    minChargeGbp?: string;
    minChargeSqm?: string;
    maxWidthMm?: string;
    maxHeightMm?: string;
    allowPerEdgeFinish?: boolean;
    eyeletSpacingMm?: string;
    finishSections?: MaterialFinishSection[];
  }) => void;
}

export function MaterialFinishesEditor({
  pricePerSqm,
  calculatorGroup,
  minChargeGbp,
  minChargeSqm,
  maxWidthMm,
  maxHeightMm,
  allowPerEdgeFinish,
  eyeletSpacingMm,
  finishSections,
  quoteOnly,
  onPatch,
}: MaterialFinishesEditorProps) {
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
    if (libraryOpen) loadFinishLibrary();
  }, [libraryOpen]);

  const addSection = (preset?: MaterialFinishSection) => {
    const newSec: MaterialFinishSection = preset
      ? {
          ...preset,
          id: `${preset.id}_${Date.now()}`,
          order: finishSections.length,
          options: preset.options.map((o, i) => ({
            ...o,
            id: `${o.id}_${Date.now()}_${i}`,
          })),
        }
      : {
          id: `fsec_${Date.now()}`,
          title: 'Edge Finish',
          type: 'single',
          required: false,
          perEdge: false,
          order: finishSections.length,
          options: [],
        };
    onPatch({ finishSections: [...finishSections, newSec] });
  };

  const updateSection = (sIdx: number, partial: Partial<MaterialFinishSection>) => {
    onPatch({
      finishSections: finishSections.map((s, i) => (i === sIdx ? { ...s, ...partial } : s)),
    });
  };

  const moveSection = (sIdx: number, dir: -1 | 1) => {
    const target = sIdx + dir;
    if (target < 0 || target >= finishSections.length) return;
    const copy = [...finishSections];
    const [moved] = copy.splice(sIdx, 1);
    copy.splice(target, 0, moved);
    onPatch({ finishSections: copy.map((s, i) => ({ ...s, order: i })) });
  };

  const addOption = (sIdx: number) => {
    const sec = finishSections[sIdx];
    if (!sec) return;
    const opt: MaterialFinishOption = {
      id: `opt_${Date.now()}`,
      title: '',
      description: '',
      showOnPage: true,
      charge: 'none',
      value: 0,
      isDefault: sec.options.length === 0,
      order: sec.options.length,
    };
    updateSection(sIdx, { options: [...sec.options, opt] });
  };

  const updateOption = (
    sIdx: number,
    oIdx: number,
    partial: Partial<MaterialFinishOption>
  ) => {
    const sec = finishSections[sIdx];
    if (!sec) return;
    updateSection(sIdx, {
      options: sec.options.map((o, i) => (i === oIdx ? { ...o, ...partial } : o)),
    });
  };

  const addSubField = (sIdx: number, oIdx: number) => {
    const opt = finishSections[sIdx]?.options[oIdx];
    if (!opt) return;
    const nextSf: MaterialFinishSubField = {
      id: `sf_${Date.now()}`,
      label: 'Placement',
      type: 'select',
      choices: ['Standard spacing', 'Corners only'],
      default: 'Standard spacing',
    };
    updateOption(sIdx, oIdx, { subFields: [...(opt.subFields || []), nextSf] });
  };

  const saveSectionToLibrary = async (sec: MaterialFinishSection) => {
    if (!sec.title.trim()) return;
    try {
      const headers = await getAdminAuthHeaders();
      await fetch('/api/admin/content', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify({
          collection: 'finish_library',
          item: {
            name: sec.title.trim(),
            description: `${sec.options.length} option(s) (${sec.type})`,
            surchargeType: 'none',
            section: sec,
          },
        }),
      });
      await loadFinishLibrary();
      alert(`Saved "${sec.title}" to Finish Library.`);
    } catch {}
  };

  return (
    <div className="space-y-5">
      {!quoteOnly && (
        <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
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
            <label className="block text-[11px] font-bold text-slate-700 mb-1">
              Calculator Group
            </label>
            <input
              list="calculator-group-presets"
              value={calculatorGroup}
              onChange={(e) => onPatch({ calculatorGroup: e.target.value })}
              placeholder="Banner Grade"
              className="w-full h-9 px-2.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold"
            />
            <datalist id="calculator-group-presets">
              {CALCULATOR_GROUP_PRESETS.map((g) => (
                <option key={g} value={g} />
              ))}
            </datalist>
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
              placeholder="0"
              className="w-full h-9 px-2.5 rounded-lg border border-slate-200 bg-white text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-700 mb-1">Max W (mm)</label>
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
            <label className="block text-[11px] font-bold text-slate-700 mb-1">Max H (mm)</label>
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

      {/* Calculator Settings: Per-Edge toggle & Eyelet Spacing */}
      <div className="p-3.5 rounded-xl border border-slate-200 bg-white flex flex-wrap items-center justify-between gap-3">
        <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-800 cursor-pointer">
          <input
            type="checkbox"
            checked={allowPerEdgeFinish}
            onChange={(e) => onPatch({ allowPerEdgeFinish: e.target.checked })}
          />
          Allow &quot;Different edge finishes&quot; (Top / Left / Right / Bottom in calculator)
        </label>
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-semibold text-slate-600">Eyelet spacing (mm):</span>
          <input
            type="number"
            min="100"
            step="50"
            value={eyeletSpacingMm}
            onChange={(e) => onPatch({ eyeletSpacingMm: e.target.value })}
            className="w-24 h-8 px-2.5 rounded-lg border border-slate-200 text-xs font-bold"
          />
        </div>
      </div>

      {/* Finish Sections Header & Library */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-xs font-bold text-slate-900">
              Calculator Finish Sections (Single / Multi / Select)
            </div>
            <div className="text-[11px] text-slate-500">
              Group finishes into sections (e.g. Edge Finish, Extras, Drilled Holes, Whole Print, Lamination) with optional sub-fields.
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setLibraryOpen((o) => !o)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-800 cursor-pointer"
            >
              <BookOpen className="h-3.5 w-3.5 text-[#012169]" />
              Pick from Library
            </button>
            <button
              type="button"
              onClick={() => addSection()}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#012169] text-white text-xs font-bold cursor-pointer"
            >
              <Plus weight="bold" className="h-3.5 w-3.5" />
              Add Finish Section
            </button>
          </div>
        </div>

        {/* Built-in Quick Templates */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[10px] font-bold uppercase text-slate-400">Quick presets:</span>
          {QUICK_SECTION_TEMPLATES.map((tpl) => (
            <button
              key={tpl.label}
              type="button"
              onClick={() => addSection(tpl.section)}
              className="px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-[10px] font-semibold text-slate-700 cursor-pointer"
            >
              + {tpl.label}
            </button>
          ))}
        </div>

        {libraryOpen && (
          <div className="p-3 rounded-xl bg-blue-50/70 border border-blue-200 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#012169]">Shared Finish Library (`finish_library`)</span>
              <button
                type="button"
                onClick={() => setLibraryOpen(false)}
                className="text-xs text-slate-500 cursor-pointer"
              >
                Close
              </button>
            </div>
            {libraryLoading ? (
              <div className="text-xs text-slate-500">Loading...</div>
            ) : libraryItems.length === 0 ? (
              <div className="text-xs text-slate-500">
                No saved library sections yet. Click &quot;Save to Library&quot; on any section below.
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
                      <div className="text-[10px] text-slate-500 truncate">{lib.description}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        if (lib.section) {
                          addSection(lib.section);
                        } else {
                          addSection({
                            id: `lib_${Date.now()}`,
                            title: lib.name,
                            type: 'single',
                            required: false,
                            perEdge: false,
                            order: finishSections.length,
                            options: [
                              {
                                id: `opt_${Date.now()}`,
                                title: lib.name,
                                description: lib.description,
                                showOnPage: true,
                                charge: lib.surchargeType || 'none',
                                value: lib.surchargeValue || 0,
                                order: 0,
                              },
                            ],
                          });
                        }
                      }}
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

        {/* Section Cards */}
        {finishSections.length === 0 ? (
          <div className="p-4 rounded-xl border border-dashed border-slate-200 text-xs text-slate-500 text-center">
            No finish sections configured yet. Click a Quick preset or &quot;Add Finish Section&quot;.
          </div>
        ) : (
          <div className="space-y-3">
            {finishSections.map((sec, sIdx) => (
              <div
                key={sec.id}
                className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 space-y-3"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={sec.title}
                    onChange={(e) => updateSection(sIdx, { title: e.target.value })}
                    placeholder="Section title (e.g. Edge Finish, Drilled Holes, Lamination)"
                    className="flex-1 min-w-[160px] h-8 px-2.5 rounded-lg border border-slate-200 bg-white text-xs font-bold"
                  />
                  <select
                    value={sec.type}
                    onChange={(e) =>
                      updateSection(sIdx, {
                        type: e.target.value as MaterialFinishSection['type'],
                      })
                    }
                    className="h-8 px-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold"
                  >
                    <option value="single">Single (Radio)</option>
                    <option value="multi">Multi (Checkboxes)</option>
                    <option value="select">Dropdown (Select)</option>
                  </select>
                  <label className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(sec.required)}
                      onChange={(e) => updateSection(sIdx, { required: e.target.checked })}
                    />
                    Required
                  </label>
                  <label className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(sec.perEdge)}
                      onChange={(e) => updateSection(sIdx, { perEdge: e.target.checked })}
                    />
                    Per-edge
                  </label>
                  <button
                    type="button"
                    onClick={() => saveSectionToLibrary(sec)}
                    className="px-2 py-1 rounded border border-slate-200 bg-white hover:bg-slate-100 text-[10px] font-bold text-slate-700 cursor-pointer"
                  >
                    Save to Library
                  </button>
                  <button
                    type="button"
                    onClick={() => moveSection(sIdx, -1)}
                    disabled={sIdx === 0}
                    className="p-1 rounded border border-slate-200 bg-white disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowUp className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveSection(sIdx, 1)}
                    disabled={sIdx === finishSections.length - 1}
                    className="p-1 rounded border border-slate-200 bg-white disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowDown className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onPatch({ finishSections: finishSections.filter((_, i) => i !== sIdx) })
                    }
                    className="p-1 rounded border border-rose-200 bg-white text-rose-600 hover:bg-rose-50 cursor-pointer"
                  >
                    <Trash className="h-3 w-3" />
                  </button>
                </div>

                {/* Options inside section */}
                <div className="space-y-2 pl-2 border-l-2 border-slate-300">
                  {sec.options.map((opt, oIdx) => (
                    <div
                      key={opt.id}
                      className="p-2.5 rounded-lg border border-slate-200 bg-white space-y-2"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          type="text"
                          value={opt.title}
                          onChange={(e) => updateOption(sIdx, oIdx, { title: e.target.value })}
                          placeholder="Option title * (e.g. Hems, Gloss Lamination)"
                          className="flex-1 min-w-[150px] h-8 px-2 rounded-lg border border-slate-200 text-xs font-bold"
                        />
                        <select
                          value={opt.charge}
                          onChange={(e) =>
                            updateOption(sIdx, oIdx, {
                              charge: e.target.value as MaterialFinishOption['charge'],
                            })
                          }
                          className="h-8 px-2 rounded-lg border border-slate-200 bg-white text-[11px]"
                        >
                          <option value="none">None (£0)</option>
                          <option value="per_sqm">£ per m²</option>
                          <option value="per_item">£ per item</option>
                          <option value="per_metre_edge">£ per metre edge</option>
                          <option value="ask">Ask for price</option>
                        </select>
                        {opt.charge !== 'none' && opt.charge !== 'ask' && (
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            value={opt.value ?? 0}
                            onChange={(e) =>
                              updateOption(sIdx, oIdx, {
                                value: parseFloat(e.target.value) || 0,
                              })
                            }
                            placeholder="£"
                            className="w-20 h-8 px-2 rounded-lg border border-slate-200 text-xs font-bold"
                          />
                        )}
                        <label className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-700 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={Boolean(opt.isDefault)}
                            onChange={(e) =>
                              updateOption(sIdx, oIdx, { isDefault: e.target.checked })
                            }
                          />
                          Default
                        </label>
                        <label className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-700 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={opt.showOnPage !== false}
                            onChange={(e) =>
                              updateOption(sIdx, oIdx, { showOnPage: e.target.checked })
                            }
                          />
                          Show on page
                        </label>
                        <button
                          type="button"
                          onClick={() =>
                            updateSection(sIdx, {
                              options: sec.options.filter((_, i) => i !== oIdx),
                            })
                          }
                          className="p-1 text-rose-500 hover:text-rose-700 cursor-pointer"
                        >
                          <Trash className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <input
                        type="text"
                        value={opt.description || ''}
                        onChange={(e) => updateOption(sIdx, oIdx, { description: e.target.value })}
                        placeholder="Description shown under Finishes Available on the material page..."
                        className="w-full h-8 px-2 rounded-lg border border-slate-200 text-[11px]"
                      />

                      {/* Sub-fields (e.g. Pole Diameter / Eyelets Placement) */}
                      {(opt.subFields || []).length > 0 && (
                        <div className="space-y-1.5 pl-3 border-l-2 border-blue-200">
                          {opt.subFields!.map((sf, sfIdx) => (
                            <div key={sf.id} className="flex flex-wrap items-center gap-1.5">
                              <input
                                type="text"
                                value={sf.label}
                                onChange={(e) =>
                                  updateOption(sIdx, oIdx, {
                                    subFields: opt.subFields!.map((item, k) =>
                                      k === sfIdx ? { ...item, label: e.target.value } : item
                                    ),
                                  })
                                }
                                placeholder="Sub-field label"
                                className="w-36 h-7 px-2 rounded border border-slate-200 text-[11px] font-semibold"
                              />
                              <select
                                value={sf.type}
                                onChange={(e) =>
                                  updateOption(sIdx, oIdx, {
                                    subFields: opt.subFields!.map((item, k) =>
                                      k === sfIdx
                                        ? { ...item, type: e.target.value as 'select' | 'number' }
                                        : item
                                    ),
                                  })
                                }
                                className="h-7 px-1.5 rounded border border-slate-200 text-[11px] bg-white"
                              >
                                <option value="select">Select choices</option>
                                <option value="number">Number</option>
                              </select>
                              {sf.type === 'select' ? (
                                <input
                                  type="text"
                                  value={(sf.choices || []).join(', ')}
                                  onChange={(e) =>
                                    updateOption(sIdx, oIdx, {
                                      subFields: opt.subFields!.map((item, k) =>
                                        k === sfIdx
                                          ? {
                                              ...item,
                                              choices: e.target.value
                                                .split(',')
                                                .map((c) => c.trim())
                                                .filter(Boolean),
                                            }
                                          : item
                                      ),
                                    })
                                  }
                                  placeholder="Choice 1, Choice 2"
                                  className="flex-1 min-w-[140px] h-7 px-2 rounded border border-slate-200 text-[11px]"
                                />
                              ) : (
                                <input
                                  type="number"
                                  value={sf.default ?? 60}
                                  onChange={(e) =>
                                    updateOption(sIdx, oIdx, {
                                      subFields: opt.subFields!.map((item, k) =>
                                        k === sfIdx
                                          ? { ...item, default: Number(e.target.value) || 0 }
                                          : item
                                      ),
                                    })
                                  }
                                  placeholder="Default"
                                  className="w-20 h-7 px-2 rounded border border-slate-200 text-[11px]"
                                />
                              )}
                              <button
                                type="button"
                                onClick={() =>
                                  updateOption(sIdx, oIdx, {
                                    subFields: opt.subFields!.filter((_, k) => k !== sfIdx),
                                  })
                                }
                                className="p-1 text-rose-500 cursor-pointer"
                              >
                                <Trash className="h-3 w-3" />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}

                      <button
                        type="button"
                        onClick={() => addSubField(sIdx, oIdx)}
                        className="text-[11px] font-bold text-[#012169] hover:underline cursor-pointer"
                      >
                        + Add Sub-Field (e.g. Pole Diameter / Placement)
                      </button>
                    </div>
                  ))}

                  <button
                    type="button"
                    onClick={() => addOption(sIdx)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-[11px] font-bold text-slate-800 cursor-pointer"
                  >
                    <Plus weight="bold" className="h-3 w-3" />
                    Add Option
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
