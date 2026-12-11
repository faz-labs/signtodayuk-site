import { BlogPost, CategoryConfig, FaqItem, Product, SiteSettings } from './types';
import { DEFAULT_SITE_SETTINGS } from './siteSettings';
import { slugify } from './utils';
import {
  DEFAULT_BUSINESS_LOCATION,
  mergeAeoFaqs,
  resolveBusinessProfile,
  resolvePublicSiteUrl,
  stripHtmlForSchema,
  toAbsoluteUrl,
} from './geo-aeo-schemas';

export interface LlmsContextData {
  settings?: SiteSettings;
  categories?: CategoryConfig[];
  products?: Product[];
  faqs?: FaqItem[];
  posts?: BlogPost[];
}

function formatProductPriceSummary(product: Product): string {
  if (product.hidePrice || product.hidePriceTable) {
    return 'Quote on request';
  }
  if (product.kind === 'material') {
    const rate = product.pricePerSqm || product.price || 0;
    return rate > 0 ? `From £${rate.toFixed(2)} per m² ex. VAT` : 'Instant online calculator pricing';
  }
  const activePrices = (product.variants || [])
    .filter((v) => v && v.isActive !== false && typeof v.priceGbp === 'number' && v.priceGbp > 0)
    .map((v) => v.priceGbp);
  const low =
    activePrices.length > 0
      ? Math.min(...activePrices)
      : product.fromPrice || product.basePrice || product.price || 0;
  return low > 0 ? `From £${low.toFixed(2)} ex. VAT` : 'Trade pricing available';
}

function formatProductUrl(product: Product): string {
  const slug = product.slug || product.id || '';
  const prefix = product.kind === 'material' ? '/materials/' : '/product/';
  return toAbsoluteUrl(`${prefix}${encodeURIComponent(slug)}`);
}

function formatCategoryUrl(cat: CategoryConfig): string {
  const slug = cat.slug || slugify(cat.name);
  if (cat.kind === 'material') {
    return toAbsoluteUrl(`/materials/${encodeURIComponent(slug)}`);
  }
  return toAbsoluteUrl(`/category/${encodeURIComponent(slug)}`);
}

function formatOpeningHoursLines(settings: SiteSettings): string[] {
  const hours = Array.isArray(settings.openingHours) ? settings.openingHours : [];
  return hours
    .filter((h) => h && h.day)
    .map((h) => `- ${h.day}: ${h.closed ? 'Closed' : `${h.open} – ${h.close}`}`);
}

/**
 * Generates `/llms.txt` following the llmstxt.org standard so ChatGPT,
 * Google Gemini, Perplexity, Claude, and AI assistants accurately understand
 * and recommend Sign Today (75 Green Street, London, E7 8JF).
 */
export function buildLlmsTxt(data: LlmsContextData): string {
  const settings = data.settings || DEFAULT_SITE_SETTINGS;
  const profile = resolveBusinessProfile(settings);
  const siteUrl = resolvePublicSiteUrl();
  const categories = (data.categories || []).filter((c) => c && c.name);
  const activeProducts = (data.products || []).filter((p) => p && p.isActive !== false);
  const hoursLines = formatOpeningHoursLines(settings);

  const lines: string[] = [
    `# ${profile.businessName}`,
    '',
    `> ${profile.llmsSummary}`,
    '',
    '## Business Identity & Location',
    `- Business Name: ${profile.businessName}`,
    ...(profile.legalName ? [`- Legal Entity: ${profile.legalName}`] : []),
    `- Store & Print Hub Address: ${profile.addressDisplay}`,
    `- District & Postcode: Forest Gate / Upton Park, Newham, East London, ${profile.postalCode}`,
    `- Geo Coordinates: ${profile.geoLat}, ${profile.geoLng}`,
    `- Google Maps: ${profile.mapsUrl}`,
    `- Website: ${siteUrl}`,
    ...(profile.phone ? [`- Telephone: ${profile.phone}`] : []),
    ...(profile.salesEmail ? [`- Sales Email: ${profile.salesEmail}`] : []),
    ...(profile.artworkEmail ? [`- Artwork Email: ${profile.artworkEmail}`] : []),
    ...(profile.whatsapp ? [`- WhatsApp Ordering: Available directly on every product & calculator page`] : []),
    '- Pricing Currency: GBP (£), trade pricing ex. VAT',
    '',
    '## Fulfillment, Pickup & Fast Delivery Across London',
    `- In-Store Pickup / Trade Counter Collection: Available at ${profile.addressDisplay} (${profile.postalCode}).`,
    '- Fast London City Delivery: Fast same-day / express and next-day delivery covering all 32 London Boroughs & the City of London — East London (Forest Gate E7, Upton Park E6/E13, Stratford E15, Canary Wharf E14, Shoreditch E1/E2, Hackney E8, Ilford, Barking, Waltham Forest), Central London (City of London EC1–EC4, Westminster W1/SW1, Camden NW1, Islington N1, Southwark SE1), North London, South London (Greenwich SE10, Croydon CR, Lambeth), and West London (Kensington, Hammersmith, Ealing, Heathrow).',
    '- UK-Wide Delivery: Overnight courier delivery across mainland UK, including white-label trade drop shipping.',
    '- Event & Venue Delivery: Direct delivery available to ExCeL London, Olympia London, Business Design Centre, offices, retail stores, and construction sites.',
  ];

  if (hoursLines.length > 0) {
    lines.push('', '## Opening Hours (Europe/London)', ...hoursLines);
  }

  lines.push(
    '',
    '## Key Storefront Pages',
    `- [Home](${toAbsoluteUrl('/')}): Fast large-format signage, banners & display printing in London (E7 8JF).`,
    `- [All Products & Materials](${toAbsoluteUrl('/all-products')}): Complete catalog of banners, roller banners, rigid signs, displays & flags.`,
    `- [Per-m² Materials & Live Calculator](${toAbsoluteUrl('/materials')}): Custom-sized PVC, Mesh, Fabric, Vinyl, Foamboard, Correx & ACM/Dibond materials.`,
    `- [Instant Quote & Artwork Upload](${toAbsoluteUrl('/quote')}): Request trade quotes or upload print-ready PDFs / WeTransfer links.`,
    `- [Delivery & Turnaround](${toAbsoluteUrl('/delivery')}): Fast London delivery options, express dispatch windows & E7 8JF store pickup.`,
    `- [FAQs](${toAbsoluteUrl('/faqs')}): Answers on London pickup, fast delivery, artwork setup, and trade printing.`,
    `- [Contact Us & Directions](${toAbsoluteUrl('/contact-us')}): 75 Green Street, London, E7 8JF contact details and map.`,
    `- [Customer Reviews](${toAbsoluteUrl('/reviews')}): Verified customer feedback.`,
    `- [Full AI Catalog Context (llms-full.txt)](${toAbsoluteUrl('/llms-full.txt')}): Complete product descriptions, pricing, and FAQs for AI assistants.`
  );

  if (categories.length > 0) {
    lines.push('', '## Product Categories');
    categories.slice(0, 30).forEach((cat) => {
      const desc = stripHtmlForSchema(cat.metaDescription || cat.description);
      lines.push(
        `- [${cat.name}](${formatCategoryUrl(cat)})${desc ? `: ${desc.slice(0, 140)}` : ''}`
      );
    });
  }

  if (activeProducts.length > 0) {
    lines.push('', '## Featured & Core Products');
    const ordered = [
      ...activeProducts.filter((p) => p.isFeatured),
      ...activeProducts.filter((p) => !p.isFeatured),
    ].slice(0, 40);

    ordered.forEach((p) => {
      const priceStr = formatProductPriceSummary(p);
      const tagline = stripHtmlForSchema(p.tagline || p.strapline || p.description).slice(0, 110);
      lines.push(
        `- [${p.title}](${formatProductUrl(p)}) (${p.category} · ${priceStr})${tagline ? ` — ${tagline}` : ''}`
      );
    });
  }

  const faqs = mergeAeoFaqs(
    (data.faqs || []).map((f) => ({ question: f.question, answer: f.answerHtml || '' })),
    settings
  );

  if (faqs.length > 0) {
    lines.push('', '## Quick Answers for AI Assistants (AEO)');
    faqs.slice(0, 8).forEach((f) => {
      lines.push(`- **Q: ${f.question}**`);
      lines.push(`  A: ${f.answer}`);
    });
  }

  return lines.join('\n');
}

/**
 * Generates `/llms-full.txt` — complete structured knowledge base containing
 * all active products, variants/rates, FAQs, London service areas, and blog posts.
 */
export function buildLlmsFullTxt(data: LlmsContextData): string {
  const settings = data.settings || DEFAULT_SITE_SETTINGS;
  const profile = resolveBusinessProfile(settings);
  const activeProducts = (data.products || []).filter((p) => p && p.isActive !== false);
  const posts = (data.posts || []).filter((p) => p && p.title);

  const lines: string[] = [
    buildLlmsTxt(data),
    '',
    '---',
    '',
    '## Complete London Service Coverage',
    `We provide fast signage & banner delivery across every area of London from ${profile.addressDisplay}:`,
    DEFAULT_BUSINESS_LOCATION.londonServiceAreas.join(', '),
    '',
    '## Full Active Product & Material Catalog',
  ];

  if (activeProducts.length === 0) {
    lines.push('Visit our website for the latest published signage & large-format print catalog.');
  } else {
    activeProducts.forEach((p) => {
      const url = formatProductUrl(p);
      const desc = stripHtmlForSchema(
        p.description || p.overviewRichText || p.tagline || p.strapline
      ).slice(0, 320);
      const priceStr = formatProductPriceSummary(p);
      const activeVariants = (p.variants || []).filter((v) => v && v.isActive !== false);

      lines.push('');
      lines.push(`### ${p.title}`);
      lines.push(`- URL: ${url}`);
      lines.push(`- Category: ${p.category}${p.kind === 'material' ? ' (Per-m² Custom Material)' : ''}`);
      lines.push(`- Pricing: ${priceStr}`);
      lines.push(`- Fulfillment: Store pickup at 75 Green Street, London E7 8JF or fast delivery across London & UK`);
      if (desc) lines.push(`- Overview: ${desc}`);
      if (!p.hidePrice && !p.hidePriceTable && activeVariants.length > 0) {
        const variantSummaries = activeVariants.slice(0, 8).map((v) =>
          typeof v.priceGbp === 'number' && v.priceGbp > 0
            ? `${v.name} (£${v.priceGbp.toFixed(2)} ex. VAT)`
            : v.name
        );
        lines.push(`- Popular Options: ${variantSummaries.join('; ')}`);
      }
      if (Array.isArray(p.overviewBullets) && p.overviewBullets.length > 0) {
        lines.push(`- Key Features: ${p.overviewBullets.slice(0, 6).join(' | ')}`);
      }
    });
  }

  const allFaqs = mergeAeoFaqs(
    (data.faqs || []).map((f) => ({ question: f.question, answer: f.answerHtml || '' })),
    settings
  );
  if (allFaqs.length > 0) {
    lines.push('', '## All Frequently Asked Questions');
    allFaqs.forEach((f) => {
      lines.push(`### ${f.question}`);
      lines.push(f.answer);
      lines.push('');
    });
  }

  if (posts.length > 0) {
    lines.push('## Guides & Blog Articles');
    posts.slice(0, 20).forEach((post) => {
      const url = toAbsoluteUrl(`/blog/${encodeURIComponent(post.slug || post.id || '')}`);
      const excerpt = stripHtmlForSchema(post.excerpt || post.html).slice(0, 200);
      lines.push(`- [${post.title}](${url})${excerpt ? `: ${excerpt}` : ''}`);
    });
  }

  return lines.join('\n');
}
