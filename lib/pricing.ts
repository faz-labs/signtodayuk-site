export {
  calculatePerSqmPrice,
  convertToMm,
  STANDARD_PAPER_SIZES_MM,
  generateDynamicPriceMatrix,
  cleanOptionDisplayName,
} from './pricingEngine';

import {
  MaterialFinishOption,
  MaterialFinishSection,
  PriceBreakdownLine,
  Product,
  ProductVariantItem,
} from './types';
import {
  calculatePerSqmPrice,
  convertToMm,
  DimensionUnit,
  generateDynamicPriceMatrix,
} from './pricingEngine';

export interface MaterialMatrixGrid {
  unit: 'm' | 'ft';
  sizes: number[];
  cells: Record<string, number>;
}

/**
 * Generates a W × H price matrix directly from a material's per-m² rate.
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
 * Formats the bottom-right orange card price label per Product UI Spec §9 & CMS Spec §1.5.
 * Returns '' for quote-only products or when price label source is 'none'.
 */
export function formatCardPriceLabel(product?: Product | null): string {
  if (!product) return '';
  if (product.hidePrice || product.hidePriceTable) return '';

  const cfg = product.card?.priceLabel;
  if (cfg?.source === 'none') return '';

  const isMaterial = product.kind === 'material';
  let numericPrice = 0;

  if (cfg?.source === 'fixed' && typeof cfg.value === 'number' && cfg.value > 0) {
    numericPrice = cfg.value;
  } else if (isMaterial) {
    numericPrice =
      typeof product.pricePerSqm === 'number' && product.pricePerSqm > 0
        ? product.pricePerSqm
        : product.price || 0;
  } else {
    const activeVariantPrices = (product.variants || [])
      .filter((v) => v && v.isActive !== false && typeof v.priceGbp === 'number' && v.priceGbp > 0)
      .map((v) => v.priceGbp);
    if (activeVariantPrices.length > 0) {
      numericPrice = Math.min(...activeVariantPrices);
    } else {
      numericPrice = product.basePrice || product.fromPrice || product.price || 0;
    }
  }

  if (!numericPrice || numericPrice <= 0) return '';

  const prefix =
    cfg?.prefix !== undefined
      ? cfg.prefix.trim()
      : isMaterial
      ? ''
      : 'From';
  const suffix =
    cfg?.suffix !== undefined
      ? cfg.suffix.trim()
      : isMaterial
      ? 'per m²'
      : (product.fromPriceSuffix || '').trim();

  const priceStr = `£${numericPrice.toFixed(2)}`;
  return [prefix, priceStr, suffix].filter(Boolean).join(' ');
}

/**
 * Normalizes a material product's finish sections.
 * Falls back cleanly to wrapping legacy `finishes[]` into a single "Edge Finish" section.
 */
export function normalizeMaterialFinishSections(product: Product): MaterialFinishSection[] {
  if (Array.isArray(product.finishSections) && product.finishSections.length > 0) {
    return product.finishSections
      .slice()
      .sort((a, b) => (a.order ?? 99) - (b.order ?? 99))
      .map((sec) => ({
        ...sec,
        options: (sec.options || [])
          .slice()
          .sort((a, b) => (a.order ?? 99) - (b.order ?? 99)),
      }));
  }

  if (Array.isArray(product.finishes) && product.finishes.length > 0) {
    return [
      {
        id: 'edge-finish',
        title: 'Edge Finish',
        type: 'single',
        required: false,
        perEdge: true,
        order: 0,
        options: product.finishes.map((fin, idx) => {
          const charge: MaterialFinishOption['charge'] =
            fin.surchargeType === 'per_sqm' ||
            fin.surchargeType === 'per_item' ||
            fin.surchargeType === 'per_metre_edge' ||
            fin.surchargeType === 'ask'
              ? fin.surchargeType
              : fin.surchargePerSqm && fin.surchargePerSqm > 0
              ? 'per_sqm'
              : fin.surchargeGbp && fin.surchargeGbp > 0
              ? 'per_item'
              : 'none';
          const value =
            fin.surchargeValue ??
            (charge === 'per_sqm'
              ? fin.surchargePerSqm
              : charge === 'per_item'
              ? fin.surchargeGbp
              : 0) ??
            0;
          return {
            id: fin.id || `fin_${idx}`,
            title: fin.name,
            description: fin.description,
            iconUrl: fin.diagramUrl || fin.imageUrl,
            showOnPage: true,
            charge,
            value,
            isDefault: Boolean(fin.isDefault ?? idx === 0),
            order: fin.order ?? idx,
          };
        }),
      },
    ];
  }

  return [];
}

/**
 * Calculates eyelet count for standard spacing along the banner perimeter (minimum 4 corners).
 * Example: 2m × 1m (6000mm perimeter) at 1000mm spacing = 6 eyelets.
 */
export function calculateEyeletCount(
  widthMm: number,
  heightMm: number,
  spacingMm: number = 1000
): number {
  if (!Number.isFinite(widthMm) || widthMm <= 0 || !Number.isFinite(heightMm) || heightMm <= 0) {
    return 0;
  }
  const safeSpacing = spacingMm > 0 ? spacingMm : 1000;
  const perimeterMm = 2 * (widthMm + heightMm);
  return Math.max(4, Math.ceil(perimeterMm / safeSpacing));
}

export interface MaterialDrawerPricingInput {
  product: Product;
  width?: number;
  height?: number;
  unit?: Exclude<DimensionUnit, 'paper'>;
  widthMm?: number;
  heightMm?: number;
  qty?: number;
  /** Map of sectionId -> selected optionId or optionId[] */
  finishes?: Record<string, string | string[]>;
  /** Optional legacy finishName/finishId string */
  finishName?: string;
  finishId?: string;
  /** Optional per-edge finish selections when "Different edge finishes" is checked */
  perEdgeFinishes?: {
    top?: string;
    left?: string;
    right?: string;
    bottom?: string;
  };
}

export interface MaterialDrawerPricingResult {
  status: 'ok' | 'no_price' | 'ask';
  areaSqm: number;
  billableAreaSqm: number;
  widthMm: number;
  heightMm: number;
  eyeletCount: number;
  qty: number;
  unit: number | null;
  total: number | null;
  minChargeApplied: boolean;
  exceedsLimit: boolean;
  limitMessage?: string;
  breakdown: PriceBreakdownLine[];
}

/**
 * Full server & drawer pricing calculation for per-m² Materials with grouped finish sections,
 * per-edge finishes, min area, min charge, and eyelet estimation (Product CMS Spec §5).
 */
export function calculateMaterialDrawerPrice(
  input: MaterialDrawerPricingInput
): MaterialDrawerPricingResult {
  const { product } = input;
  const qty = Math.max(1, Math.floor(Number(input.qty) || 1));
  const unitType = input.unit || 'mm';
  const widthMm =
    typeof input.widthMm === 'number' && input.widthMm > 0
      ? input.widthMm
      : convertToMm(Number(input.width) || 0, unitType);
  const heightMm =
    typeof input.heightMm === 'number' && input.heightMm > 0
      ? input.heightMm
      : convertToMm(Number(input.height) || 0, unitType);

  const pricePerSqm =
    typeof product.pricePerSqm === 'number' && product.pricePerSqm > 0
      ? product.pricePerSqm
      : product.price || 0;

  if (pricePerSqm <= 0 || widthMm <= 0 || heightMm <= 0) {
    return {
      status: 'no_price',
      areaSqm: 0,
      billableAreaSqm: 0,
      widthMm,
      heightMm,
      eyeletCount: 0,
      qty,
      unit: null,
      total: null,
      minChargeApplied: false,
      exceedsLimit: false,
      breakdown: [],
    };
  }

  const maxWidthMm = Number(product.maxWidthMm) || 0;
  const maxHeightMm = Number(product.maxHeightMm) || 0;
  const exceedsLimit =
    (maxWidthMm > 0 && widthMm > maxWidthMm) || (maxHeightMm > 0 && heightMm > maxHeightMm);
  const limitMessage = exceedsLimit
    ? `Maximum size supported is ${maxWidthMm > 0 ? `${maxWidthMm}mm W` : 'unlimited'} × ${maxHeightMm > 0 ? `${maxHeightMm}mm H` : 'unlimited'}.`
    : undefined;

  const widthM = widthMm / 1000;
  const heightM = heightMm / 1000;
  const rawArea = widthM * heightM;
  const minAreaSqm = Math.max(0, Number(product.minChargeSqm) || 0);
  const billableArea = minAreaSqm > 0 ? Math.max(rawArea, minAreaSqm) : rawArea;
  const perimeterM = 2 * (widthM + heightM);

  const baseUnitCost = billableArea * pricePerSqm;
  const areaDisplay = Number(billableArea.toFixed(2));
  const breakdown: PriceBreakdownLine[] = [
    {
      label: `${product.title} ${areaDisplay}m²`,
      amount: Number(baseUnitCost.toFixed(2)),
      status: 'ok',
    },
  ];

  const sections = normalizeMaterialFinishSections(product);
  const optionById = new Map<string, MaterialFinishOption>();
  sections.forEach((sec) => {
    sec.options.forEach((opt) => optionById.set(opt.id, opt));
  });

  let finishUnitCharges = 0;
  let hasAsk = false;

  const applyOptionCharge = (opt: MaterialFinishOption, edgeLengthM?: number, edgeLabel?: string) => {
    const val = Math.max(0, Number(opt.value) || 0);
    const label = edgeLabel ? `${opt.title} (${edgeLabel})` : opt.title;
    if (opt.charge === 'ask') {
      hasAsk = true;
      breakdown.push({ label, amount: null, status: 'ask' });
      return;
    }
    if (opt.charge === 'none' || val <= 0) {
      return;
    }
    let chargeAmt = 0;
    if (opt.charge === 'per_sqm') {
      chargeAmt = billableArea * val;
    } else if (opt.charge === 'per_item') {
      chargeAmt = val;
    } else if (opt.charge === 'per_metre_edge') {
      chargeAmt = (edgeLengthM ?? perimeterM) * val;
    }
    if (chargeAmt > 0) {
      finishUnitCharges += chargeAmt;
      breakdown.push({ label, amount: Number(chargeAmt.toFixed(2)), status: 'ok' });
    }
  };

  // Apply per-edge finishes if specified
  const perEdge = input.perEdgeFinishes;
  const hasPerEdge = Boolean(
    perEdge && (perEdge.top || perEdge.left || perEdge.right || perEdge.bottom)
  );
  if (hasPerEdge && perEdge) {
    const edgeSpecs: Array<{ key: 'top' | 'left' | 'right' | 'bottom'; lenM: number; lbl: string }> = [
      { key: 'top', lenM: widthM, lbl: 'Top' },
      { key: 'bottom', lenM: widthM, lbl: 'Bottom' },
      { key: 'left', lenM: heightM, lbl: 'Left' },
      { key: 'right', lenM: heightM, lbl: 'Right' },
    ];
    const appliedOnceIds = new Set<string>();
    edgeSpecs.forEach(({ key, lenM, lbl }) => {
      const optId = perEdge[key];
      if (!optId) return;
      const opt = optionById.get(optId);
      if (!opt) return;
      if (opt.charge === 'per_metre_edge') {
        applyOptionCharge(opt, lenM, lbl);
      } else if (!appliedOnceIds.has(opt.id)) {
        appliedOnceIds.add(opt.id);
        applyOptionCharge(opt);
      }
    });
  }

  // Apply section finish selections
  if (input.finishes && typeof input.finishes === 'object') {
    sections.forEach((sec) => {
      if (hasPerEdge && sec.perEdge) return;
      const rawSel = input.finishes?.[sec.id];
      if (!rawSel) return;
      const ids = Array.isArray(rawSel) ? rawSel : [rawSel];
      ids.forEach((optId) => {
        const opt = sec.options.find((o) => o.id === optId || o.title === optId);
        if (opt) applyOptionCharge(opt);
      });
    });
  } else if (input.finishId || input.finishName) {
    // Legacy single finish lookup
    const target = (input.finishId || input.finishName || '').trim().toLowerCase();
    for (const sec of sections) {
      const opt = sec.options.find(
        (o) => o.id.toLowerCase() === target || o.title.toLowerCase() === target
      );
      if (opt) {
        applyOptionCharge(opt);
        break;
      }
    }
  }

  const minCharge = Math.max(0, Number(product.minChargeGbp) || 0);
  const rawUnit = baseUnitCost + finishUnitCharges;
  const minChargeApplied = minCharge > 0 && rawUnit < minCharge;
  const effectiveUnit = minChargeApplied ? minCharge : rawUnit;
  const unitPrice = Number(effectiveUnit.toFixed(2));
  const totalPrice = Number((effectiveUnit * qty).toFixed(2));
  const eyeletCount = calculateEyeletCount(widthMm, heightMm, product.eyeletSpacingMm || 1000);

  return {
    status: hasAsk ? 'ask' : 'ok',
    areaSqm: Number(rawArea.toFixed(4)),
    billableAreaSqm: Number(billableArea.toFixed(4)),
    widthMm,
    heightMm,
    eyeletCount,
    qty,
    unit: unitPrice,
    total: totalPrice,
    minChargeApplied,
    exceedsLimit,
    limitMessage,
    breakdown,
  };
}

/**
 * Recomputes a hardware product's total quote price server-side from its
 * configured variants (optionally filtered by optionValues) or basePrice.
 */
export function calculateHardwareProductPrice(params: {
  product: Product;
  variantId?: string;
  variantName?: string;
  qty: number;
  selectedOptions?: Record<string, string>;
  optionValues?: Record<string, string>;
}): {
  status: 'ok' | 'no_price';
  unitPriceGbp: number;
  totalGbp: number;
  matchedVariant?: ProductVariantItem;
  breakdown: PriceBreakdownLine[];
} {
  const { product, variantId, variantName, qty, selectedOptions = {}, optionValues } = params;
  const safeQty = Math.max(1, Math.floor(Number(qty) || 1));

  const activeVariants = (product.variants || []).filter((v) => v && v.isActive !== false);

  if (activeVariants.length > 0) {
    let candidates = activeVariants;

    // Filter by optionValues / selectedOptions if optionGroups exist and values were provided
    const effectiveOptions =
      optionValues && Object.keys(optionValues).length > 0
        ? optionValues
        : selectedOptions && Object.keys(selectedOptions).length > 0
        ? selectedOptions
        : undefined;

    if (
      effectiveOptions &&
      Array.isArray(product.optionGroups) &&
      product.optionGroups.length > 0
    ) {
      candidates = activeVariants.filter((v) => {
        if (!v.optionValues) return false;
        return Object.entries(effectiveOptions).every(([grpId, optId]) => {
          return !optId || v.optionValues?.[grpId] === optId;
        });
      });

      if (candidates.length === 0) {
        return {
          status: 'no_price',
          unitPriceGbp: 0,
          totalGbp: 0,
          breakdown: [],
        };
      }
    }

    const matched =
      (variantId
        ? candidates.find((v) => v.id === variantId || v.sku === variantId || v.name === variantId)
        : undefined) ||
      (variantName
        ? candidates.find((v) => v.name.toLowerCase().trim() === variantName.toLowerCase().trim())
        : undefined) ||
      (product.defaultVariantId
        ? candidates.find((v) => v.id === product.defaultVariantId || v.name === product.defaultVariantId)
        : undefined) ||
      candidates[0];

    if (!matched) {
      return { status: 'no_price', unitPriceGbp: 0, totalGbp: 0, breakdown: [] };
    }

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
        const total = Number(tierRow.standard.price.toFixed(2));
        const unit = Number((total / safeQty).toFixed(2));
        return {
          status: 'ok',
          unitPriceGbp: unit,
          totalGbp: total,
          matchedVariant: matched,
          breakdown: [{ label: `${matched.name} × ${safeQty}`, amount: total, status: 'ok' }],
        };
      }
    }

    const unit = Number((matched.priceGbp || 0).toFixed(2));
    if (unit <= 0) {
      return { status: 'no_price', unitPriceGbp: 0, totalGbp: 0, matchedVariant: matched, breakdown: [] };
    }
    const total = Number((unit * safeQty).toFixed(2));
    return {
      status: 'ok',
      unitPriceGbp: unit,
      totalGbp: total,
      matchedVariant: matched,
      breakdown: [{ label: `${matched.name} × ${safeQty}`, amount: total, status: 'ok' }],
    };
  }

  // Fallback for hardware product with 0 variants (basePrice / single price)
  const unit = Number((product.basePrice ?? product.discountedPrice ?? product.price ?? 0).toFixed(2));
  if (unit <= 0) {
    return { status: 'no_price', unitPriceGbp: 0, totalGbp: 0, breakdown: [] };
  }
  const total = Number((unit * safeQty).toFixed(2));
  return {
    status: 'ok',
    unitPriceGbp: unit,
    totalGbp: total,
    breakdown: [{ label: `${product.title} × ${safeQty}`, amount: total, status: 'ok' }],
  };
}

export interface UnifiedServerPriceResult {
  status: 'ok' | 'no_price' | 'ask';
  quoteOnly?: boolean;
  pricingMode: 'variants' | 'per_sqm';
  qty: number;
  unit: number | null;
  total: number | null;
  areaSqm?: number;
  eyeletCount?: number;
  exceedsLimit?: boolean;
  limitMessage?: string;
  variantName?: string;
  breakdown: PriceBreakdownLine[];
}

/**
 * Unified server-side pricer shared by POST /api/price and POST /api/inquiries.
 */
export function calculateProductPriceServer(input: {
  product: Product;
  variantId?: string;
  variantName?: string;
  optionValues?: Record<string, string>;
  qty?: number;
  width?: number;
  height?: number;
  unit?: Exclude<DimensionUnit, 'paper'>;
  widthMm?: number;
  heightMm?: number;
  finishes?: Record<string, string | string[]>;
  finishId?: string;
  finishName?: string;
  perEdgeFinishes?: { top?: string; left?: string; right?: string; bottom?: string };
}): UnifiedServerPriceResult {
  const { product } = input;
  const qty = Math.max(1, Math.floor(Number(input.qty) || 1));
  const isMaterial = product.kind === 'material';

  if (product.hidePrice || product.hidePriceTable) {
    return {
      status: 'ok',
      quoteOnly: true,
      pricingMode: isMaterial ? 'per_sqm' : 'variants',
      qty,
      unit: null,
      total: null,
      breakdown: [],
    };
  }

  if (isMaterial) {
    const res = calculateMaterialDrawerPrice({
      product,
      width: input.width,
      height: input.height,
      unit: input.unit,
      widthMm: input.widthMm,
      heightMm: input.heightMm,
      qty,
      finishes: input.finishes,
      finishId: input.finishId,
      finishName: input.finishName,
      perEdgeFinishes: input.perEdgeFinishes,
    });
    return {
      status: res.status,
      pricingMode: 'per_sqm',
      qty: res.qty,
      unit: res.unit,
      total: res.total,
      areaSqm: res.billableAreaSqm,
      eyeletCount: res.eyeletCount,
      exceedsLimit: res.exceedsLimit,
      limitMessage: res.limitMessage,
      breakdown: res.breakdown,
    };
  }

  const hw = calculateHardwareProductPrice({
    product,
    variantId: input.variantId,
    variantName: input.variantName,
    qty,
    optionValues: input.optionValues,
  });

  return {
    status: hw.status,
    pricingMode: 'variants',
    qty,
    unit: hw.status === 'ok' ? hw.unitPriceGbp : null,
    total: hw.status === 'ok' ? hw.totalGbp : null,
    variantName: hw.matchedVariant?.name,
    breakdown: hw.breakdown,
  };
}
