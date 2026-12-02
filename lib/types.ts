export type ProductCategory = string;

export type InquiryType = 'call_me' | 'quote' | 'general';

export interface CustomField {
  id: string;
  name: string; // e.g. "Choose A Size" or "Choose A Finish"
  options: string[]; // e.g. ["85x55mm Standard", "66x55mm Mini", "Custom"]
  required?: boolean;
  defaultValue?: string;
}

export interface QuantityTier {
  quantity: number;
  price?: number;            // Explicit price in £ (used for first tier / base price)
  percentIncrease?: number;  // % increase from base price (used for tier 2, 3, etc.)
}

export interface PriceMatrixConfig {
  primaryFieldId: string;        // e.g. "field_pages" (Number of Pages)
  secondaryFieldId?: string;     // e.g. "field_paper" (Inside Paper Stock) - optional
  columns: string[];             // Headers: ["8 Pages", "12 Pages", ...] or ["8 Pages - 130gsm Silk", ...]
  quantities: number[];          // Quantity rows: [25, 50, 100, 250, 500, ...]
  cells: Record<string, number>; // Key: `${quantity}__${columnName}` -> price in £
}

export type PricingMode = 'tiers' | 'matrix' | 'per_sqm' | 'variants';

export interface PerSqmFinish {
  id?: string;
  name: string;
  description?: string;
  diagramUrl?: string;
  imageUrl?: string;
  surchargeType?: 'none' | 'per_sqm' | 'per_item' | 'percent' | 'ask';
  surchargeValue?: number;
  surchargeGbp?: number;
  surchargePerSqm?: number;
  isDefault?: boolean;
  order?: number;
}

export interface FinishLibraryItem {
  id?: string;
  name: string;
  description?: string;
  diagramUrl?: string;
  surchargeType: 'none' | 'per_sqm' | 'per_item' | 'ask';
  surchargeValue?: number;
  order?: number;
  createdAt?: number;
  updatedAt?: number;
}

export interface ProductOptionValue {
  id: string;
  label: string;
}

export interface ProductOptionGroup {
  id: string;
  label: string;
  options: ProductOptionValue[];
}

export interface ProductGalleryItem {
  id?: string;
  url: string;
  caption?: string;
  variantId?: string;
}

export type ProductSectionType = 'richText' | 'bullets' | 'numbered' | 'imageTable' | 'linkList';

export interface ProductContentSection {
  id?: string;
  title: string;
  type?: ProductSectionType;
  html: string;
  items?: string[];
  imageUrl?: string;
  table?: string[][];
  productIds?: string[];
  order: number;
}

export interface ProductVariantItem {
  id?: string;
  name: string;
  description?: string;
  priceGbp: number;
  optionValues?: Record<string, string>;
  tiers?: QuantityTier[];
  sizeLabel?: string;
  sku?: string;
  imageId?: string;
  order?: number;
  isActive?: boolean;
}

export interface ProductSpecTable {
  rows: string[];
  values: Record<string, string[]>;
  hiddenVariantIds?: string[];
}

export interface ArtworkTemplateRow {
  variantId?: string;
  variantName: string;
  label?: string;
  indd?: string;
  ai?: string;
  eps?: string;
  pdf?: string;
}

export interface ProfitPotentialRow {
  variantName: string;
  internet: number;
  average: number;
  localRetail: number;
}

export interface ProfitTableConfig {
  enabled: boolean;
  rows: ProfitPotentialRow[];
}

export interface Product {
  id?: string;
  title: string;
  slug: string;
  description: string;
  strapline?: string;
  tagline?: string;
  logoImageUrl?: string;
  titleLogoUrl?: string;
  imageUrl: string;
  images?: string[];
  gallery?: ProductGalleryItem[];
  tileImageUrl?: string;
  tileDescription?: string;
  price: number;
  discountedPrice?: number;
  category: ProductCategory;
  subcategory?: string; // Optional legacy field
  kind?: 'product' | 'material';
  pricingMode?: PricingMode;
  pricePerSqm?: number;
  minChargeGbp?: number;
  minChargeSqm?: number;
  maxWidthMm?: number;
  maxHeightMm?: number;
  showPriceMatrix?: boolean;
  matrixSizes?: number[];
  finishes?: PerSqmFinish[];
  optionGroups?: ProductOptionGroup[];
  variants?: ProductVariantItem[];
  fromPrice?: number;
  fromPriceSuffix?: string;
  isNew?: boolean;
  isFeatured?: boolean;
  replacementFor?: string;
  seo?: {
    metaTitle?: string;
    metaDescription?: string;
    ogImage?: string;
  };
  overviewBullets?: string[];
  whatYouGet?: string[];
  specTable?: ProductSpecTable;
  contentSections?: ProductContentSection[];
  alternatives?: {
    introHtml?: string;
    productIds: string[];
  };
  relatedProductIds?: string[];
  artworkTemplates?: ArtworkTemplateRow[];
  templateNotesHtml?: string;
  setupGuideUrl?: string;
  profitTable?: ProfitTableConfig;
  overviewRichText?: string;
  usesRichText?: string;
  noticeRichText?: string;
  isSameDayAvailable: boolean;
  minQuantity?: number;
  maxQuantity?: number;
  maxSameDayQuantity?: number;
  maxNextDayQuantity?: number;
  sameDayIncreasePercent?: number;  // Turnaround surcharge % for same day (e.g. 35.4%)
  nextDayIncreasePercent?: number;  // Turnaround surcharge % for 1 working day (e.g. 10%)
  quantityTiers?: QuantityTier[];   // Merchant-defined explicit quantity tiers
  variantQuantityTiers?: Record<string, QuantityTier[]>; // Variant-specific quantity tiers (e.g. key is "2000 x 1500mm")
  priceMatrix?: PriceMatrixConfig;  // Process 2: Spreadsheet Price Matrix (rows=qty, cols=options)
  priceMultiplier?: number;         // Process 6: Pricing rules multiplier (e.g. 1.3)
  sourcePrice?: number;             // Process 6: Original price before multiplier
  pricingDataExternal?: boolean;    // Process 3: True when variant tables/matrix stored in Firestore subcollection
  features?: string[];
  customFields?: CustomField[];
  isActive?: boolean; // Controls whether product is published / visible on storefront
  hidePriceTable?: boolean; // When true, hides price table on storefront and displays quote CTA
  hidePrice?: boolean; // Synonym for hidePriceTable
  showInMoreProducts?: boolean; // When true, lists this product alphabetically in the More Products mega menu
  createdAt: number;
  updatedAt: number;
}

export interface ProductImportValidationReport {
  valid: boolean;
  totalProducts: number;
  validCount: number;
  invalidCount: number;
  errors: Array<{ productIndex: number; slug?: string; title?: string; errors: string[] }>;
  warnings: Array<{ productIndex: number; slug?: string; warnings: string[] }>;
}

export interface ProductImportResult {
  success: boolean;
  created: number;
  updated: number;
  skipped: number;
  errors: Array<{ slug?: string; title?: string; message: string }>;
  details: Array<{ slug: string; action: 'created' | 'updated' | 'skipped' | 'error'; message?: string }>;
}

export interface CategoryMenuItem {
  label: string;
  productSlug?: string;
  url?: string;
  isNew?: boolean;
}

export interface CategoryMenuGroup {
  title: string;
  order: number;
  items: CategoryMenuItem[];
}

export interface CategoryConfig {
  id?: string;
  name: string;
  slug?: string;
  kind?: 'product' | 'material';
  parentId?: string;
  introHtml?: string;
  order?: number;
  breadcrumbLabel?: string;
  icon?: string;
  imageUrl?: string;
  description?: string;
  metaTitle?: string;
  metaDescription?: string;
  isBestSeller?: boolean;
  subcategories?: string[];
  subcategoryColumns?: Record<string, number>; // Subcategory -> 1..4 mega menu column
  subcategoryImages?: Record<string, string>;
  navOrder?: number;
  showInNav?: boolean;
  navSide?: 'left' | 'right';
  menuGroups?: CategoryMenuGroup[];
}

export interface NavLinkTarget {
  type: 'product' | 'material' | 'category' | 'page' | 'url';
  id?: string;
  url?: string;
}

export interface NavLink {
  label: string;
  target: NavLinkTarget;
  badge?: 'new' | null;
}

export interface NavGroup {
  heading: string;
  headingHref?: string;
  links: NavLink[];
}

export interface NavColumn {
  groups: NavGroup[];
}

export interface NavItem {
  id: string;
  label: string;
  href?: string;
  position: 'left' | 'right';
  order: number;
  isActive: boolean;
  menuType: 'none' | 'dropdown' | 'mega';
  dropdownLinks?: NavLink[];
  columns?: NavColumn[];
}

export interface FaqItem {
  id?: string;
  question: string;
  answerHtml: string;
  category: string;
  order: number;
  isActive: boolean;
  showOnHomepage?: boolean;
}

export type PageBlock =
  | { type: 'richText'; html: string }
  | {
      type: 'imageTextRow';
      imageUrl: string;
      heading: string;
      html: string;
      buttons?: Array<{ label: string; href: string }>;
    }
  | { type: 'checklist'; title?: string; items: string[]; tone: 'tick' | 'cross' }
  | { type: 'twoColumn'; leftBlocks: PageBlock[]; rightBlocks: PageBlock[] }
  | { type: 'contentsList'; title?: string; anchors?: Array<{ label: string; id: string }> }
  | {
      type: 'downloadList';
      title?: string;
      files: Array<{ label: string; url: string; format?: string }>;
    }
  | { type: 'table'; title?: string; headers: string[]; rows: string[][] };

export interface CmsPage {
  id?: string;
  slug: string;
  title: string;
  breadcrumbLabel?: string;
  blocks: PageBlock[];
  metaTitle?: string;
  metaDescription?: string;
  isActive: boolean;
  updatedAt?: number;
}

export type CmsPageInput = Omit<CmsPage, 'id'>;

export interface OpeningHourEntry {
  day: string; // 'Monday' .. 'Sunday'
  open: string; // '08:30'
  close: string; // '17:30'
  closed?: boolean;
}

export interface FooterLinkItem {
  label: string;
  href: string;
}

export interface TrustLogoItem {
  id?: string;
  name: string;
  imageUrl: string;
}

export interface SiteSettings {
  businessName: string;
  legalName: string;
  companyNo: string;
  vatNo: string;
  address: string;
  phone: string;
  whatsapp: string;
  emails: {
    sales: string;
    artwork: string;
    info: string;
    careers?: string;
  };
  openingHours: OpeningHourEntry[];
  bankHolidays: string[];
  dispatchCutoff: string;
  expressAvailable: boolean;
  expressMessage?: string;
  showProfitTables?: boolean;
  showBlogInFooter?: boolean;
  showPaymentLogos?: boolean;
  tradeOnly?: boolean;
  logoUrl?: string;
  logoIconUrl?: string;
  faviconUrl?: string;
  accentColour?: string;
  bankHolidayNote?: string;
  timezone?: string;
  mapEmbedUrl?: string;
  socialLinks: {
    blog?: string;
    linkedin?: string;
    facebook?: string;
    instagram?: string;
    x?: string;
  };
  headerRightLinks?: FooterLinkItem[];
  footerLinks: {
    aboutService: FooterLinkItem[];
    resellerResources: FooterLinkItem[];
    legalLinks: FooterLinkItem[];
  };
  trustLogos: TrustLogoItem[];
  tradeBlockTitle?: string;
  tradeBlockLinks?: FooterLinkItem[];
  tradePromo?: {
    enabled: boolean;
    title?: string;
    description?: string;
    imageUrl?: string;
    buttonText?: string;
    buttonUrl?: string;
  };
  faqs?: Array<{ question: string; answer: string }>;
  pageContents?: {
    about?: string;
    delivery?: string;
    resellerResources?: string;
    privacy?: string;
    terms?: string;
    cookies?: string;
    environmental?: string;
  };
  seo?: {
    metaTitle?: string;
    metaDescription?: string;
    keywords?: string;
    llmsSummary?: string;
    businessType?: string;
    priceRange?: string;
    serviceArea?: string;
    geoLat?: string;
    geoLng?: string;
    googlePlaceId?: string;
    googleReviewUrl?: string;
    trustpilotUrl?: string;
  };
  announcement?: string;
  updatedAt?: number;
}

export interface Inquiry {
  id?: string;
  type?: InquiryType;
  name?: string;
  phone: string;
  email?: string;
  details?: string;
  productId?: string;
  productTitle?: string;
  productContext?: string;
  variantId?: string;
  variantName?: string;
  optionValues?: Record<string, string>;
  calculator?: {
    widthMm: number;
    heightMm: number;
    qty: number;
    finishId?: string;
    finishName?: string;
  };
  quotedPrice?: number;
  priceSource?: 'server' | 'none';
  selectedOptions?: Record<string, string>;
  status?: 'pending' | 'contacted' | 'resolved';
  createdAt: number;
}

export interface HeroSlide {
  id: string;
  imageUrl: string;         // Desktop / primary banner (e.g. 1920x600)
  mobileImageUrl?: string;   // Mobile-optimized banner (e.g. 800x800 or 750x900)
  tag?: string;              // Optional tag badge e.g. "UPDATED PRODUCT"
  title?: string;
  bullets?: string[];        // Optional 1-3 bullet points
  priceRangeText?: string;   // Optional right-panel text e.g. "Ranging from £X to £Y + Delivery and VAT"
  linkUrl?: string;
  order?: number;
  isActive?: boolean;
  startDate?: string;
  endDate?: string;
}

export type DynamicSectionType =
  | 'horizontal_scroll'
  | 'grid_8_tiles'
  | 'split_banner'
  | 'single_image'
  | 'tile_grid_4'
  | 'logo_strip'
  | 'testimonial_and_links';

export interface TileGridItemOverride {
  targetType: 'product' | 'material' | 'category' | 'new_items';
  targetId?: string;
  url?: string;
  imageOverride?: string;
  titleOverride?: string;
  descriptionOverride?: string;
  badgeNew?: boolean;
}

export interface DynamicSection {
  id?: string;
  title: string;
  subtitle?: string;
  type: DynamicSectionType;
  sourceType?: 'category' | 'products' | 'new_items' | 'custom_tiles';
  categoryName?: string;
  categoryNames?: string[];
  productIds?: string[];
  tileItems?: TileGridItemOverride[];
  rows?: number;
  maxTiles?: number;
  // Logo strip properties
  logoStripItems?: Array<{ imageUrl: string; alt: string; url?: string }>;
  logoCarousel?: boolean;
  // Testimonial & links properties
  testimonialButtonText?: string;
  testimonialButtonUrl?: string;
  // Split Banner & Single Image properties
  backgroundColor?: string;
  imageUrl?: string; // Transparent picture URL or Single Image URL
  mobileImageUrl?: string; // Optional mobile image for Single Image section
  imageWidth?: 'contained' | 'full_width'; // Layout width for Single Image section
  showSectionHeader?: boolean; // Whether to show section title/subtitle above Single Image
  layoutDirection?: 'image_left' | 'image_right'; // Left picture or right picture
  buttonText?: string;
  buttonUrl?: string;
  badgeText?: string;
  order: number;
  isActive: boolean;
  createdAt?: number;
  updatedAt?: number;
}

export type ProductInput = Omit<Product, 'id' | 'createdAt' | 'updatedAt'>;
export type InquiryInput = Omit<Inquiry, 'id' | 'createdAt'>;
export type DynamicSectionInput = Omit<DynamicSection, 'id' | 'createdAt' | 'updatedAt'>;

export type ReviewPlatform = 'google' | 'trustpilot' | 'direct';

export interface ReviewItem {
  id: string;
  author: string;
  company?: string;
  location?: string;
  rating: number; // 1 to 5
  review: string;
  product?: string;
  platform: ReviewPlatform;
  authorPhoto?: string;
  date?: string;
  isVerified?: boolean;
  isFeatured?: boolean;
  order?: number;
  createdAt?: number;
  updatedAt?: number;
}

export type ReviewInput = Omit<ReviewItem, 'id' | 'createdAt' | 'updatedAt'>;

export interface ArtworkGuide {
  id: string;
  title: string;
  slug: string;
  shortDescription: string;
  imageUrl: string;
  content: string; // Rich format HTML with headers, bold, italic, bullet points, numbering
  category?: string;
  type?: 'guide' | 'blog';
  isPublished?: boolean;
  order?: number;
  readingTime?: string;
  createdAt?: number;
  updatedAt?: number;
}

export type ArtworkGuideInput = Omit<ArtworkGuide, 'id' | 'createdAt' | 'updatedAt'>;
