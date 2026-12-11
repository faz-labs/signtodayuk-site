/**
 * SEO, GEO (Generative Engine Optimization) & AEO (Answer Engine Optimization)
 * Structured Data Builders for Sign Today.
 *
 * Always prefers live CMS SiteSettings when populated and falls back to the
 * verified London storefront profile (75 Green Street, London, E7 8JF — store
 * pickup & fast delivery across all of London).
 */
import { BlogPost, CategoryConfig, Product, ReviewItem, SiteSettings } from './types';
import { DEFAULT_SITE_SETTINGS, isPlaceholderValue, normalizeSiteUrl } from './siteSettings';
import { toCdnUrl } from './cdn';

export const DEFAULT_PUBLIC_SITE_URL = 'https://www.signtoday.co.uk';

export const DEFAULT_BUSINESS_LOCATION = {
  businessName: 'Sign Today',
  streetAddress: '75 Green Street',
  neighborhood: 'Forest Gate',
  borough: 'Newham',
  addressLocality: 'London',
  addressRegion: 'Greater London',
  postalCode: 'E7 8JF',
  addressCountry: 'GB',
  shortAddress: '75 Green Street, London, E7 8JF',
  fullAddress: '75 Green Street, Forest Gate, London, E7 8JF, United Kingdom',
  geoLat: 51.5367,
  geoLng: 0.0272,
  mapsUrl: 'https://www.google.com/maps/search/?api=1&query=75+Green+Street+London+E7+8JF',
  serviceAreaSummary:
    'In-store pickup at 75 Green Street, London E7 8JF, fast delivery across all of London, and UK-wide courier delivery',
  defaultMetaTitle:
    'Sign Today | Fast Signage, Banners & Large-Format Printing in London (E7 8JF)',
  defaultMetaDescription:
    'Fast large-format signage, PVC banners, roller banners, rigid boards, flags and exhibition displays from 75 Green Street, London E7 8JF. Same-day store pickup and fast delivery all across London & UK.',
  defaultKeywords: [
    'signage printing London',
    'banner printing East London',
    'fast banner delivery London',
    '75 Green Street E7 8JF print shop',
    'PVC banners London',
    'roller banners same day London',
    'store pickup printing E7',
    'Forest Gate sign makers',
    'Newham signage and banners',
    'large format printing London',
    'trade banner printing UK',
    'exhibition displays London',
    'foamboard and Dibond signs London',
    'mesh banners London',
    'window vinyl and shop signs London',
  ],
  londonServiceAreas: [
    'London',
    'City of London',
    'East London',
    'Central London',
    'North London',
    'South London',
    'West London',
    'Forest Gate',
    'Upton Park',
    'Stratford',
    'Newham',
    'Canary Wharf',
    'Shoreditch',
    'Hackney',
    'Tower Hamlets',
    'Ilford',
    'Barking',
    'Waltham Forest',
    'Greenwich',
    'Westminster',
    'Camden',
    'Islington',
    'Southwark',
    'Croydon',
    'Greater London',
    'United Kingdom',
  ],
} as const;

export function resolvePublicSiteUrl(): string {
  return normalizeSiteUrl(process.env.NEXT_PUBLIC_SITE_URL) || DEFAULT_PUBLIC_SITE_URL;
}

export function toAbsoluteUrl(pathOrUrl: string): string {
  const trimmed = (pathOrUrl || '').trim();
  if (!trimmed) return resolvePublicSiteUrl();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  const base = resolvePublicSiteUrl().replace(/\/+$/, '');
  return `${base}${trimmed.startsWith('/') ? '' : '/'}${trimmed}`;
}

export function stripHtmlForSchema(input?: string | null): string {
  if (!input) return '';
  return input
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

export interface ResolvedBusinessProfile {
  businessName: string;
  legalName: string;
  addressDisplay: string;
  streetAddress: string;
  addressLocality: string;
  addressRegion: string;
  postalCode: string;
  addressCountry: string;
  geoLat: number;
  geoLng: number;
  mapsUrl: string;
  phone: string;
  whatsapp: string;
  salesEmail: string;
  artworkEmail: string;
  logoUrl: string;
  serviceArea: string;
  priceRange: string;
  businessType: string;
  metaTitle: string;
  metaDescription: string;
  keywords: string[];
  llmsSummary: string;
}

const UK_POSTCODE_REGEX = /\b([A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2})\b/i;

export function resolveBusinessProfile(
  settings: SiteSettings = DEFAULT_SITE_SETTINGS
): ResolvedBusinessProfile {
  const businessName =
    settings.businessName && !isPlaceholderValue(settings.businessName)
      ? settings.businessName.trim()
      : DEFAULT_BUSINESS_LOCATION.businessName;

  const rawAddress =
    settings.address && !isPlaceholderValue(settings.address)
      ? settings.address.trim()
      : DEFAULT_BUSINESS_LOCATION.fullAddress;

  const postcodeMatch = rawAddress.match(UK_POSTCODE_REGEX);
  const postalCode = postcodeMatch
    ? postcodeMatch[1].toUpperCase().replace(/\s+/, ' ')
    : DEFAULT_BUSINESS_LOCATION.postalCode;

  const firstLine = rawAddress.split(/[\n,]/)[0]?.trim() || DEFAULT_BUSINESS_LOCATION.streetAddress;
  const hasLondon = /london/i.test(rawAddress);

  const parsedLat = Number(settings.seo?.geoLat);
  const parsedLng = Number(settings.seo?.geoLng);
  const geoLat =
    settings.seo?.geoLat && Number.isFinite(parsedLat)
      ? parsedLat
      : DEFAULT_BUSINESS_LOCATION.geoLat;
  const geoLng =
    settings.seo?.geoLng && Number.isFinite(parsedLng)
      ? parsedLng
      : DEFAULT_BUSINESS_LOCATION.geoLng;

  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    rawAddress
  )}`;

  const cmsKeywords =
    settings.seo?.keywords && !isPlaceholderValue(settings.seo.keywords)
      ? settings.seo.keywords
          .split(',')
          .map((k) => k.trim())
          .filter(Boolean)
      : [];

  const metaTitle =
    settings.seo?.metaTitle && !isPlaceholderValue(settings.seo.metaTitle)
      ? settings.seo.metaTitle.trim()
      : DEFAULT_BUSINESS_LOCATION.defaultMetaTitle;

  const metaDescription =
    settings.seo?.metaDescription && !isPlaceholderValue(settings.seo.metaDescription)
      ? settings.seo.metaDescription.trim()
      : DEFAULT_BUSINESS_LOCATION.defaultMetaDescription;

  const serviceArea =
    settings.seo?.serviceArea && !isPlaceholderValue(settings.seo.serviceArea)
      ? settings.seo.serviceArea.trim()
      : DEFAULT_BUSINESS_LOCATION.serviceAreaSummary;

  const llmsSummary =
    settings.seo?.llmsSummary && !isPlaceholderValue(settings.seo.llmsSummary)
      ? settings.seo.llmsSummary.trim()
      : `${businessName} is a London large-format signage and banner printing specialist located at ${rawAddress}. We offer fast turnaround, same-day/express delivery all across London, in-store trade counter pickup at 75 Green Street (E7 8JF), and UK-wide courier delivery for PVC banners, mesh banners, roller banners, rigid signs (Foamboard, ACM/Dibond, Correx), exhibition displays, flags, and custom vinyl graphics.`;

  const logoCandidate =
    settings.logoUrl && !isPlaceholderValue(settings.logoUrl)
      ? toCdnUrl(settings.logoUrl)
      : settings.logoFooterUrl && !isPlaceholderValue(settings.logoFooterUrl)
      ? toCdnUrl(settings.logoFooterUrl)
      : '';

  return {
    businessName,
    legalName:
      settings.legalName && !isPlaceholderValue(settings.legalName)
        ? settings.legalName.trim()
        : '',
    addressDisplay: rawAddress,
    streetAddress: firstLine,
    addressLocality: hasLondon ? 'London' : DEFAULT_BUSINESS_LOCATION.addressLocality,
    addressRegion: DEFAULT_BUSINESS_LOCATION.addressRegion,
    postalCode,
    addressCountry: DEFAULT_BUSINESS_LOCATION.addressCountry,
    geoLat,
    geoLng,
    mapsUrl,
    phone: !isPlaceholderValue(settings.phone) ? settings.phone.trim() : '',
    whatsapp: !isPlaceholderValue(settings.whatsapp) ? settings.whatsapp.trim() : '',
    salesEmail: !isPlaceholderValue(settings.emails?.sales) ? settings.emails.sales.trim() : '',
    artworkEmail: !isPlaceholderValue(settings.emails?.artwork)
      ? settings.emails.artwork.trim()
      : '',
    logoUrl: logoCandidate,
    serviceArea,
    priceRange:
      settings.seo?.priceRange && !isPlaceholderValue(settings.seo.priceRange)
        ? settings.seo.priceRange.trim()
        : '££',
    businessType:
      settings.seo?.businessType && !isPlaceholderValue(settings.seo.businessType)
        ? settings.seo.businessType.trim()
        : 'LocalBusiness',
    metaTitle,
    metaDescription,
    keywords:
      cmsKeywords.length > 0 ? cmsKeywords : [...DEFAULT_BUSINESS_LOCATION.defaultKeywords],
    llmsSummary,
  };
}

function normalizeSchemaDay(day: string): string {
  const lower = (day || '').trim().toLowerCase();
  if (lower.startsWith('mon')) return 'Monday';
  if (lower.startsWith('tue')) return 'Tuesday';
  if (lower.startsWith('wed')) return 'Wednesday';
  if (lower.startsWith('thu')) return 'Thursday';
  if (lower.startsWith('fri')) return 'Friday';
  if (lower.startsWith('sat')) return 'Saturday';
  if (lower.startsWith('sun')) return 'Sunday';
  return day;
}

export function buildOpeningHoursSpecification(settings: SiteSettings = DEFAULT_SITE_SETTINGS) {
  const hours = Array.isArray(settings.openingHours) ? settings.openingHours : [];
  return hours
    .filter((h) => h && !h.closed && h.open && h.close)
    .map((h) => ({
      '@type': 'OpeningHoursSpecification',
      dayOfWeek: normalizeSchemaDay(h.day),
      opens: h.open.trim(),
      closes: h.close.trim(),
    }));
}

export function getSocialSameAsUrls(settings: SiteSettings = DEFAULT_SITE_SETTINGS): string[] {
  return [
    settings.socialLinks?.facebook,
    settings.socialLinks?.instagram,
    settings.socialLinks?.linkedin,
    settings.socialLinks?.x,
    settings.seo?.trustpilotUrl,
    settings.seo?.googleReviewUrl,
  ].filter((u): u is string => Boolean(u && !isPlaceholderValue(u)));
}

function buildPostalAddress(profile: ResolvedBusinessProfile) {
  return {
    '@type': 'PostalAddress',
    streetAddress: profile.streetAddress,
    addressLocality: profile.addressLocality,
    addressRegion: profile.addressRegion,
    postalCode: profile.postalCode,
    addressCountry: profile.addressCountry,
  };
}

export function getGlobalOrganizationSchema(settings: SiteSettings = DEFAULT_SITE_SETTINGS) {
  const baseUrl = resolvePublicSiteUrl();
  const profile = resolveBusinessProfile(settings);
  const sameAs = getSocialSameAsUrls(settings);

  const schema: Record<string, any> = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    '@id': `${baseUrl}/#organization`,
    name: profile.businessName,
    url: baseUrl,
    description: profile.metaDescription,
    address: buildPostalAddress(profile),
    areaServed: [
      { '@type': 'City', name: 'London' },
      { '@type': 'AdministrativeArea', name: 'Greater London' },
      { '@type': 'Country', name: 'United Kingdom' },
    ],
    knowsAbout: [
      'Large-Format Printing',
      'PVC Banner Printing',
      'Mesh Banner Printing',
      'Roller Banner Stands',
      'Exhibition & Indoor Displays',
      'Feather & Outdoor Flags',
      'Foamboard & Correx Signage',
      'Aluminium Composite (ACM / Dibond) Signs',
      'Self-Adhesive Vinyl & Shopfront Signage',
      'Fast London Print Delivery',
      'In-Store Print Collection East London E7',
    ],
  };

  if (profile.legalName) schema.legalName = profile.legalName;
  if (profile.logoUrl) {
    schema.logo = {
      '@type': 'ImageObject',
      url: toAbsoluteUrl(profile.logoUrl),
    };
  }
  if (profile.phone) schema.telephone = profile.phone;
  if (profile.salesEmail) schema.email = profile.salesEmail;
  if (sameAs.length > 0) schema.sameAs = sameAs;

  if (profile.phone || profile.salesEmail) {
    schema.contactPoint = [
      {
        '@type': 'ContactPoint',
        contactType: 'sales',
        ...(profile.phone ? { telephone: profile.phone } : {}),
        ...(profile.salesEmail ? { email: profile.salesEmail } : {}),
        areaServed: ['GB', 'London'],
        availableLanguage: ['en-GB', 'English'],
      },
    ];
  }

  return schema;
}

export function getGlobalWebSiteSchema(settings: SiteSettings = DEFAULT_SITE_SETTINGS) {
  const baseUrl = resolvePublicSiteUrl();
  const profile = resolveBusinessProfile(settings);

  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': `${baseUrl}/#website`,
    name: profile.businessName,
    url: baseUrl,
    description: profile.metaDescription,
    inLanguage: 'en-GB',
    publisher: { '@id': `${baseUrl}/#organization` },
    potentialAction: {
      '@type': 'SearchAction',
      target: {
        '@type': 'EntryPoint',
        urlTemplate: `${baseUrl}/all-products?q={search_term_string}`,
      },
      'query-input': 'required name=search_term_string',
    },
  };
}

export function getLocalBusinessSchema(
  settings: SiteSettings = DEFAULT_SITE_SETTINGS,
  options?: { reviews?: ReviewItem[]; categories?: CategoryConfig[] }
) {
  const baseUrl = resolvePublicSiteUrl();
  const profile = resolveBusinessProfile(settings);
  const sameAs = getSocialSameAsUrls(settings);
  const openingHoursSpecification = buildOpeningHoursSpecification(settings);

  const types = Array.from(new Set([profile.businessType, 'LocalBusiness', 'Store']));

  const areaServedEntities: Array<Record<string, any>> = [
    { '@type': 'City', name: 'London' },
    { '@type': 'AdministrativeArea', name: 'City of London' },
    { '@type': 'AdministrativeArea', name: 'London Borough of Newham' },
    { '@type': 'AdministrativeArea', name: 'East London' },
    { '@type': 'AdministrativeArea', name: 'Central London' },
    { '@type': 'AdministrativeArea', name: 'North London' },
    { '@type': 'AdministrativeArea', name: 'South London' },
    { '@type': 'AdministrativeArea', name: 'West London' },
    { '@type': 'AdministrativeArea', name: 'Greater London' },
    { '@type': 'Country', name: 'United Kingdom' },
  ];

  const catalogItems =
    options?.categories && options.categories.length > 0
      ? options.categories
          .filter((c) => c && c.name)
          .slice(0, 12)
          .map((c) => ({
            '@type': 'OfferCatalog',
            name: c.name,
            ...(c.description ? { description: stripHtmlForSchema(c.description) } : {}),
          }))
      : [
          { '@type': 'Offer', itemOffered: { '@type': 'Service', name: 'PVC & Mesh Banner Printing London' } },
          { '@type': 'Offer', itemOffered: { '@type': 'Service', name: 'Roller Banners & Pull-Up Stands London' } },
          { '@type': 'Offer', itemOffered: { '@type': 'Service', name: 'Rigid Signage (ACM Dibond, Foamboard, Correx)' } },
          { '@type': 'Offer', itemOffered: { '@type': 'Service', name: 'Exhibition Displays & Outdoor Flags' } },
          { '@type': 'Offer', itemOffered: { '@type': 'Service', name: 'In-Store Print Pickup (75 Green Street, London E7 8JF)' } },
          { '@type': 'Offer', itemOffered: { '@type': 'Service', name: 'Fast Delivery Across All of London City' } },
        ];

  const schema: Record<string, any> = {
    '@context': 'https://schema.org',
    '@type': types,
    '@id': `${baseUrl}/#business`,
    name: profile.businessName,
    url: baseUrl,
    description: profile.llmsSummary,
    currenciesAccepted: 'GBP',
    priceRange: profile.priceRange,
    paymentAccepted: 'Credit Card, Debit Card, Bank Transfer, Trade Account',
    address: buildPostalAddress(profile),
    geo: {
      '@type': 'GeoCoordinates',
      latitude: profile.geoLat,
      longitude: profile.geoLng,
    },
    hasMap: profile.mapsUrl,
    areaServed: areaServedEntities,
    serviceArea: {
      '@type': 'GeoCircle',
      geoMidpoint: {
        '@type': 'GeoCoordinates',
        latitude: profile.geoLat,
        longitude: profile.geoLng,
      },
      geoRadius: 35000,
    },
    hasOfferCatalog: {
      '@type': 'OfferCatalog',
      name: `${profile.businessName} London Signage & Large-Format Print Services`,
      itemListElement: catalogItems,
    },
    potentialAction: [
      {
        '@type': 'OrderAction',
        target: `${baseUrl}/quote`,
        deliveryMethod: [
          'http://purl.org/goodrelations/v1#DeliveryModePickUp',
          'http://purl.org/goodrelations/v1#DeliveryModeDirectDownload',
          'http://purl.org/goodrelations/v1#DeliveryModeOwnFleet',
        ],
      },
    ],
  };

  if (profile.logoUrl) schema.image = toAbsoluteUrl(profile.logoUrl);
  if (profile.phone) schema.telephone = profile.phone;
  if (profile.salesEmail) schema.email = profile.salesEmail;
  if (sameAs.length > 0) schema.sameAs = sameAs;
  if (openingHoursSpecification.length > 0) {
    schema.openingHoursSpecification = openingHoursSpecification;
  }

  // Only emit AggregateRating when backed by real published customer reviews
  const validReviews = (options?.reviews || []).filter(
    (r) => r && typeof r.rating === 'number' && r.rating >= 1 && r.rating <= 5
  );
  if (validReviews.length > 0) {
    const avg =
      validReviews.reduce((sum, r) => sum + Number(r.rating), 0) / validReviews.length;
    schema.aggregateRating = {
      '@type': 'AggregateRating',
      ratingValue: Number(avg.toFixed(1)),
      reviewCount: validReviews.length,
      bestRating: 5,
      worstRating: 1,
    };
  }

  return schema;
}

export function getProductSchema(
  product: Product,
  settings: SiteSettings = DEFAULT_SITE_SETTINGS,
  canonicalPath?: string
) {
  const baseUrl = resolvePublicSiteUrl();
  const profile = resolveBusinessProfile(settings);
  const slug = product.slug || product.id || '';
  const url = canonicalPath
    ? toAbsoluteUrl(canonicalPath)
    : toAbsoluteUrl(
        `${product.kind === 'material' ? '/materials/' : '/product/'}${encodeURIComponent(slug)}`
      );

  const isQuoteOnly = Boolean(product.hidePrice || product.hidePriceTable);
  const isMaterial = product.kind === 'material';

  const galleryUrls = Array.from(
    new Set(
      [
        ...(Array.isArray(product.gallery) ? product.gallery.map((g) => g?.url) : []),
        ...(Array.isArray(product.images) ? product.images : []),
        product.tileImageUrl,
        product.imageUrl,
      ]
        .filter((u): u is string => Boolean(u && u.trim()))
        .map((u) => toAbsoluteUrl(toCdnUrl(u)))
    )
  );

  const descriptionText =
    stripHtmlForSchema(product.seo?.metaDescription) ||
    stripHtmlForSchema(product.tagline || product.strapline) ||
    stripHtmlForSchema(product.description || product.overviewRichText) ||
    `${product.title} printed by ${profile.businessName} at ${shortAddressOrDisplay(profile)} with store pickup and fast delivery across all of London.`;

  const activeVariantPrices = (product.variants || [])
    .filter((v) => v && v.isActive !== false && typeof v.priceGbp === 'number' && v.priceGbp > 0)
    .map((v) => v.priceGbp);

  const deliveryMethods = [
    'http://purl.org/goodrelations/v1#DeliveryModePickUp',
    'http://purl.org/goodrelations/v1#DeliveryModeOwnFleet',
  ];

  const baseOfferMeta = {
    priceCurrency: 'GBP',
    availability: 'https://schema.org/InStock',
    itemCondition: 'https://schema.org/NewCondition',
    url,
    seller: { '@id': `${baseUrl}/#business`, name: profile.businessName },
    availableDeliveryMethod: deliveryMethods,
    areaServed: [
      { '@type': 'City', name: 'London' },
      { '@type': 'Country', name: 'United Kingdom' },
    ],
  };

  let offers: Record<string, any> | undefined;
  if (!isQuoteOnly) {
    if (!isMaterial && activeVariantPrices.length > 1) {
      const low = Math.min(...activeVariantPrices);
      const high = Math.max(...activeVariantPrices);
      offers = {
        '@type': 'AggregateOffer',
        ...baseOfferMeta,
        lowPrice: low.toFixed(2),
        highPrice: high.toFixed(2),
        offerCount: activeVariantPrices.length,
      };
    } else {
      const singlePrice =
        activeVariantPrices.length === 1
          ? activeVariantPrices[0]
          : isMaterial
          ? product.pricePerSqm || product.price || 0
          : product.fromPrice || product.basePrice || product.price || 0;

      if (singlePrice > 0) {
        offers = {
          '@type': 'Offer',
          ...baseOfferMeta,
          price: singlePrice.toFixed(2),
          ...(isMaterial
            ? {
                priceSpecification: {
                  '@type': 'UnitPriceSpecification',
                  price: singlePrice.toFixed(2),
                  priceCurrency: 'GBP',
                  unitCode: 'MTK',
                  unitText: 'm²',
                  valueAddedTaxIncluded: false,
                },
              }
            : {}),
        };
      }
    }
  } else {
    offers = {
      '@type': 'Offer',
      ...baseOfferMeta,
    };
  }

  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    '@id': `${url}#product`,
    name: product.title,
    url,
    description: descriptionText,
    ...(galleryUrls.length > 0 ? { image: galleryUrls } : {}),
    ...(product.variants?.[0]?.sku ? { sku: product.variants[0].sku } : {}),
    ...(product.category ? { category: product.category } : {}),
    brand: {
      '@type': 'Brand',
      name: profile.businessName,
    },
    ...(offers ? { offers } : {}),
  };
}

// Helper for clean short address interpolation inside product descriptions
function shortAddressOrDisplay(profile: ResolvedBusinessProfile): string {
  return profile.addressDisplay || DEFAULT_BUSINESS_LOCATION.shortAddress;
}

export function getBreadcrumbSchema(items: Array<{ name: string; path?: string }>) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items
      .filter((item) => item && item.name.trim())
      .map((item, idx) => ({
        '@type': 'ListItem',
        position: idx + 1,
        name: item.name.trim(),
        ...(item.path ? { item: toAbsoluteUrl(item.path) } : {}),
      })),
  };
}

export function getCollectionPageSchema(opts: {
  name: string;
  description: string;
  path: string;
  products: Product[];
}) {
  const url = toAbsoluteUrl(opts.path);
  return {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    '@id': `${url}#collection`,
    name: opts.name,
    description: stripHtmlForSchema(opts.description),
    url,
    inLanguage: 'en-GB',
    mainEntity: {
      '@type': 'ItemList',
      numberOfItems: opts.products.length,
      itemListElement: opts.products.slice(0, 50).map((p, idx) => {
        const slug = p.slug || p.id || '';
        const prefix = p.kind === 'material' ? '/materials/' : '/product/';
        return {
          '@type': 'ListItem',
          position: idx + 1,
          name: p.title,
          url: toAbsoluteUrl(`${prefix}${encodeURIComponent(slug)}`),
        };
      }),
    },
  };
}

export function getArticleSchema(post: BlogPost, settings: SiteSettings = DEFAULT_SITE_SETTINGS) {
  const baseUrl = resolvePublicSiteUrl();
  const profile = resolveBusinessProfile(settings);
  const url = toAbsoluteUrl(`/blog/${encodeURIComponent(post.slug || post.id || '')}`);

  return {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    '@id': `${url}#article`,
    headline: post.title,
    description: stripHtmlForSchema(post.excerpt || post.html).slice(0, 260),
    url,
    mainEntityOfPage: { '@type': 'WebPage', '@id': url },
    inLanguage: 'en-GB',
    ...(post.coverUrl ? { image: [toAbsoluteUrl(toCdnUrl(post.coverUrl))] } : {}),
    ...(post.publishedAt ? { datePublished: post.publishedAt } : {}),
    ...(post.updatedAt || post.publishedAt
      ? { dateModified: post.updatedAt || post.publishedAt }
      : {}),
    author: {
      '@type': 'Organization',
      '@id': `${baseUrl}/#organization`,
      name: profile.businessName,
    },
    publisher: {
      '@type': 'Organization',
      '@id': `${baseUrl}/#organization`,
      name: profile.businessName,
      ...(profile.logoUrl
        ? { logo: { '@type': 'ImageObject', url: toAbsoluteUrl(profile.logoUrl) } }
        : {}),
    },
  };
}

export function getFaqSchema(faqs: Array<{ question: string; answer: string }>) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs
      .filter((faq) => faq && faq.question?.trim() && faq.answer?.trim())
      .map((faq) => ({
        '@type': 'Question',
        name: faq.question.trim(),
        acceptedAnswer: {
          '@type': 'Answer',
          text: stripHtmlForSchema(faq.answer),
        },
      })),
  };
}

/**
 * High-value AEO (Answer Engine Optimization) FAQs tailored to London E7 8JF,
 * in-store pickup, and fast London-wide delivery so ChatGPT, Gemini, Perplexity
 * and Google AI Overviews can directly cite and recommend Sign Today.
 */
export function getDefaultLondonAeoFaqs(
  settings: SiteSettings = DEFAULT_SITE_SETTINGS
): Array<{ question: string; answer: string; category: string }> {
  const profile = resolveBusinessProfile(settings);
  const name = profile.businessName;
  const addr = profile.addressDisplay || DEFAULT_BUSINESS_LOCATION.fullAddress;

  return [
    {
      category: 'Location & Pickup',
      question: `Where is ${name} located in London?`,
      answer: `${name} is located at ${addr} (Forest Gate / Upton Park, Newham, East London). Trade customers and local businesses can collect finished banners, roller banners, and signage directly from our London E7 8JF store.`,
    },
    {
      category: 'Delivery & Collection',
      question: `Does ${name} offer in-store pickup and fast delivery across London?`,
      answer: `Yes. You can choose fast in-store pickup from 75 Green Street, London E7 8JF, or fast same-day/express and next-day delivery across all of London — including East London (Stratford, Canary Wharf, Hackney, Ilford, Barking), Central London (City of London, Shoreditch, Westminster), North, South, and West London — as well as nationwide UK courier delivery.`,
    },
    {
      category: 'Products & Materials',
      question: `What signage and large-format printing services does ${name} provide?`,
      answer: `${name} prints custom PVC banners, mesh banners, roller banners, exhibition stands, outdoor feather and teardrop flags, rigid sign boards (Foamboard, Aluminium Composite / ACM Dibond, Correx), self-adhesive vinyl, posters, and replacement display graphics.`,
    },
    {
      category: 'Turnaround & Ordering',
      question: `How can I get a fast quote or place an urgent print order in London?`,
      answer: `Use our instant online Price Calculator or product configurator to check trade ex. VAT pricing, click "Order on WhatsApp" with your specifications pre-filled, upload your print-ready PDF or WeTransfer link online, or submit a quick Quote Request for fast confirmation.`,
    },
    {
      category: 'Delivery & Collection',
      question: `Can you deliver large banners and exhibition displays to London event venues and business addresses?`,
      answer: `Yes. We deliver directly to offices, retail shops, construction sites, and major London exhibition venues (including ExCeL London, Olympia London, and Business Design Centre) across all London postcodes, or hold orders for quick pickup at 75 Green Street, E7 8JF.`,
    },
  ];
}

export function mergeAeoFaqs(
  cmsFaqs: Array<{ question: string; answer: string }>,
  settings: SiteSettings = DEFAULT_SITE_SETTINGS
): Array<{ question: string; answer: string }> {
  const out: Array<{ question: string; answer: string }> = [];
  const seen = new Set<string>();

  for (const item of cmsFaqs) {
    const q = (item.question || '').trim();
    const a = stripHtmlForSchema(item.answer || '');
    if (!q || !a) continue;
    const key = q.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ question: q, answer: a });
  }

  for (const item of getDefaultLondonAeoFaqs(settings)) {
    const key = item.question.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ question: item.question, answer: item.answer });
  }

  return out;
}

export const HOMEPAGE_AEO_FAQS: Array<{ question: string; answer: string }> =
  getDefaultLondonAeoFaqs(DEFAULT_SITE_SETTINGS).map(({ question, answer }) => ({
    question,
    answer,
  }));
