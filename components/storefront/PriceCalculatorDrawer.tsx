'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  MaterialFinishSection,
  PriceBreakdownLine,
} from '@/lib/types';
import { calculateEyeletCount, convertToMm } from '@/lib/pricing';
import { DimensionUnit } from '@/lib/pricingEngine';
import { useStorefront } from './StorefrontContext';
import {
  ArrowLeftRight,
  Check,
  ChevronDown,
  ChevronUp,
  Minus,
  Plus,
  Search,
  Send,
  X,
} from 'lucide-react';

interface CalculatorMaterial {
  id: string;
  slug: string;
  title: string;
  category: string;
  calculatorGroup: string;
  pricePerSqm: number;
  minChargeGbp: number;
  minChargeSqm: number;
  maxWidthMm: number;
  maxHeightMm: number;
  allowPerEdgeFinish: boolean;
  eyeletSpacingMm: number;
  finishSections: MaterialFinishSection[];
}

interface MaterialGroup {
  group: string;
  items: CalculatorMaterial[];
}

type CalcUnit = Exclude<DimensionUnit, 'paper'>;

export function PriceCalculatorDrawer() {
  const { calculatorOpen, calculatorMaterialSlug, closeCalculator } = useStorefront();
  const basketEnabled = process.env.NEXT_PUBLIC_ENABLE_BASKET === 'true';

  const [isWide, setIsWide] = useState(false);
  const [materials, setMaterials] = useState<CalculatorMaterial[]>([]);
  const [groups, setGroups] = useState<MaterialGroup[]>([]);
  const [loadingMats, setLoadingMats] = useState(false);

  const [selectedMatId, setSelectedMatId] = useState<string>('');
  const [matDropdownOpen, setMatDropdownOpen] = useState(false);
  const [matSearch, setMatSearch] = useState('');

  const [widthStr, setWidthStr] = useState<string>('2');
  const [heightStr, setHeightStr] = useState<string>('1');
  const [unit, setUnit] = useState<CalcUnit>('m');
  const [qty, setQty] = useState<number>(1);

  // Finish selections: sectionId -> optionId or optionId[]
  const [finishesState, setFinishesState] = useState<Record<string, string | string[]>>({});
  const [subFieldValues, setSubFieldValues] = useState<Record<string, string | number>>({});
  const [edgesPanelOpen, setEdgesPanelOpen] = useState(false);
  const [differentEdges, setDifferentEdges] = useState(false);
  const [perEdgeFinishes, setPerEdgeFinishes] = useState<{
    top: string;
    left: string;
    right: string;
    bottom: string;
  }>({ top: '', left: '', right: '', bottom: '' });

  // Server-calculated pricing state
  const [pricingLoading, setPricingLoading] = useState(false);
  const [priceStatus, setPriceStatus] = useState<'ok' | 'no_price' | 'ask'>('ok');
  const [unitPrice, setUnitPrice] = useState<number | null>(null);
  const [totalPrice, setTotalPrice] = useState<number | null>(null);
  const [breakdown, setBreakdown] = useState<PriceBreakdownLine[]>([]);
  const [breakdownOpen, setBreakdownOpen] = useState(true);
  const [limitError, setLimitError] = useState<string>('');

  // Inline Quote Submission inside drawer
  const [quoteOpen, setQuoteOpen] = useState(false);
  const [qName, setQName] = useState('');
  const [qEmail, setQEmail] = useState('');
  const [qPhone, setQPhone] = useState('');
  const [qNotes, setQNotes] = useState('');
  const [qSubmitting, setQSubmitting] = useState(false);
  const [qResult, setQResult] = useState<{ ok: boolean; msg: string } | null>(null);

  // Load grouped materials once when drawer opens
  useEffect(() => {
    if (!calculatorOpen || materials.length > 0) return;
    setLoadingMats(true);
    fetch('/api/calculator-materials')
      .then((res) => res.json())
      .then((data) => {
        const list: CalculatorMaterial[] = Array.isArray(data.materials) ? data.materials : [];
        const grps: MaterialGroup[] = Array.isArray(data.groups) ? data.groups : [];
        setMaterials(list);
        setGroups(grps);
      })
      .catch(() => {})
      .finally(() => setLoadingMats(false));
  }, [calculatorOpen, materials.length]);

  // Select requested material when opened from a Material page (or first material)
  useEffect(() => {
    if (!calculatorOpen || materials.length === 0) return;
    if (calculatorMaterialSlug) {
      const target = materials.find(
        (m) =>
          m.slug.toLowerCase() === calculatorMaterialSlug.toLowerCase() ||
          m.id === calculatorMaterialSlug
      );
      if (target) {
        setSelectedMatId(target.id);
        return;
      }
    }
    if (!selectedMatId) {
      setSelectedMatId(materials[0].id);
    }
  }, [calculatorOpen, calculatorMaterialSlug, materials, selectedMatId]);

  const activeMaterial = useMemo(
    () => materials.find((m) => m.id === selectedMatId) || materials[0] || null,
    [materials, selectedMatId]
  );

  // Reset default finishes whenever activeMaterial changes
  useEffect(() => {
    if (!activeMaterial) return;
    const initFinishes: Record<string, string | string[]> = {};
    const initSubs: Record<string, string | number> = {};
    let defaultPerEdgeOpt = '';

    (activeMaterial.finishSections || []).forEach((sec) => {
      const defaults = (sec.options || []).filter((o) => o.isDefault);
      if (sec.type === 'multi') {
        initFinishes[sec.id] = defaults.map((d) => d.id);
      } else {
        const chosen = defaults[0] || (sec.required ? sec.options[0] : undefined);
        if (chosen) {
          initFinishes[sec.id] = chosen.id;
          if (sec.perEdge && !defaultPerEdgeOpt) defaultPerEdgeOpt = chosen.id;
        }
      }
      (sec.options || []).forEach((opt) => {
        (opt.subFields || []).forEach((sf) => {
          if (sf.default !== undefined) {
            initSubs[`${opt.id}:${sf.id}`] = sf.default;
          } else if (sf.choices?.[0]) {
            initSubs[`${opt.id}:${sf.id}`] = sf.choices[0];
          }
        });
      });
    });

    setFinishesState(initFinishes);
    setSubFieldValues(initSubs);
    setDifferentEdges(false);
    setPerEdgeFinishes({
      top: defaultPerEdgeOpt,
      left: defaultPerEdgeOpt,
      right: defaultPerEdgeOpt,
      bottom: defaultPerEdgeOpt,
    });
    setEdgesPanelOpen(false);
    setQResult(null);
  }, [activeMaterial]);

  const widthNum = parseFloat(widthStr) || 0;
  const heightNum = parseFloat(heightStr) || 0;
  const widthMm = convertToMm(widthNum, unit);
  const heightMm = convertToMm(heightNum, unit);
  const areaSqm = (widthMm / 1000) * (heightMm / 1000);
  const eyeletCount = calculateEyeletCount(
    widthMm,
    heightMm,
    activeMaterial?.eyeletSpacingMm || 1000
  );

  // Determine visual preview flags (hems, eyelets, pole pockets)
  const selectedOptionTitlesLower = useMemo(() => {
    if (!activeMaterial) return [];
    const titles: string[] = [];
    const allSelIds = new Set<string>();
    Object.values(finishesState).forEach((v) => {
      if (Array.isArray(v)) v.forEach((id) => allSelIds.add(id));
      else if (v) allSelIds.add(v);
    });
    if (differentEdges) {
      Object.values(perEdgeFinishes).forEach((id) => {
        if (id) allSelIds.add(id);
      });
    }
    activeMaterial.finishSections.forEach((sec) => {
      sec.options.forEach((opt) => {
        if (allSelIds.has(opt.id)) titles.push(opt.title.toLowerCase());
      });
    });
    return titles;
  }, [activeMaterial, finishesState, differentEdges, perEdgeFinishes]);

  const hasEyelets = selectedOptionTitlesLower.some((t) => t.includes('eyelet'));
  const hasHems = selectedOptionTitlesLower.some((t) => t.includes('hem'));
  const hasPockets = selectedOptionTitlesLower.some((t) => t.includes('pocket'));

  // Recompute price on the server via POST /api/price
  useEffect(() => {
    if (!calculatorOpen || !activeMaterial) return;
    if (widthMm <= 0 || heightMm <= 0) {
      setTotalPrice(null);
      setUnitPrice(null);
      setBreakdown([]);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setPricingLoading(true);
      try {
        const res = await fetch('/api/price', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            productId: activeMaterial.id,
            widthMm,
            heightMm,
            qty,
            finishes: finishesState,
            perEdgeFinishes: differentEdges ? perEdgeFinishes : undefined,
          }),
        });
        if (res.ok) {
          const data = await res.json();
          setPriceStatus(data.status || 'ok');
          setUnitPrice(typeof data.unit === 'number' ? data.unit : null);
          setTotalPrice(typeof data.total === 'number' ? data.total : null);
          setBreakdown(Array.isArray(data.breakdown) ? data.breakdown : []);
          setLimitError(data.exceedsLimit ? data.limitMessage || 'Size exceeds material limit.' : '');
        }
      } catch {
        // Ignored on abort
      } finally {
        setPricingLoading(false);
      }
    }, 160);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [
    calculatorOpen,
    activeMaterial,
    widthMm,
    heightMm,
    qty,
    finishesState,
    differentEdges,
    perEdgeFinishes,
  ]);

  const filteredGroups = useMemo(() => {
    const q = matSearch.trim().toLowerCase();
    if (!q) return groups;
    return groups
      .map((g) => ({
        group: g.group,
        items: g.items.filter(
          (m) =>
            m.title.toLowerCase().includes(q) || g.group.toLowerCase().includes(q)
        ),
      }))
      .filter((g) => g.items.length > 0);
  }, [groups, matSearch]);

  const edgeSections = useMemo(
    () => (activeMaterial?.finishSections || []).filter((s) => s.type !== 'select'),
    [activeMaterial]
  );
  const selectSections = useMemo(
    () => (activeMaterial?.finishSections || []).filter((s) => s.type === 'select'),
    [activeMaterial]
  );
  const perEdgeSection = useMemo(
    () => edgeSections.find((s) => s.perEdge) || edgeSections[0] || null,
    [edgeSections]
  );

  // Build concise summary text for the Edges button
  const edgesSummary = useMemo(() => {
    if (edgeSections.length === 0) return 'Standard';
    const parts: string[] = [];
    edgeSections.forEach((sec) => {
      const sel = finishesState[sec.id];
      const ids = Array.isArray(sel) ? sel : sel ? [sel] : [];
      ids.forEach((id) => {
        const opt = sec.options.find((o) => o.id === id);
        if (!opt) return;
        const sfSummary = (opt.subFields || [])
          .map((sf) => subFieldValues[`${opt.id}:${sf.id}`])
          .filter(Boolean)
          .join(', ');
        parts.push(sfSummary ? `${opt.title} (${sfSummary})` : opt.title);
      });
    });
    return parts.length > 0 ? parts.join(', ') : 'None selected';
  }, [edgeSections, finishesState, subFieldValues]);

  const swapDimensions = () => {
    setWidthStr(heightStr);
    setHeightStr(widthStr);
  };

  const handleSubmitDrawerQuote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeMaterial) return;
    setQSubmitting(true);
    setQResult(null);
    try {
      const res = await fetch('/api/inquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'quote',
          name: qName.trim(),
          email: qEmail.trim(),
          phone: qPhone.trim(),
          productId: activeMaterial.id,
          productTitle: activeMaterial.title,
          productContext: `${activeMaterial.title} (${widthStr}${unit} × ${heightStr}${unit}, Qty ${qty})`,
          details: qNotes.trim(),
          selectedOptions: {
            Dimensions: `${widthStr}${unit} × ${heightStr}${unit} (${areaSqm.toFixed(2)}m²)`,
            Quantity: String(qty),
            Finishes: differentEdges
              ? `Top/Left/Right/Bottom custom`
              : edgesSummary,
          },
          calculator: {
            widthMm,
            heightMm,
            qty,
            finishes: finishesState,
            perEdgeFinishes: differentEdges ? perEdgeFinishes : undefined,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Could not submit quote.');
      }
      setQResult({
        ok: true,
        msg:
          typeof data.quotedPrice === 'number'
            ? `Quote submitted! Verified Trade Price: £${data.quotedPrice.toFixed(2)} + VAT.`
            : 'Quote submitted! Our team will respond shortly.',
      });
      setQNotes('');
    } catch (err: any) {
      setQResult({ ok: false, msg: err.message || 'Submission failed.' });
    } finally {
      setQSubmitting(false);
    }
  };

  if (!calculatorOpen) return null;

  // Scaled preview geometry
  const ratio = widthMm > 0 && heightMm > 0 ? widthMm / heightMm : 2;
  const boxW = ratio >= 1 ? 180 : Math.max(54, Math.round(110 * ratio));
  const boxH = ratio >= 1 ? Math.max(44, Math.round(180 / ratio)) : 110;
  const boxX = Math.round((240 - boxW) / 2);
  const boxY = Math.round((140 - boxH) / 2);

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/55 backdrop-blur-[1px]"
        onClick={closeCalculator}
      />

      {/* Right-Side Dark Drawer (345px default, wider when ↔ clicked, full screen on <900px) */}
      <aside
        className={`relative z-10 h-full bg-[var(--c-secondary)] text-white flex flex-col shadow-2xl border-l border-white/15 transition-all duration-200 ${
          isWide ? 'w-full min-[900px]:w-[540px]' : 'w-full min-[900px]:w-[360px]'
        }`}
      >
        {/* Header */}
        <div className="px-4 py-3 bg-[var(--c-secondary-dark)] border-b border-[var(--c-primary)] flex items-center justify-between shrink-0">
          <h2 className="text-[15px] font-bold text-white">Price Calculator</h2>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setIsWide((w) => !w)}
              title={isWide ? 'Narrow drawer' : 'Widen drawer'}
              className="hidden min-[900px]:inline-flex p-1.5 rounded-[4px] bg-white/5 hover:bg-white/15 text-[#cccccc] hover:text-white cursor-pointer"
            >
              <ArrowLeftRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={closeCalculator}
              aria-label="Close Price Calculator"
              className="p-1.5 rounded-[4px] bg-white/5 hover:bg-white/15 text-[#cccccc] hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4 text-[13px]">
          {loadingMats ? (
            <div className="py-12 text-center text-xs text-[#cccccc]">
              Loading materials...
            </div>
          ) : !activeMaterial ? (
            <div className="py-12 text-center text-xs text-[#cccccc]">
              No published per-m² materials found in CMS yet.
            </div>
          ) : (
            <>
              {/* Live Grid-Paper Scale Preview */}
              <div className="rounded-[4px] border border-white/10 bg-[#1a2027] p-2.5 space-y-2">
                <svg
                  viewBox="0 0 240 140"
                  className="w-full h-[140px] rounded-[2px]"
                  style={{
                    backgroundImage:
                      'linear-gradient(rgba(255,255,255,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.05) 1px, transparent 1px)',
                    backgroundSize: '14px 14px',
                  }}
                >
                  {/* Scaled Banner / Sheet */}
                  <rect
                    x={boxX}
                    y={boxY}
                    width={boxW}
                    height={boxH}
                    fill="rgba(255, 138, 20, 0.16)"
                    stroke="#FF8A14"
                    strokeWidth="1.6"
                  />
                  {/* Hems dashed inner outline */}
                  {hasHems && (
                    <rect
                      x={boxX + 5}
                      y={boxY + 5}
                      width={Math.max(4, boxW - 10)}
                      height={Math.max(4, boxH - 10)}
                      fill="none"
                      stroke="rgba(255,255,255,0.5)"
                      strokeDasharray="3 3"
                      strokeWidth="1"
                    />
                  )}
                  {/* Pole Pockets shading top/bottom */}
                  {hasPockets && (
                    <>
                      <rect
                        x={boxX}
                        y={boxY}
                        width={boxW}
                        height={8}
                        fill="rgba(255,255,255,0.22)"
                      />
                      <rect
                        x={boxX}
                        y={boxY + boxH - 8}
                        width={boxW}
                        height={8}
                        fill="rgba(255,255,255,0.22)"
                      />
                    </>
                  )}
                  {/* Eyelets corner & perimeter dots */}
                  {hasEyelets &&
                    [
                      [boxX + 4, boxY + 4],
                      [boxX + boxW / 2, boxY + 4],
                      [boxX + boxW - 4, boxY + 4],
                      [boxX + 4, boxY + boxH - 4],
                      [boxX + boxW / 2, boxY + boxH - 4],
                      [boxX + boxW - 4, boxY + boxH - 4],
                    ].map(([cx, cy], idx) => (
                      <circle
                        key={idx}
                        cx={cx}
                        cy={cy}
                        r="2.4"
                        fill="#ffffff"
                        stroke="#13171b"
                        strokeWidth="0.8"
                      />
                    ))}
                  {/* Width & Height dimension labels */}
                  <text
                    x={boxX + boxW / 2}
                    y={Math.max(11, boxY - 4)}
                    textAnchor="middle"
                    fill="#ffffff"
                    fontSize="10"
                    fontWeight="700"
                  >
                    {widthStr || '0'}
                    {unit}
                  </text>
                  <text
                    x={Math.min(234, boxX + boxW + 6)}
                    y={boxY + boxH / 2 + 3}
                    textAnchor="start"
                    fill="#ffffff"
                    fontSize="10"
                    fontWeight="700"
                  >
                    {heightStr || '0'}
                    {unit}
                  </text>
                </svg>

                <div className="flex items-center justify-between text-xs text-[#cccccc] px-1">
                  <span>
                    Total area{' '}
                    <strong className="text-white">
                      {Number(areaSqm.toFixed(2))}m²
                    </strong>
                  </span>
                  {(hasEyelets || eyeletCount > 0) && (
                    <span>
                      Eyelets <strong className="text-white">{eyeletCount}</strong>
                    </span>
                  )}
                </div>
              </div>

              {/* Width ⇄ Height & Unit */}
              <div className="space-y-2">
                <div className="grid grid-cols-[1fr_auto_1fr_auto] items-end gap-1.5">
                  <div>
                    <label className="block text-[11px] font-semibold text-[#d1d1d1] mb-1">
                      Width
                    </label>
                    <input
                      type="number"
                      min="0.01"
                      step="any"
                      value={widthStr}
                      onChange={(e) => setWidthStr(e.target.value)}
                      className="w-full h-9 px-2.5 rounded-[4px] bg-white text-[#1a1a1a] text-[13px] font-semibold"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={swapDimensions}
                    title="Swap width and height"
                    className="h-9 px-2 rounded-[4px] bg-[var(--c-secondary-dark)] border border-white/15 hover:border-[var(--c-primary)] text-white cursor-pointer"
                  >
                    ⇄
                  </button>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#d1d1d1] mb-1">
                      Height
                    </label>
                    <input
                      type="number"
                      min="0.01"
                      step="any"
                      value={heightStr}
                      onChange={(e) => setHeightStr(e.target.value)}
                      className="w-full h-9 px-2.5 rounded-[4px] bg-white text-[#1a1a1a] text-[13px] font-semibold"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#d1d1d1] mb-1">
                      Unit
                    </label>
                    <select
                      value={unit}
                      onChange={(e) => setUnit(e.target.value as CalcUnit)}
                      className="h-9 px-2 rounded-[4px] bg-[var(--c-secondary-dark)] border border-white/15 text-white text-xs font-bold"
                    >
                      <option value="m">m</option>
                      <option value="cm">cm</option>
                      <option value="mm">mm</option>
                      <option value="ft">ft</option>
                      <option value="in">in</option>
                    </select>
                  </div>
                </div>
                {limitError && (
                  <div className="p-2 rounded-[4px] bg-rose-950/70 border border-rose-500 text-xs text-rose-200 font-semibold">
                    {limitError}
                  </div>
                )}
              </div>

              {/* Grouped Searchable Material Selector */}
              <div className="space-y-1.5 relative">
                <label className="block text-[11px] font-semibold text-[#d1d1d1]">
                  Material
                </label>
                <button
                  type="button"
                  onClick={() => setMatDropdownOpen((o) => !o)}
                  className="w-full px-3 py-2.5 rounded-[4px] bg-[var(--c-secondary-dark)] border border-white/15 hover:border-[var(--c-primary)] flex items-center justify-between gap-2 cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2 min-w-0">
                    <span className="px-2 py-0.5 rounded-full bg-[var(--success)] text-white text-[11px] font-bold truncate">
                      {activeMaterial.title}
                    </span>
                  </span>
                  <span className="flex items-center gap-1.5 text-xs font-bold text-[#e6e6e6] shrink-0">
                    <span>£{activeMaterial.pricePerSqm.toFixed(2)} per m²</span>
                    <ChevronDown className="h-3.5 w-3.5" />
                  </span>
                </button>

                {matDropdownOpen && (
                  <div className="rounded-[4px] bg-[var(--c-secondary-dark)] border border-white/20 shadow-2xl p-2 space-y-2 max-h-64 overflow-y-auto">
                    <div className="flex items-center gap-1.5 px-2 h-8 rounded-[4px] bg-[var(--c-secondary)] border border-white/15">
                      <Search className="h-3.5 w-3.5 text-[#9aa0a6]" />
                      <input
                        type="text"
                        value={matSearch}
                        onChange={(e) => setMatSearch(e.target.value)}
                        placeholder="Search materials..."
                        className="flex-1 bg-transparent text-xs text-white focus:outline-hidden"
                      />
                    </div>
                    {filteredGroups.map((grp) => (
                      <div key={grp.group} className="space-y-0.5">
                        <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-[var(--c-primary)]">
                          {grp.group}
                        </div>
                        {grp.items.map((mat) => {
                          const isSelected = mat.id === activeMaterial.id;
                          return (
                            <button
                              key={mat.id}
                              type="button"
                              onClick={() => {
                                setSelectedMatId(mat.id);
                                setMatDropdownOpen(false);
                                setMatSearch('');
                              }}
                              className={`w-full px-2.5 py-1.5 rounded-[4px] flex items-center justify-between text-xs cursor-pointer ${
                                isSelected
                                  ? 'bg-[var(--c-primary)] text-[#13171b] font-bold'
                                  : 'text-[#e6e6e6] hover:bg-white/5'
                              }`}
                            >
                              <span className="truncate">{mat.title}</span>
                              <span className="shrink-0 ml-2">£{mat.pricePerSqm.toFixed(2)}/m²</span>
                            </button>
                          );
                        })}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Edges / Finishes Picker & Different Edge Finishes */}
              {edgeSections.length > 0 && (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <label className="text-[11px] font-semibold text-[#d1d1d1]">
                      Edges &amp; Finishes
                    </label>
                    {activeMaterial.allowPerEdgeFinish !== false && perEdgeSection && (
                      <label className="inline-flex items-center gap-1.5 text-[11px] text-[#cccccc] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={differentEdges}
                          onChange={(e) => setDifferentEdges(e.target.checked)}
                          className="accent-[#FF8A14]"
                        />
                        <span>Different edge finishes</span>
                      </label>
                    )}
                  </div>

                  {differentEdges && perEdgeSection ? (
                    <div className="p-3 rounded-[4px] bg-[var(--c-secondary-dark)] border border-white/15 space-y-2">
                      {(['top', 'left', 'right', 'bottom'] as const).map((side) => (
                        <div key={side} className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold capitalize text-[#d1d1d1] w-16">
                            {side}
                          </span>
                          <select
                            value={perEdgeFinishes[side]}
                            onChange={(e) =>
                              setPerEdgeFinishes((prev) => ({ ...prev, [side]: e.target.value }))
                            }
                            className="flex-1 h-8 px-2 rounded-[4px] bg-[var(--c-secondary)] border border-white/15 text-xs text-white"
                          >
                            {perEdgeSection.options.map((opt) => (
                              <option key={opt.id} value={opt.id}>
                                {opt.title}
                              </option>
                            ))}
                          </select>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => setEdgesPanelOpen((o) => !o)}
                        className="w-full px-3 py-2.5 rounded-[4px] bg-[var(--c-secondary-dark)] border border-white/15 hover:border-[var(--c-primary)] flex items-center justify-between gap-2 text-left cursor-pointer"
                      >
                        <span className="text-xs text-white truncate">{edgesSummary}</span>
                        {edgesPanelOpen ? (
                          <ChevronUp className="h-4 w-4 text-[#cccccc] shrink-0" />
                        ) : (
                          <ChevronDown className="h-4 w-4 text-[#cccccc] shrink-0" />
                        )}
                      </button>

                      {edgesPanelOpen && (
                        <div className="p-3 rounded-[4px] bg-[var(--c-secondary-dark)] border border-[var(--c-primary)]/60 space-y-3.5">
                          {edgeSections.map((sec) => {
                            const sel = finishesState[sec.id];
                            const selList = Array.isArray(sel) ? sel : sel ? [sel] : [];
                            return (
                              <div key={sec.id} className="space-y-1.5">
                                <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--c-primary)]">
                                  {sec.title}
                                </div>
                                <div className="space-y-1">
                                  {sec.options.map((opt) => {
                                    const checked = selList.includes(opt.id);
                                    const toggleOption = () => {
                                      if (sec.type === 'multi') {
                                        const next = checked
                                          ? selList.filter((id) => id !== opt.id)
                                          : [...selList, opt.id];
                                        setFinishesState((prev) => ({ ...prev, [sec.id]: next }));
                                      } else {
                                        const next =
                                          checked && !sec.required ? '' : opt.id;
                                        setFinishesState((prev) => ({ ...prev, [sec.id]: next }));
                                      }
                                    };
                                    return (
                                      <div key={opt.id} className="space-y-1.5">
                                        <button
                                          type="button"
                                          onClick={toggleOption}
                                          className={`w-full px-2.5 py-2 rounded-[4px] flex items-center justify-between gap-2 text-xs cursor-pointer transition-colors ${
                                            checked
                                              ? 'bg-[var(--c-primary)] text-[#13171b] font-bold'
                                              : 'bg-[var(--c-secondary)] text-[#e6e6e6] hover:bg-white/10'
                                          }`}
                                        >
                                          <span className="flex items-center gap-2 min-w-0">
                                            <span
                                              className={`h-3.5 w-3.5 rounded-full border flex items-center justify-center shrink-0 ${
                                                checked
                                                  ? 'border-[#13171b] bg-[#13171b] text-white'
                                                  : 'border-white/40'
                                              }`}
                                            >
                                              {checked && <Check className="h-2.5 w-2.5" />}
                                            </span>
                                            <span className="truncate">{opt.title}</span>
                                          </span>
                                          <span className="text-[11px] shrink-0 opacity-85">
                                            {opt.charge === 'per_item' && opt.value
                                              ? `+£${opt.value.toFixed(2)}`
                                              : opt.charge === 'per_sqm' && opt.value
                                              ? `+£${opt.value.toFixed(2)}/m²`
                                              : opt.charge === 'ask'
                                              ? 'Ask'
                                              : ''}
                                          </span>
                                        </button>

                                        {/* Inline sub-fields (e.g. Pole Pockets Diameter / Eyelets Placement) */}
                                        {checked && (opt.subFields || []).length > 0 && (
                                          <div className="pl-4 pr-1 py-1.5 space-y-2 border-l-2 border-[var(--c-primary)]/50">
                                            {opt.subFields!.map((sf) => {
                                              const sfKey = `${opt.id}:${sf.id}`;
                                              const val = subFieldValues[sfKey] ?? sf.default ?? '';
                                              return (
                                                <div key={sf.id}>
                                                  <label className="block text-[10px] font-semibold text-[#cccccc] mb-0.5">
                                                    {sf.label}
                                                  </label>
                                                  {sf.type === 'select' ? (
                                                    <select
                                                      value={String(val)}
                                                      onChange={(e) =>
                                                        setSubFieldValues((p) => ({
                                                          ...p,
                                                          [sfKey]: e.target.value,
                                                        }))
                                                      }
                                                      className="w-full h-8 px-2 rounded-[4px] bg-[var(--c-secondary)] border border-white/15 text-xs text-white"
                                                    >
                                                      {(sf.choices || []).map((c) => (
                                                        <option key={c} value={c}>
                                                          {c}
                                                        </option>
                                                      ))}
                                                    </select>
                                                  ) : (
                                                    <input
                                                      type="number"
                                                      value={val}
                                                      onChange={(e) =>
                                                        setSubFieldValues((p) => ({
                                                          ...p,
                                                          [sfKey]: Number(e.target.value) || 0,
                                                        }))
                                                      }
                                                      className="w-full h-8 px-2 rounded-[4px] bg-[var(--c-secondary)] border border-white/15 text-xs text-white"
                                                    />
                                                  )}
                                                </div>
                                              );
                                            })}
                                          </div>
                                        )}
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>
                            );
                          })}

                          <button
                            type="button"
                            onClick={() => setEdgesPanelOpen(false)}
                            className="w-full py-1.5 rounded-[4px] bg-[var(--c-primary)] text-[#13171b] text-xs font-bold cursor-pointer"
                          >
                            Done
                          </button>
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}

              {/* Select-type finish sections (e.g. Lamination) */}
              {selectSections.map((sec) => (
                <div key={sec.id} className="space-y-1">
                  <label className="block text-[11px] font-semibold text-[#d1d1d1]">
                    {sec.title}
                  </label>
                  <select
                    value={String(finishesState[sec.id] || '')}
                    onChange={(e) =>
                      setFinishesState((prev) => ({ ...prev, [sec.id]: e.target.value }))
                    }
                    className="w-full h-9 px-2.5 rounded-[4px] bg-[var(--c-secondary-dark)] border border-white/15 text-xs text-white"
                  >
                    {!sec.required && <option value="">None</option>}
                    {sec.options.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.title}
                        {opt.charge === 'per_sqm' && opt.value
                          ? ` (+£${opt.value.toFixed(2)}/m²)`
                          : opt.charge === 'per_item' && opt.value
                          ? ` (+£${opt.value.toFixed(2)})`
                          : opt.charge === 'ask'
                          ? ' (Ask for price)'
                          : ''}
                      </option>
                    ))}
                  </select>
                </div>
              ))}

              {/* Collapsible Price Breakdown */}
              {breakdown.length > 0 && (
                <div className="rounded-[4px] bg-[var(--c-secondary-dark)] border border-white/10 overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setBreakdownOpen((o) => !o)}
                    className="w-full px-3 py-2 flex items-center justify-between text-xs font-semibold text-[#d1d1d1] hover:text-white cursor-pointer"
                  >
                    <span>Price breakdown</span>
                    {breakdownOpen ? (
                      <ChevronUp className="h-3.5 w-3.5" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5" />
                    )}
                  </button>
                  {breakdownOpen && (
                    <div className="px-3 pb-2.5 space-y-1 border-t border-white/10 pt-2 text-xs">
                      {breakdown.map((line, idx) => (
                        <div key={idx} className="flex items-center justify-between gap-2 text-[#cccccc]">
                          <span className="truncate">{line.label}</span>
                          <span className="font-semibold text-white shrink-0">
                            {line.status === 'ask' || line.amount === null
                              ? 'Ask'
                              : `£${line.amount.toFixed(2)}`}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Inline Quote Submission Form inside Drawer */}
              {quoteOpen && (
                <form
                  onSubmit={handleSubmitDrawerQuote}
                  className="p-3 rounded-[4px] bg-[var(--c-secondary-dark)] border border-[var(--c-primary)] space-y-2.5"
                >
                  <div className="text-xs font-bold text-white">
                    Request Quote — {activeMaterial.title}
                  </div>
                  {qResult && (
                    <div
                      className={`p-2 rounded text-xs font-semibold ${
                        qResult.ok
                          ? 'bg-emerald-950/70 border border-emerald-500 text-emerald-200'
                          : 'bg-rose-950/70 border border-rose-500 text-rose-200'
                      }`}
                    >
                      {qResult.msg}
                    </div>
                  )}
                  <input
                    type="text"
                    required
                    placeholder="Your Name *"
                    value={qName}
                    onChange={(e) => setQName(e.target.value)}
                    className="w-full h-8 px-2.5 rounded-[4px] bg-[var(--c-secondary)] border border-white/15 text-xs text-white"
                  />
                  <input
                    type="email"
                    required
                    placeholder="Email Address *"
                    value={qEmail}
                    onChange={(e) => setQEmail(e.target.value)}
                    className="w-full h-8 px-2.5 rounded-[4px] bg-[var(--c-secondary)] border border-white/15 text-xs text-white"
                  />
                  <input
                    type="tel"
                    required
                    placeholder="Telephone *"
                    value={qPhone}
                    onChange={(e) => setQPhone(e.target.value)}
                    className="w-full h-8 px-2.5 rounded-[4px] bg-[var(--c-secondary)] border border-white/15 text-xs text-white"
                  />
                  <textarea
                    rows={2}
                    placeholder="Artwork or delivery notes..."
                    value={qNotes}
                    onChange={(e) => setQNotes(e.target.value)}
                    className="w-full p-2 rounded-[4px] bg-[var(--c-secondary)] border border-white/15 text-xs text-white"
                  />
                  <button
                    type="submit"
                    disabled={qSubmitting}
                    className="w-full py-2 rounded-[4px] bg-[var(--c-primary)] text-[#13171b] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <Send className="h-3.5 w-3.5" />
                    <span>{qSubmitting ? 'Sending...' : 'Submit Quote Request'}</span>
                  </button>
                </form>
              )}
            </>
          )}
        </div>

        {/* Sticky Footer: Quantity Stepper + Total ex VAT + CTA Button */}
        {activeMaterial && (
          <div className="p-4 bg-[var(--price-box)] border-t border-white/15 space-y-3 shrink-0">
            <div className="flex items-center justify-between gap-3">
              {/* Stepper */}
              <div className="inline-flex items-center">
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.max(1, q - 1))}
                  className="h-9 w-8 flex items-center justify-center rounded-l-[4px] bg-[var(--c-secondary-dark)] border border-[var(--c-primary)] text-white cursor-pointer"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <div className="h-9 px-2 bg-white text-[#1a1a1a] flex items-center gap-1 text-[13px]">
                  <span className="text-[#888]">×</span>
                  <input
                    type="number"
                    min={1}
                    value={qty}
                    onChange={(e) => setQty(Math.max(1, parseInt(e.target.value, 10) || 1))}
                    className="w-10 text-center font-bold focus:outline-hidden"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setQty((q) => q + 1)}
                  className="h-9 w-8 flex items-center justify-center rounded-r-[4px] bg-[var(--c-secondary-dark)] border border-[var(--c-primary)] text-white cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>

              {/* Price readout */}
              <div className="text-right">
                {pricingLoading ? (
                  <div className="text-xs text-[#cccccc]">Working out your price...</div>
                ) : totalPrice !== null ? (
                  <>
                    <div className="text-[11px] text-[#cccccc]">
                      Total · ex VAT
                    </div>
                    <div className="text-xl font-bold text-white leading-tight">
                      £{totalPrice.toFixed(2)}
                    </div>
                    {unitPrice !== null && (
                      <div className="text-[11px] text-[#cccccc]">
                        £{unitPrice.toFixed(2)} each
                        {priceStatus === 'ask' ? ' (+ finish to confirm)' : ''}
                      </div>
                    )}
                  </>
                ) : (
                  <div className="text-xs font-semibold text-amber-300">Enter valid size</div>
                )}
              </div>
            </div>

            <button
              type="button"
              disabled={pricingLoading || Boolean(limitError) || totalPrice === null}
              onClick={() => setQuoteOpen((o) => !o)}
              className="w-full h-[46px] rounded-[4px] bg-[var(--buy-btn)] hover:bg-[var(--c-primary)] disabled:opacity-40 text-white text-[15px] font-bold cursor-pointer transition-colors"
            >
              {pricingLoading
                ? 'Working out your price...'
                : basketEnabled
                ? 'Add to basket'
                : 'Request Quote'}
            </button>
          </div>
        )}
      </aside>
    </div>
  );
}
