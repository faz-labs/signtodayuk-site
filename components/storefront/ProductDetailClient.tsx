'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Product } from '@/lib/types';
import {
  cleanOptionDisplayName,
  generateDynamicPriceMatrix,
} from '@/lib/pricingEngine';
import { useCallMe } from './CallMeContext';
import { useStorefront } from './StorefrontContext';
import { ProductTile } from './ProductTile';
import { FileDown, Check, Calculator } from 'lucide-react';

interface ProductDetailClientProps {
  product: Product;
  relatedProducts?: Product[];
  forceMaterialView?: boolean;
}

export function ProductDetailClient({
  product,
  relatedProducts = [],
  forceMaterialView = false,
}: ProductDetailClientProps) {
  const router = useRouter();
  const { openCallMe } = useCallMe();
  const { settings, setSelectedMaterialSlug, setBreadcrumbs } = useStorefront();

  const isMaterial = forceMaterialView || product.kind === 'material';
  const basketEnabled = process.env.NEXT_PUBLIC_ENABLE_BASKET === 'true';

  const galleryImages = useMemo(() => {
    const imgs = [
      ...(Array.isArray(product.images) ? product.images : []),
      ...(product.imageUrl ? [product.imageUrl] : []),
    ].filter(Boolean);
    return Array.from(new Set(imgs));
  }, [product]);

  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [selectedVariantIdx, setSelectedVariantIdx] = useState(0);
  const [qty, setQty] = useState<number>(product.minQuantity || 1);
  const [highlightSelectedTemplates, setHighlightSelectedTemplates] = useState(true);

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

  useEffect(() => {
    setBreadcrumbs([
      { label: 'Home', href: '/' },
      ...(product.category
        ? [
            {
              label: product.category,
              href: `/category/${encodeURIComponent(product.category)}`,
            },
          ]
        : []),
      { label: product.title },
    ]);
    if (isMaterial) {
      setSelectedMaterialSlug(product.slug || product.id || '');
    }
    return () => {
      setBreadcrumbs(null);
    };
  }, [product, isMaterial, setBreadcrumbs, setSelectedMaterialSlug]);

  const variants = Array.isArray(product.variants) ? product.variants : [];
  const hasVariants = variants.length > 0;
  const activeVariant = hasVariants ? variants[selectedVariantIdx] || variants[0] : null;

  // Fallback price calculation for tiers/matrix products
  const matrixRows = useMemo(() => {
    if (hasVariants || isMaterial) return [];
    return generateDynamicPriceMatrix(
      product.price,
      selectedOptions,
      1,
      undefined,
      product.minQuantity || 1,
      product.maxSameDayQuantity,
      Boolean(product.customFields?.length),
      product.maxQuantity,
      product.maxNextDayQuantity,
      product.sameDayIncreasePercent,
      product.nextDayIncreasePercent,
      product.quantityTiers,
      product.variantQuantityTiers,
      product.customFields,
      product.priceMatrix
    );
  }, [hasVariants, isMaterial, product, selectedOptions]);

  const selectedMatrixRow = useMemo(() => {
    if (matrixRows.length === 0) return null;
    return matrixRows.find((r) => r.quantity === qty) || matrixRows[0];
  }, [matrixRows, qty]);

  const activeUnitPrice = activeVariant
    ? activeVariant.priceGbp
    : selectedMatrixRow
    ? selectedMatrixRow.standard.price
    : product.pricePerSqm || product.price || 0;

  const totalQuotePrice = activeVariant
    ? Number((activeVariant.priceGbp * qty).toFixed(2))
    : selectedMatrixRow
    ? selectedMatrixRow.standard.price
    : Number((activeUnitPrice * qty).toFixed(2));

  const handleRequestQuote = () => {
    const params = new URLSearchParams({
      product: product.title,
      qty: String(qty),
    });
    if (activeVariant) {
      params.set('variant', activeVariant.name);
      params.set('estGbp', totalQuotePrice.toFixed(2));
    } else if (selectedMatrixRow) {
      params.set('estGbp', selectedMatrixRow.standard.price.toFixed(2));
    }
    router.push(`/quote?${params.toString()}`);
  };

  const handleCallMeWithSpecs = () => {
    openCallMe(product.title, {
      ...(activeVariant ? { Variant: activeVariant.name } : {}),
      Quantity: String(qty),
      ...selectedOptions,
      ...(totalQuotePrice > 0 ? { 'Estimated Price': `£${totalQuotePrice.toFixed(2)} + Delivery & VAT` } : {}),
    });
  };

  const profitEnabled =
    Boolean(product.profitTable?.enabled) &&
    (product.profitTable?.rows?.length || 0) > 0 &&
    settings.showProfitTables !== false;

  const finishes = Array.isArray(product.finishes) ? product.finishes : [];
  const templates = Array.isArray(product.artworkTemplates) ? product.artworkTemplates : [];

  return (
    <div className="space-y-6">
      {/* Top 2-Half Product / Material Detail Block */}
      <section className="bg-[var(--bg-card-2)] border border-white/10 p-4 sm:p-5">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
          {/* Left: Large Image Gallery + Thumbnail Strip */}
          <div className="md:col-span-6 space-y-2.5">
            <div className="aspect-square w-full bg-[var(--bg-panel)] border border-white/10 overflow-hidden flex items-center justify-center">
              {galleryImages[activeImageIdx] ? (
                <img
                  src={galleryImages[activeImageIdx]}
                  alt={product.title}
                  className="w-full h-full object-contain"
                />
              ) : (
                <span className="text-xs text-[var(--text-dim)]">{product.title}</span>
              )}
            </div>

            {galleryImages.length > 1 && (
              <div className="flex flex-wrap gap-2">
                {galleryImages.map((img, idx) => (
                  <button
                    key={`${img}-${idx}`}
                    type="button"
                    onClick={() => setActiveImageIdx(idx)}
                    className={`h-14 w-14 border overflow-hidden cursor-pointer ${
                      idx === activeImageIdx
                        ? 'border-[var(--accent)] ring-1 ring-[var(--accent)]'
                        : 'border-white/15 opacity-75 hover:opacity-100'
                    }`}
                  >
                    <img src={img} alt={`${product.title} view ${idx + 1}`} className="h-full w-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Right: Title/Logo, Strapline, Price/Variants, CTA */}
          <div className="md:col-span-6 space-y-4">
            <div className="border-b border-white/15 pb-3 space-y-1.5">
              {product.logoImageUrl ? (
                <img
                  src={product.logoImageUrl}
                  alt={product.title}
                  className="h-12 w-auto object-contain mb-1"
                />
              ) : null}
              <h1 className="text-2xl font-extrabold text-white leading-tight">
                {product.title}
              </h1>
              {(product.strapline || product.description) && (
                <p className="text-[13px] text-[var(--text-muted)]">
                  {product.strapline || product.description}
                </p>
              )}
            </div>

            {isMaterial ? (
              /* MATERIAL VIEW PRICE BOX (Section 5.5) */
              <div className="bg-[var(--bg-panel)] border border-[var(--accent)] p-4 space-y-3">
                <div>
                  <span className="text-xs uppercase tracking-wider text-[var(--text-subtle)] block">
                    Trade Material Rate
                  </span>
                  <div className="flex items-baseline gap-2 mt-0.5">
                    <span className="text-2xl font-extrabold text-[var(--accent)]">
                      £{(product.pricePerSqm || product.price || 0).toFixed(2)}
                    </span>
                    <span className="text-xs text-white font-semibold">
                      per sqm + Delivery and VAT
                    </span>
                  </div>
                  {product.minChargeGbp && product.minChargeGbp > 0 && (
                    <p className="text-[11px] text-[var(--text-subtle)] mt-1">
                      Minimum order charge: £{product.minChargeGbp.toFixed(2)}
                    </p>
                  )}
                </div>

                <div className="p-2.5 bg-[var(--bg-card-2)] text-xs text-[var(--text-muted)] flex items-start gap-2">
                  <Calculator className="h-4 w-4 text-[var(--accent)] shrink-0 mt-0.5" />
                  <span>
                    This material is preselected in the <strong>Price Calculator</strong> in the sidebar. Enter your width, height, and finish to calculate an instant price.
                  </span>
                </div>

                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    onClick={handleRequestQuote}
                    className="px-5 py-2.5 bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-bold rounded-xs cursor-pointer"
                  >
                    Request Trade Quote
                  </button>
                  <button
                    type="button"
                    onClick={handleCallMeWithSpecs}
                    className="px-4 py-2.5 bg-[var(--bg-card)] hover:bg-[var(--bg-card-3)] text-white text-xs font-bold rounded-xs cursor-pointer"
                  >
                    Call Me Back
                  </button>
                </div>
              </div>
            ) : (
              /* PRODUCT VIEW VARIANT SELECTOR / OPTIONS (Section 5.4) */
              <div className="space-y-3">
                {hasVariants ? (
                  <div className="space-y-1.5">
                    <div className="text-xs font-bold uppercase tracking-wider text-[var(--text-subtle)]">
                      Select Option / Size
                    </div>
                    <div className="divide-y divide-white/10 border border-white/15 bg-[var(--bg-panel)]">
                      {variants.map((v, idx) => {
                        const isSelected = idx === selectedVariantIdx;
                        return (
                          <label
                            key={`${v.name}-${idx}`}
                            onClick={() => setSelectedVariantIdx(idx)}
                            className={`flex items-center justify-between gap-3 p-2.5 cursor-pointer transition-colors ${
                              isSelected
                                ? 'bg-[var(--accent)]/20 border-l-4 border-l-[var(--accent)]'
                                : 'hover:bg-white/5'
                            }`}
                          >
                            <div className="flex items-start gap-2.5">
                              <input
                                type="radio"
                                name="productVariant"
                                checked={isSelected}
                                onChange={() => setSelectedVariantIdx(idx)}
                                className="mt-1 accent-[#ff8a14]"
                              />
                              <div>
                                <div className="text-[13px] font-bold text-white">{v.name}</div>
                                {v.description && (
                                  <div className="text-[11px] text-[var(--text-subtle)]">
                                    {v.description}
                                  </div>
                                )}
                              </div>
                            </div>
                            <div className="text-right shrink-0">
                              <span className="text-sm font-extrabold text-[var(--accent)]">
                                £{v.priceGbp.toFixed(2)}
                              </span>
                            </div>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <>
                    {(product.customFields || []).map((cf) => (
                      <div key={cf.id || cf.name}>
                        <label className="block text-xs font-bold text-white mb-1">
                          {cf.name}
                        </label>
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
                    ))}

                    {matrixRows.length > 0 && (
                      <div>
                        <label className="block text-xs font-bold text-white mb-1">
                          Quantity
                        </label>
                        <select
                          value={selectedMatrixRow?.quantity || qty}
                          onChange={(e) => setQty(parseInt(e.target.value, 10) || 1)}
                          className="w-full h-9 px-2.5 bg-[var(--bg-panel)] border border-white/15 text-white text-xs rounded-xs"
                        >
                          {matrixRows.map((row) => (
                            <option key={row.quantity} value={row.quantity}>
                              {row.quantity} units — £{row.standard.price.toFixed(2)}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </>
                )}

                {/* Quantity + Action Row */}
                <div className="bg-[var(--bg-panel)] border border-white/15 p-3.5 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    {hasVariants && (
                      <div className="flex items-center gap-2">
                        <label className="text-xs font-bold text-white">Qty:</label>
                        <select
                          value={qty}
                          onChange={(e) => setQty(parseInt(e.target.value, 10) || 1)}
                          className="h-9 px-2.5 bg-[var(--bg-card-2)] border border-white/15 text-white text-xs rounded-xs"
                        >
                          {[1, 2, 3, 4, 5, 10, 15, 20, 25, 50].map((n) => (
                            <option key={n} value={n}>
                              {n}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    <div className="text-right ml-auto">
                      <span className="text-xl font-extrabold text-[var(--accent)]">
                        {totalQuotePrice > 0 ? `£${totalQuotePrice.toFixed(2)}` : 'POA'}
                      </span>
                      <div className="text-[11px] text-[var(--text-subtle)]">
                        plus delivery and VAT
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={handleRequestQuote}
                      className="flex-1 py-2.5 px-4 bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white font-bold text-xs rounded-xs cursor-pointer"
                    >
                      {basketEnabled ? 'Add to Basket' : 'Request Quote'}
                    </button>
                    <button
                      type="button"
                      onClick={handleCallMeWithSpecs}
                      className="py-2.5 px-4 bg-[var(--bg-card)] hover:bg-[var(--bg-card-3)] text-white font-bold text-xs rounded-xs cursor-pointer"
                    >
                      Call Me Back
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Product / Material Overview */}
      {(product.overviewRichText || (product.features && product.features.length > 0) || product.description) && (
        <section className="bg-[var(--bg-card-2)] border border-white/10 p-4 sm:p-5 space-y-3">
          <h2 className="text-[19.5px] font-bold text-white border-b border-white/15 pb-2">
            {isMaterial ? 'Material Overview' : 'Product Overview'}
          </h2>

          {product.features && product.features.length > 0 && (
            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[13px] text-[var(--text-muted)]">
              {product.features.map((feat, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <Check className="h-4 w-4 text-[var(--success)] shrink-0 mt-0.5" />
                  <span>{feat}</span>
                </li>
              ))}
            </ul>
          )}

          {product.overviewRichText ? (
            <div
              className="vb-rich-text text-[13px]"
              dangerouslySetInnerHTML={{ __html: product.overviewRichText }}
            />
          ) : (
            product.description && (
              <p className="text-[13px] text-[var(--text-muted)] leading-relaxed">
                {product.description}
              </p>
            )
          )}
        </section>
      )}

      {/* Material Uses & Finishes Available (Section 5.5) */}
      {isMaterial && product.usesRichText && (
        <section className="bg-[var(--bg-card-2)] border border-white/10 p-4 sm:p-5 space-y-3">
          <h2 className="text-[19.5px] font-bold text-white border-b border-white/15 pb-2">
            Uses for {product.title}
          </h2>
          <div
            className="vb-rich-text text-[13px]"
            dangerouslySetInnerHTML={{ __html: product.usesRichText }}
          />
        </section>
      )}

      {isMaterial && finishes.length > 0 && (
        <section className="bg-[var(--bg-card-2)] border border-white/10 p-4 sm:p-5 space-y-3">
          <h2 className="text-[19.5px] font-bold text-white border-b border-white/15 pb-2">
            Finishes Available
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
            {finishes.map((fin, idx) => {
              const hasCharge =
                (fin.surchargeGbp && fin.surchargeGbp > 0) ||
                (fin.surchargePerSqm && fin.surchargePerSqm > 0);
              return (
                <div
                  key={`${fin.name}-${idx}`}
                  className="bg-[var(--bg-panel)] border border-white/10 p-3 space-y-2"
                >
                  {fin.imageUrl && (
                    <img
                      src={fin.imageUrl}
                      alt={fin.name}
                      className="w-full h-28 object-cover rounded-xs"
                    />
                  )}
                  <div className="font-bold text-white text-[13px]">{fin.name}</div>
                  {fin.description && (
                    <p className="text-xs text-[var(--text-muted)]">{fin.description}</p>
                  )}
                  <div className="text-[11px] font-bold text-[var(--success)]">
                    {hasCharge
                      ? `+£${(fin.surchargeGbp || 0).toFixed(2)}${
                          fin.surchargePerSqm ? ` / +£${fin.surchargePerSqm.toFixed(2)} per sqm` : ''
                        }`
                      : 'No additional charge'}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Artwork Templates Table (Section 5.4) */}
      {templates.length > 0 && (
        <section className="bg-[var(--bg-card-2)] border border-white/10 p-4 sm:p-5 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-white/15 pb-2">
            <h2 className="text-[19.5px] font-bold text-white">Artwork Templates</h2>
            {hasVariants && (
              <label className="flex items-center gap-2 text-xs text-[var(--text-muted)] cursor-pointer">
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
                <tr className="bg-[var(--bg-panel)] text-white border-b border-white/15">
                  <th className="py-2 px-3">Size / Variant</th>
                  <th className="py-2 px-3 text-center">INDD</th>
                  <th className="py-2 px-3 text-center">AI</th>
                  <th className="py-2 px-3 text-center">EPS</th>
                  <th className="py-2 px-3 text-center">PDF</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {templates.map((tpl, idx) => {
                  const isHighlighted =
                    highlightSelectedTemplates &&
                    activeVariant &&
                    tpl.variantName.toLowerCase().trim() ===
                      activeVariant.name.toLowerCase().trim();
                  return (
                    <tr
                      key={`${tpl.variantName}-${idx}`}
                      className={
                        isHighlighted
                          ? 'bg-[var(--accent)]/20 text-white font-bold'
                          : 'bg-[var(--bg-card-3)] text-[var(--text-muted)]'
                      }
                    >
                      <td className="py-2 px-3">{tpl.variantName}</td>
                      {(['indd', 'ai', 'eps', 'pdf'] as const).map((fmt) => (
                        <td key={fmt} className="py-2 px-3 text-center">
                          {tpl[fmt] ? (
                            <a
                              href={tpl[fmt]}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-2 py-1 bg-[var(--bg-panel)] hover:bg-[var(--accent)] text-white rounded-xs font-bold uppercase text-[10px]"
                            >
                              <FileDown className="h-3 w-3" />
                              {fmt}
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

          <div className="text-xs text-[var(--text-subtle)]">
            Need help preparing your print file?{' '}
            <Link
              href={product.setupGuideUrl || '/artwork-guides'}
              className="text-[var(--accent)] font-bold hover:underline"
            >
              Read our artwork setup guidance &raquo;
            </Link>
          </div>
        </section>
      )}

      {/* Profit Potential Tables (Section 5.4) */}
      {profitEnabled && product.profitTable?.rows && (
        <section className="bg-[var(--bg-card-2)] border border-white/10 p-4 sm:p-5 space-y-4">
          <h2 className="text-[19.5px] font-bold text-white border-b border-white/15 pb-2">
            Trade Profit Potential
          </h2>
          <div className="space-y-4">
            {product.profitTable.rows.map((row, idx) => {
              const matchedVariant = variants.find(
                (v) => v.name.toLowerCase().trim() === row.variantName.toLowerCase().trim()
              );
              const cost = matchedVariant ? matchedVariant.priceGbp : product.price || 0;
              const profitInternet = Math.max(0, row.internet - cost);
              const profitAverage = Math.max(0, row.average - cost);
              const profitRetail = Math.max(0, row.localRetail - cost);

              return (
                <div key={`${row.variantName}-${idx}`} className="overflow-x-auto">
                  <div className="text-xs font-bold text-white mb-1.5">
                    {row.variantName} (Trade Cost: £{cost.toFixed(2)})
                  </div>
                  <table className="w-full text-center border-collapse text-xs">
                    <thead>
                      <tr className="bg-[var(--bg-panel)] text-white">
                        <th className="py-2 px-3 text-left">Metric</th>
                        <th className="py-2 px-3 bg-[#d97706] text-white">Internet Price</th>
                        <th className="py-2 px-3 bg-[#65a30d] text-white">Average Price</th>
                        <th className="py-2 px-3 bg-[#4d7c0f] text-white">Local Retail</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr className="bg-[var(--bg-card-3)] text-white border-b border-white/10">
                        <td className="py-2 px-3 text-left font-bold">You Charge</td>
                        <td className="py-2 px-3 font-bold">£{row.internet.toFixed(2)}</td>
                        <td className="py-2 px-3 font-bold">£{row.average.toFixed(2)}</td>
                        <td className="py-2 px-3 font-bold">£{row.localRetail.toFixed(2)}</td>
                      </tr>
                      <tr className="bg-[var(--bg-panel)] text-[var(--success)] font-extrabold">
                        <td className="py-2 px-3 text-left text-white">Your Profit</td>
                        <td className="py-2 px-3">£{profitInternet.toFixed(2)}</td>
                        <td className="py-2 px-3">£{profitAverage.toFixed(2)}</td>
                        <td className="py-2 px-3">£{profitRetail.toFixed(2)}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Related Products Grid */}
      {relatedProducts.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-[19.5px] font-bold text-white border-b border-white/15 pb-1.5">
            Related Products
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-0">
            {relatedProducts.slice(0, 4).map((rp) => (
              <ProductTile key={rp.id || rp.slug} product={rp} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
