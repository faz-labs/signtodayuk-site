/**
 * Sign Today - Dynamic Print & Signage Pricing Engine
 * Supports formula-based matrix generation, per-sqm pricing, speed multipliers,
 * option modifiers, working-day due date calculation, and item/total weight estimations.
 */
import { QuantityTier, CustomField, PriceMatrixConfig } from '@/lib/types';
export interface DeliverySpeedOption {
  id: 'same_day' | 'next_day' | 'standard';
  title: string;
  subtitle: string;
  dueDate: string;
  multiplier: number;
}

export interface MatrixCellPrice {
  price: number;
  rrpPrice?: number;
  isDiscounted: boolean;
  unitPrice: number;
  isAvailable?: boolean;
}

export interface MatrixRow {
  quantity: number;
  sameDay: MatrixCellPrice;
  nextDay: MatrixCellPrice;
  standard: MatrixCellPrice;
}

// Standard ISO paper sizes in square meters
const SIZE_AREAS_M2: Record<string, number> = {
  a6: 0.105 * 0.148, // 0.01554 m²
  a5: 0.148 * 0.21,  // 0.03108 m²
  a4: 0.21 * 0.297,  // 0.06237 m²
  a3: 0.297 * 0.42,  // 0.12474 m²
  dl: 0.099 * 0.21,  // 0.02079 m²
  square: 0.148 * 0.148, // 0.0219 m²
  '85x55': 0.085 * 0.055, // 0.004675 m² (Business card)
};

/**
 * Helper to format a date with English ordinal suffix (e.g. "Tue, 3rd Nov" or "Sat, 7th Nov").
 */
export function formatOrdinalDate(d: Date, includeWeekday: boolean = true): string {
  const day = d.getDate();
  const month = d.toLocaleDateString('en-GB', { month: 'short' });
  const weekday = d.toLocaleDateString('en-GB', { weekday: 'short' });

  let suffix = 'th';
  if (day === 1 || day === 21 || day === 31) suffix = 'st';
  else if (day === 2 || day === 22) suffix = 'nd';
  else if (day === 3 || day === 23) suffix = 'rd';

  return includeWeekday ? `${weekday}, ${day}${suffix} ${month}` : `${day}${suffix} ${month}`;
}

/**
 * Calculates human-friendly working-day delivery dates (strictly skipping Saturday and Sunday).
 * - Same Day Express: next working day (e.g. weekday order -> next day; Friday/weekend order -> Monday).
 * - 1 Working Day (+1 working day due date): 2 full working days (e.g. Friday/weekend order -> Tuesday).
 * - 3-5 Working Days (+1 working day due date): 6 full working days (e.g. Friday/weekend order -> Monday of following week).
 * - Weekends (Saturday and Sunday) are strictly non-delivery and non-production days.
 */
export function getWorkingDueDates(baseDate: Date = new Date()): { sameDay: string; nextDay: string; standard: string } {
  const now = new Date(baseDate);

  function addWorkingDays(from: Date, count: number): Date {
    const cur = new Date(from);
    let added = 0;
    while (added < count) {
      cur.setDate(cur.getDate() + 1);
      const dow = cur.getDay();
      if (dow !== 0 && dow !== 6) {
        added++;
      }
    }
    return cur;
  }

  // 1. Same Day Express:
  // If today is a weekday, shows next day (e.g. Mon -> Tue, Tue -> Wed, Wed -> Thu, Thu -> Fri).
  // If today is Friday or weekend (Sat/Sun), strictly skips weekend and shows Monday.
  const sameDayDate = addWorkingDays(now, 1);

  // 2. 1 Working Day (+1 due date, strictly excluding Sat & Sun):
  // Friday/Saturday/Sunday order -> Tuesday (+2 working days).
  // Monday order -> Wednesday, etc.
  const nextDayDate = addWorkingDays(now, 2);

  // 3. 3-5 Working Days (+1 due date, strictly excluding Sat & Sun):
  // 5 working days + 1 = 6 working days.
  // Friday/Saturday/Sunday order -> Monday (skipping both weekends).
  const standardDate = addWorkingDays(now, 6);

  return {
    sameDay: formatOrdinalDate(sameDayDate),
    nextDay: formatOrdinalDate(nextDayDate),
    standard: formatOrdinalDate(standardDate),
  };
}

/**
 * Calculates item weight and total weight in grams/kg based on dimensions and GSM.
 */
export function calculatePrintWeight(
  sizeName: string,
  stockName: string,
  quantity: number,
  sets: number = 1
): { weightPerItemGrams: number; totalWeightKg: number } {
  const cleanSize = sizeName.toLowerCase().replace(/[^a-z0-9]/g, '');
  let areaM2 = 0.03108; // Default A5

  for (const [key, area] of Object.entries(SIZE_AREAS_M2)) {
    if (cleanSize.includes(key)) {
      areaM2 = area;
      break;
    }
  }

  // Extract GSM number (e.g. "150gsm Silk" -> 150)
  const gsmMatch = stockName.match(/(\d+)\s*gsm/i);
  const gsm = gsmMatch ? parseInt(gsmMatch[1], 10) : 150;

  // Weight in grams per single printed sheet
  const rawGramsPerItem = areaM2 * gsm;
  const weightPerItemGrams = Math.max(1, Math.round(rawGramsPerItem));

  // Total weight
  const totalWeightGrams = rawGramsPerItem * quantity * sets;
  const totalWeightKg = Number((totalWeightGrams / 1000).toFixed(3));

  return {
    weightPerItemGrams,
    totalWeightKg,
  };
}

/**
 * Extracts price modifiers (percentage or flat fee) from option text.
 * Supports:
 *   "+30%", "-30%", "+ 30%", "- 30%"
 *   "(+30%)", "(-30%)", "(+ 30%)", "(- 30%)"
 *   "A4 +30%", "A4 -30%", "A4 (+30%)", "A4 (-30%)", "A4 + 30%", "A4 - 30%"
 *   "Matt Lamination +£12.00", "Matt Lamination (+£12)", "Matt Lamination +£12"
 *   "2 Sets (+100%)", "3 Sets (+200%)"
 */
export function parseOptionModifier(optionText: string): { multiplier: number; flatAddon: number; unitAddon: number } {
  let multiplier = 1.0;
  let flatAddon = 0;
  let unitAddon = 0;

  if (!optionText) return { multiplier, flatAddon, unitAddon };

  // 1. Percentage match (Parenthesized e.g. "(+30%)", "(-20%)", "(+ 30%)", "(30%)")
  const parenPercentMatch = optionText.match(/\(\s*([+-]?)\s*(\d+(?:\.\d+)?)\s*%\s*\)/);
  if (parenPercentMatch) {
    const sign = parenPercentMatch[1] === '-' ? -1 : 1;
    const num = parseFloat(parenPercentMatch[2]);
    if (!isNaN(num)) {
      multiplier = Math.max(0.01, 1 + (sign * num) / 100);
    }
  } else {
    // Unparenthesized e.g. "+30%", "-30%", "+ 30%", "- 30%", "A4 +30%", "A4 -30%", "A4 - 20%"
    const unparenPercentMatch = optionText.match(/([+-]?)\s*(\d+(?:\.\d+)?)\s*%/);
    if (unparenPercentMatch) {
      const sign = unparenPercentMatch[1] === '-' ? -1 : 1;
      const num = parseFloat(unparenPercentMatch[2]);
      if (!isNaN(num)) {
        multiplier = Math.max(0.01, 1 + (sign * num) / 100);
      }
    }
  }

  // 2. Per-unit fee match (e.g. "+£9.00/ea", "+£9/unit", "(+£9.00/ea)", "+£9 each", "+£9 per unit")
  const unitMatch = optionText.match(/([+-]?)\s*[£$]\s*(\d+(?:\.\d+)?)\s*(?:\/|\s*per\s*)?(?:ea|unit|each|piece|item)/i);
  if (unitMatch) {
    const sign = unitMatch[1] === '-' ? -1 : 1;
    const num = parseFloat(unitMatch[2]);
    if (!isNaN(num)) {
      unitAddon = sign * num;
    }
  } else {
    // 3. Flat fee match (e.g. "(+£12.50)", "(+£12)", "+£12", "+ £12", "(-£5)")
    const parenFlatMatch = optionText.match(/\(\s*([+-]?)\s*[£$]\s*(\d+(?:\.\d+)?)\s*\)/);
    if (parenFlatMatch) {
      const sign = parenFlatMatch[1] === '-' ? -1 : 1;
      const num = parseFloat(parenFlatMatch[2]);
      if (!isNaN(num)) {
        flatAddon = sign * num;
      }
    } else {
      const unparenFlatMatch = optionText.match(/([+-])\s*[£$]\s*(\d+(?:\.\d+)?)/);
      if (unparenFlatMatch) {
        const sign = unparenFlatMatch[1] === '-' ? -1 : 1;
        const num = parseFloat(unparenFlatMatch[2]);
        if (!isNaN(num)) {
          flatAddon = sign * num;
        }
      }
    }
  }

  return { multiplier, flatAddon, unitAddon };
}

/**
 * Strips pricing modifiers (+30%, -30%, (+30%), +£12, +£9.00/ea, etc.) from option names
 * so the customer on the storefront NEVER sees pricing adjustment text (e.g. they see "A4" or "2000 x 1500mm").
 * The background pricing engine still uses the raw option value to compute the correct multiplier/add-on.
 */
export function cleanOptionDisplayName(optionText: string): string {
  if (!optionText) return '';
  let cleaned = optionText.trim();

  // Strip per-unit fee modifiers e.g. "(+£9.00/ea)", "+£9.00/ea", "+£9/unit", "+£9 each"
  cleaned = cleaned.replace(/\s*\(\s*[+-]?\s*[£$]\s*\d+(?:\.\d+)?\s*(?:\/|\s*per\s*)?(?:ea|unit|each|piece|item)\s*\)/gi, '');
  cleaned = cleaned.replace(/\s*[+-]?\s*[£$]\s*\d+(?:\.\d+)?\s*(?:\/|\s*per\s*)?(?:ea|unit|each|piece|item)/gi, '');

  // Strip parenthesized percentage modifiers e.g. "(+30%)", "(-30%)", "(+ 30%)", "(30%)"
  cleaned = cleaned.replace(/\s*\(\s*[+-]?\s*\d+(?:\.\d+)?\s*%\s*\)/gi, '');

  // Strip parenthesized flat fee modifiers e.g. "(+£12)", "(+£12.00)", "(+12)", "(-£5)"
  cleaned = cleaned.replace(/\s*\(\s*[+-]?\s*[£$]\s*\d+(?:\.\d+)?\s*\)/gi, '');
  cleaned = cleaned.replace(/\s*\(\s*\+\s*\d+(?:\.\d+)?\s*\)/gi, '');

  // Strip unparenthesized percentage modifiers e.g. "+30%", "-30%", "+ 30%", "- 30%"
  cleaned = cleaned.replace(/\s*[+-]\s*\d+(?:\.\d+)?\s*%/gi, '');

  // Strip unparenthesized flat fee modifiers e.g. "+£12", "+£12.00", "+ £12", "-£5"
  cleaned = cleaned.replace(/\s*[+-]\s*[£$]\s*\d+(?:\.\d+)?/gi, '');

  cleaned = cleaned.trim();

  // If the option was literally just "+30%" or "-30%" and cleaning made it blank,
  // return the original string so the dropdown option is not blank:
  if (!cleaned) {
    return optionText.trim();
  }

  return cleaned;
}

/**
 * Computes option modifiers.
 * For CMS configured custom fields, ONLY explicit modifiers (+30%, -30%, +£9.00/ea, etc.) written by the admin apply.
 * Generic fallbacks are only applied for legacy products with no CMS fields.
 */
export function getIndustryDefaultModifier(
  fieldName: string,
  optionValue: string,
  isCMSCustomField: boolean = false
): { multiplier: number; flatAddon: number; unitAddon: number } {
  // 1. Explicit modifier written in option text (+30%, -30%, +£12, +£9.00/ea) always takes precedence
  const explicit = parseOptionModifier(optionValue);
  if (explicit.multiplier !== 1 || explicit.flatAddon !== 0 || explicit.unitAddon !== 0) {
    return explicit;
  }

  // If this product uses CMS custom fields, do NOT inject hardcoded industry multipliers!
  // Options only affect price if the admin explicitly specified +X% or -X% or +£X.
  if (isCMSCustomField) {
    return { multiplier: 1.0, flatAddon: 0, unitAddon: 0 };
  }

  const f = fieldName.toLowerCase();
  const opt = optionValue.toLowerCase();

  // 2. Printed Sides (Fallback only)
  if (f.includes('side') || opt.includes('single sided') || opt.includes('double sided')) {
    if (opt.includes('double')) return { multiplier: 1.25, flatAddon: 0, unitAddon: 0 };
    return { multiplier: 1.0, flatAddon: 0, unitAddon: 0 };
  }

  // 3. Finished Size (Fallback only)
  if (f.includes('size')) {
    if (opt.includes('a6') || opt.includes('dl')) return { multiplier: 0.85, flatAddon: 0, unitAddon: 0 };
    if (opt.includes('a5')) return { multiplier: 1.0, flatAddon: 0, unitAddon: 0 };
    if (opt.includes('a4')) return { multiplier: 1.45, flatAddon: 0, unitAddon: 0 };
    if (opt.includes('a3')) return { multiplier: 1.95, flatAddon: 0, unitAddon: 0 };
  }

  // 4. Stock / Paper GSM (Fallback only)
  if (f.includes('stock') || f.includes('paper')) {
    if (opt.includes('130gsm')) return { multiplier: 0.95, flatAddon: 0, unitAddon: 0 };
    if (opt.includes('150gsm') || opt.includes('170gsm')) return { multiplier: 1.0, flatAddon: 0, unitAddon: 0 };
    if (opt.includes('250gsm') || opt.includes('300gsm')) return { multiplier: 1.18, flatAddon: 0, unitAddon: 0 };
    if (opt.includes('350gsm') || opt.includes('400gsm') || opt.includes('450gsm')) {
      return { multiplier: 1.35, flatAddon: 0, unitAddon: 0 };
    }
  }

  // 5. Lamination (Fallback only)
  if (f.includes('lamination') || f.includes('finish')) {
    if (opt.includes('no lamination') || opt.includes('none') || opt.includes('uncoated')) {
      return { multiplier: 1.0, flatAddon: 0, unitAddon: 0 };
    }
    if (opt.includes('matt') || opt.includes('gloss')) return { multiplier: 1.15, flatAddon: 12.0, unitAddon: 0 };
    if (opt.includes('soft touch') || opt.includes('velvet')) return { multiplier: 1.22, flatAddon: 16.0, unitAddon: 0 };
  }

  // 6. Embellishment (Fallback only)
  if (f.includes('embellish') || f.includes('foil') || f.includes('spot uv')) {
    if (opt.includes('no embellish') || opt.includes('none')) return { multiplier: 1.0, flatAddon: 0, unitAddon: 0 };
    if (opt.includes('foil') || opt.includes('spot uv')) return { multiplier: 1.25, flatAddon: 24.0, unitAddon: 0 };
  }

  return { multiplier: 1.0, flatAddon: 0, unitAddon: 0 };
}

/**
 * Standard default quantity tiers.
 */
export const DEFAULT_QUANTITY_TIERS = [25, 50, 100, 200, 250, 300, 500, 1000, 2500, 5000];

/**
 * Generates commercially viable quantity tiers dynamically based on product minQuantity and maxQuantity.
 * Handles products starting from 1 (banners, tablecloths, posters) up to 250,000,
 * as well as standard sheet/card products starting at 25 or 50.
 */
export function getProductQuantityTiers(
  minQty: number = 25,
  maxQty: number = 250000
): number[] {
  const safeMin = Math.max(1, Math.round(minQty || 25));
  const safeMax = Math.max(safeMin, Math.round(maxQty || 250000));

  let candidateTiers: number[] = [];

  if (safeMin <= 5) {
    // Low-volume items (PVC Banners, Signage, Canvases, Tablecloths, Posters)
    candidateTiers = [
      1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 15, 20, 25, 50, 75, 100, 150, 200, 250,
      500, 1000, 2500, 5000, 10000, 25000, 50000, 100000, 250000,
    ];
  } else {
    // High-volume sheet/card printing (Flyers, Leaflets, Business Cards, Booklets)
    candidateTiers = [
      25, 50, 75, 100, 150, 200, 250, 300, 500, 750, 1000, 1500, 2000, 2500,
      5000, 7500, 10000, 15000, 20000, 25000, 50000, 75000, 100000, 250000,
    ];
  }

  // Ensure safeMin and safeMax are candidates
  if (!candidateTiers.includes(safeMin)) {
    candidateTiers.push(safeMin);
  }
  if (!candidateTiers.includes(safeMax)) {
    candidateTiers.push(safeMax);
  }

  // Filter within [safeMin, safeMax]
  const filtered = candidateTiers.filter((q) => q >= safeMin && q <= safeMax);

  // If filtered is empty or doesn't have safeMin, ensure safeMin is present
  if (!filtered.includes(safeMin)) {
    filtered.unshift(safeMin);
  }
  // Ensure safeMax is explicitly included as the ceiling
  if (!filtered.includes(safeMax)) {
    filtered.push(safeMax);
  }

  // Ensure unique and sorted ascending
  return Array.from(new Set(filtered)).sort((a, b) => a - b);
}

/**
 * Computes base price for any given quantity based on explicit merchant-configured Quantity Tiers
 * or falls back to commercial bulk economies of scale logarithmic curve.
 */
export function getTierBasePrice(
  qty: number,
  tiers: QuantityTier[] | undefined,
  fallbackBasePrice: number,
  safeMin: number = 25
): number {
  if (!tiers || tiers.length === 0) {
    const scalingFactor = Math.pow(qty / safeMin, 0.42);
    return fallbackBasePrice * scalingFactor;
  }

  // Base tier is index 0
  const baseTier = tiers[0];
  const rawTier0Price =
    typeof baseTier.price === 'number' && !isNaN(baseTier.price) && baseTier.price > 0
      ? baseTier.price
      : typeof baseTier.price === 'string' && parseFloat(baseTier.price) > 0
      ? parseFloat(baseTier.price)
      : fallbackBasePrice;

  // Tier 0 price is the authoritative anchor for this tier table
  const anchorPrice = rawTier0Price;

  // Helper to compute exact standard price for a configured tier
  const getExactTierPrice = (t: QuantityTier, index: number): number => {
    if (index === 0) return anchorPrice;
    const pct =
      typeof t.percentIncrease === 'number'
        ? t.percentIncrease
        : typeof t.percentIncrease === 'string'
        ? parseFloat(t.percentIncrease)
        : NaN;
    if (!isNaN(pct)) {
      return Number((anchorPrice * (1 + pct / 100)).toFixed(2));
    }
    const fixedPrice =
      typeof t.price === 'number'
        ? t.price
        : typeof t.price === 'string'
        ? parseFloat(t.price)
        : NaN;
    if (!isNaN(fixedPrice) && fixedPrice > 0) {
      return fixedPrice;
    }
    // Proportional fallback
    const q = Number(t.quantity);
    const baseQ = Number(baseTier.quantity) || 1;
    return anchorPrice * Math.pow(q / baseQ, 0.42);
  };

  const numericQty = Number(qty);

  // 1. Exact match with a configured tier (type-safe comparison)
  const matchIdx = tiers.findIndex((t) => Number(t.quantity) === numericQty);
  if (matchIdx !== -1) {
    return getExactTierPrice(tiers[matchIdx], matchIdx);
  }

  // 2. Below first tier: pro-rate from first tier unit price
  const firstQty = Number(tiers[0].quantity) || safeMin;
  if (numericQty < firstQty) {
    const firstPrice = getExactTierPrice(tiers[0], 0);
    const unitPrice = firstPrice / Math.max(1, firstQty);
    return Math.max(1, unitPrice * numericQty);
  }

  // 3. Above last tier: pro-rate from last tier unit price
  const lastIdx = tiers.length - 1;
  const lastTier = tiers[lastIdx];
  const lastQty = Number(lastTier.quantity);
  if (numericQty > lastQty) {
    const lastPrice = getExactTierPrice(lastTier, lastIdx);
    const unitPrice = lastPrice / Math.max(1, lastQty);
    return unitPrice * numericQty;
  }

  // 4. In-between two tiers: interpolate linearly
  for (let i = 0; i < tiers.length - 1; i++) {
    const tLower = tiers[i];
    const tUpper = tiers[i + 1];
    const qLower = Number(tLower.quantity);
    const qUpper = Number(tUpper.quantity);
    if (numericQty >= qLower && numericQty <= qUpper) {
      const pLower = getExactTierPrice(tLower, i);
      const pUpper = getExactTierPrice(tUpper, i + 1);
      const span = qUpper - qLower;
      if (span <= 0) return pLower;
      const ratio = (numericQty - qLower) / span;
      return pLower + (pUpper - pLower) * ratio;
    }
  }

  return anchorPrice;
}

function normalizeKey(str: string): string {
  return String(str || '')
    .toLowerCase()
    .replace(/mm$|gsm$/, '')
    .replace(/-\d{1,2}$/, '')
    .replace(/[^a-z0-9]/g, '');
}

function normalizePrintToken(str: string): string {
  const s = String(str || '').toLowerCase().trim();
  if (s === 'dsp' || s === 'ds' || s === 'double' || s === 'double sided' || s === 'both sides') return 'dsp';
  if (s === 'ssp' || s === 'ss' || s === 'single' || s === 'single sided' || s === 'one side') return 'ssp';
  return s;
}

/**
 * Checks if a specific variant part/segment matches a selected option value.
 * e.g.
 * matchVariantPart("A6", "A6 (105 × 148 mm)") -> true
 * matchVariantPart("A6", "A5 (148 × 210 mm)") -> false
 * matchVariantPart("2000 x 1500mm", "2000 x 1200mm") -> false
 * matchVariantPart("2000 x 1500mm", "2000 x 1500mm") -> true
 * matchVariantPart("170gsm", "170gsm Silk") -> true
 * matchVariantPart("170gsm", "130gsm Gloss") -> false
 * matchVariantPart("DSP", "Double Sided (+10%)") -> true
 * matchVariantPart("DSP", "Single Sided") -> false
 */
function matchVariantPart(part: string, optionValue: string): boolean {
  const cleanPart = cleanOptionDisplayName(part).trim();
  const cleanOpt = cleanOptionDisplayName(optionValue).trim();
  if (!cleanPart || !cleanOpt) return false;

  // 1. Exact normalized match (e.g. "2000x1500" === "2000x1500")
  const normP = normalizeKey(cleanPart);
  const normO = normalizeKey(cleanOpt);
  if (normP && normO && normP === normO) return true;

  // 2. Print sides abbreviation match
  const printP = normalizePrintToken(cleanPart);
  const printO = normalizePrintToken(cleanOpt);
  if ((printP === 'dsp' || printP === 'ssp') && printP === printO) return true;

  // 3. Word boundary or standard prefix/token match
  // e.g. Part "A6" in "A6 (105 × 148 mm)", or "170gsm" in "170gsm Silk"
  const escapedP = cleanPart.toLowerCase().replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&');
  const wordRegex = new RegExp(`(^|[^a-z0-9])${escapedP}([^a-z0-9]|$)`, 'i');
  if (wordRegex.test(cleanOpt.toLowerCase())) {
    return true;
  }

  // 4. If cleanOpt starts with cleanPart (e.g. "A5" starts "A5 (148x210)") or vice versa
  if (
    cleanOpt.toLowerCase().startsWith(cleanPart.toLowerCase() + ' ') ||
    cleanOpt.toLowerCase().startsWith(cleanPart.toLowerCase() + '(') ||
    cleanPart.toLowerCase().startsWith(cleanOpt.toLowerCase() + ' ') ||
    cleanPart.toLowerCase().startsWith(cleanOpt.toLowerCase() + '(')
  ) {
    return true;
  }

  return false;
}

/**
 * Resolves the most specific matching quantity tier table from variantQuantityTiers.
 * Supports both single keys (e.g. "A6", "170gsm", "2000 x 1500mm") and compound multi-attribute keys
 * (e.g. "A6 - 170gsm - DSP", "A5 | 250gsm | Double Sided").
 */
export function resolveActiveVariantTiers(
  selectedOptions: Record<string, string>,
  variantQuantityTiers?: Record<string, QuantityTier[]>,
  defaultTiers?: QuantityTier[],
  customFields?: CustomField[]
): QuantityTier[] | undefined {
  if (!variantQuantityTiers || Object.keys(variantQuantityTiers).length === 0) {
    return defaultTiers;
  }

  const rawValues = Object.values(selectedOptions);
  const cleanValues = rawValues.map((v) => cleanOptionDisplayName(v).trim());

  // 1. Direct match: Exact full compound key match
  const fullCompoundKey = cleanValues.join(' - ');
  if (variantQuantityTiers[fullCompoundKey] && variantQuantityTiers[fullCompoundKey].length > 0) {
    return variantQuantityTiers[fullCompoundKey];
  }

  // 2. Direct single-option match
  for (const sVal of cleanValues) {
    if (variantQuantityTiers[sVal] && variantQuantityTiers[sVal].length > 0) {
      return variantQuantityTiers[sVal];
    }
  }

  // Pre-build field conflicts map if customFields is available
  // Maps each option name to its mutually exclusive sibling options in the same field
  const conflictingSiblings = new Map<string, string[]>();
  if (customFields && Array.isArray(customFields)) {
    for (const cf of customFields) {
      if (Array.isArray(cf.options) && cf.options.length > 1) {
        for (const opt of cf.options) {
          const cleanOpt = cleanOptionDisplayName(opt).trim().toLowerCase();
          const others = cf.options
            .filter((o) => o !== opt)
            .map((o) => cleanOptionDisplayName(o).trim().toLowerCase());
          conflictingSiblings.set(cleanOpt, others);
        }
      }
    }
  }

  let bestMatchedTiers = defaultTiers;
  let highestScore = 0;

  for (const [variantKey, vTiers] of Object.entries(variantQuantityTiers)) {
    if (!vTiers || vTiers.length === 0) continue;

    // Split compound key by explicit delimiters: ' - ' or ' | '
    // Note: Do NOT split commas or single slashes as they are common inside option names (e.g. "Gloss / Matt", "300gsm, White")
    const keyParts = variantKey
      .split(/\s+-\s+|\s*\|\s*/)
      .map((k) => k.trim())
      .filter(Boolean);

    // Conflict Check:
    // Does keyParts contain a sibling option from the same field as any user selection?
    // If so, this key explicitly belongs to a different variant option and must NOT match.
    let hasConflict = false;
    for (const userVal of rawValues) {
      const cleanU = cleanOptionDisplayName(userVal).trim().toLowerCase();
      const siblings = conflictingSiblings.get(cleanU);
      if (siblings && siblings.length > 0) {
        for (const sibling of siblings) {
          const matchingPartForSibling = keyParts.find((p) => matchVariantPart(p, sibling));
          if (matchingPartForSibling) {
            const normP = normalizeKey(matchingPartForSibling);
            const normS = normalizeKey(sibling);
            const normU = normalizeKey(userVal);

            // 1. Exact match to sibling while not matching user selection is a hard conflict
            if (normP === normS && normP !== normU) {
              hasConflict = true;
              break;
            }

            // 2. Key does not match user's selected value at all
            if (!keyParts.some((p) => matchVariantPart(p, userVal))) {
              hasConflict = true;
              break;
            }

            // 3. Sibling is a longer/more specific version of userVal and key matches sibling
            if (cleanOptionDisplayName(sibling).length > cleanOptionDisplayName(userVal).length) {
              hasConflict = true;
              break;
            }
          }
        }
      }
      if (hasConflict) break;
    }

    if (hasConflict) {
      continue;
    }

    // Direction A: All key parts match user selections (e.g. key has fewer parts than dropdowns)
    let allKeyPartsMatch = true;
    for (const part of keyParts) {
      if (!rawValues.some((optVal) => matchVariantPart(part, optVal))) {
        allKeyPartsMatch = false;
        break;
      }
    }

    // Direction B: All user selections match the key parts (e.g. key has extra supplier tags/suffixes)
    let allUserSelectionsMatch = true;
    for (const optVal of rawValues) {
      if (!keyParts.some((part) => matchVariantPart(part, optVal))) {
        allUserSelectionsMatch = false;
        break;
      }
    }

    let score = 0;
    if (allKeyPartsMatch && allUserSelectionsMatch) {
      // Perfect mutual match
      score = 1000 + keyParts.length;
    } else if (allKeyPartsMatch) {
      // Key is a clean subset of user choices (e.g. key is "A5 - 170gsm")
      score = 500 + keyParts.length;
    } else if (allUserSelectionsMatch) {
      // User choices are a subset of key (e.g. key has extra trailing supplier info)
      score = 200 + rawValues.length;
    } else if (customFields && customFields.length > 0) {
      // Non-conflicting partial match (verified safe from conflicting sibling options)
      let matchCount = 0;
      for (const optVal of rawValues) {
        if (keyParts.some((p) => matchVariantPart(p, optVal))) {
          matchCount++;
        }
      }
      if (matchCount > 0) {
        score = 50 + matchCount;
      }
    }

    if (score > highestScore) {
      highestScore = score;
      bestMatchedTiers = vTiers;
    }
  }

  return bestMatchedTiers;
}

/**
 * Process 2: Resolves pricing from a PriceMatrixConfig if configured.
 * Matches selected options against matrix primaryFieldId (and optional secondaryFieldId).
 * Returns the resolved column tiers and the field keys consumed by the matrix.
 */
export function resolvePriceMatrixTiers(
  selectedOptions: Record<string, string>,
  priceMatrix?: PriceMatrixConfig,
  customFields?: CustomField[]
): { tiers?: QuantityTier[]; matchedColumn?: string; consumedFieldKeys: Set<string> } {
  const consumedFieldKeys = new Set<string>();
  if (!priceMatrix || !Array.isArray(priceMatrix.columns) || priceMatrix.columns.length === 0 || !Array.isArray(priceMatrix.quantities) || priceMatrix.quantities.length === 0) {
    return { consumedFieldKeys };
  }

  let primaryVal = '';
  let secondaryVal = '';

  for (const [key, val] of Object.entries(selectedOptions)) {
    const cleanK = key.toLowerCase().trim();
    const cleanP = (priceMatrix.primaryFieldId || '').toLowerCase().trim();
    const cleanS = (priceMatrix.secondaryFieldId || '').toLowerCase().trim();

    const fieldObj = customFields?.find(
      (f) => f.id.toLowerCase() === cleanK || f.name.toLowerCase() === cleanK
    );

    const matchesPrimary =
      cleanK === cleanP ||
      (fieldObj && (fieldObj.id.toLowerCase() === cleanP || fieldObj.name.toLowerCase() === cleanP));

    const matchesSecondary =
      Boolean(cleanS) &&
      (cleanK === cleanS ||
        (fieldObj && (fieldObj.id.toLowerCase() === cleanS || fieldObj.name.toLowerCase() === cleanS)));

    if (matchesPrimary) {
      primaryVal = cleanOptionDisplayName(val).trim();
      consumedFieldKeys.add(key);
    } else if (matchesSecondary) {
      secondaryVal = cleanOptionDisplayName(val).trim();
      consumedFieldKeys.add(key);
    }
  }

  // Fallback: match by option value if key didn't match field id directly
  if (!primaryVal) {
    for (const [key, val] of Object.entries(selectedOptions)) {
      const cleanV = cleanOptionDisplayName(val).trim().toLowerCase();
      const colMatch = priceMatrix.columns.some((c) => c.toLowerCase().includes(cleanV));
      if (colMatch) {
        primaryVal = cleanOptionDisplayName(val).trim();
        consumedFieldKeys.add(key);
        break;
      }
    }
  }

  if (!primaryVal) {
    return { consumedFieldKeys };
  }

  // Look for target column in priceMatrix.columns with dash and whitespace normalization
  let matchedCol: string | undefined;

  const normalizeToken = (s: string) =>
    s
      .replace(/[\u2010-\u2015\u2212]/g, '-')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase();

  const normP = normalizeToken(primaryVal);
  const normS = secondaryVal ? normalizeToken(secondaryVal) : '';

  if (normS) {
    const compoundTarget1 = `${normP} - ${normS}`;
    const compoundTarget2 = `${normS} - ${normP}`;
    matchedCol = priceMatrix.columns.find((c) => {
      const lowC = normalizeToken(c);
      return lowC === compoundTarget1 || lowC === compoundTarget2;
    });
  }

  if (!matchedCol) {
    matchedCol = priceMatrix.columns.find((c) => {
      const lowC = normalizeToken(c);
      if (normS) {
        return (lowC.includes(normP) || normP.includes(lowC)) && (lowC.includes(normS) || normS.includes(lowC));
      }
      return lowC === normP || lowC.includes(normP) || normP.includes(lowC);
    });
  }

  if (!matchedCol) {
    return { consumedFieldKeys };
  }

  // Build QuantityTier[] from matrix cells (with case-insensitive / normalized cell coordinate fallback)
  const matrixTiers: QuantityTier[] = [];
  const cells = priceMatrix.cells || {};
  for (const qty of priceMatrix.quantities) {
    const cellKey = `${qty}__${matchedCol}`;
    let cellPrice = cells[cellKey];

    if (cellPrice === undefined || cellPrice === null) {
      // Fallback: case-insensitive cell key match
      const lowerCellKey = cellKey.toLowerCase();
      const directKey = Object.keys(cells).find((k) => k.toLowerCase() === lowerCellKey);
      if (directKey) {
        cellPrice = cells[directKey];
      }
    }

    if (typeof cellPrice === 'number' && cellPrice > 0) {
      matrixTiers.push({
        quantity: qty,
        price: cellPrice,
      });
    }
  }

  if (matrixTiers.length === 0) {
    return { consumedFieldKeys };
  }

  return {
    tiers: matrixTiers,
    matchedColumn: matchedCol,
    consumedFieldKeys,
  };
}

/**
 * Generates an entire dynamic price matrix for any product and any combination of options.
 * Base price represents the cost of `minQuantity` items on Standard delivery.
 * When `productQuantityTiers` are defined, uses explicit merchant tiers and Base Price + % logic.
 */
export function generateDynamicPriceMatrix(
  basePrice: number,
  selectedOptions: Record<string, string> = {},
  numberOfSets: number = 1,
  quantityTiers?: number[],
  minQuantity: number = 25,
  maxSameDayQuantity?: number,
  isCMSCustomFieldProduct: boolean = false,
  maxQuantity?: number,
  maxNextDayQuantity?: number,
  sameDayIncreasePercent?: number,
  nextDayIncreasePercent?: number,
  productQuantityTiers?: QuantityTier[],
  variantQuantityTiers?: Record<string, QuantityTier[]>,
  customFields?: CustomField[],
  priceMatrix?: PriceMatrixConfig
): MatrixRow[] {
  const safeSelectedOptions = selectedOptions || {};
  const safeMin = Math.max(1, minQuantity || 25);
  const safeMax = maxQuantity && maxQuantity >= safeMin ? maxQuantity : 250000;

  // Process 2: Try resolving from Price Matrix first!
  const matrixResolution = resolvePriceMatrixTiers(safeSelectedOptions, priceMatrix, customFields);

  // If matrix matched, use matrix tiers; otherwise fallback to variantQuantityTiers, then base tiers
  const activeProductTiers =
    matrixResolution.tiers && matrixResolution.tiers.length > 0
      ? matrixResolution.tiers
      : resolveActiveVariantTiers(
          safeSelectedOptions,
          variantQuantityTiers,
          productQuantityTiers,
          customFields
        );

  // Determine tiers:
  // 1. If explicit quantityTiers array passed (e.g. custom quantity single-element array [customQty]), use that.
  // 2. Otherwise if active configured quantityTiers exist, use those quantities!
  // 3. Otherwise generate candidate tiers based on safeMin and safeMax.
  const tiers =
    quantityTiers && quantityTiers.length > 0
      ? quantityTiers
      : activeProductTiers && activeProductTiers.length > 0
      ? activeProductTiers.map((t) => Number(t.quantity))
      : getProductQuantityTiers(safeMin, safeMax);

  // Turnaround speed multipliers
  // Configured via CMS product fields with industry standard fallbacks
  let sameDayPct =
    typeof sameDayIncreasePercent === 'number' && !isNaN(sameDayIncreasePercent)
      ? sameDayIncreasePercent
      : 35.4;

  const nextDayPct =
    typeof nextDayIncreasePercent === 'number' && !isNaN(nextDayIncreasePercent)
      ? nextDayIncreasePercent
      : 7.4;

  // Defensive sanity: Same Day Express must always command at least a premium above 1 Working Day
  if (sameDayPct <= nextDayPct) {
    sameDayPct = Math.max(sameDayPct, nextDayPct + 10.0, 35.4);
  }

  const SPEED_SAME_DAY = 1.0 + sameDayPct / 100;
  const SPEED_NEXT_DAY = 1.0 + nextDayPct / 100;

  // Reference base anchor: active variant base tier price takes precedence, then product basePrice
  const activeTier0Price =
    activeProductTiers && activeProductTiers.length > 0 && typeof activeProductTiers[0].price === 'number' && activeProductTiers[0].price > 0
      ? activeProductTiers[0].price
      : typeof activeProductTiers?.[0]?.price === 'string' && parseFloat(activeProductTiers[0].price) > 0
      ? parseFloat(activeProductTiers[0].price)
      : undefined;

  const baseAnchorPrice =
    activeTier0Price ??
    (basePrice && basePrice > 0
      ? basePrice
      : 14.69);

  // Aggregate total option percentage delta, total flat fee, and total per-unit fee (Approach A)
  let totalPercentDelta = 0.0;
  let combinedFlatAddon = 0.0;
  let combinedUnitAddon = 0.0;

  // If the product uses explicit merchant quantity tiers or CMS custom fields, do not inject hardcoded fallback modifiers
  const hasExplicitTiers = Boolean(activeProductTiers && activeProductTiers.length > 0);
  const skipHardcodedDefaults = isCMSCustomFieldProduct || hasExplicitTiers;

  for (const [field, val] of Object.entries(safeSelectedOptions)) {
    // If this field was consumed by the priceMatrix (e.g. Number of Pages or Inside Paper),
    // its price is already reflected in the matrix table cells, so skip adding its modifier again!
    if (matrixResolution.consumedFieldKeys.has(field)) {
      continue;
    }

    // If the field is "Number of Sets", sets are multiplied separately via numberOfSets parameter
    const isSetField =
      /\bsets?\b/i.test(field) &&
      !field.toLowerCase().includes('cassette') &&
      !field.toLowerCase().includes('offset');
    if (isSetField) {
      continue;
    }
    const mod = getIndustryDefaultModifier(field, val, skipHardcodedDefaults);
    totalPercentDelta += (mod.multiplier - 1.0);
    combinedFlatAddon += mod.flatAddon;
    combinedUnitAddon += mod.unitAddon;
  }

  // Additive combined multiplier: Base (1.0) + sum of all option percentage deltas
  const combinedMultiplier = Math.max(0.05, 1.0 + totalPercentDelta);

  return tiers.map((qty) => {
    // Compute raw standard tier price (either through explicit merchant tiers or scaling curve)
    const rawBasePrice = getTierBasePrice(qty, activeProductTiers, baseAnchorPrice, safeMin);

    // Apply combined options multiplier, flat addon, and per-unit addon (Approach A)
    const adjustedStandard =
      (rawBasePrice * combinedMultiplier + combinedFlatAddon + combinedUnitAddon * qty) * numberOfSets;

    // Apply delivery speeds
    const priceStandard = Number(adjustedStandard.toFixed(2));
    const priceNextDay = Number((adjustedStandard * SPEED_NEXT_DAY).toFixed(2));
    const priceSameDay = Number((adjustedStandard * SPEED_SAME_DAY).toFixed(2));

    // Check same-day feasibility: if cutoff limit is specified (including 0), qty must be <= maxSameDayQuantity
    const isSameDayFeasible =
      typeof maxSameDayQuantity === 'number'
        ? qty <= maxSameDayQuantity
        : true;

    // Check 1-day feasibility: if cutoff limit is specified (including 0), qty must be <= maxNextDayQuantity
    const isNextDayFeasible =
      typeof maxNextDayQuantity === 'number'
        ? qty <= maxNextDayQuantity
        : true;

    return {
      quantity: qty,
      sameDay: {
        price: priceSameDay,
        isDiscounted: false,
        unitPrice: Number((priceSameDay / (qty * numberOfSets)).toFixed(3)),
        isAvailable: isSameDayFeasible,
      },
      nextDay: {
        price: priceNextDay,
        isDiscounted: false,
        unitPrice: Number((priceNextDay / (qty * numberOfSets)).toFixed(3)),
        isAvailable: isNextDayFeasible,
      },
      standard: {
        price: priceStandard,
        isDiscounted: false,
        unitPrice: Number((priceStandard / (qty * numberOfSets)).toFixed(3)),
        isAvailable: true,
      },
    };
  });
}

/**
 * Calculates custom quantity price for arbitrary numbers typed by user (e.g. 75, 420).
 */
export function calculateCustomQuantityPrice(
  customQty: number,
  basePrice: number,
  selectedOptions: Record<string, string>,
  numberOfSets: number = 1,
  minQuantity: number = 25,
  maxSameDayQuantity?: number,
  isCMSCustomFieldProduct: boolean = false,
  maxQuantity?: number,
  maxNextDayQuantity?: number,
  sameDayIncreasePercent?: number,
  nextDayIncreasePercent?: number,
  productQuantityTiers?: QuantityTier[],
  variantQuantityTiers?: Record<string, QuantityTier[]>,
  customFields?: CustomField[]
): {
  sameDay: number;
  nextDay: number;
  standard: number;
  isSameDayAvailable: boolean;
  isNextDayAvailable: boolean;
} | null {
  if (!customQty || customQty < 1 || isNaN(customQty)) return null;

  const matrix = generateDynamicPriceMatrix(
    basePrice,
    selectedOptions,
    numberOfSets,
    [customQty],
    minQuantity,
    maxSameDayQuantity,
    isCMSCustomFieldProduct,
    maxQuantity,
    maxNextDayQuantity,
    sameDayIncreasePercent,
    nextDayIncreasePercent,
    productQuantityTiers,
    variantQuantityTiers,
    customFields
  );
  if (matrix.length === 0) return null;

  return {
    sameDay: matrix[0].sameDay.price,
    nextDay: matrix[0].nextDay.price,
    standard: matrix[0].standard.price,
    isSameDayAvailable: matrix[0].sameDay.isAvailable !== false,
    isNextDayAvailable: matrix[0].nextDay.isAvailable !== false,
  };
}

export type DimensionUnit = 'm' | 'cm' | 'mm' | 'ft' | 'in' | 'paper';

export const STANDARD_PAPER_SIZES_MM: Record<string, { label: string; widthMm: number; heightMm: number }> = {
  A0: { label: 'A0 (841 × 1189 mm)', widthMm: 841, heightMm: 1189 },
  A1: { label: 'A1 (594 × 841 mm)', widthMm: 594, heightMm: 841 },
  A2: { label: 'A2 (420 × 594 mm)', widthMm: 420, heightMm: 594 },
  A3: { label: 'A3 (297 × 420 mm)', widthMm: 297, heightMm: 420 },
  A4: { label: 'A4 (210 × 297 mm)', widthMm: 210, heightMm: 297 },
};

/**
 * Converts a linear measurement in m, cm, mm, ft, or in into millimetres.
 */
export function convertToMm(value: number, unit: Exclude<DimensionUnit, 'paper'>): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  switch (unit) {
    case 'mm':
      return value;
    case 'cm':
      return value * 10;
    case 'm':
      return value * 1000;
    case 'ft':
      return value * 304.8;
    case 'in':
      return value * 25.4;
    default:
      return value;
  }
}

export interface PerSqmCalculationInput {
  widthMm: number;
  heightMm: number;
  qty: number;
  pricePerSqm: number;
  finish?: {
    id?: string;
    name?: string;
    surchargeType?: 'none' | 'per_sqm' | 'per_item' | 'per_metre_edge' | 'percent' | 'ask';
    surchargeValue?: number;
    surchargeGbp?: number;
    surchargePerSqm?: number;
  } | null;
  minCharge?: number;
  minChargeSqm?: number;
  maxWidthMm?: number;
  maxHeightMm?: number;
}

export interface PerSqmCalculationResult {
  areaSqm: number;
  totalAreaSqm: number;
  billableAreaSqm: number;
  baseUnitPriceGbp: number;
  finishSurchargePerUnitGbp: number;
  unitPriceGbp: number;
  minChargeApplied: boolean;
  exceedsLimit: boolean;
  limitMessage?: string;
  priceToConfirm?: boolean;
  totalGbp: number;
}

/**
 * Pure per-square-metre pricing calculator used by both the storefront material
 * calculator and server-side quote verification.
 */
export function calculatePerSqmPrice(input: PerSqmCalculationInput): PerSqmCalculationResult {
  const widthMm = Number(input.widthMm);
  const heightMm = Number(input.heightMm);
  const qty = Math.max(1, Math.floor(Number(input.qty) || 1));
  const pricePerSqm = Math.max(0, Number(input.pricePerSqm) || 0);
  const minCharge = Math.max(0, Number(input.minCharge) || 0);
  const minChargeSqm = Math.max(0, Number(input.minChargeSqm) || 0);
  const maxWidthMm = Number(input.maxWidthMm) || 0;
  const maxHeightMm = Number(input.maxHeightMm) || 0;
  const isAskFinish = input.finish?.surchargeType === 'ask';

  if (!Number.isFinite(widthMm) || widthMm <= 0 || !Number.isFinite(heightMm) || heightMm <= 0) {
    return {
      areaSqm: 0,
      totalAreaSqm: 0,
      billableAreaSqm: 0,
      baseUnitPriceGbp: 0,
      finishSurchargePerUnitGbp: 0,
      unitPriceGbp: 0,
      minChargeApplied: false,
      exceedsLimit: false,
      priceToConfirm: isAskFinish,
      totalGbp: 0,
    };
  }

  const exceedsWidth = maxWidthMm > 0 && widthMm > maxWidthMm;
  const exceedsHeight = maxHeightMm > 0 && heightMm > maxHeightMm;
  const exceedsLimit = exceedsWidth || exceedsHeight;
  const limitMessage = exceedsLimit
    ? `Maximum size supported is ${maxWidthMm > 0 ? `${maxWidthMm}mm W` : 'unlimited'} × ${maxHeightMm > 0 ? `${maxHeightMm}mm H` : 'unlimited'}.`
    : undefined;

  const areaSqm = (widthMm / 1000) * (heightMm / 1000);
  const rawTotalArea = areaSqm * qty;
  const billableTotalArea = minChargeSqm > 0 ? Math.max(rawTotalArea, minChargeSqm) : rawTotalArea;
  const effectiveAreaPerUnit = billableTotalArea / qty;

  const totalAreaSqm = Number(rawTotalArea.toFixed(4));
  const baseUnitPrice = effectiveAreaPerUnit * pricePerSqm;

  const sType = input.finish?.surchargeType;
  const sVal = Math.max(0, Number(input.finish?.surchargeValue) || 0);
  let finishSurchargePerUnit = 0;

  if (!isAskFinish && sType && sType !== 'none' && sVal > 0) {
    if (sType === 'per_sqm') {
      finishSurchargePerUnit = effectiveAreaPerUnit * sVal;
    } else if (sType === 'per_item') {
      finishSurchargePerUnit = sVal;
    } else if (sType === 'percent') {
      finishSurchargePerUnit = baseUnitPrice * (sVal / 100);
    }
  } else if (!isAskFinish && (!sType || sType !== 'none')) {
    const finishFlat = Math.max(0, Number(input.finish?.surchargeGbp) || 0);
    const finishPerSqm = Math.max(0, Number(input.finish?.surchargePerSqm) || 0);
    finishSurchargePerUnit = finishFlat + effectiveAreaPerUnit * finishPerSqm;
  }

  const rawTotal = (baseUnitPrice + finishSurchargePerUnit) * qty;
  const minChargeApplied = minCharge > 0 && rawTotal < minCharge;
  const effectiveTotal = minChargeApplied ? minCharge : rawTotal;
  const totalGbp = Number(effectiveTotal.toFixed(2));
  const unitPriceGbp = Number((totalGbp / qty).toFixed(2));

  return {
    areaSqm: Number(areaSqm.toFixed(4)),
    totalAreaSqm,
    billableAreaSqm: Number(billableTotalArea.toFixed(4)),
    baseUnitPriceGbp: Number(baseUnitPrice.toFixed(2)),
    finishSurchargePerUnitGbp: Number(finishSurchargePerUnit.toFixed(2)),
    unitPriceGbp,
    minChargeApplied,
    exceedsLimit,
    limitMessage,
    priceToConfirm: isAskFinish,
    totalGbp,
  };
}

