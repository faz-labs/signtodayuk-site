import { isPlaceholderValue, sanitizeWhatsappUrl } from '@/lib/siteSettings';

export interface WhatsAppOrderOptions {
  whatsapp?: string;
  businessName?: string;
  intro: 'order' | 'quote';
  productTitle: string;
  productUrl?: string;
  specs: Record<string, string>;
  qty?: number;
  priceExVat?: number | null;
  priceNote?: string;
  extraNote?: string;
}

const MAX_SPEC_VALUE_LEN = 120;
const MAX_TOTAL_URL_LEN = 2000;

function capText(raw: string, maxLen: number): string {
  const trimmed = raw.trim();
  if (trimmed.length <= maxLen) return trimmed;
  if (maxLen <= 3) return trimmed.slice(0, maxLen);
  return `${trimmed.slice(0, maxLen - 3).trimEnd()}...`;
}

function buildMessageBody(params: {
  businessName: string;
  intro: 'order' | 'quote';
  productTitle: string;
  productUrl: string;
  specEntries: Array<[string, string]>;
  qty?: number;
  priceExVat?: number | null;
  priceNote: string;
  extraNote: string;
}): string {
  const introLine =
    params.intro === 'quote'
      ? `Hi ${params.businessName}, I would like to request a quote for:`
      : `Hi ${params.businessName}, I would like to order / enquire for:`;

  const lines: string[] = [introLine, ''];

  lines.push(`📄 *Product:* ${params.productTitle}`);
  if (params.productUrl) {
    lines.push(`🔗 *Product Link:* ${params.productUrl}`);
  }

  if (params.specEntries.length > 0) {
    lines.push('');
    lines.push('📋 *Specifications:*');
    for (const [label, value] of params.specEntries) {
      lines.push(`• ${label}: ${value}`);
    }
  }

  const summaryLines: string[] = [];
  if (typeof params.qty === 'number' && Number.isFinite(params.qty) && params.qty > 0) {
    const formattedQty = Math.round(params.qty).toLocaleString('en-GB');
    summaryLines.push(
      `🔢 *Quantity:* ${formattedQty} ${Math.round(params.qty) === 1 ? 'unit' : 'units'}`
    );
  }

  if (
    typeof params.priceExVat === 'number' &&
    Number.isFinite(params.priceExVat) &&
    params.priceExVat > 0
  ) {
    const noteSuffix = params.priceNote ? ` (${params.priceNote})` : '';
    summaryLines.push(`💰 *Website Price:* £${params.priceExVat.toFixed(2)} ex. VAT${noteSuffix}`);
  }

  if (params.extraNote) {
    summaryLines.push(`💬 *Note:* ${params.extraNote}`);
  }

  if (summaryLines.length > 0) {
    lines.push('');
    lines.push(...summaryLines);
  }

  lines.push('');
  lines.push('Please confirm price, artwork and delivery. Thank you!');

  return lines.join('\n');
}

function encodeFullUrl(baseUrl: string, message: string): string {
  const separator = baseUrl.includes('?') ? '&' : '?';
  return `${baseUrl}${separator}text=${encodeURIComponent(message)}`;
}

/**
 * Safely truncates a message by Unicode code points (never splitting surrogate pairs / emojis)
 * until the full encoded wa.me URL fits within MAX_TOTAL_URL_LEN.
 */
function clampMessageToUrlLimit(baseUrl: string, message: string): string {
  let candidate = message;
  if (encodeFullUrl(baseUrl, candidate).length <= MAX_TOTAL_URL_LEN) {
    return encodeFullUrl(baseUrl, candidate);
  }

  const chars = Array.from(candidate);
  let low = 0;
  let high = chars.length;

  while (low < high) {
    const mid = Math.ceil((low + high) / 2);
    const attempt = `${chars.slice(0, mid).join('').trimEnd()}...`;
    if (encodeFullUrl(baseUrl, attempt).length <= MAX_TOTAL_URL_LEN) {
      low = mid;
    } else {
      high = mid - 1;
    }
  }

  candidate = low > 0 ? `${chars.slice(0, low).join('').trimEnd()}...` : '';
  return encodeFullUrl(baseUrl, candidate);
}

/**
 * Builds a pre-filled `https://wa.me/...` order / quote link using Site Settings.
 * Returns `''` when no valid WhatsApp number is configured so callers hide the button.
 */
export function buildWhatsAppOrderUrl(opts: WhatsAppOrderOptions): string {
  const baseUrl = sanitizeWhatsappUrl(opts.whatsapp);
  if (!baseUrl) return '';

  const businessName =
    opts.businessName && !isPlaceholderValue(opts.businessName)
      ? opts.businessName.trim()
      : 'Sign Today';

  const productTitle = capText(opts.productTitle || 'Trade Print Enquiry', 120);
  const productUrl = (opts.productUrl || '').trim();
  const priceNote = capText(opts.priceNote || '', 80);
  let extraNote = capText(opts.extraNote || '', 240);

  let specEntries: Array<[string, string]> = Object.entries(opts.specs || {})
    .map(([rawKey, rawVal]): [string, string] => [
      capText(String(rawKey || ''), 60),
      capText(String(rawVal || ''), MAX_SPEC_VALUE_LEN),
    ])
    .filter(([k, v]) => k.length > 0 && v.length > 0);

  let message = buildMessageBody({
    businessName,
    intro: opts.intro,
    productTitle,
    productUrl,
    specEntries,
    qty: opts.qty,
    priceExVat: opts.priceExVat,
    priceNote,
    extraNote,
  });

  if (encodeFullUrl(baseUrl, message).length <= MAX_TOTAL_URL_LEN) {
    return encodeFullUrl(baseUrl, message);
  }

  // Step 1: Trim extraNote more tightly to preserve core product, link, specs, qty & price.
  if (extraNote.length > 80) {
    extraNote = capText(extraNote, 80);
    message = buildMessageBody({
      businessName,
      intro: opts.intro,
      productTitle,
      productUrl,
      specEntries,
      qty: opts.qty,
      priceExVat: opts.priceExVat,
      priceNote,
      extraNote,
    });
    if (encodeFullUrl(baseUrl, message).length <= MAX_TOTAL_URL_LEN) {
      return encodeFullUrl(baseUrl, message);
    }
  }

  // Step 2: Progressively tighten spec values and trim tail specs if needed.
  specEntries = specEntries.map(([k, v]) => [k, capText(v, 60)]);
  while (specEntries.length > 0) {
    message = buildMessageBody({
      businessName,
      intro: opts.intro,
      productTitle,
      productUrl,
      specEntries,
      qty: opts.qty,
      priceExVat: opts.priceExVat,
      priceNote,
      extraNote,
    });
    if (encodeFullUrl(baseUrl, message).length <= MAX_TOTAL_URL_LEN) {
      return encodeFullUrl(baseUrl, message);
    }
    specEntries = specEntries.slice(0, -1);
  }

  // Step 3: Final guarantee that URL never exceeds MAX_TOTAL_URL_LEN.
  message = buildMessageBody({
    businessName,
    intro: opts.intro,
    productTitle,
    productUrl,
    specEntries: [],
    qty: opts.qty,
    priceExVat: opts.priceExVat,
    priceNote,
    extraNote: '',
  });
  return clampMessageToUrlLimit(baseUrl, message);
}
