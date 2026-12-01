import { CategoryConfig, SiteSettings } from './types';

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  businessName: 'Sign Today',
  legalName: 'TODO_ASK_OWNER',
  companyNo: 'TODO_ASK_OWNER',
  vatNo: 'TODO_ASK_OWNER',
  address: 'TODO_ASK_OWNER',
  phone: 'TODO_ASK_OWNER',
  whatsapp: '',
  emails: {
    sales: 'TODO_ASK_OWNER',
    artwork: 'TODO_ASK_OWNER',
    info: 'TODO_ASK_OWNER',
    careers: '',
  },
  openingHours: [
    { day: 'Monday', open: '08:30', close: '17:30' },
    { day: 'Tuesday', open: '08:30', close: '17:30' },
    { day: 'Wednesday', open: '08:30', close: '17:30' },
    { day: 'Thursday', open: '08:30', close: '17:30' },
    { day: 'Friday', open: '08:30', close: '17:30' },
    { day: 'Saturday', open: '09:00', close: '13:00', closed: true },
    { day: 'Sunday', open: '09:00', close: '13:00', closed: true },
  ],
  bankHolidays: [],
  dispatchCutoff: '15:00',
  expressAvailable: true,
  expressMessage: 'Express same-day / priority dispatch options available upon request.',
  showProfitTables: false,
  showBlogInFooter: false,
  showPaymentLogos: false,
  tradeOnly: true,
  logoUrl: '',
  faviconUrl: '',
  socialLinks: {
    blog: '',
    linkedin: '',
    facebook: '',
    instagram: '',
    x: '',
  },
  footerLinks: {
    aboutService: [
      { label: 'About Us', href: '/about' },
      { label: 'Delivery & Turnaround', href: '/delivery' },
      { label: 'FAQs', href: '/faqs' },
      { label: 'Customer Reviews', href: '/reviews' },
      { label: 'Trade Account Application', href: '/contact-us?subject=Trade%20Account%20Application' },
      { label: 'Contact Us', href: '/contact-us' },
    ],
    resellerResources: [
      { label: 'Artwork Setup & Templates', href: '/artwork-guides' },
      { label: 'Product Templates', href: '/product-templates' },
      { label: 'Reseller Resources', href: '/reseller-resources' },
      { label: 'Request a Quote', href: '/quote' },
    ],
    legalLinks: [
      { label: 'Privacy Policy', href: '/privacy-policy' },
      { label: 'Terms & Conditions', href: '/terms' },
      { label: 'Cookie Policy', href: '/cookies' },
      { label: 'Environmental Policy', href: '/environmental-policy' },
    ],
  },
  trustLogos: [],
  tradeBlockTitle: 'Adding Large-Format Print to Your Business',
  tradeBlockLinks: [
    { label: 'How to Setup Artwork', href: '/artwork-guides' },
    { label: 'Product Templates', href: '/product-templates' },
    { label: 'Reseller Resources', href: '/reseller-resources' },
    { label: 'Delivery Information', href: '/delivery' },
    { label: 'Frequently Asked Questions', href: '/faqs' },
    { label: 'Request Trade Quote', href: '/quote' },
  ],
  tradePromo: {
    enabled: true,
    title: 'Reseller & Trade Support',
    description: 'White-label overnight dispatch, artwork preflight checks, and trade pricing across banners, boards, and displays.',
    imageUrl: '',
    buttonText: 'Find Out More',
    buttonUrl: '/reseller-resources',
  },
  seo: {
    metaTitle: 'Sign Today | Trade Large-Format Banners, Signage & Display Print',
    metaDescription: 'Trade large-format printing: PVC banners, mesh banners, roller banners, exhibition displays, flags, and rigid signage.',
    keywords: '',
    llmsSummary: '',
    businessType: 'LocalBusiness',
    priceRange: '££',
    serviceArea: 'United Kingdom',
    geoLat: '',
    geoLng: '',
    googlePlaceId: '',
    googleReviewUrl: '',
    trustpilotUrl: '',
  },
  announcement: '',
};

/**
 * Default Venture Banners-style navigation structure used to seed CMS categories
 * and provide navigation links before custom categories are added in Firestore.
 */
export const DEFAULT_NAV_CATEGORIES: CategoryConfig[] = [
  {
    name: 'Materials',
    slug: 'materials',
    navOrder: 1,
    showInNav: true,
    navSide: 'left',
    description: 'Wide-format banner, fabric, rigid board, and point-of-sale materials priced per square metre.',
    menuGroups: [
      {
        title: 'Banner-Grade',
        order: 1,
        items: [
          { label: 'Standard PVC (440gsm)', productSlug: 'standard-pvc' },
          { label: 'Heavy Duty PVC (550gsm)', productSlug: 'heavy-duty-pvc' },
          { label: 'Double-Sided Blockout PVC', productSlug: 'double-sided-pvc' },
          { label: 'PVC-Free Banner', productSlug: 'pvc-free-banner', isNew: true },
        ],
      },
      {
        title: 'Banner Products',
        order: 2,
        items: [
          { label: 'Mesh PVC Banner', productSlug: 'mesh-pvc-banner' },
          { label: 'Fence & Barrier Banners', productSlug: 'fence-banners' },
          { label: 'Scaffold Banners', productSlug: 'scaffold-banners' },
          { label: 'Lamp Post Banners', productSlug: 'lamp-post-banners' },
        ],
      },
      {
        title: 'Fabric',
        order: 3,
        items: [
          { label: 'Display Polyester Fabric', productSlug: 'display-fabric' },
          { label: 'Tension Backdrop Fabric', productSlug: 'tension-fabric' },
          { label: 'Airtex Mesh Fabric', productSlug: 'airtex-fabric' },
        ],
      },
      {
        title: 'Rigid',
        order: 4,
        items: [
          { label: 'Correx Boards (4mm / 6mm)', productSlug: 'correx-boards' },
          { label: 'Foamex Boards (3mm / 5mm / 10mm)', productSlug: 'foamex-boards' },
          { label: 'Aluminium Composite (Dibond)', productSlug: 'dibond-boards' },
        ],
      },
      {
        title: 'Point-of-Sale',
        order: 5,
        items: [
          { label: 'Self-Adhesive Vinyl', productSlug: 'self-adhesive-vinyl' },
          { label: 'Window Graphics & Cling', productSlug: 'window-graphics' },
          { label: 'Poster Paper (200gsm)', productSlug: 'poster-paper' },
        ],
      },
    ],
  },
  {
    name: 'Roller Banners',
    slug: 'roller-banners',
    navOrder: 2,
    showInNav: true,
    navSide: 'left',
    description: 'Pull-up roller banner stands from budget promotional units to executive cassette systems.',
    menuGroups: [
      {
        title: 'Standard Pull-Up Banners',
        order: 1,
        items: [
          { label: 'Economy Roller Banner', productSlug: 'economy-roller-banner' },
          { label: 'Raptor Roller Banner', productSlug: 'raptor-roller-banner', isNew: true },
          { label: 'Executive Roller Banner', productSlug: 'executive-roller-banner' },
        ],
      },
      {
        title: 'Wide & Double-Sided',
        order: 2,
        items: [
          { label: 'Wide Roller Banner (1200mm - 2000mm)', productSlug: 'wide-roller-banner' },
          { label: 'Double-Sided Roller Banner', productSlug: 'double-sided-roller-banner' },
          { label: 'Outdoor Roller Banner', productSlug: 'outdoor-roller-banner' },
        ],
      },
    ],
  },
  {
    name: 'Exhibition & Indoor Displays',
    slug: 'exhibition-indoor-displays',
    navOrder: 3,
    showInNav: true,
    navSide: 'left',
    description: 'Pop-up display walls, tension fabric stands, counters, and indoor signage.',
    menuGroups: [
      {
        title: 'Backdrop & Pop-Up Stands',
        order: 1,
        items: [
          { label: 'Pop-Up Exhibition Stands', productSlug: 'pop-up-stands' },
          { label: 'Tension Fabric Displays', productSlug: 'tension-fabric-displays' },
          { label: 'Exhibition Counters & Podiums', productSlug: 'exhibition-counters' },
        ],
      },
      {
        title: 'Event & Retail Displays',
        order: 2,
        items: [
          { label: 'Printed Tablecloths', productSlug: 'printed-tablecloths' },
          { label: 'Gazebo Canopies', productSlug: 'gazebo-canopies' },
          { label: 'A-Boards & Pavement Signs', productSlug: 'a-boards' },
        ],
      },
    ],
  },
  {
    name: 'Flags & Outdoor Displays',
    slug: 'flags-outdoor-displays',
    navOrder: 4,
    showInNav: true,
    navSide: 'left',
    description: 'Feather flags, teardrop flags, café barriers, and weather-resistant outdoor signage.',
    menuGroups: [
      {
        title: 'Promotional Flags',
        order: 1,
        items: [
          { label: 'Feather Flags', productSlug: 'feather-flags' },
          { label: 'Teardrop Flags', productSlug: 'teardrop-flags' },
          { label: 'Crest & Sail Flags', productSlug: 'crest-flags' },
        ],
      },
      {
        title: 'Barriers & Signage',
        order: 2,
        items: [
          { label: 'Café Barrier Systems', productSlug: 'cafe-barriers' },
          { label: 'Forecourt Signs', productSlug: 'forecourt-signs' },
        ],
      },
    ],
  },
  {
    name: 'Replacement Graphics',
    slug: 'replacement-graphics',
    navOrder: 5,
    showInNav: true,
    navSide: 'left',
    description: 'Replacement graphic panels and prints for existing banner stands, pop-ups, and flag poles.',
    menuGroups: [
      {
        title: 'Graphic Refills',
        order: 1,
        items: [
          { label: 'Roller Banner Replacement Prints', productSlug: 'roller-banner-refills' },
          { label: 'Pop-Up Stand Graphic Panels', productSlug: 'popup-graphic-panels' },
          { label: 'Replacement Flag Prints', productSlug: 'flag-refills' },
        ],
      },
    ],
  },
];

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
