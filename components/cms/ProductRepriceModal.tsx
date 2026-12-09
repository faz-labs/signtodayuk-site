'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Product } from '@/lib/types';
import { repriceProductData } from '@/lib/productImportEngine';
import { getAdminAuthHeaders } from '@/lib/auth-context';
import {
  TrendUp,
  Sparkle,
  ArrowRight,
} from '@phosphor-icons/react';

interface ProductRepriceModalProps {
  product: Product | null;
  isOpen: boolean;
  onClose: () => void;
  onSaveRepriced: (repricedProduct: Product) => Promise<void>;
}

export function ProductRepriceModal({
  product,
  isOpen,
  onClose,
  onSaveRepriced,
}: ProductRepriceModalProps) {
  const [fullProduct, setFullProduct] = useState<Product | null>(product);
  const [loadingFull, setLoadingFull] = useState(false);
  const [multiplier, setMultiplier] = useState<string>('1.30');
  const [floorPrice, setFloorPrice] = useState<string>('');
  const [scaleFinishes, setScaleFinishes] = useState<boolean>(false);
  const [isSaving, setIsSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    if (!product || !isOpen) {
      setFullProduct(product);
      return;
    }

    setFullProduct(product);
    if (product.priceMultiplier) {
      setMultiplier(String(product.priceMultiplier));
    } else {
      setMultiplier('1.30');
    }
    setFloorPrice('');
    setScaleFinishes(false);
    setNotice(null);

    // Hydrate full product from server API so external pricingData (variants > 10, matrices) is always loaded
    const key = product.slug || product.id;
    if (key) {
      setLoadingFull(true);
      getAdminAuthHeaders()
        .then((headers) => fetch(`/api/admin/products/${encodeURIComponent(key)}`, { headers }))
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (active && data?.product) {
            setFullProduct(data.product);
          }
        })
        .catch(() => {})
        .finally(() => {
          if (active) setLoadingFull(false);
        });
    }

    return () => {
      active = false;
    };
  }, [product, isOpen]);

  const activeProduct = fullProduct || product;
  const parsedMultiplier = parseFloat(multiplier) || 1.0;
  const parsedFloor = floorPrice ? parseFloat(floorPrice) : undefined;

  const repricedProduct = useMemo(() => {
    if (!activeProduct) return null;
    return repriceProductData(activeProduct, parsedMultiplier, parsedFloor, scaleFinishes);
  }, [activeProduct, parsedMultiplier, parsedFloor, scaleFinishes]);

  const handleApply = async () => {
    if (!repricedProduct) return;
    setIsSaving(true);
    setNotice(null);
    try {
      const slugOrId = repricedProduct.slug || repricedProduct.id;
      if (slugOrId) {
        const headers = await getAdminAuthHeaders();
        const res = await fetch(`/api/admin/products/${encodeURIComponent(slugOrId)}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', ...headers },
          body: JSON.stringify(repricedProduct),
        });
        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          throw new Error(errData.error || 'Server update failed.');
        }
      }
      await onSaveRepriced(repricedProduct);
      onClose();
    } catch (err: any) {
      setNotice(`Failed to apply repricing: ${err.message || String(err)}`);
    } finally {
      setIsSaving(false);
    }
  };

  if (!activeProduct) return null;

  const isMaterial = activeProduct.kind === 'material';
  const originalPrice = isMaterial
    ? activeProduct.pricePerSqm || activeProduct.price || 0
    : activeProduct.fromPrice || activeProduct.basePrice || activeProduct.price || 0;
  const newPrice = isMaterial
    ? repricedProduct?.pricePerSqm || repricedProduct?.price || 0
    : repricedProduct?.fromPrice || repricedProduct?.basePrice || repricedProduct?.price || 0;
  const ventureVariants = activeProduct.variants || [];
  const variantTierKeys = Object.keys(activeProduct.variantQuantityTiers || {});

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Reprice Product (${activeProduct.title})`}
      maxWidth="2xl"
    >
      <div className="space-y-5" data-testid="reprice-product-modal">
        {/* Info Box */}
        <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900 flex items-start gap-2">
          <Sparkle weight="fill" className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
          <span>
            Multiply the starting &ldquo;From&rdquo; / base price, ALL product variations, material per-m² rate, quantity tables, and price matrix by a factor (e.g. <strong>x1.30</strong> for +30%, or <strong>x0.90</strong> for -10%).
          </span>
        </div>

        {/* Input Parameters */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 bg-slate-50 border border-slate-200 rounded-xl">
          <div>
            <label className="block text-xs font-bold text-slate-800 mb-1">
              Price Multiplier Factor (e.g. 1.30 = +30%, 0.90 = -10%):
            </label>
            <div className="relative flex items-center">
              <span className="absolute left-3 text-slate-400 font-bold text-xs">x</span>
              <input
                type="number"
                step="0.01"
                min="0.1"
                max="10"
                value={multiplier}
                onChange={(e) => setMultiplier(e.target.value)}
                className="w-full h-10 pl-7 pr-3 rounded-lg border border-slate-300 text-sm font-bold text-slate-900 bg-white"
                data-testid="reprice-multiplier-input"
              />
            </div>
            <div className="flex flex-wrap gap-1.5 mt-2">
              {['0.90', '0.95', '1.10', '1.20', '1.30', '1.50'].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setMultiplier(preset)}
                  className={`px-2 py-0.5 rounded text-[11px] font-bold border transition-colors cursor-pointer ${
                    multiplier === preset ? 'bg-[#012169] text-white border-[#012169]' : 'bg-white text-slate-700 border-slate-300'
                  }`}
                >
                  x{preset}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-800 mb-1">
              Optional Price Floor (Never below £):
            </label>
            <div className="relative flex items-center">
              <span className="absolute left-3 text-slate-400 font-bold text-xs">£</span>
              <input
                type="number"
                step="0.01"
                placeholder="No floor limit"
                value={floorPrice}
                onChange={(e) => setFloorPrice(e.target.value)}
                className="w-full h-10 pl-7 pr-3 rounded-lg border border-slate-300 text-sm font-medium text-slate-900 bg-white"
                data-testid="reprice-floor-input"
              />
            </div>
            <span className="text-[10px] text-slate-500 mt-1 block">
              Guarantees no item, variation, or tier falls below this minimum charge.
            </span>
          </div>
        </div>

        {isMaterial && (
          <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={scaleFinishes}
              onChange={(e) => setScaleFinishes(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300"
            />
            <span>Also multiply material finish surcharges (Lamination, Corner Holes, etc.)</span>
          </label>
        )}

        {/* Live Comparison Preview */}
        <div className="p-4 bg-white border border-slate-200 rounded-xl space-y-3">
          <div className="flex items-center justify-between">
            <h5 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Repricing Impact Preview
            </h5>
            {loadingFull && (
              <span className="text-[11px] font-semibold text-blue-600">
                Loading full variations...
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
            <div className="p-3 bg-slate-50 rounded-lg border">
              <div className="text-slate-400 text-[10px] font-bold uppercase">
                {isMaterial ? 'Rate per m²' : 'Starting / Base Price'}
              </div>
              <div className="flex items-center gap-2 mt-1">
                <span className="line-through text-slate-400">£{originalPrice.toFixed(2)}</span>
                <ArrowRight weight="bold" className="h-3 w-3 text-slate-400" />
                <span className="font-black text-emerald-700 text-sm">£{newPrice.toFixed(2)}</span>
              </div>
            </div>

            <div className="p-3 bg-slate-50 rounded-lg border">
              <div className="text-slate-400 text-[10px] font-bold uppercase">Product Variations</div>
              <div className="text-sm font-bold text-slate-800 mt-1">
                {ventureVariants.length > 0
                  ? `${ventureVariants.length} variation${ventureVariants.length === 1 ? '' : 's'}`
                  : `${variantTierKeys.length} legacy tables`}
              </div>
            </div>

            <div className="p-3 bg-slate-50 rounded-lg border">
              <div className="text-slate-400 text-[10px] font-bold uppercase">Price Matrix</div>
              <div className="text-sm font-bold text-slate-800 mt-1">
                {activeProduct.priceMatrix
                  ? `${Object.keys(activeProduct.priceMatrix.cells || {}).length} cells`
                  : 'None'}
              </div>
            </div>
          </div>

          {/* Variation Prices Comparison */}
          {ventureVariants.length > 0 && (
            <div className="border border-slate-200 rounded-lg overflow-hidden text-xs max-h-52 overflow-y-auto">
              <table className="w-full text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-700 font-bold sticky top-0">
                  <tr>
                    <th className="p-2">Variation</th>
                    <th className="p-2">Current</th>
                    <th className="p-2">
                      Repriced ({parsedMultiplier >= 1 ? '+' : ''}
                      {((parsedMultiplier - 1) * 100).toFixed(0)}%)
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {ventureVariants.slice(0, 12).map((v, idx) => {
                    const nextV = repricedProduct?.variants?.[idx];
                    return (
                      <tr key={v.id || `${v.name}-${idx}`}>
                        <td className="p-2 font-bold text-slate-900">{v.name}</td>
                        <td className="p-2 text-slate-600">£{(v.priceGbp || 0).toFixed(2)}</td>
                        <td className="p-2 font-bold text-emerald-700">
                          £{(nextV?.priceGbp || 0).toFixed(2)}
                        </td>
                      </tr>
                    );
                  })}
                  {ventureVariants.length > 12 && (
                    <tr>
                      <td colSpan={3} className="p-2 text-center text-[11px] text-slate-500">
                        + {ventureVariants.length - 12} more variations will also be updated
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}

          {/* Legacy Sample Tier Comparison */}
          {ventureVariants.length === 0 &&
            activeProduct.quantityTiers &&
            activeProduct.quantityTiers.length > 0 && (
              <div className="border border-slate-200 rounded-lg overflow-hidden text-xs">
                <table className="w-full text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-700 font-bold">
                    <tr>
                      <th className="p-2">Quantity</th>
                      <th className="p-2">Current Tier Price</th>
                      <th className="p-2">
                        Repriced ({parsedMultiplier >= 1 ? '+' : ''}
                        {((parsedMultiplier - 1) * 100).toFixed(0)}%)
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {activeProduct.quantityTiers.slice(0, 5).map((t, idx) => {
                      const newT = repricedProduct?.quantityTiers?.[idx];
                      return (
                        <tr key={idx}>
                          <td className="p-2 font-bold text-slate-900">{t.quantity}</td>
                          <td className="p-2 text-slate-600">
                            {t.price !== undefined
                              ? `£${Number(t.price).toFixed(2)}`
                              : `+${t.percentIncrease}%`}
                          </td>
                          <td className="p-2 font-bold text-emerald-700">
                            {newT?.price !== undefined
                              ? `£${Number(newT.price).toFixed(2)}`
                              : `+${newT?.percentIncrease}%`}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
        </div>

        {notice && (
          <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs font-bold text-red-700">
            {notice}
          </div>
        )}

        {/* Buttons */}
        <div className="flex items-center justify-between pt-3 border-t border-slate-200">
          <Button variant="outline" size="sm" onClick={onClose}>
            Cancel
          </Button>

          <Button
            variant="uk-blue"
            size="sm"
            disabled={isSaving || loadingFull}
            onClick={handleApply}
            data-testid="apply-reprice-btn"
          >
            <TrendUp weight="bold" className="h-4 w-4 mr-1.5" />
            <span>{isSaving ? 'Repricing Product...' : `Apply x${parsedMultiplier} Repricing`}</span>
          </Button>
        </div>
      </div>
    </Modal>
  );
}
