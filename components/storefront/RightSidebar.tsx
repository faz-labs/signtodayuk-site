'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Product, SiteSettings } from '@/lib/types';
import {
  calculatePerSqmPrice,
  convertToMm,
  DimensionUnit,
  STANDARD_PAPER_SIZES_MM,
} from '@/lib/pricingEngine';
import { getNextDispatchInfo, isStoreOpenLondon } from '@/lib/turnaround';
import { isPlaceholderValue, sanitizePhoneForHref } from '@/lib/siteSettings';
import { useCallMe } from './CallMeContext';
import { useStorefront } from './StorefrontContext';
import {
  Phone,
  FileText,
  Calculator,
  Truck,
  Zap,
  Clock,
  UploadCloud,
  ShoppingBasket,
} from 'lucide-react';

interface RightSidebarProps {
  products: Product[];
  settings: SiteSettings;
}

export function RightSidebar({ products, settings }: RightSidebarProps) {
  const { openCallMe } = useCallMe();
  const { selectedMaterialSlug } = useStorefront();

  const basketEnabled = process.env.NEXT_PUBLIC_ENABLE_BASKET === 'true';

  // Strictly CMS-managed per-sqm materials / products
  const calculatorMaterials = useMemo(() => {
    return (products || [])
      .filter((p) => p.pricingMode === 'per_sqm' || p.kind === 'material')
      .map((p) => ({
        slug: p.slug || p.id || p.title,
        title: p.title,
        pricePerSqm:
          typeof p.pricePerSqm === 'number' && p.pricePerSqm > 0
            ? p.pricePerSqm
            : p.price || 0,
        minCharge: typeof p.minChargeGbp === 'number' ? p.minChargeGbp : 0,
        finishes:
          Array.isArray(p.finishes) && p.finishes.length > 0
            ? p.finishes
            : [{ name: 'Standard', surchargeGbp: 0 }],
      }));
  }, [products]);

  const [unit, setUnit] = useState<DimensionUnit>('m');
  const [widthInput, setWidthInput] = useState<string>('2');
  const [heightInput, setHeightInput] = useState<string>('1');
  const [paperSize, setPaperSize] = useState<string>('A1');
  const [qtyInput, setQtyInput] = useState<string>('1');
  const [materialSlug, setMaterialSlug] = useState<string>(calculatorMaterials[0]?.slug || '');
  const [finishName, setFinishName] = useState<string>(
    calculatorMaterials[0]?.finishes?.[0]?.name || 'Standard'
  );
  const [calculatedResult, setCalculatedResult] = useState<ReturnType<
    typeof calculatePerSqmPrice
  > | null>(null);

  useEffect(() => {
    if (!materialSlug && calculatorMaterials.length > 0) {
      setMaterialSlug(calculatorMaterials[0].slug);
      setFinishName(calculatorMaterials[0].finishes[0]?.name || 'Standard');
    }
  }, [calculatorMaterials, materialSlug]);

  useEffect(() => {
    if (!selectedMaterialSlug) return;
    const match = calculatorMaterials.find(
      (m) => m.slug.toLowerCase() === selectedMaterialSlug.toLowerCase()
    );
    if (match) {
      setMaterialSlug(match.slug);
      setFinishName(match.finishes[0]?.name || 'Standard');
      setCalculatedResult(null);
    }
  }, [selectedMaterialSlug, calculatorMaterials]);

  const activeMaterial = useMemo(
    () =>
      calculatorMaterials.find((m) => m.slug === materialSlug) ||
      calculatorMaterials[0] ||
      null,
    [calculatorMaterials, materialSlug]
  );

  const activeFinish = useMemo(
    () =>
      activeMaterial?.finishes.find((f) => f.name === finishName) ||
      activeMaterial?.finishes[0] ||
      null,
    [activeMaterial, finishName]
  );

  const handleMaterialChange = (newSlug: string) => {
    setMaterialSlug(newSlug);
    const nextMat = calculatorMaterials.find((m) => m.slug === newSlug);
    setFinishName(nextMat?.finishes?.[0]?.name || 'Standard');
    setCalculatedResult(null);
  };

  const getDimensionsMm = () => {
    if (unit === 'paper') {
      const p = STANDARD_PAPER_SIZES_MM[paperSize] || STANDARD_PAPER_SIZES_MM.A1;
      return { widthMm: p.widthMm, heightMm: p.heightMm };
    }
    return {
      widthMm: convertToMm(parseFloat(widthInput) || 0, unit),
      heightMm: convertToMm(parseFloat(heightInput) || 0, unit),
    };
  };

  const handleCalculate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeMaterial) return;
    const { widthMm, heightMm } = getDimensionsMm();
    const qty = Math.max(1, parseInt(qtyInput, 10) || 1);
    const result = calculatePerSqmPrice({
      widthMm,
      heightMm,
      qty,
      pricePerSqm: activeMaterial.pricePerSqm,
      finish: activeFinish,
      minCharge: activeMaterial.minCharge,
    });
    setCalculatedResult(result);
  };

  const hasCutoff = Boolean(settings.dispatchCutoff && settings.dispatchCutoff.trim());
  const dispatchInfo = useMemo(
    () =>
      hasCutoff
        ? getNextDispatchInfo({
            dispatchCutoff: settings.dispatchCutoff,
            bankHolidays: settings.bankHolidays,
          })
        : null,
    [hasCutoff, settings.dispatchCutoff, settings.bankHolidays]
  );

  const hasHours = Array.isArray(settings.openingHours) && settings.openingHours.length > 0;
  const openStatus = useMemo(
    () =>
      hasHours
        ? isStoreOpenLondon(settings.openingHours, new Date(), settings.bankHolidays)
        : null,
    [hasHours, settings.openingHours, settings.bankHolidays]
  );

  const phoneDisplay = !isPlaceholderValue(settings.phone) ? settings.phone : '';
  const phoneHref = sanitizePhoneForHref(settings.phone);

  const quoteQuery = useMemo(() => {
    const { widthMm, heightMm } = getDimensionsMm();
    const params = new URLSearchParams({
      product: activeMaterial?.title || '',
      widthMm: String(Math.round(widthMm)),
      heightMm: String(Math.round(heightMm)),
      qty: String(Math.max(1, parseInt(qtyInput, 10) || 1)),
      finish: activeFinish?.name || 'Standard',
    });
    if (calculatedResult) {
      params.set('estGbp', calculatedResult.totalGbp.toFixed(2));
    }
    return `/quote?${params.toString()}`;
  }, [activeMaterial, activeFinish, qtyInput, calculatedResult, unit, widthInput, heightInput, paperSize]);

  const socialItems = [
    { key: 'blog', label: 'Blog', url: settings.socialLinks?.blog, abbr: 'B' },
    { key: 'linkedin', label: 'LinkedIn', url: settings.socialLinks?.linkedin, abbr: 'in' },
    { key: 'facebook', label: 'Facebook', url: settings.socialLinks?.facebook, abbr: 'f' },
    { key: 'instagram', label: 'Instagram', url: settings.socialLinks?.instagram, abbr: 'ig' },
    { key: 'x', label: 'X', url: settings.socialLinks?.x, abbr: 'X' },
  ].filter((s) => s.url && !isPlaceholderValue(s.url));

  return (
    <aside className="w-full lg:w-[22%] shrink-0 space-y-3 text-xs">
      {/* 1. Orange Contact / Quote Box */}
      <div className="bg-[var(--accent)] text-white p-3.5 rounded-xs shadow-sm space-y-2.5">
        <div className="text-sm font-bold uppercase tracking-wide border-b border-white/25 pb-1.5">
          Quote &amp; Support
        </div>
        {phoneDisplay && (
          <a
            href={`tel:${phoneHref}`}
            data-loc="sidebar"
            className="flex items-center gap-2 text-base font-black text-white hover:underline"
          >
            <Phone className="h-4 w-4 shrink-0" />
            <span>{phoneDisplay}</span>
          </a>
        )}
        <div className="grid grid-cols-1 gap-2 pt-0.5">
          <button
            type="button"
            onClick={() => openCallMe('Callback Request')}
            className="w-full py-2 px-3 bg-[var(--bg-panel)] hover:bg-black text-white font-bold text-xs rounded-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
          >
            <Phone className="h-3.5 w-3.5" />
            <span>Call Me Back</span>
          </button>
          <Link
            href="/quote"
            className="w-full py-2 px-3 bg-white hover:bg-slate-100 text-[#2c2d30] font-bold text-xs rounded-xs flex items-center justify-center gap-1.5 transition-colors"
          >
            <FileText className="h-3.5 w-3.5" />
            <span>Get a Quote</span>
          </Link>
        </div>
      </div>

      {/* 2. Basket (hidden in v1 unless NEXT_PUBLIC_ENABLE_BASKET=true) */}
      {basketEnabled && (
        <div className="bg-[var(--bg-card)] p-3.5 rounded-xs border border-black/20 text-white">
          <div className="flex items-center justify-between font-bold text-sm mb-1">
            <span className="flex items-center gap-1.5">
              <ShoppingBasket className="h-4 w-4 text-[var(--accent)]" />
              Your Basket
            </span>
            <span className="text-[var(--accent)]">£0.00</span>
          </div>
          <p className="text-[11px] text-[var(--text-subtle)]">0 items in basket</p>
        </div>
      )}

      {/* 3. Price Calculator (strictly driven by CMS per-sqm materials) */}
      <div className="bg-[var(--bg-card)] p-3.5 rounded-xs border border-black/20 text-white space-y-2.5">
        <div className="flex items-center gap-1.5 font-bold text-sm border-b border-white/15 pb-1.5">
          <Calculator className="h-4 w-4 text-[var(--accent)]" />
          <span>Price Calculator</span>
        </div>

        {calculatorMaterials.length === 0 ? (
          <p className="text-[11px] text-[var(--text-subtle)]">
            No per-sqm materials configured in CMS yet.
          </p>
        ) : (
          <form onSubmit={handleCalculate} className="space-y-2">
            <div>
              <label className="block text-[11px] text-[var(--text-muted)] font-semibold mb-1">
                Units
              </label>
              <select
                value={unit}
                onChange={(e) => {
                  setUnit(e.target.value as DimensionUnit);
                  setCalculatedResult(null);
                }}
                className="w-full h-8 px-2 bg-[var(--bg-panel)] border border-white/15 text-white text-xs rounded-xs"
              >
                <option value="m">Metres (m)</option>
                <option value="cm">Centimetres (cm)</option>
                <option value="mm">Millimetres (mm)</option>
                <option value="ft">Feet (ft)</option>
                <option value="in">Inches (in)</option>
                <option value="paper">Paper Sizes (A0–A4)</option>
              </select>
            </div>

            {unit === 'paper' ? (
              <div>
                <label className="block text-[11px] text-[var(--text-muted)] font-semibold mb-1">
                  Paper Size
                </label>
                <select
                  value={paperSize}
                  onChange={(e) => {
                    setPaperSize(e.target.value);
                    setCalculatedResult(null);
                  }}
                  className="w-full h-8 px-2 bg-[var(--bg-panel)] border border-white/15 text-white text-xs rounded-xs"
                >
                  {Object.entries(STANDARD_PAPER_SIZES_MM).map(([key, info]) => (
                    <option key={key} value={key}>
                      {info.label}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] text-[var(--text-muted)] font-semibold mb-1">
                    Width ({unit})
                  </label>
                  <input
                    type="number"
                    step="any"
                    min="0.01"
                    value={widthInput}
                    onChange={(e) => {
                      setWidthInput(e.target.value);
                      setCalculatedResult(null);
                    }}
                    className="w-full h-8 px-2 bg-[var(--bg-panel)] border border-white/15 text-white text-xs rounded-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[var(--text-muted)] font-semibold mb-1">
                    Height ({unit})
                  </label>
                  <input
                    type="number"
                    step="any"
                    min="0.01"
                    value={heightInput}
                    onChange={(e) => {
                      setHeightInput(e.target.value);
                      setCalculatedResult(null);
                    }}
                    className="w-full h-8 px-2 bg-[var(--bg-panel)] border border-white/15 text-white text-xs rounded-xs"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-[11px] text-[var(--text-muted)] font-semibold mb-1">
                Quantity
              </label>
              <input
                type="number"
                min="1"
                step="1"
                value={qtyInput}
                onChange={(e) => {
                  setQtyInput(e.target.value);
                  setCalculatedResult(null);
                }}
                className="w-full h-8 px-2 bg-[var(--bg-panel)] border border-white/15 text-white text-xs rounded-xs"
              />
            </div>

            <div>
              <label className="block text-[11px] text-[var(--text-muted)] font-semibold mb-1">
                Material
              </label>
              <select
                value={activeMaterial?.slug || ''}
                onChange={(e) => handleMaterialChange(e.target.value)}
                className="w-full h-8 px-2 bg-[var(--bg-panel)] border border-white/15 text-white text-xs rounded-xs"
              >
                {calculatorMaterials.map((m) => (
                  <option key={m.slug} value={m.slug}>
                    {m.title}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] text-[var(--text-muted)] font-semibold mb-1">
                Finish
              </label>
              <select
                value={activeFinish?.name || ''}
                onChange={(e) => {
                  setFinishName(e.target.value);
                  setCalculatedResult(null);
                }}
                className="w-full h-8 px-2 bg-[var(--bg-panel)] border border-white/15 text-white text-xs rounded-xs"
              >
                {(activeMaterial?.finishes || []).map((f) => (
                  <option key={f.name} value={f.name}>
                    {f.name}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="submit"
              className="w-full py-2 px-3 bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white font-bold text-xs rounded-xs transition-colors cursor-pointer"
            >
              Calculate Price
            </button>
          </form>
        )}

        {calculatedResult && (
          <div className="p-2.5 bg-[var(--bg-panel)] border border-[var(--accent)] rounded-xs space-y-2">
            <div className="flex items-baseline justify-between">
              <span className="text-[11px] text-[var(--text-subtle)]">Total Price:</span>
              <span className="text-lg font-black text-[var(--accent)]">
                £{calculatedResult.totalGbp.toFixed(2)}
              </span>
            </div>
            <div className="text-[10px] text-[var(--text-subtle)]">
              + Delivery and VAT ({calculatedResult.totalAreaSqm.toFixed(2)} m²)
              {calculatedResult.minChargeApplied && ' · Minimum charge applied'}
            </div>
            <Link
              href={quoteQuery}
              className="block w-full py-1.5 px-2 text-center bg-white text-[#2c2d30] hover:bg-slate-100 font-bold text-[11px] rounded-xs"
            >
              Request quote with these specs
            </Link>
          </div>
        )}
      </div>

      {/* 4. Turnaround (shown when configured in CMS Site Settings) */}
      {dispatchInfo && (
        <div className="bg-[var(--bg-card)] p-3.5 rounded-xs border border-black/20 text-white space-y-1.5">
          <div className="flex items-center gap-1.5 font-bold text-sm">
            <Truck className="h-4 w-4 text-[var(--accent)]" />
            <span>Turnaround</span>
          </div>
          <p className="text-xs text-[var(--text-muted)] leading-snug">
            {dispatchInfo.headline}
          </p>
        </div>
      )}

      {/* 5. Express Turnaround */}
      <div className="bg-[var(--bg-card)] p-3.5 rounded-xs border border-black/20 text-white space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 font-bold text-sm">
            <Zap className="h-4 w-4 text-[var(--success)]" />
            <span>Express Turnaround</span>
          </span>
          <span
            className={`px-1.5 py-0.5 text-[10px] font-black rounded-xs ${
              settings.expressAvailable
                ? 'bg-[var(--success)] text-[#1a2200]'
                : 'bg-[var(--danger)] text-white'
            }`}
          >
            {settings.expressAvailable ? 'AVAILABLE' : 'UNAVAILABLE'}
          </span>
        </div>
        {settings.expressMessage && (
          <p className="text-[11px] text-[var(--text-subtle)]">{settings.expressMessage}</p>
        )}
        <Link
          href="/contact-us"
          className="inline-block text-[11px] font-bold text-[var(--accent)] hover:underline"
        >
          Contact us &raquo;
        </Link>
      </div>

      {/* 6. Contact Us (OPEN/CLOSED Europe/London when openingHours configured) */}
      <div className="bg-[var(--bg-card)] p-3.5 rounded-xs border border-black/20 text-white space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 font-bold text-sm">
            <Clock className="h-4 w-4 text-[var(--accent)]" />
            <span>Contact Us</span>
          </span>
          {openStatus && (
            <span
              className={`px-2 py-0.5 text-[10px] font-black rounded-xs ${
                openStatus.isOpen
                  ? 'bg-[var(--success)] text-[#1a2200]'
                  : 'bg-[var(--danger)] text-white'
              }`}
            >
              {openStatus.statusText}
            </span>
          )}
        </div>
        {openStatus && (
          <p className="text-[11px] text-[var(--text-subtle)]">
            {openStatus.londonDay}: {openStatus.todayHours}
          </p>
        )}
        <Link
          href="/contact-us"
          className="inline-block text-[11px] font-bold text-[var(--accent)] hover:underline"
        >
          Send us a message &raquo;
        </Link>
      </div>

      {/* 7. Upload Your Artwork */}
      <div className="bg-[var(--bg-card)] p-3.5 rounded-xs border border-black/20 text-white space-y-2">
        <div className="flex items-center gap-1.5 font-bold text-sm">
          <UploadCloud className="h-4 w-4 text-[var(--accent)]" />
          <span>Upload Your Artwork</span>
        </div>
        <Link
          href="/quote?tab=upload"
          className="block w-full py-2 px-3 text-center bg-[var(--bg-panel)] hover:bg-[var(--accent)] text-white font-bold text-xs rounded-xs transition-colors"
        >
          Upload Artwork
        </Link>
      </div>

      {/* 8. Keep Up With Us (only if social links configured) */}
      {socialItems.length > 0 && (
        <div className="bg-[var(--bg-card)] p-3.5 rounded-xs border border-black/20 text-white space-y-2">
          <div className="font-bold text-sm">Keep Up With Us</div>
          <div className="flex flex-wrap items-center gap-2">
            {socialItems.map((item) => (
              <a
                key={item.key}
                href={item.url}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={item.label}
                title={item.label}
                className="h-8 w-8 rounded-full bg-[var(--bg-panel)] hover:bg-[var(--accent)] text-white font-bold text-xs flex items-center justify-center transition-colors"
              >
                {item.abbr}
              </a>
            ))}
          </div>
        </div>
      )}
    </aside>
  );
}
