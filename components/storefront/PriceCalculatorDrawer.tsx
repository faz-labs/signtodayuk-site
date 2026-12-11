'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  MaterialFinishOption,
  MaterialFinishSection,
  PriceBreakdownLine,
} from '@/lib/types';
import { calculateEyeletCount, convertToMm } from '@/lib/pricing';
import { DimensionUnit } from '@/lib/pricingEngine';
import { normalizeSiteUrl, sanitizeWhatsappUrl } from '@/lib/siteSettings';
import { buildWhatsAppOrderUrl } from '@/lib/whatsappOrder';
import { useStorefront } from './StorefrontContext';
import { WhatsAppIcon } from './WhatsAppIcon';
import {
  ArrowLeftRight,
  Check,
  ChevronDown,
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
type EdgeSide = 'top' | 'right' | 'bottom' | 'left';

function formatOptionPrice(opt: MaterialFinishOption): string {
  if (opt.charge === 'ask') return 'Ask';
  if (opt.charge === 'per_item' && opt.value && opt.value > 0) {
    return `+£${opt.value.toFixed(2)}`;
  }
  if (opt.charge === 'per_sqm' && opt.value && opt.value > 0) {
    return `+£${opt.value.toFixed(2)}/m²`;
  }
  if (opt.charge === 'per_metre_edge' && opt.value && opt.value > 0) {
    return `+£${opt.value.toFixed(2)}/m`;
  }
  return '--';
}

function isWholePrintOrLaminationSection(sec: MaterialFinishSection): boolean {
  if (sec.type === 'select') return true;
  const t = (sec.title || '').toLowerCase();
  return t.includes('lamination') || t.includes('whole print');
}

/**
 * Generates perimeter dot coordinates for the live SVG diagram matching `eyeletCount`.
 */
function buildEyeletDots(
  x: number,
  y: number,
  w: number,
  h: number,
  count: number
): Array<[number, number]> {
  if (count <= 0) return [];
  const inset = 5;
  const x0 = x + inset;
  const x1 = x + w - inset;
  const y0 = y + inset;
  const y1 = y + h - inset;

  const corners: Array<[number, number]> = [
    [x0, y0],
    [x1, y0],
    [x1, y1],
    [x0, y1],
  ];
  if (count <= 4) return corners.slice(0, count);

  const extra = count - 4;
  // Distribute remaining eyelets proportionally along top/bottom vs left/right
  const totalLen = Math.max(1, w + h);
  const horizPairs = Math.max(1, Math.round((extra / 2) * (w / totalLen)));
  const vertPairs = Math.max(0, Math.floor((extra - horizPairs * 2) / 2));

  const dots: Array<[number, number]> = [...corners];
  for (let i = 1; i <= horizPairs; i++) {
    const t = i / (horizPairs + 1);
    const px = x0 + (x1 - x0) * t;
    dots.push([px, y0], [px, y1]);
  }
  for (let j = 1; j <= vertPairs; j++) {
    const t = j / (vertPairs + 1);
    const py = y0 + (y1 - y0) * t;
    dots.push([x0, py], [x1, py]);
  }
  return dots;
}

export function PriceCalculatorDrawer() {
  const { settings, calculatorOpen, calculatorMaterialSlug, closeCalculator } = useStorefront();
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
  const [openExtraPanelId, setOpenExtraPanelId] = useState<string | null>(null);
  const [openSidePanel, setOpenSidePanel] = useState<EdgeSide | null>(null);

  const [differentEdges, setDifferentEdges] = useState(false);
  const [perEdgeFinishes, setPerEdgeFinishes] = useState<Record<EdgeSide, string>>({
    top: '',
    right: '',
    bottom: '',
    left: '',
  });

  // Server-calculated pricing state (breakdown collapsed by default per B7)
  const [pricingLoading, setPricingLoading] = useState(false);
  const [priceStatus, setPriceStatus] = useState<'ok' | 'no_price' | 'ask'>('ok');
  const [unitPrice, setUnitPrice] = useState<number | null>(null);
  const [totalPrice, setTotalPrice] = useState<number | null>(null);
  const [breakdown, setBreakdown] = useState<PriceBreakdownLine[]>([]);
  const [breakdownOpen, setBreakdownOpen] = useState(false);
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
      right: defaultPerEdgeOpt,
      bottom: defaultPerEdgeOpt,
      left: defaultPerEdgeOpt,
    });
    setEdgesPanelOpen(false);
    setOpenExtraPanelId(null);
    setOpenSidePanel(null);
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

  const edgeSections = useMemo(
    () =>
      (activeMaterial?.finishSections || []).filter(
        (s) => !isWholePrintOrLaminationSection(s)
      ),
    [activeMaterial]
  );
  const wholePrintSections = useMemo(
    () =>
      (activeMaterial?.finishSections || []).filter((s) =>
        isWholePrintOrLaminationSection(s)
      ),
    [activeMaterial]
  );
  const perEdgeSection = useMemo(
    () => edgeSections.find((s) => s.perEdge) || edgeSections.find((s) => s.type === 'single') || edgeSections[0] || null,
    [edgeSections]
  );

  // Determine visual preview flags (per-edge hems/pockets + eyelets)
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

  const materialSupportsEyelets = useMemo(
    () =>
      (activeMaterial?.finishSections || []).some((sec) =>
        sec.options.some((o) => o.title.toLowerCase().includes('eyelet'))
      ),
    [activeMaterial]
  );

  const hasEyelets = selectedOptionTitlesLower.some((t) => t.includes('eyelet'));
  const hasHems = selectedOptionTitlesLower.some((t) => t.includes('hem'));
  const hasPockets = selectedOptionTitlesLower.some((t) => t.includes('pocket'));

  const getSideFinishTitle = (side: EdgeSide): string => {
    if (!perEdgeSection) return 'None';
    const opt = perEdgeSection.options.find((o) => o.id === perEdgeFinishes[side]);
    return opt?.title || 'None';
  };

  const sideHasHem = (side: EdgeSide): boolean => {
    if (!differentEdges) return hasHems;
    return getSideFinishTitle(side).toLowerCase().includes('hem');
  };

  const sideHasPocket = (side: EdgeSide): boolean => {
    if (!differentEdges) return hasPockets && (side === 'top' || side === 'bottom');
    return getSideFinishTitle(side).toLowerCase().includes('pocket');
  };

  // Recompute price on the server via POST /api/price (unchanged pricing logic)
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
          setLimitError(
            data.exceedsLimit ? data.limitMessage || 'Size exceeds material limit.' : ''
          );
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

  // Build VB summary text for Edges control: e.g. "Hems, Eyelets (Standard spacing)"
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
          .filter((v) => v !== undefined && String(v).trim() !== '')
          .join(', ');
        parts.push(sfSummary ? `${opt.title} (${sfSummary})` : opt.title);
      });
    });
    return parts.length > 0 ? parts.join(', ') : 'None selected';
  }, [edgeSections, finishesState, subFieldValues]);

  const getSectionSummary = (sec: MaterialFinishSection): string => {
    const sel = finishesState[sec.id];
    const ids = Array.isArray(sel) ? sel : sel ? [sel] : [];
    const labels = ids
      .map((id) => sec.options.find((o) => o.id === id)?.title)
      .filter(Boolean) as string[];
    return labels.length > 0 ? labels.join(', ') : 'None';
  };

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
              ? `Top: ${getSideFinishTitle('top')}, Right: ${getSideFinishTitle('right')}, Bottom: ${getSideFinishTitle('bottom')}, Left: ${getSideFinishTitle('left')}`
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

  // Build calculator WhatsApp order URL on every render (W3 + W5)
  const whatsappConfigured = Boolean(sanitizeWhatsappUrl(settings.whatsapp));
  const calcActionsDisabled = pricingLoading || Boolean(limitError) || totalPrice === null;

  const calcWhatsAppUrl = (() => {
    if (!whatsappConfigured || !activeMaterial || calcActionsDisabled) return '';
    const siteOrigin =
      (typeof window !== 'undefined' && window.location?.origin) ||
      normalizeSiteUrl(process.env.NEXT_PUBLIC_SITE_URL) ||
      '';
    const materialSlug = activeMaterial.slug || activeMaterial.id;
    const materialProductUrl =
      siteOrigin && materialSlug
        ? `${siteOrigin.replace(/\/+$/, '')}/product/${encodeURIComponent(materialSlug)}`
        : '';

    const calcSpecs: Record<string, string> = {
      Material: activeMaterial.title,
      Dimensions: `${widthStr}${unit} × ${heightStr}${unit} (${areaSqm.toFixed(2)}m²)`,
    };

    if (edgeSections.length > 0) {
      calcSpecs.Edges = differentEdges
        ? `Top: ${getSideFinishTitle('top')}, Right: ${getSideFinishTitle('right')}, Bottom: ${getSideFinishTitle('bottom')}, Left: ${getSideFinishTitle('left')}`
        : edgesSummary;
    }

    wholePrintSections.forEach((sec) => {
      const summary = getSectionSummary(sec);
      if (summary && summary !== 'None') {
        calcSpecs[sec.title] = summary;
      }
    });

    return buildWhatsAppOrderUrl({
      whatsapp: settings.whatsapp,
      businessName: settings.businessName,
      intro: priceStatus === 'ask' ? 'quote' : 'order',
      productTitle: activeMaterial.title,
      productUrl: materialProductUrl,
      specs: calcSpecs,
      qty,
      priceExVat: totalPrice,
      priceNote: priceStatus === 'ask' ? '+ finish to confirm' : undefined,
    });
  })();

  // Scaled preview geometry
  const ratio = widthMm > 0 && heightMm > 0 ? widthMm / heightMm : 2;
  const boxW = ratio >= 1 ? 180 : Math.max(54, Math.round(110 * ratio));
  const boxH = ratio >= 1 ? Math.max(44, Math.round(180 / ratio)) : 110;
  const boxX = Math.round((240 - boxW) / 2);
  const boxY = Math.round((140 - boxH) / 2);
  const eyeletDots = hasEyelets ? buildEyeletDots(boxX, boxY, boxW, boxH, eyeletCount) : [];

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/55 backdrop-blur-[1px]"
        onClick={closeCalculator}
      />

      {/* Right-Side Dark Drawer (360px default, widens on ↔ toggle, full screen on <900px) */}
      <aside
        className={`relative z-10 h-full bg-[var(--c-secondary)] text-white flex flex-col shadow-2xl border-l border-white/15 transition-all duration-200 ${
          isWide ? 'w-full min-[900px]:w-[540px]' : 'w-full min-[900px]:w-[365px]'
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
              {/* Live Grid-Paper Scale Preview — VB light green area + dashed hems + eyelet dots */}
              <div className="rounded-[4px] border border-white/10 bg-[#181e24] p-2.5 space-y-2">
                <svg
                  viewBox="0 0 240 140"
                  className="w-full h-[140px] rounded-[2px]"
                  style={{
                    backgroundImage:
                      'linear-gradient(rgba(255,255,255,0.06) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.06) 1px, transparent 1px)',
                    backgroundSize: '14px 14px',
                  }}
                >
                  {/* Scaled Material Sheet — light green fill (B7) */}
                  <rect
                    x={boxX}
                    y={boxY}
                    width={boxW}
                    height={boxH}
                    fill="rgba(126, 200, 69, 0.28)"
                    stroke="#7ec845"
                    strokeWidth="1.5"
                  />

                  {/* Pole Pocket shaded bands on active pocket edges */}
                  {sideHasPocket('top') && (
                    <rect
                      x={boxX}
                      y={boxY}
                      width={boxW}
                      height={7}
                      fill="rgba(255,255,255,0.22)"
                    />
                  )}
                  {sideHasPocket('bottom') && (
                    <rect
                      x={boxX}
                      y={boxY + boxH - 7}
                      width={boxW}
                      height={7}
                      fill="rgba(255,255,255,0.22)"
                    />
                  )}
                  {sideHasPocket('left') && (
                    <rect
                      x={boxX}
                      y={boxY}
                      width={7}
                      height={boxH}
                      fill="rgba(255,255,255,0.22)"
                    />
                  )}
                  {sideHasPocket('right') && (
                    <rect
                      x={boxX + boxW - 7}
                      y={boxY}
                      width={7}
                      height={boxH}
                      fill="rgba(255,255,255,0.22)"
                    />
                  )}

                  {/* Dashed Hem lines per edge */}
                  {sideHasHem('top') && (
                    <line
                      x1={boxX + 4}
                      y1={boxY + 5}
                      x2={boxX + boxW - 4}
                      y2={boxY + 5}
                      stroke="rgba(255,255,255,0.75)"
                      strokeDasharray="3 2.5"
                      strokeWidth="1"
                    />
                  )}
                  {sideHasHem('bottom') && (
                    <line
                      x1={boxX + 4}
                      y1={boxY + boxH - 5}
                      x2={boxX + boxW - 4}
                      y2={boxY + boxH - 5}
                      stroke="rgba(255,255,255,0.75)"
                      strokeDasharray="3 2.5"
                      strokeWidth="1"
                    />
                  )}
                  {sideHasHem('left') && (
                    <line
                      x1={boxX + 5}
                      y1={boxY + 4}
                      x2={boxX + 5}
                      y2={boxY + boxH - 4}
                      stroke="rgba(255,255,255,0.75)"
                      strokeDasharray="3 2.5"
                      strokeWidth="1"
                    />
                  )}
                  {sideHasHem('right') && (
                    <line
                      x1={boxX + boxW - 5}
                      y1={boxY + 4}
                      x2={boxX + boxW - 5}
                      y2={boxY + boxH - 4}
                      stroke="rgba(255,255,255,0.75)"
                      strokeDasharray="3 2.5"
                      strokeWidth="1"
                    />
                  )}

                  {/* Eyelet position dots matching eyeletCount */}
                  {eyeletDots.map(([cx, cy], idx) => (
                    <circle
                      key={idx}
                      cx={cx}
                      cy={cy}
                      r="2.4"
                      fill="#ffffff"
                      stroke="#13171b"
                      strokeWidth="0.9"
                    />
                  ))}

                  {/* Dimension labels */}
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
                  {(hasEyelets || materialSupportsEyelets) && (
                    <span>
                      Eyelets{' '}
                      <strong className="text-white">
                        {hasEyelets ? eyeletCount : 0}
                      </strong>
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

              {/* Searchable Grouped Material Combobox (B7) */}
              <div className="space-y-1.5 relative">
                <label className="block text-[11px] font-semibold text-[#d1d1d1]">
                  Material
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setMatDropdownOpen((o) => !o);
                    setEdgesPanelOpen(false);
                    setOpenExtraPanelId(null);
                  }}
                  className="w-full px-3 py-2.5 rounded-[4px] bg-[var(--c-secondary-dark)] border border-white/15 hover:border-[var(--c-primary)] flex items-center justify-between gap-2 cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2 min-w-0">
                    <span className="px-2.5 py-0.5 rounded-full bg-[var(--success)] text-white text-[11px] font-bold truncate">
                      {activeMaterial.title}
                    </span>
                  </span>
                  <span className="flex items-center gap-1.5 text-xs text-[#b8bdc4] shrink-0">
                    <span>£{activeMaterial.pricePerSqm.toFixed(2)} per m²</span>
                    <ChevronDown className="h-3.5 w-3.5 text-[#9aa0a6]" />
                  </span>
                </button>

                {matDropdownOpen && (
                  <div className="rounded-[4px] bg-[var(--c-secondary-dark)] border border-white/20 shadow-2xl p-2 space-y-2 max-h-64 overflow-y-auto">
                    <div className="flex items-center gap-1.5 px-2 h-8 rounded-[4px] bg-[var(--c-secondary)] border border-white/15">
                      <Search className="h-3.5 w-3.5 text-[#9aa0a6]" />
                      <input
                        type="text"
                        autoFocus
                        value={matSearch}
                        onChange={(e) => setMatSearch(e.target.value)}
                        placeholder="Search materials..."
                        className="flex-1 bg-transparent text-xs text-white focus:outline-hidden"
                      />
                    </div>
                    {filteredGroups.map((grp) => (
                      <div key={grp.group} className="space-y-0.5">
                        <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-[#9aa0a6]">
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
                              <span
                                className={`shrink-0 ml-2 ${
                                  isSelected ? 'text-[#13171b]/80' : 'text-[#9aa0a6]'
                                }`}
                              >
                                £{mat.pricePerSqm.toFixed(2)}/m²
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Edges Control (single unified panel for Edge Finish radios + Extras checkboxes + sub-fields) */}
              {edgeSections.length > 0 && (
                <div className="space-y-2">
                  <label className="block text-[11px] font-semibold text-[#d1d1d1]">
                    Edges
                  </label>

                  {!differentEdges ? (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setEdgesPanelOpen((o) => !o);
                          setMatDropdownOpen(false);
                          setOpenExtraPanelId(null);
                        }}
                        className="w-full px-3 py-2.5 rounded-[4px] bg-[var(--c-secondary-dark)] border border-white/15 hover:border-[var(--c-primary)] flex items-center justify-between gap-2 text-left cursor-pointer"
                      >
                        <span className="text-xs text-white truncate">{edgesSummary}</span>
                        <ChevronDown
                          className={`h-4 w-4 text-[#9aa0a6] shrink-0 transition-transform ${
                            edgesPanelOpen ? 'rotate-180' : ''
                          }`}
                        />
                      </button>

                      {edgesPanelOpen && (
                        <div className="p-3 rounded-[4px] bg-[var(--c-secondary-dark)] border border-white/20 shadow-xl space-y-3.5">
                          {edgeSections.map((sec) => {
                            const sel = finishesState[sec.id];
                            const selList = Array.isArray(sel) ? sel : sel ? [sel] : [];
                            const isMulti = sec.type === 'multi';
                            return (
                              <div key={sec.id} className="space-y-1.5">
                                <div className="text-[10px] font-bold uppercase tracking-wider text-[#9aa0a6]">
                                  {sec.title}
                                </div>
                                <div className="space-y-1">
                                  {sec.options.map((opt) => {
                                    const checked = selList.includes(opt.id);
                                    const toggleOption = () => {
                                      if (isMulti) {
                                        const next = checked
                                          ? selList.filter((id) => id !== opt.id)
                                          : [...selList, opt.id];
                                        setFinishesState((prev) => ({ ...prev, [sec.id]: next }));
                                      } else {
                                        const next = checked && !sec.required ? '' : opt.id;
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
                                              ? 'bg-white/10 text-white font-semibold'
                                              : 'bg-transparent text-[#d1d1d1] hover:bg-white/5'
                                          }`}
                                        >
                                          <span className="flex items-center gap-2 min-w-0">
                                            {isMulti ? (
                                              <span
                                                className={`h-3.5 w-3.5 rounded-[2px] border flex items-center justify-center shrink-0 ${
                                                  checked
                                                    ? 'border-[var(--c-primary)] bg-[var(--c-primary)] text-[#13171b]'
                                                    : 'border-white/40'
                                                }`}
                                              >
                                                {checked && <Check className="h-2.5 w-2.5 stroke-[3]" />}
                                              </span>
                                            ) : (
                                              <span
                                                className={`h-3.5 w-3.5 rounded-full border flex items-center justify-center shrink-0 ${
                                                  checked
                                                    ? 'border-[var(--c-primary)]'
                                                    : 'border-white/40'
                                                }`}
                                              >
                                                {checked && (
                                                  <span className="h-2 w-2 rounded-full bg-[var(--c-primary)]" />
                                                )}
                                              </span>
                                            )}
                                            <span className="truncate">{opt.title}</span>
                                          </span>
                                          <span className="text-[11px] shrink-0 text-[#9aa0a6]">
                                            {formatOptionPrice(opt)}
                                          </span>
                                        </button>

                                        {/* Inline sub-fields right under checked option */}
                                        {checked && (opt.subFields || []).length > 0 && (
                                          <div className="ml-5 pl-3 pr-1 py-1.5 space-y-2 border-l-2 border-[var(--c-primary)]/50">
                                            {opt.subFields!.map((sf) => {
                                              const sfKey = `${opt.id}:${sf.id}`;
                                              const val = subFieldValues[sfKey] ?? sf.default ?? '';
                                              return (
                                                <div key={sf.id}>
                                                  <label className="block text-[10px] font-semibold text-[#b8bdc4] mb-0.5">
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

                          <div className="flex justify-end pt-1 border-t border-white/10">
                            <button
                              type="button"
                              onClick={() => setEdgesPanelOpen(false)}
                              className="px-4 py-1.5 rounded-[4px] bg-[var(--c-primary)] hover:bg-[var(--c-primary-dark)] text-[#13171b] text-xs font-bold cursor-pointer"
                            >
                              Done
                            </button>
                          </div>
                        </div>
                      )}
                    </>
                  ) : (
                    /* Per-Edge Mode: Top, Right, Bottom, Left — each with its own VB panel */
                    perEdgeSection && (
                      <div className="space-y-2">
                        {(['top', 'right', 'bottom', 'left'] as const).map((side) => {
                          const isOpen = openSidePanel === side;
                          const selectedId = perEdgeFinishes[side];
                          return (
                            <div key={side} className="space-y-1">
                              <div className="flex items-center gap-2">
                                <span className="text-[11px] font-semibold capitalize text-[#cccccc] w-14 shrink-0">
                                  {side}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => setOpenSidePanel(isOpen ? null : side)}
                                  className="flex-1 px-2.5 py-2 rounded-[4px] bg-[var(--c-secondary-dark)] border border-white/15 hover:border-[var(--c-primary)] flex items-center justify-between gap-2 text-left cursor-pointer"
                                >
                                  <span className="text-xs text-white truncate">
                                    {getSideFinishTitle(side)}
                                  </span>
                                  <ChevronDown
                                    className={`h-3.5 w-3.5 text-[#9aa0a6] shrink-0 transition-transform ${
                                      isOpen ? 'rotate-180' : ''
                                    }`}
                                  />
                                </button>
                              </div>

                              {isOpen && (
                                <div className="ml-16 p-2.5 rounded-[4px] bg-[var(--c-secondary-dark)] border border-white/20 space-y-1.5">
                                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#9aa0a6]">
                                    {side} edge finish
                                  </div>
                                  {perEdgeSection.options.map((opt) => {
                                    const checked = selectedId === opt.id;
                                    return (
                                      <button
                                        key={opt.id}
                                        type="button"
                                        onClick={() =>
                                          setPerEdgeFinishes((prev) => ({
                                            ...prev,
                                            [side]: opt.id,
                                          }))
                                        }
                                        className={`w-full px-2 py-1.5 rounded-[4px] flex items-center justify-between gap-2 text-xs cursor-pointer ${
                                          checked
                                            ? 'bg-white/10 text-white font-semibold'
                                            : 'text-[#d1d1d1] hover:bg-white/5'
                                        }`}
                                      >
                                        <span className="flex items-center gap-2 min-w-0">
                                          <span
                                            className={`h-3.5 w-3.5 rounded-full border flex items-center justify-center shrink-0 ${
                                              checked
                                                ? 'border-[var(--c-primary)]'
                                                : 'border-white/40'
                                            }`}
                                          >
                                            {checked && (
                                              <span className="h-2 w-2 rounded-full bg-[var(--c-primary)]" />
                                            )}
                                          </span>
                                          <span className="truncate">{opt.title}</span>
                                        </span>
                                        <span className="text-[11px] text-[#9aa0a6] shrink-0">
                                          {formatOptionPrice(opt)}
                                        </span>
                                      </button>
                                    );
                                  })}
                                  <div className="flex justify-end pt-1 border-t border-white/10">
                                    <button
                                      type="button"
                                      onClick={() => setOpenSidePanel(null)}
                                      className="px-3 py-1 rounded-[4px] bg-[var(--c-primary)] text-[#13171b] text-[11px] font-bold cursor-pointer"
                                    >
                                      Done
                                    </button>
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )
                  )}

                  {/* "Different edge finishes" checkbox positioned UNDER Edges (B7) */}
                  {activeMaterial.allowPerEdgeFinish && perEdgeSection && (
                    <label className="inline-flex items-center gap-2 text-xs text-[#cccccc] hover:text-white cursor-pointer pt-0.5">
                      <input
                        type="checkbox"
                        checked={differentEdges}
                        onChange={(e) => {
                          setDifferentEdges(e.target.checked);
                          setEdgesPanelOpen(false);
                          setOpenSidePanel(null);
                        }}
                        className="accent-[#FF8A14]"
                      />
                      <span>Different edge finishes</span>
                    </label>
                  )}
                </div>
              )}

              {/* Lamination / Whole Print Sections — VB Panel Style (no native select) */}
              {wholePrintSections.map((sec) => {
                const isOpen = openExtraPanelId === sec.id;
                const sel = finishesState[sec.id];
                const selList = Array.isArray(sel) ? sel : sel ? [sel] : [];
                const isMulti = sec.type === 'multi';
                return (
                  <div key={sec.id} className="space-y-1.5">
                    <label className="block text-[11px] font-semibold text-[#d1d1d1]">
                      {sec.title}
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setOpenExtraPanelId(isOpen ? null : sec.id);
                        setEdgesPanelOpen(false);
                        setMatDropdownOpen(false);
                      }}
                      className="w-full px-3 py-2.5 rounded-[4px] bg-[var(--c-secondary-dark)] border border-white/15 hover:border-[var(--c-primary)] flex items-center justify-between gap-2 text-left cursor-pointer"
                    >
                      <span className="text-xs text-white truncate">
                        {getSectionSummary(sec)}
                      </span>
                      <ChevronDown
                        className={`h-4 w-4 text-[#9aa0a6] shrink-0 transition-transform ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>

                    {isOpen && (
                      <div className="p-3 rounded-[4px] bg-[var(--c-secondary-dark)] border border-white/20 shadow-xl space-y-2">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-[#9aa0a6]">
                          {sec.title}
                        </div>
                        <div className="space-y-1">
                          {!sec.required && !isMulti && (
                            <button
                              type="button"
                              onClick={() =>
                                setFinishesState((prev) => ({ ...prev, [sec.id]: '' }))
                              }
                              className={`w-full px-2.5 py-2 rounded-[4px] flex items-center justify-between gap-2 text-xs cursor-pointer ${
                                selList.length === 0
                                  ? 'bg-white/10 text-white font-semibold'
                                  : 'text-[#d1d1d1] hover:bg-white/5'
                              }`}
                            >
                              <span className="flex items-center gap-2">
                                <span
                                  className={`h-3.5 w-3.5 rounded-full border flex items-center justify-center shrink-0 ${
                                    selList.length === 0
                                      ? 'border-[var(--c-primary)]'
                                      : 'border-white/40'
                                  }`}
                                >
                                  {selList.length === 0 && (
                                    <span className="h-2 w-2 rounded-full bg-[var(--c-primary)]" />
                                  )}
                                </span>
                                <span>None</span>
                              </span>
                              <span className="text-[11px] text-[#9aa0a6]">--</span>
                            </button>
                          )}

                          {sec.options.map((opt) => {
                            const checked = selList.includes(opt.id);
                            return (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() => {
                                  if (isMulti) {
                                    const next = checked
                                      ? selList.filter((id) => id !== opt.id)
                                      : [...selList, opt.id];
                                    setFinishesState((prev) => ({ ...prev, [sec.id]: next }));
                                  } else {
                                    setFinishesState((prev) => ({ ...prev, [sec.id]: opt.id }));
                                  }
                                }}
                                className={`w-full px-2.5 py-2 rounded-[4px] flex items-center justify-between gap-2 text-xs cursor-pointer ${
                                  checked
                                    ? 'bg-white/10 text-white font-semibold'
                                    : 'text-[#d1d1d1] hover:bg-white/5'
                                }`}
                              >
                                <span className="flex items-center gap-2 min-w-0">
                                  {isMulti ? (
                                    <span
                                      className={`h-3.5 w-3.5 rounded-[2px] border flex items-center justify-center shrink-0 ${
                                        checked
                                          ? 'border-[var(--c-primary)] bg-[var(--c-primary)] text-[#13171b]'
                                          : 'border-white/40'
                                      }`}
                                    >
                                      {checked && <Check className="h-2.5 w-2.5 stroke-[3]" />}
                                    </span>
                                  ) : (
                                    <span
                                      className={`h-3.5 w-3.5 rounded-full border flex items-center justify-center shrink-0 ${
                                        checked
                                          ? 'border-[var(--c-primary)]'
                                          : 'border-white/40'
                                      }`}
                                    >
                                      {checked && (
                                        <span className="h-2 w-2 rounded-full bg-[var(--c-primary)]" />
                                      )}
                                    </span>
                                  )}
                                  <span className="truncate">{opt.title}</span>
                                </span>
                                <span className="text-[11px] text-[#9aa0a6] shrink-0">
                                  {formatOptionPrice(opt)}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                        <div className="flex justify-end pt-1 border-t border-white/10">
                          <button
                            type="button"
                            onClick={() => setOpenExtraPanelId(null)}
                            className="px-4 py-1.5 rounded-[4px] bg-[var(--c-primary)] hover:bg-[var(--c-primary-dark)] text-[#13171b] text-xs font-bold cursor-pointer"
                          >
                            Done
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}

              {/* Collapsible Price Breakdown (collapsed by default per B7: "▸ Price breakdown") */}
              {breakdown.length > 0 && (
                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => setBreakdownOpen((o) => !o)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#cccccc] hover:text-white cursor-pointer"
                  >
                    <span>{breakdownOpen ? '▾' : '▸'} Price breakdown</span>
                  </button>
                  {breakdownOpen && (
                    <div className="mt-2 p-3 rounded-[4px] bg-[var(--c-secondary-dark)] border border-white/10 space-y-1.5 text-xs">
                      {breakdown.map((line, idx) => (
                        <div
                          key={idx}
                          className="flex items-center justify-between gap-2 text-[#cccccc]"
                        >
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
              disabled={calcActionsDisabled}
              onClick={() => setQuoteOpen((o) => !o)}
              className="w-full h-[46px] rounded-[4px] bg-[var(--buy-btn)] hover:bg-[var(--c-primary)] disabled:opacity-40 text-white text-[15px] font-bold cursor-pointer transition-colors"
            >
              {pricingLoading
                ? 'Working out your price...'
                : basketEnabled
                ? 'Add to basket'
                : 'Request Quote'}
            </button>

            {whatsappConfigured &&
              (calcActionsDisabled || !calcWhatsAppUrl ? (
                <span
                  aria-disabled="true"
                  className="w-full h-[44px] rounded-[4px] bg-[#25D366]/40 text-white/70 text-[14px] font-bold inline-flex items-center justify-center gap-2 select-none cursor-not-allowed pointer-events-none"
                >
                  <WhatsAppIcon className="h-4 w-4 shrink-0" />
                  <span>Order on WhatsApp</span>
                </span>
              ) : (
                <a
                  href={calcWhatsAppUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-loc="calculator_whatsapp"
                  className="w-full h-[44px] rounded-[4px] bg-[#25D366] hover:bg-[#1fb857] text-white text-[14px] font-bold inline-flex items-center justify-center gap-2 transition-colors"
                >
                  <WhatsAppIcon className="h-4 w-4 shrink-0" />
                  <span>Order on WhatsApp</span>
                </a>
              ))}
          </div>
        )}
      </aside>
    </div>
  );
}
