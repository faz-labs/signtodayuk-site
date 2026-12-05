import { SiteSettings } from './types';

// Clean empty defaults — all business info, links, hours, FAQs, and page copy are managed in CMS Site Settings.
export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  businessName: 'Sign Today',
  legalName: '',
  companyNo: '',
  vatNo: '',
  address: '',
  phone: '',
  whatsapp: '',
  emails: {
    sales: '',
    artwork: '',
    info: '',
    careers: '',
  },
  openingHours: [],
  bankHolidays: [],
  bankHolidayNote: '',
  timezone: 'Europe/London',
  dispatchCutoff: '',
  expressAvailable: false,
  expressMessage: '',
  showProfitTables: false,
  showBlogInFooter: false,
  showPaymentLogos: false,
  tradeOnly: false,
  logoUrl: '',
  logoFooterUrl: '',
  logoIconUrl: '',
  faviconUrl: '',
  accentColour: '',
  infoBar: {
    enabled: true,
    cutoffTime: '15:00',
    dispatchDays: 2,
    template: 'Order by {cutoff} {orderDay} for dispatch {dispatchDate}',
    holidays: [],
    expressBadge: {
      enabled: true,
      label: 'EXPRESS AVAILABLE',
    },
  },
  headerCta: {
    label: 'Price Calculator',
    enabled: true,
    action: 'calculator',
    href: '',
  },
  accountSlot: {
    label: 'Request a Quote',
    href: '/quote',
    enabled: true,
  },
  uploadLink: {
    label: 'Artwork Upload',
    href: '/upload-artwork',
    enabled: true,
  },
  artworkSupply: {
    sendLaterText: 'We will give you a link after checkout',
    uploadNowText: 'Accepts .pdf files only',
    acceptedTypes: ['pdf'],
    maxSizeMb: 250,
  },
  priceErrorText: 'A price could not be found for that configuration.',
  contactHref: '/contact',
  seasonalEffect: {
    type: 'none',
    from: '',
    to: '',
  },
  policyLinks: [],
  mapEmbedUrl: '',
  socialLinks: {
    blog: '',
    linkedin: '',
    facebook: '',
    instagram: '',
    x: '',
  },
  headerRightLinks: [],
  footerLinks: {
    aboutService: [],
    resellerResources: [],
    legalLinks: [],
  },
  trustLogos: [],
  tradeBlockTitle: '',
  tradeBlockLinks: [],
  tradePromo: {
    enabled: false,
    title: '',
    description: '',
    imageUrl: '',
    buttonText: '',
    buttonUrl: '',
  },
  faqs: [],
  pageContents: {
    about: '',
    delivery: '',
    resellerResources: '',
    privacy: '',
    terms: '',
    cookies: '',
    environmental: '',
  },
  seo: {
    metaTitle: '',
    metaDescription: '',
    keywords: '',
    llmsSummary: '',
    businessType: 'LocalBusiness',
    priceRange: '',
    serviceArea: '',
    geoLat: '',
    geoLng: '',
    googlePlaceId: '',
    googleReviewUrl: '',
    trustpilotUrl: '',
  },
  announcement: '',
};

export function isPlaceholderValue(val?: string | null): boolean {
  if (!val) return true;
  const trimmed = val.trim();
  return trimmed === '' || trimmed.toUpperCase().includes('TODO_ASK_OWNER');
}

export function sanitizePhoneForHref(phone?: string): string {
  if (!phone || isPlaceholderValue(phone)) return '';
  return phone.replace(/[^0-9+]/g, '');
}

export function sanitizeWhatsappUrl(whatsapp?: string): string {
  if (!whatsapp || isPlaceholderValue(whatsapp)) return '';
  const digits = whatsapp.replace(/[^0-9]/g, '');
  if (!digits) return '';
  const normalized = digits.startsWith('0') ? `44${digits.slice(1)}` : digits;
  return `https://wa.me/${normalized}`;
}

/**
 * Safely normalizes NEXT_PUBLIC_SITE_URL (auto-prepending https:// if omitted
 * and returning '' instead of throwing on invalid URLs).
 */
export function normalizeSiteUrl(raw?: string): string {
  const trimmed = (raw || '').trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return '';
    return parsed.origin;
  } catch {
    return '';
  }
}
