export {
  calculatePerSqmPrice,
  convertToMm,
  STANDARD_PAPER_SIZES_MM,
  generateDynamicPriceMatrix,
  cleanOptionDisplayName,
} from './pricingEngine';

import { Product, ProductVariantItem } from './types';
import { calculatePerSqmPrice, convertToMm, generateDynamicPriceMatrix } from './pricingEngine';

export interface MaterialMatrixGrid {
  unit: 'm' | 'ft';
  sizes: number[];
  cells: Record<string, number>;
}

/**
 * Generates a W × H price matrix directly from a material's per-m² rate.
 * Defaults to 1..5 m or 3..15 ft (step 3) matching Venture Banners.
 */
export function generateMaterialPriceMatrix(params: {
  pricePerSqm: number;
  unit?: 'm' | 'ft';
  sizes?: number[];
  minChargeGbp?: number;
  minChargeSqm?: number;
}): MaterialMatrixGrid {
  const unit = params.unit === 'ft' ? 'ft' : 'm';
  const defaultSizes = unit === 'ft' ? [3, 6, 9, 12, 15] : [1, 2, 3, 4, 5];
  const sizes =
    Array.isArray(params.sizes) && params.sizes.length > 0
      ? unit === 'ft'
        ? params.sizes.map((m) => Math.max(1, Math.round(m * 3)))
        : params.sizes
      : defaultSizes;

  const cells: Record<string, number> = {};
  for (const w of sizes) {
    for (const h of sizes) {
      const wMm = convertToMm(w, unit);
      const hMm = convertToMm(h, unit);
      const res = calculatePerSqmPrice({
        widthMm: wMm,
        heightMm: hMm,
        qty: 1,
        pricePerSqm: params.pricePerSqm,
        minCharge: params.minChargeGbp,
        minChargeSqm: params.minChargeSqm,
      });
      cells[`${w}x${h}`] = res.totalGbp;
    }
  }
  return { unit, sizes, cells };
}

/**
 * Recomputes a hardware product's total quote price server-side from its
 * configured variants (optionally with tiers), 2D price matrix, or quantity tiers.
 */
export function calculateHardwareProductPrice(params: {
  product: Product;
  variantId?: string;
  variantName?: string;
  qty: number;
  selectedOptions?: Record<string, string>;
}): { unitPriceGbp: number; totalGbp: number; matchedVariant?: ProductVariantItem } {
  const { product, variantId, variantName, qty, selectedOptions = {} } = params;
  const safeQty = Math.max(1, Math.floor(Number(qty) || 1));

  if (Array.isArray(product.variants) && product.variants.length > 0) {
    const matched =
      product.variants.find(
        (v) =>
          (variantId && (v.id === variantId || v.sku === variantId)) ||
          (variantName && v.name.toLowerCase() === variantName.toLowerCase())
      ) || product.variants[0];

    if (Array.isArray(matched.tiers) && matched.tiers.length > 0) {
      const matrix = generateDynamicPriceMatrix(
        matched.priceGbp || product.price,
        selectedOptions,
        1,
        undefined,
        safeQty,
        undefined,
        false,
        undefined,
        undefined,
        product.sameDayIncreasePercent,
        product.nextDayIncreasePercent,
        matched.tiers
      );
      const tierRow = matrix.find((r) => r.quantity === safeQty) || matrix[0];
      if (tierRow) {
        return {
          unitPriceGbp: Number((tierRow.standard.price / safeQty).toFixed(2)),
          totalGbp: Number(tierRow.standard.price.toFixed(2)),
          matchedVariant: matched,
        };
      }
    }

    const totalGbp = Number(((matched.priceGbp || 0) * safeQty).toFixed(2));
    return {
      unitPriceGbp: Number((matched.priceGbp || 0).toFixed(2)),
      totalGbp,
      matchedVariant: matched,
    };
  }

  const matrix = generateDynamicPriceMatrix(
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

  if (matrix.length > 0) {
    const row = matrix.find((r) => r.quantity === safeQty) || matrix[0];
    return {
      unitPriceGbp: Number((row.standard.price / row.quantity).toFixed(2)),
      totalGbp: Number(row.standard.price.toFixed(2)),
    };
  }

  const unit = Number(product.discountedPrice || product.price || 0);
  return {
    unitPriceGbp: Number(unit.toFixed(2)),
    totalGbp: Number((unit * safeQty).toFixed(2)),
  };
}
