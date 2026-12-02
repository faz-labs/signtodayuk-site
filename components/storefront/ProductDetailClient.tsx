'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  PerSqmFinish,
  Product,
  ProductGalleryItem,
  ProductVariantItem,
} from '@/lib/types';
import {
  calculatePerSqmPrice,
  cleanOptionDisplayName,
  convertToMm,
  DimensionUnit,
  STANDARD_PAPER_SIZES_MM,
} from '@/lib/pricingEngine';
import { generateMaterialPriceMatrix } from '@/lib/pricing';
import { useCallMe } from './CallMeContext';
import { useStorefront } from './StorefrontContext';
import { ProductTile } from './ProductTile';
import { FileDown, Check, Calculator, CheckCircle2, PhoneCall, Send } from 'lucide-react';

interface ProductDetailClientProps {
  product: Product;
  relatedProducts?: Product[];
  alternativeProducts?: Product[];
  replacementProducts?: Product[];
  allProducts?: Product[];
  forceMaterialView?: boolean;
}

export function ProductDetailClient({
  product,
  relatedProducts = [],
  alternativeProducts = [],
  replacementProducts = [],
  allProducts = [],
  forceMaterialView = false,
}: ProductDetailClientProps) {
  const { openCallMe } = useCallMe();
  const { setBreadcrumbs } = useStorefront();

  const isMaterial = forceMaterialView || product.kind === 'material';
  const hidePrice = Boolean(product.hidePrice || product.hidePriceTable);
  const basketEnabled = process.env.NEXT_PUBLIC_ENABLE_BASKET === 'true';

  // Normalized gallery items (supports rich gallery[] captions & variantId links, plus legacy images[])
  const galleryItems = useMemo<ProductGalleryItem[]>(() => {
    if (Array.isArray(product.gallery) && product.gallery.length > 0) {
      return product.gallery.filter((g) => g && g.url);
    }
    const urls = [
      ...(Array.isArray(product.images) ? product.images : []),
      ...(product.imageUrl ? [product.imageUrl] : []),
    ].filter(Boolean);
    return Array.from(new Set(urls)).map((url) => ({ url }));
  }, [product]);

  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [highlightSelectedTemplates, setHighlightSelectedTemplates] = useState(true);

  // Option group pill selections (e.g. Material, Type, Shape, Printed Sides)
  const optionGroups = useMemo(
    () => (Array.isArray(product.optionGroups) ? product.optionGroups : []),
    [product.optionGroups]
  );

  const [selectedPills, setSelectedPills] = useState<Record<string, string>>(() => {
    const init: Record<string, string> = {};
    (product.optionGroups || []).forEach((grp) => {
      if (grp.options?.length > 0) {
        init[grp.id] = grp.options[0].id;
      }
    });
    return init;
  });

  // Variants filtered strictly by active option pills (shows impossible combinations accurately)
  const allVariants = useMemo<ProductVariantItem[]>(
    () => (Array.isArray(product.variants) ? product.variants.filter((v) => v.isActive !== false) : []),
    [product.variants]
  );

  const filteredVariants = useMemo<ProductVariantItem[]>(() => {
    if (allVariants.length === 0 || optionGroups.length === 0) return allVariants;
    return allVariants.filter((v) => {
      if (!v.optionValues) return false;
      return Object.entries(selectedPills).every(([grpId, optId]) => {
        return v.optionValues?.[grpId] === optId;
      });
    });
  }, [allVariants, optionGroups.length, selectedPills]);

  const noOptionAvailable =
    optionGroups.length > 0 && allVariants.length > 0 && filteredVariants.length === 0;

  const [selectedVariantKey, setSelectedVariantKey] = useState<string>('');
  const activeVariant = useMemo<ProductVariantItem | null>(() => {
    if (filteredVariants.length === 0) return null;
    return (
      filteredVariants.find((v) => (v.id || v.name) === selectedVariantKey) ||
      filteredVariants[0]
    );
  }, [filteredVariants, selectedVariantKey]);

  const hasVariants = filteredVariants.length > 0;

  // Sync gallery image when selected variant changes (via gallery.variantId or variant.imageId)
  useEffect(() => {
    if (!activeVariant) return;
    const vid = activeVariant.id || activeVariant.name;
    const idx = galleryItems.findIndex(
      (g) =>
        (g.variantId && (g.variantId === vid || g.variantId === activeVariant.name)) ||
        (activeVariant.imageId &&
          (g.id === activeVariant.imageId || g.url === activeVariant.imageId))
    );
    if (idx >= 0) {
      setActiveImageIdx(idx);
    }
  }, [activeVariant, galleryItems]);

  // Flat quantity state for hardware products (1-10 dropdown + 11+ box)
  const [qty, setQty] = useState<number>(1);
  const [isCustomQty, setIsCustomQty] = useState<boolean>(false);

  // Legacy customFields selection state
  const [selectedOptions, setSelectedOptions] = useState<Record<string, string>>(() => {
    const init: Record<string, string> = {};
    (product.customFields || []).forEach((cf) => {
      if (cf.options?.length) {
        init[cf.name] = cf.defaultValue || cf.options[0];
      }
    });
    return init;
  });

  // Material calculator state (Spec A7: inside the Material page right column)
  const [matWidth, setMatWidth] = useState<string>('1000');
  const [matHeight, setMatHeight] = useState<string>('1000');
  const [matUnit, setMatUnit] = useState<DimensionUnit>('mm');
  const [matPaperSize, setMatPaperSize] = useState<string>('A1');
  const [matQty, setMatQty] = useState<number>(1);
  const finishes = useMemo<PerSqmFinish[]>(
    () => (Array.isArray(product.finishes) ? product.finishes : []),
    [product.finishes]
  );
  const defaultFinishIndex = useMemo(() => {
    const idx = finishes.findIndex((f) => f.isDefault);
    return idx >= 0 ? idx : 0;
  }, [finishes]);
  const [selectedFinishIdx, setSelectedFinishIdx] = useState<number>(defaultFinishIndex);
  const [matrixUnit, setMatrixUnit] = useState<'m' | 'ft'>('m');

  useEffect(() => {
    setSelectedFinishIdx(defaultFinishIndex);
  }, [defaultFinishIndex]);

  // Inline Request Quote modal/drawer state (submits directly to /api/inquiries with server price verification)
  const [showQuoteForm, setShowQuoteForm] = useState(false);
  const [quoteName, setQuoteName] = useState('');
  const [quoteEmail, setQuoteEmail] = useState('');
  const [quotePhone, setQuotePhone] = useState('');
  const [quoteNotes, setQuoteNotes] = useState('');
  const [quoteSubmitting, setQuoteSubmitting] = useState(false);
  const [quoteResult, setQuoteResult] = useState<{ ok: boolean; msg: string } | null>(null);

  useEffect(() => {
    setBreadcrumbs([
      { label: 'Home', href: '/' },
      ...(product.category
        ? [
            {
              label: product.category,
              href: isMaterial
                ? `/materials/${encodeURIComponent(product.category)}`
                : `/products/${encodeURIComponent(product.category)}`,
            },
          ]
        : []),
      { label: product.title },
    ]);
    return () => setBreadcrumbs(null);
  }, [product.title, product.category, isMaterial, setBreadcrumbs]);

  // Flat per-unit hardware price computation
  const hardwareUnitPrice = useMemo(() => {
    if (isMaterial || noOptionAvailable) return 0;
    if (activeVariant) return Number((activeVariant.priceGbp || 0).toFixed(2));
    return Number((product.price || 0).toFixed(2));
  }, [isMaterial, noOptionAvailable, activeVariant, product.price]);

  const hardwareTotalPrice = useMemo(
    () => Number((hardwareUnitPrice * Math.max(1, qty)).toFixed(2)),
    [hardwareUnitPrice, qty]
  );

  const materialMatrixGrid = useMemo(() => {
    if (!isMaterial || hidePrice || product.showPriceMatrix === false) return null;
    const perSqm = product.pricePerSqm || product.price || 0;
    if (perSqm <= 0) return null;
    return generateMaterialPriceMatrix({
      pricePerSqm: perSqm,
      unit: matrixUnit,
      sizes: product.matrixSizes,
      minChargeGbp: product.minChargeGbp,
      minChargeSqm: product.minChargeSqm,
    });
  }, [
    isMaterial,
    hidePrice,
    product.showPriceMatrix,
    product.pricePerSqm,
    product.price,
    product.matrixSizes,
    product.minChargeGbp,
    product.minChargeSqm,
    matrixUnit,
  ]);

  // Material calculator computation
  const { widthMm, heightMm } = useMemo(() => {
    if (matUnit === 'paper') {
      const paper = STANDARD_PAPER_SIZES_MM[matPaperSize] || STANDARD_PAPER_SIZES_MM.A1;
      return { widthMm: paper.widthMm, heightMm: paper.heightMm };
    }
    return {
      widthMm: convertToMm(parseFloat(matWidth) || 0, matUnit),
      heightMm: convertToMm(parseFloat(matHeight) || 0, matUnit),
    };
  }, [matUnit, matPaperSize, matWidth, matHeight]);

  const selectedFinish = finishes[selectedFinishIdx] || null;
  const materialCalc = useMemo(() => {
    return calculatePerSqmPrice({
      widthMm,
      heightMm,
      qty: matQty,
      pricePerSqm: product.pricePerSqm || product.price || 0,
      finish: selectedFinish,
      minCharge: product.minChargeGbp,
      minChargeSqm: product.minChargeSqm,
      maxWidthMm: product.maxWidthMm,
      maxHeightMm: product.maxHeightMm,
    });
  }, [widthMm, heightMm, matQty, product, selectedFinish]);

  const handleSubmitQuote = async (e: React.FormEvent) => {
    e.preventDefault();
    setQuoteSubmitting(true);
    setQuoteResult(null);

    try {
      const optionLabels: Record<string, string> = { ...selectedOptions };
      optionGroups.forEach((grp) => {
        const opt = grp.options.find((o) => o.id === selectedPills[grp.id]);
        if (opt) optionLabels[grp.label] = opt.label;
      });

      const payload: Record<string, unknown> = {
        type: 'quote',
        name: quoteName.trim(),
        email: quoteEmail.trim(),
        phone: quotePhone.trim(),
        productId: product.id || product.slug,
        productTitle: product.title,
        productContext: isMaterial
          ? `${product.title} (${Math.round(widthMm)}x${Math.round(heightMm)}mm × ${matQty})`
          : activeVariant
          ? `${product.title} — ${activeVariant.name} (Qty: ${qty})`
          : `${product.title} (Qty: ${qty})`,
        details: quoteNotes.trim(),
        optionValues: optionLabels,
        selectedOptions: {
          ...optionLabels,
          Quantity: String(isMaterial ? matQty : qty),
        },
        ...(activeVariant
          ? {
              variantId: activeVariant.id || activeVariant.sku || activeVariant.name,
              variantName: activeVariant.name,
            }
          : {}),
        ...(isMaterial
          ? {
              calculator: {
                widthMm,
                heightMm,
                qty: matQty,
                finishId: selectedFinish?.id,
                finishName: selectedFinish?.name,
              },
            }
          : { qty }),
      };

      const res = await fetch('/api/inquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Could not submit quote request.');
      }

      setQuoteResult({
        ok: true,
        msg:
          typeof data.quotedPrice === 'number' && data.quotedPrice > 0
            ? `Quote submitted! Verified Trade Price: £${data.quotedPrice.toFixed(2)} + Delivery & VAT. Our team will email you shortly.`
            : 'Quote request submitted! Our trade desk will reply shortly.',
      });
      setQuoteNotes('');
    } catch (err: any) {
      setQuoteResult({ ok: false, msg: err?.message || 'Failed to send quote request.' });
    } finally {
      setQuoteSubmitting(false);
    }
  };

  const templates = Array.isArray(product.artworkTemplates) ? product.artworkTemplates : [];
  const activeGallery = galleryItems[activeImageIdx] || galleryItems[0];
  const heroWordmarkUrl = product.titleLogoUrl || product.logoImageUrl;
  const heroTagline = product.tagline || product.strapline || '';

  return (
    <div className="space-y-8">
      {/* Main 2-Column Layout (Stacks cleanly on <900px per Spec A9) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
        {/* LEFT COLUMN: Gallery + Artwork Templates */}
        <div className="lg:col-span-6 space-y-6 order-2 lg:order-1">
          {/* 1. Gallery with caption bar */}
          <section className="space-y-2.5">
            <div className="border border-white/10 bg-[var(--bg-panel)] overflow-hidden">
              <div className="aspect-[4/3] w-full flex items-center justify-center bg-[var(--bg-panel)]">
                {activeGallery?.url ? (
                  <img
                    src={activeGallery.url}
                    alt={activeGallery.caption || product.title}
                    className="w-full h-full object-contain"
                  />
                ) : (
                  <span className="text-xs text-[var(--text-muted)]">{product.title}</span>
                )}
              </div>
              <div className="px-3.5 py-2 bg-[var(--bg-nav)] border-t border-white/10 text-xs font-semibold text-white">
                {activeGallery?.caption || activeVariant?.name || product.title}
              </div>
            </div>

            {galleryItems.length > 1 && (
              <div className="flex flex-wrap gap-2">
                {galleryItems.map((item, idx) => (
                  <button
                    key={`${item.url}-${idx}`}
                    type="button"
                    onClick={() => setActiveImageIdx(idx)}
                    className={`h-16 w-16 border overflow-hidden cursor-pointer transition-all ${
                      idx === activeImageIdx
                        ? 'border-[var(--accent)] ring-1 ring-[var(--accent)]'
                        : 'border-white/15 opacity-75 hover:opacity-100'
                    }`}
                  >
                    <img
                      src={item.url}
                      alt={item.caption || `${product.title} view ${idx + 1}`}
                      className="h-full w-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </section>

          {/* 2. Artwork Templates (Left column per Spec A6) */}
          {templates.length > 0 && (
            <section className="space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 vb-heading-rule">
                <h2 className="text-xl font-bold text-white">Artwork Templates</h2>
                {hasVariants && (
                  <label className="flex items-center gap-2 text-xs text-[var(--text-soft)] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={highlightSelectedTemplates}
                      onChange={(e) => setHighlightSelectedTemplates(e.target.checked)}
                      className="accent-[#ff8a14]"
                    />
                    <span>Highlight templates for selected product</span>
                  </label>
                )}
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[var(--bg-th)] text-white">
                      <th className="py-2 px-3 font-bold">Variant / Size</th>
                      <th className="py-2 px-3 text-center font-bold">INDD</th>
                      <th className="py-2 px-3 text-center font-bold">AI</th>
                      <th className="py-2 px-3 text-center font-bold">EPS</th>
                      <th className="py-2 px-3 text-center font-bold">PDF</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/10">
                    {templates.map((tpl, idx) => {
                      const isMatch =
                        activeVariant &&
                        ((tpl.variantId &&
                          (tpl.variantId === activeVariant.id || tpl.variantId === activeVariant.name)) ||
                          tpl.variantName.toLowerCase().trim() ===
                            activeVariant.name.toLowerCase().trim());

                      const rowClass = !highlightSelectedTemplates
                        ? 'bg-[var(--bg-panel)] text-[var(--text-soft)]'
                        : isMatch
                        ? 'bg-[var(--bg-panel)] text-white font-bold ring-1 ring-inset ring-[var(--accent)]'
                        : 'bg-[var(--bg-panel)] text-[var(--text-muted)] opacity-50';

                      return (
                        <tr key={`${tpl.variantName}-${idx}`} className={rowClass}>
                          <td className="py-2 px-3">{tpl.label || tpl.variantName}</td>
                          {(['indd', 'ai', 'eps', 'pdf'] as const).map((fmt) => (
                            <td key={fmt} className="py-2 px-2 text-center">
                              {tpl[fmt] ? (
                                <a
                                  href={tpl[fmt]}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 px-2 py-1 bg-[var(--bg-raised)] hover:bg-[var(--accent)] text-white rounded-xs font-bold uppercase text-[10px] transition-colors"
                                  title={`Download ${fmt.toUpperCase()} template`}
                                >
                                  <FileDown className="h-3 w-3" />
                                  <span>{fmt}</span>
                                </a>
                              ) : (
                                <span className="text-[var(--text-dim)]">—</span>
                              )}
                            </td>
                          ))}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {product.templateNotesHtml ? (
                <div
                  className="vb-rich-text text-xs text-[var(--text-soft)]"
                  dangerouslySetInnerHTML={{ __html: product.templateNotesHtml }}
                />
              ) : (
                <div className="text-xs text-[var(--text-muted)]">
                  Need help preparing your print file?{' '}
                  <Link href={product.setupGuideUrl || '/artwork'} className="vb-link font-semibold">
                    Read our artwork setup guide
                  </Link>
                  .
                </div>
              )}
            </section>
          )}
        </div>

        {/* RIGHT COLUMN: Title/Logo, Tagline, Pills, Variants, Pricing, Content */}
        <div className="lg:col-span-6 space-y-6 order-1 lg:order-2">
          {/* 1. Product / Material Title & Tagline */}
          <div className="text-center space-y-2 pb-3 border-b-2 border-[var(--line)]">
            {heroWordmarkUrl ? (
              <img
                src={heroWordmarkUrl}
                alt={product.title}
                className="max-h-14 w-auto object-contain mx-auto"
              />
            ) : (
              <h1 className="text-3xl sm:text-4xl font-black text-white leading-tight">
                {product.title}
              </h1>
            )}
            {heroTagline && (
              <h2 className="text-base sm:text-lg font-light text-[var(--text-soft)]">
                {heroTagline}
              </h2>
            )}
          </div>

          {/* 2. Per-m² Material Pricing Box & Inline Calculator (Spec A7) */}
          {isMaterial ? (
            <div className="bg-[var(--bg-panel)] border border-[var(--accent)] p-5 space-y-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-white/10 pb-3">
                <div>
                  <span className="text-xs uppercase tracking-wider text-[var(--text-muted)] block">
                    How Much Does It Cost?
                  </span>
                  {hidePrice ? (
                    <div className="text-lg font-bold text-[var(--accent)] mt-1">
                      Call / Request a quote
                    </div>
                  ) : (
                    <div className="flex items-baseline gap-2 mt-1">
                      <span className="text-2xl sm:text-3xl font-black text-[var(--accent)]">
                        £{(product.pricePerSqm || product.price || 0).toFixed(2)}
                      </span>
                      <span className="text-xs font-semibold text-white">
                        per m² + Delivery &amp; VAT
                      </span>
                    </div>
                  )}
                </div>
                {product.minChargeGbp && product.minChargeGbp > 0 && !hidePrice && (
                  <span className="text-[11px] text-[var(--text-muted)]">
                    Min order charge: £{product.minChargeGbp.toFixed(2)}
                  </span>
                )}
              </div>

              {!hidePrice && (
                <div className="space-y-3">
                  <div className="flex items-center gap-2 text-xs font-bold text-white">
                    <Calculator className="h-4 w-4 text-[var(--accent)]" />
                    <span>Calculate Your Size &amp; Price</span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                    <div>
                      <label className="block text-[11px] text-[var(--text-soft)] mb-1">Unit</label>
                      <select
                        value={matUnit}
                        onChange={(e) => setMatUnit(e.target.value as DimensionUnit)}
                        className="w-full h-9 px-2 bg-[var(--bg-page)] border border-white/15 text-white rounded-xs"
                      >
                        <option value="mm">Millimetres (mm)</option>
                        <option value="cm">Centimetres (cm)</option>
                        <option value="m">Metres (m)</option>
                        <option value="ft">Feet (ft)</option>
                        <option value="in">Inches (in)</option>
                        <option value="paper">Standard A-Size</option>
                      </select>
                    </div>

                    {matUnit === 'paper' ? (
                      <div className="col-span-2">
                        <label className="block text-[11px] text-[var(--text-soft)] mb-1">Paper Size</label>
                        <select
                          value={matPaperSize}
                          onChange={(e) => setMatPaperSize(e.target.value)}
                          className="w-full h-9 px-2 bg-[var(--bg-page)] border border-white/15 text-white rounded-xs"
                        >
                          {Object.entries(STANDARD_PAPER_SIZES_MM).map(([key, p]) => (
                            <option key={key} value={key}>
                              {p.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    ) : (
                      <>
                        <div>
                          <label className="block text-[11px] text-[var(--text-soft)] mb-1">Width</label>
                          <input
                            type="number"
                            min="1"
                            step="any"
                            value={matWidth}
                            onChange={(e) => setMatWidth(e.target.value)}
                            className="w-full h-9 px-2.5 bg-[var(--bg-page)] border border-white/15 text-white rounded-xs"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] text-[var(--text-soft)] mb-1">Height</label>
                          <input
                            type="number"
                            min="1"
                            step="any"
                            value={matHeight}
                            onChange={(e) => setMatHeight(e.target.value)}
                            className="w-full h-9 px-2.5 bg-[var(--bg-page)] border border-white/15 text-white rounded-xs"
                          />
                        </div>
                      </>
                    )}

                    <div>
                      <label className="block text-[11px] text-[var(--text-soft)] mb-1">Quantity</label>
                      <input
                        type="number"
                        min={1}
                        max={10000}
                        value={matQty}
                        onChange={(e) => setMatQty(Math.max(1, parseInt(e.target.value, 10) || 1))}
                        className="w-full h-9 px-2.5 bg-[var(--bg-page)] border border-white/15 text-white rounded-xs"
                      />
                    </div>
                  </div>

                  {finishes.length > 0 && (
                    <div>
                      <label className="block text-[11px] text-[var(--text-soft)] mb-1">
                        Select Finish
                      </label>
                      <select
                        value={selectedFinishIdx}
                        onChange={(e) => setSelectedFinishIdx(parseInt(e.target.value, 10) || 0)}
                        className="w-full h-9 px-2.5 bg-[var(--bg-page)] border border-white/15 text-white text-xs rounded-xs"
                      >
                        {finishes.map((f, i) => (
                          <option key={`${f.name}-${i}`} value={i}>
                            {f.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {materialCalc.exceedsLimit && materialCalc.limitMessage && (
                    <div className="p-2 bg-rose-950/70 border border-rose-500 text-xs text-rose-200 font-semibold">
                      {materialCalc.limitMessage}
                    </div>
                  )}

                  <div className="p-3 bg-[var(--bg-page)] border border-white/10 flex flex-wrap items-center justify-between gap-3">
                    <div className="text-xs text-[var(--text-soft)] space-y-0.5">
                      <div>
                        Total Area: <strong className="text-white">{materialCalc.totalAreaSqm.toFixed(2)} m²</strong>
                      </div>
                      <div>
                        Unit Price: <strong className="text-white">£{materialCalc.unitPriceGbp.toFixed(2)}</strong>
                      </div>
                    </div>
                    <div className="text-right">
                      <span className="text-[11px] text-[var(--text-muted)] block">Estimated Trade Price</span>
                      <span className="text-2xl font-black text-[var(--accent)]">
                        £{materialCalc.totalGbp.toFixed(2)}
                      </span>
                      {materialCalc.priceToConfirm && (
                        <span className="text-[11px] font-bold text-amber-300 block">
                          + Additional finish charge (ask us)
                        </span>
                      )}
                      <span className="text-[11px] text-[var(--text-muted)] block">
                        + Delivery &amp; VAT
                      </span>
                    </div>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowQuoteForm((p) => !p)}
                  className="px-[13px] py-[10.4px] bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold rounded-[4.5px] cursor-pointer transition-colors"
                >
                  {basketEnabled ? 'Add to Basket' : 'Request Quote'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    openCallMe(product.title, {
                      Size: `${Math.round(widthMm)}x${Math.round(heightMm)}mm`,
                      Quantity: String(matQty),
                      ...(selectedFinish ? { Finish: selectedFinish.name } : {}),
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-[13px] py-[10.4px] bg-[var(--bg-raised)] hover:bg-black/40 text-white text-xs font-semibold rounded-[4.5px] cursor-pointer transition-colors"
                >
                  <PhoneCall className="h-3.5 w-3.5" />
                  <span>Call Me Back</span>
                </button>
              </div>
            </div>
          ) : (
            /* HARDWARE PRODUCT OPTIONS, VARIANT ROWS & PRICING BOX (Spec A6) */
            <div className="space-y-4">
              {/* Option Pill Groups */}
              {optionGroups.length > 0 && (
                <div className="space-y-3">
                  {optionGroups.map((grp) => (
                    <div key={grp.id} className="space-y-1.5">
                      <div className="text-xs font-semibold text-white">{grp.label}</div>
                      <div className="flex flex-wrap gap-2">
                        {grp.options.map((opt) => {
                          const isSelected = selectedPills[grp.id] === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => {
                                setSelectedPills((prev) => ({ ...prev, [grp.id]: opt.id }));
                                setSelectedVariantKey('');
                              }}
                              className={`px-[8.5px] py-[4.5px] text-xs font-semibold border border-[var(--accent)] rounded-[3.9px] cursor-pointer transition-colors ${
                                isSelected
                                  ? 'bg-[var(--accent)] text-white'
                                  : 'bg-[var(--bg-panel)] text-[var(--text-soft)] hover:bg-[var(--bg-raised)]'
                              }`}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Stacked Clickable Variant Rows with Radio Button & White Selected Row */}
              {noOptionAvailable ? (
                <div className="p-4 border border-amber-400/50 bg-amber-950/30 text-xs font-semibold text-amber-200">
                  No option available for this combination. Try selecting another option above.
                </div>
              ) : hasVariants ? (
                <div className="divide-y divide-white/10 border border-white/15 bg-[var(--bg-panel)]">
                  {filteredVariants.map((v, idx) => {
                    const key = v.id || v.name;
                    const active = activeVariant && (activeVariant.id || activeVariant.name) === key;
                    return (
                      <div
                        key={`${key}-${idx}`}
                        role="button"
                        tabIndex={0}
                        onClick={() => setSelectedVariantKey(key)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setSelectedVariantKey(key);
                          }
                        }}
                        className={`p-3.5 flex items-center justify-between gap-3 cursor-pointer transition-colors ${
                          active
                            ? 'bg-white text-[#242628]'
                            : 'hover:bg-white/5 text-white'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            className={`h-4 w-4 rounded-full border-2 flex items-center justify-center shrink-0 ${
                              active ? 'border-[var(--accent)]' : 'border-white/40'
                            }`}
                          >
                            {active && (
                              <span className="h-2 w-2 rounded-full bg-[var(--accent)]" />
                            )}
                          </span>
                          <div className="min-w-0">
                            <span
                              className={`text-sm font-bold ${
                                active ? 'text-[#242628]' : 'text-white'
                              }`}
                            >
                              {v.name}
                            </span>
                            {v.description && (
                              <span
                                className={`ml-2 text-xs ${
                                  active ? 'text-slate-600' : 'text-[var(--text-muted)]'
                                }`}
                              >
                                {v.description}
                              </span>
                            )}
                          </div>
                        </div>
                        {!hidePrice && v.priceGbp > 0 && (
                          <span
                            className={`text-sm font-bold shrink-0 ${
                              active ? 'text-[var(--bg-panel)]' : 'text-[var(--accent)]'
                            }`}
                          >
                            £{v.priceGbp.toFixed(2)}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                (product.customFields || []).map((cf) => (
                  <div key={cf.id || cf.name}>
                    <label className="block text-xs font-bold text-white mb-1">{cf.name}</label>
                    <select
                      value={selectedOptions[cf.name] || cf.options[0] || ''}
                      onChange={(e) =>
                        setSelectedOptions((prev) => ({
                          ...prev,
                          [cf.name]: e.target.value,
                        }))
                      }
                      className="w-full h-9 px-2.5 bg-[var(--bg-panel)] border border-white/15 text-white text-xs rounded-xs"
                    >
                      {cf.options.map((opt) => (
                        <option key={opt} value={opt}>
                          {cleanOptionDisplayName(opt)}
                        </option>
                      ))}
                    </select>
                  </div>
                ))
              )}

              {/* Pricing Box ("How Much Does It Cost?") */}
              <div className="bg-[var(--bg-panel)] border border-[var(--accent)] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                      How Much Does It Cost?
                    </div>
                    {hidePrice ? (
                      <div className="text-sm font-bold text-[var(--accent)] mt-1">
                        Call / Request a quote
                      </div>
                    ) : noOptionAvailable ? (
                      <div className="text-sm font-bold text-amber-300 mt-1">
                        No option available
                      </div>
                    ) : (
                      <div className="flex items-baseline gap-2 mt-1">
                        <span className="text-2xl font-black text-[var(--accent)]">
                          {hardwareTotalPrice > 0 ? `£${hardwareTotalPrice.toFixed(2)}` : 'POA'}
                        </span>
                        <span className="text-xs text-[var(--text-soft)]">
                          plus delivery and VAT
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Quantity selector: 1-10 dropdown plus 11+ box (flat per-unit pricing) */}
                  {!noOptionAvailable && (
                    <div className="flex items-center gap-2">
                      <label className="text-xs font-bold text-white">Qty:</label>
                      <select
                        value={isCustomQty || qty > 10 ? '11+' : String(qty)}
                        onChange={(e) => {
                          if (e.target.value === '11+') {
                            setIsCustomQty(true);
                            if (qty < 11) setQty(11);
                          } else {
                            setIsCustomQty(false);
                            setQty(parseInt(e.target.value, 10) || 1);
                          }
                        }}
                        className="h-9 px-2.5 bg-[var(--bg-page)] border border-white/15 text-white text-xs rounded-xs"
                      >
                        {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
                          <option key={n} value={n}>
                            {n}
                          </option>
                        ))}
                        <option value="11+">11+</option>
                      </select>
                      {(isCustomQty || qty > 10) && (
                        <input
                          type="number"
                          min={11}
                          value={qty}
                          onChange={(e) =>
                            setQty(Math.max(1, parseInt(e.target.value, 10) || 11))
                          }
                          className="w-20 h-9 px-2.5 bg-[var(--bg-page)] border border-white/15 text-white text-xs rounded-xs"
                        />
                      )}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap gap-2.5 pt-1">
                  <button
                    type="button"
                    disabled={noOptionAvailable}
                    onClick={() => setShowQuoteForm((p) => !p)}
                    className="px-[13px] py-[10.4px] bg-[var(--accent)] hover:bg-[var(--accent-hover)] disabled:opacity-40 text-white text-xs font-semibold rounded-[4.5px] cursor-pointer transition-colors"
                  >
                    {basketEnabled ? 'Add to Basket' : 'Request Quote'}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      openCallMe(product.title, {
                        ...(activeVariant ? { Variant: activeVariant.name } : {}),
                        Quantity: String(qty),
                        ...selectedOptions,
                      })
                    }
                    className="inline-flex items-center gap-1.5 px-[13px] py-[10.4px] bg-[var(--bg-raised)] hover:bg-black/40 text-white text-xs font-semibold rounded-[4.5px] cursor-pointer transition-colors"
                  >
                    <PhoneCall className="h-3.5 w-3.5" />
                    <span>Call Me Back</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Inline Request Quote Form (Submits directly to /api/inquiries for server verification) */}
          {showQuoteForm && (
            <form
              onSubmit={handleSubmitQuote}
              className="bg-[var(--bg-panel)] border border-[var(--accent)] p-4 space-y-3"
            >
              <div className="flex items-center justify-between border-b border-white/10 pb-2">
                <span className="text-sm font-bold text-white">Request Quote — {product.title}</span>
                <button
                  type="button"
                  onClick={() => setShowQuoteForm(false)}
                  className="text-xs text-[var(--text-muted)] hover:text-white cursor-pointer"
                >
                  Close
                </button>
              </div>

              {quoteResult && (
                <div
                  className={`p-3 text-xs font-semibold flex items-start gap-2 border ${
                    quoteResult.ok
                      ? 'bg-emerald-950/60 border-[var(--success)] text-white'
                      : 'bg-rose-950/60 border-rose-500 text-rose-200'
                  }`}
                >
                  {quoteResult.ok && <CheckCircle2 className="h-4 w-4 text-[var(--success)] shrink-0" />}
                  <span>{quoteResult.msg}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                <input
                  type="text"
                  required
                  placeholder="Your Name / Company *"
                  value={quoteName}
                  onChange={(e) => setQuoteName(e.target.value)}
                  className="h-9 px-2.5 bg-[var(--bg-page)] border border-white/15 text-white rounded-xs"
                />
                <input
                  type="tel"
                  required
                  placeholder="Phone Number *"
                  value={quotePhone}
                  onChange={(e) => setQuotePhone(e.target.value)}
                  className="h-9 px-2.5 bg-[var(--bg-page)] border border-white/15 text-white rounded-xs"
                />
              </div>
              <input
                type="email"
                required
                placeholder="Email Address *"
                value={quoteEmail}
                onChange={(e) => setQuoteEmail(e.target.value)}
                className="w-full h-9 px-2.5 bg-[var(--bg-page)] border border-white/15 text-white text-xs rounded-xs"
              />
              <textarea
                rows={2}
                placeholder="Additional notes, delivery postcode, or deadline..."
                value={quoteNotes}
                onChange={(e) => setQuoteNotes(e.target.value)}
                className="w-full p-2.5 bg-[var(--bg-page)] border border-white/15 text-white text-xs rounded-xs"
              />
              <button
                type="submit"
                disabled={quoteSubmitting}
                className="inline-flex items-center gap-1.5 px-[13px] py-[10.4px] bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold rounded-[4.5px] cursor-pointer disabled:opacity-60"
              >
                <Send className="h-3.5 w-3.5" />
                <span>{quoteSubmitting ? 'Submitting...' : 'Submit Quote Request'}</span>
              </button>
            </form>
          )}

          {/* 3. Product / Material Overview */}
          {(product.overviewRichText ||
            (product.overviewBullets && product.overviewBullets.length > 0) ||
            (product.features && product.features.length > 0) ||
            product.description) && (
            <section className="space-y-3">
              <h2 className="text-xl font-bold text-white vb-heading-rule">
                {isMaterial ? 'Material Overview' : 'Product Overview'}
              </h2>

              {((product.overviewBullets && product.overviewBullets.length > 0) ||
                (product.features && product.features.length > 0)) && (
                <ul className="space-y-1.5 text-sm text-[var(--text-soft)]">
                  {(product.overviewBullets && product.overviewBullets.length > 0
                    ? product.overviewBullets
                    : product.features || []
                  ).map((item, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <Check className="h-4 w-4 text-[var(--success)] shrink-0 mt-0.5" />
                      <span dangerouslySetInnerHTML={{ __html: item }} className="vb-rich-text" />
                    </li>
                  ))}
                </ul>
              )}

              {product.overviewRichText ? (
                <div
                  className="vb-rich-text text-sm leading-relaxed"
                  dangerouslySetInnerHTML={{ __html: product.overviewRichText }}
                />
              ) : (
                product.description && (
                  <p className="text-sm text-[var(--text-soft)] leading-relaxed">
                    {product.description}
                  </p>
                )
              )}
            </section>
          )}

          {/* 4. Uses for Material (Spec 1.4 / A7) */}
          {isMaterial && product.usesRichText && (
            <section className="space-y-3">
              <h2 className="text-xl font-bold text-white vb-heading-rule">
                Uses for {product.title}
              </h2>
              {product.usesRichText.trim().startsWith('<') ? (
                <div
                  className="vb-rich-text text-sm leading-relaxed"
                  dangerouslySetInnerHTML={{ __html: product.usesRichText }}
                />
              ) : (
                <ul className="space-y-1.5 text-sm text-[var(--text-soft)] list-disc pl-5">
                  {product.usesRichText
                    .split('\n')
                    .map((line) => line.trim())
                    .filter(Boolean)
                    .map((line, i) => (
                      <li key={i}>{line}</li>
                    ))}
                </ul>
              )}
            </section>
          )}

          {/* 5. Finishes Available rows (left square diagram + right text & charge note) */}
          {isMaterial && finishes.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-xl font-bold text-white vb-heading-rule">
                Finishes Available
              </h2>
              <div className="divide-y divide-white/10 border border-white/10 bg-[var(--bg-panel)]">
                {finishes.map((fin, idx) => {
                  const thumb = fin.diagramUrl || fin.imageUrl;
                  const sType = fin.surchargeType;
                  const sVal = fin.surchargeValue || 0;
                  let chargeNote = 'There is no charge for this finish.';
                  if (sType === 'ask') {
                    chargeNote = 'Additional charge, ask us';
                  } else if (sType && sType !== 'none' && sVal > 0) {
                    chargeNote =
                      sType === 'per_sqm'
                        ? `+£${sVal.toFixed(2)} per m²`
                        : sType === 'per_item'
                        ? `+£${sVal.toFixed(2)} per item`
                        : `+${sVal}% surcharge`;
                  } else if (fin.surchargeGbp && fin.surchargeGbp > 0) {
                    chargeNote = `+£${fin.surchargeGbp.toFixed(2)} per item`;
                  } else if (fin.surchargePerSqm && fin.surchargePerSqm > 0) {
                    chargeNote = `+£${fin.surchargePerSqm.toFixed(2)} per m²`;
                  }

                  return (
                    <div key={`${fin.name}-${idx}`} className="p-4 flex items-start gap-4">
                      {thumb && (
                        <img
                          src={thumb}
                          alt={fin.name}
                          className="w-20 h-20 object-cover border border-white/10 shrink-0"
                        />
                      )}
                      <div className="flex-1 space-y-1">
                        <div className="text-sm font-bold text-white">{fin.name}</div>
                        {fin.description && (
                          <p className="text-xs text-[var(--text-soft)] leading-relaxed">
                            {fin.description}
                          </p>
                        )}
                        <div
                          className={`text-xs font-semibold ${
                            sType === 'ask' ? 'text-amber-300' : 'text-[var(--success)]'
                          }`}
                        >
                          {chargeNote}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* 6. What You Get (Hardware) */}
          {!isMaterial && product.whatYouGet && product.whatYouGet.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-xl font-bold text-white vb-heading-rule">What You Get</h2>
              <ul className="space-y-1.5 text-sm text-[var(--text-soft)] list-disc pl-5">
                {product.whatYouGet.map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            </section>
          )}

          {/* 7. Specification Table (--bg-th headers, --bg-panel cells) */}
          {!isMaterial &&
            product.specTable &&
            product.specTable.rows &&
            product.specTable.rows.length > 0 && (() => {
              const hiddenCols = new Set(product.specTable.hiddenVariantIds || []);
              const visibleCols = Object.entries(product.specTable.values || {}).filter(
                ([colName]) => !hiddenCols.has(colName)
              );
              return (
                <section className="space-y-3">
                  <h2 className="text-xl font-bold text-white vb-heading-rule">Specification</h2>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-[var(--bg-th)] text-white">
                          <th className="px-[9.1px] py-[6.5px] font-bold">Specification</th>
                          {visibleCols.map(([colName]) => (
                            <th key={colName} className="px-[9.1px] py-[6.5px] font-bold">
                              {colName}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/10">
                        {product.specTable.rows.map((specName, rowIdx) => (
                          <tr key={`${specName}-${rowIdx}`} className="bg-[var(--bg-panel)]">
                            <td className="px-[9.1px] py-[6.5px] font-semibold text-white">
                              {specName}
                            </td>
                            {visibleCols.map(([colName, vals]) => (
                              <td
                                key={colName}
                                className="px-[9.1px] py-[6.5px] text-[var(--text-soft)]"
                              >
                                {vals?.[rowIdx] || '—'}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              );
            })()}

          {/* 8. Alternative Products (Hardware) */}
          {!isMaterial && (product.alternatives?.introHtml || alternativeProducts.length > 0) && (
            <section className="space-y-3">
              <h2 className="text-xl font-bold text-white vb-heading-rule">
                Have You Seen Our Alternative Products?
              </h2>
              {product.alternatives?.introHtml && (
                <div
                  className="vb-rich-text text-sm"
                  dangerouslySetInnerHTML={{ __html: product.alternatives.introHtml }}
                />
              )}
              {alternativeProducts.length > 0 && (
                <ul className="space-y-1.5 text-xs">
                  {alternativeProducts.map((alt) => (
                    <li key={alt.id || alt.slug}>
                      <Link
                        href={
                          alt.kind === 'material'
                            ? `/materials/${encodeURIComponent(alt.slug || alt.id || '')}`
                            : `/product/${encodeURIComponent(alt.slug || alt.id || '')}`
                        }
                        className="vb-link font-semibold"
                      >
                        {alt.title}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}

          {/* 9. Typed Extra Content Sections */}
          {(product.contentSections || [])
            .slice()
            .sort((a, b) => (a.order ?? 99) - (b.order ?? 99))
            .map((sec, idx) => {
              const secType = sec.type || 'richText';
              return (
                <section key={`${sec.title}-${idx}`} className="space-y-2.5">
                  {sec.title && (
                    <h2 className="text-xl font-bold text-white vb-heading-rule">{sec.title}</h2>
                  )}
                  {secType === 'bullets' && Array.isArray(sec.items) && (
                    <ul className="space-y-1.5 text-sm text-[var(--text-soft)] list-disc pl-5">
                      {sec.items.filter(Boolean).map((it, i) => (
                        <li key={i}>{it}</li>
                      ))}
                    </ul>
                  )}
                  {secType === 'numbered' && Array.isArray(sec.items) && (
                    <ol className="space-y-1.5 text-sm text-[var(--text-soft)] list-decimal pl-5">
                      {sec.items.filter(Boolean).map((it, i) => (
                        <li key={i}>{it}</li>
                      ))}
                    </ol>
                  )}
                  {secType === 'imageTable' && (
                    <div className="space-y-3">
                      {sec.imageUrl && (
                        <img
                          src={sec.imageUrl}
                          alt={sec.title || 'Diagram'}
                          className="max-w-full max-h-72 object-contain border border-white/10 bg-[var(--bg-panel)] p-2"
                        />
                      )}
                      {Array.isArray(sec.table) && sec.table.length > 0 && (
                        <div className="overflow-x-auto">
                          <table className="w-full text-left border-collapse text-xs">
                            <thead>
                              <tr className="bg-[var(--bg-th)] text-white">
                                {sec.table[0].map((hdr, cIdx) => (
                                  <th key={cIdx} className="px-[9.1px] py-[6.5px] font-bold">
                                    {hdr}
                                  </th>
                                ))}
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-white/10">
                              {sec.table.slice(1).map((row, rIdx) => (
                                <tr key={rIdx} className="bg-[var(--bg-panel)]">
                                  {row.map((cell, cIdx) => (
                                    <td
                                      key={cIdx}
                                      className="px-[9.1px] py-[6.5px] text-[var(--text-soft)]"
                                    >
                                      {cell || '—'}
                                    </td>
                                  ))}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  )}
                  {secType === 'linkList' && Array.isArray(sec.productIds) && (
                    <ul className="space-y-1.5 text-xs">
                      {sec.productIds.map((pid) => {
                        const matched = allProducts.find((p) => p.id === pid || p.slug === pid);
                        if (!matched) return null;
                        return (
                          <li key={pid}>
                            <Link
                              href={
                                matched.kind === 'material'
                                  ? `/materials/${encodeURIComponent(matched.slug || matched.id || '')}`
                                  : `/product/${encodeURIComponent(matched.slug || matched.id || '')}`
                              }
                              className="vb-link font-semibold"
                            >
                              {matched.title}
                            </Link>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                  {secType === 'richText' && sec.html && (
                    <div
                      className="vb-rich-text text-sm leading-relaxed"
                      dangerouslySetInnerHTML={{ __html: sec.html }}
                    />
                  )}
                </section>
              );
            })}

          {/* 10. Notice (Both kinds) */}
          {product.noticeRichText && (
            <section className="space-y-2.5">
              <h2 className="text-xl font-bold text-white vb-heading-rule">Notice</h2>
              <div
                className="vb-rich-text text-sm leading-relaxed"
                dangerouslySetInnerHTML={{ __html: product.noticeRichText }}
              />
            </section>
          )}

          {/* 11. Material Artwork Link & 5x5 Price Matrix */}
          {isMaterial && (
            <section className="space-y-2.5">
              <h2 className="text-xl font-bold text-white vb-heading-rule">Artwork</h2>
              <p className="text-sm text-[var(--text-soft)]">
                Please view our{' '}
                <Link href="/artwork/requirements" className="vb-link font-semibold">
                  Artwork Requirements
                </Link>{' '}
                guide for bleed, resolution, and safe-area instructions before uploading print-ready files.
              </p>
            </section>
          )}

          {materialMatrixGrid && (
            <section className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 vb-heading-rule">
                <h2 className="text-xl font-bold text-white">Price Matrix</h2>
                <div className="flex items-center gap-1.5 text-xs">
                  <button
                    type="button"
                    onClick={() => setMatrixUnit('m')}
                    className={`px-2.5 py-1 rounded-[3.9px] font-bold cursor-pointer ${
                      matrixUnit === 'm'
                        ? 'bg-[var(--accent)] text-white'
                        : 'bg-[var(--bg-panel)] border border-white/15 text-[var(--text-soft)]'
                    }`}
                  >
                    Metres
                  </button>
                  <button
                    type="button"
                    onClick={() => setMatrixUnit('ft')}
                    className={`px-2.5 py-1 rounded-[3.9px] font-bold cursor-pointer ${
                      matrixUnit === 'ft'
                        ? 'bg-[var(--accent)] text-white'
                        : 'bg-[var(--bg-panel)] border border-white/15 text-[var(--text-soft)]'
                    }`}
                  >
                    Feet
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-center border-collapse text-xs">
                  <thead>
                    <tr className="bg-[var(--bg-th)] text-white">
                      <th className="px-2.5 py-2 font-bold">W \ H</th>
                      {materialMatrixGrid.sizes.map((h) => (
                        <th key={h} className="px-2.5 py-2 font-bold">
                          {h}
                          {materialMatrixGrid.unit}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/10">
                    {materialMatrixGrid.sizes.map((w) => (
                      <tr key={w} className="bg-[var(--bg-panel)]">
                        <th className="px-2.5 py-2 bg-[var(--bg-th)] text-white font-bold">
                          {w}
                          {materialMatrixGrid.unit}
                        </th>
                        {materialMatrixGrid.sizes.map((h) => {
                          const price = materialMatrixGrid.cells[`${w}x${h}`] ?? 0;
                          return (
                            <td key={h} className="px-2.5 py-2">
                              <button
                                type="button"
                                onClick={() => {
                                  setMatUnit(materialMatrixGrid.unit);
                                  setMatWidth(String(w));
                                  setMatHeight(String(h));
                                }}
                                className="text-[var(--text-soft)] hover:text-[var(--accent)] font-semibold cursor-pointer"
                                title={`Use ${w}${materialMatrixGrid.unit} × ${h}${materialMatrixGrid.unit} in calculator`}
                              >
                                £{price.toFixed(2)}
                              </button>
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </div>
      </div>

      {/* Full-Width Related Products Row (4 tiles max) */}
      {relatedProducts.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-xl font-bold text-white vb-heading-rule">Related Products</h2>
          <div className="grid grid-cols-1 min-[600px]:grid-cols-2 min-[900px]:grid-cols-3 min-[1200px]:grid-cols-4 gap-4">
            {relatedProducts.slice(0, 4).map((rp) => (
              <ProductTile key={rp.id || rp.slug} product={rp} />
            ))}
          </div>
        </section>
      )}

      {/* Auto-Populated Replacement Graphics Row (Hardware) */}
      {!isMaterial && replacementProducts.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-xl font-bold text-white vb-heading-rule">Replacement Graphics</h2>
          <div className="grid grid-cols-1 min-[600px]:grid-cols-2 min-[900px]:grid-cols-3 min-[1200px]:grid-cols-4 gap-4">
            {replacementProducts.map((rep) => (
              <ProductTile key={rep.id || rep.slug} product={rep} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
