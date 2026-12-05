/**
 * Sign Today local Firestore skeleton seed script (2026-12-06 Spec B12).
 *
 * Uses Firebase Admin SDK credentials from `.env.local`.
 * Creates structural navigation menus (A3: Materials, Roller Banners, Exhibition & Indoor Displays,
 * Flags, Outdoor Displays, Replacement Graphics, Artwork, Contact with linked headingTarget headings),
 * FAQ category placeholders, department & artwork page skeletons in `/pages/*`, default Part B5
 * homepage sections, and empty Site Settings (B1) with NO copied third-party images or copy.
 *
 * Usage (only run after confirming with site owner):
 *   npx tsx scripts/seed-sign-today.ts
 */

import fs from 'node:fs';
import path from 'node:path';
import { DEFAULT_SITE_SETTINGS } from '@/lib/siteSettings';
import { NavItem, CmsPage, DynamicSection, FaqItem } from '@/lib/types';

function loadEnvLocal() {
  const envPath = path.join(process.cwd(), '.env.local');
  if (!fs.existsSync(envPath)) return;
  const content = fs.readFileSync(envPath, 'utf8');
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIdx = line.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = line.slice(0, eqIdx).trim();
    const val = line.slice(eqIdx + 1).trim();
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

const SEED_NAVIGATION: NavItem[] = [
  {
    id: 'materials',
    label: 'Materials',
    href: '/pages/materials-substrates',
    position: 'left',
    order: 1,
    isActive: true,
    menuType: 'mega',
    columns: [
      {
        groups: [
          {
            heading: 'Banner-Grade',
            headingTarget: { type: 'category', id: 'banner-grade' },
            links: [
              { label: 'Standard PVC', target: { type: 'material', id: 'standard-pvc' } },
              { label: 'Fabric Mesh Premium', target: { type: 'material', id: 'fabric-mesh-premium' }, badge: 'new' },
              { label: 'AirMesh Polyester', target: { type: 'material', id: 'airmesh-polyester' } },
              { label: 'Mesh PVC', target: { type: 'material', id: 'mesh-pvc' } },
              { label: 'Premium PVC', target: { type: 'material', id: 'premium-pvc' } },
              { label: 'Double-Sided Block-Out PVC', target: { type: 'material', id: 'double-sided-block-out-pvc' } },
            ],
          },
          {
            heading: 'Banner Products',
            headingTarget: { type: 'category', id: 'banner-products' },
            links: [
              { label: 'Heras Fencing Banners', target: { type: 'product', id: 'heras-fencing-banners' } },
              { label: 'Crowd Barrier Graphics', target: { type: 'product', id: 'crowd-barrier-graphics' } },
              { label: 'Scaffold Banners', target: { type: 'product', id: 'scaffold-banners' }, badge: 'new' },
              { label: 'Banner Accessories', target: { type: 'category', id: 'banner-accessories' } },
            ],
          },
        ],
      },
      {
        groups: [
          {
            heading: 'Fabric',
            headingTarget: { type: 'category', id: 'fabric' },
            links: [
              { label: 'Fabric Mesh Premium', target: { type: 'material', id: 'fabric-mesh-premium' }, badge: 'new' },
              { label: 'AirMesh Polyester', target: { type: 'material', id: 'airmesh-polyester' } },
              { label: 'Flag Polyester', target: { type: 'material', id: 'flag-polyester' } },
              { label: 'Display / Stretch Polyester', target: { type: 'material', id: 'display-stretch-polyester' } },
              { label: 'Backlit Polyester', target: { type: 'material', id: 'backlit-polyester' } },
            ],
          },
          {
            heading: 'Rigid',
            headingTarget: { type: 'category', id: 'rigid' },
            links: [
              { label: 'ACM', target: { type: 'material', id: 'acm' } },
              { label: 'PVC Foamboard', target: { type: 'material', id: 'pvc-foamboard' } },
              { label: 'Fluted Board', target: { type: 'material', id: 'fluted-board' } },
            ],
          },
        ],
      },
      {
        groups: [
          {
            heading: 'Point-of-Sale',
            headingTarget: { type: 'category', id: 'point-of-sale' },
            links: [
              { label: 'Self-Adhesive Vinyl', target: { type: 'material', id: 'self-adhesive-vinyl' } },
              { label: '200gsm Poster Paper', target: { type: 'material', id: '200gsm-poster-paper' } },
              { label: 'Indoor Floor Vinyl', target: { type: 'material', id: 'indoor-floor-vinyl' } },
              { label: 'Roller Banner Material', target: { type: 'material', id: 'roller-banner-material' } },
              { label: 'Pop-Up Material', target: { type: 'material', id: 'pop-up-material' } },
              { label: 'Wallpaper', target: { type: 'material', id: 'wallpaper' } },
            ],
          },
        ],
      },
      { groups: [] },
    ],
  },
  {
    id: 'roller-banners',
    label: 'Roller Banners',
    href: '/pages/roller-banners',
    position: 'left',
    order: 2,
    isActive: true,
    menuType: 'mega',
    columns: [
      {
        groups: [
          {
            heading: 'Budget',
            headingTarget: { type: 'category', id: 'roller-banners-budget' },
            links: [{ label: 'Budget Roller Banner', target: { type: 'category', id: 'roller-banners' } }],
          },
          {
            heading: 'Mid-Range',
            headingTarget: { type: 'category', id: 'roller-banners-mid-range' },
            links: [{ label: 'Mid-Range Roller Banner', target: { type: 'category', id: 'roller-banners' } }],
          },
        ],
      },
      {
        groups: [
          {
            heading: 'Premium',
            headingTarget: { type: 'category', id: 'roller-banners-premium' },
            links: [{ label: 'Premium Roller Banner', target: { type: 'category', id: 'roller-banners' } }],
          },
          {
            heading: 'Double-Sided',
            headingTarget: { type: 'category', id: 'roller-banners-double-sided' },
            links: [{ label: 'Double-Sided Roller Banner', target: { type: 'category', id: 'roller-banners' } }],
          },
        ],
      },
      {
        groups: [
          {
            heading: 'Super-Wide',
            headingTarget: { type: 'category', id: 'roller-banners-super-wide' },
            links: [{ label: 'Wide Format Roller Banners', target: { type: 'category', id: 'roller-banners' } }],
          },
        ],
      },
      {
        groups: [
          {
            heading: 'Interchangeable Graphics',
            headingTarget: { type: 'category', id: 'roller-banners-interchangeable' },
            links: [{ label: 'Interchangeable Cassette', target: { type: 'category', id: 'roller-banners' } }],
          },
          {
            heading: 'Outdoor & Desktop',
            headingTarget: { type: 'category', id: 'roller-banners-outdoor-desktop' },
            links: [{ label: 'Outdoor & Desktop Banners', target: { type: 'category', id: 'roller-banners' } }],
          },
        ],
      },
    ],
  },
  {
    id: 'exhibition-indoor',
    label: 'Exhibition & Indoor Displays',
    href: '/pages/exhibition-indoor-displays',
    position: 'left',
    order: 3,
    isActive: true,
    menuType: 'mega',
    columns: [
      {
        groups: [
          {
            heading: 'Pop-Up Stand Systems',
            headingTarget: { type: 'category', id: 'pop-up-stand-systems' },
            links: [{ label: 'All Pop-Up Systems', target: { type: 'category', id: 'exhibition-indoor-displays' } }],
          },
          {
            heading: 'Counters',
            headingTarget: { type: 'category', id: 'counters' },
            links: [{ label: 'Display Counters', target: { type: 'category', id: 'exhibition-indoor-displays' } }],
          },
        ],
      },
      {
        groups: [
          {
            heading: 'Stretch & SEG Displays',
            headingTarget: { type: 'category', id: 'stretch-seg-displays' },
            links: [{ label: 'Stretch & SEG Fabric Displays', target: { type: 'category', id: 'exhibition-indoor-displays' } }],
          },
        ],
      },
      {
        groups: [
          {
            heading: 'Tablecloths & Indoor',
            headingTarget: { type: 'category', id: 'tablecloths-indoor' },
            links: [{ label: 'Printed Tablecloths', target: { type: 'category', id: 'exhibition-indoor-displays' } }],
          },
        ],
      },
      {
        groups: [
          {
            heading: 'Packs & Accessories',
            headingTarget: { type: 'category', id: 'exhibition-accessories' },
            links: [{ label: 'Exhibition Packs & Accessories', target: { type: 'category', id: 'exhibition-indoor-displays' } }],
          },
        ],
      },
    ],
  },
  {
    id: 'flags',
    label: 'Flags',
    href: '/pages/flags',
    position: 'left',
    order: 4,
    isActive: true,
    menuType: 'mega',
    columns: [
      {
        groups: [
          {
            heading: 'Feather & Teardrop Flags',
            headingTarget: { type: 'category', id: 'advertising-flags' },
            links: [{ label: 'Advertising Flags', target: { type: 'category', id: 'flags' } }],
          },
        ],
      },
      {
        groups: [
          {
            heading: 'Custom-Made Flags',
            headingTarget: { type: 'category', id: 'custom-flags' },
            links: [{ label: 'Custom Flags', target: { type: 'category', id: 'flags' } }],
          },
        ],
      },
      {
        groups: [
          {
            heading: 'Flag Bases & Accessories',
            headingTarget: { type: 'category', id: 'flag-bases' },
            links: [{ label: 'Bases & Poles', target: { type: 'category', id: 'flags' } }],
          },
        ],
      },
      { groups: [] },
    ],
  },
  {
    id: 'outdoor-displays',
    label: 'Outdoor Displays',
    href: '/pages/outdoor-displays',
    position: 'left',
    order: 5,
    isActive: true,
    menuType: 'mega',
    columns: [
      {
        groups: [
          {
            heading: 'Café Barriers & Forecourt',
            headingTarget: { type: 'category', id: 'cafe-barriers' },
            links: [{ label: 'Café Barriers', target: { type: 'category', id: 'outdoor-displays' } }],
          },
        ],
      },
      {
        groups: [
          {
            heading: 'Pavement Signs & A-Boards',
            headingTarget: { type: 'category', id: 'pavement-signs' },
            links: [{ label: 'Pavement Displays', target: { type: 'category', id: 'outdoor-displays' } }],
          },
        ],
      },
      {
        groups: [
          {
            heading: 'Gazebos & Event Displays',
            headingTarget: { type: 'category', id: 'gazebos-event' },
            links: [{ label: 'Outdoor Event Displays', target: { type: 'category', id: 'outdoor-displays' } }],
          },
        ],
      },
      { groups: [] },
    ],
  },
  {
    id: 'replacement-graphics',
    label: 'Replacement Graphics',
    href: '/pages/replacement-graphics',
    position: 'left',
    order: 6,
    isActive: true,
    menuType: 'mega',
    columns: [
      {
        groups: [
          {
            heading: 'Pop-Ups & Flags',
            headingTarget: { type: 'category', id: 'replacement-pop-ups-flags' },
            links: [{ label: 'Pop-Up & Flag Graphics', target: { type: 'category', id: 'replacement-graphics' } }],
          },
        ],
      },
      {
        groups: [
          {
            heading: 'Counters & SEG',
            headingTarget: { type: 'category', id: 'replacement-counters-seg' },
            links: [{ label: 'Counter & SEG Replacement Prints', target: { type: 'category', id: 'replacement-graphics' } }],
          },
        ],
      },
      {
        groups: [
          {
            heading: 'Stretch & Tablecloths',
            headingTarget: { type: 'category', id: 'replacement-stretch-tablecloths' },
            links: [{ label: 'Stretch & Tablecloth Prints', target: { type: 'category', id: 'replacement-graphics' } }],
          },
        ],
      },
      {
        groups: [
          {
            heading: 'Roller Banners & Café',
            headingTarget: { type: 'category', id: 'replacement-roller-cafe' },
            links: [{ label: 'Roller Banner & Café Graphics', target: { type: 'category', id: 'replacement-graphics' } }],
          },
        ],
      },
    ],
  },
  {
    id: 'artwork',
    label: 'Artwork',
    href: '/pages/artwork-info',
    position: 'left',
    order: 7,
    isActive: true,
    menuType: 'dropdown',
    dropdownLinks: [
      { label: 'Artwork Info', target: { type: 'page', id: 'artwork-info' } },
      { label: 'Artwork Requirements', target: { type: 'page', id: 'artwork-requirements' } },
      { label: 'Artwork Templates', target: { type: 'page', id: 'artwork-templates' } },
      { label: 'Artwork Set-Up Guide', target: { type: 'page', id: 'artwork-set-up-guide' } },
      { label: 'Upload Artwork', target: { type: 'url', id: '/upload-artwork' } },
    ],
  },
  {
    id: 'contact',
    label: 'Contact',
    href: '/contact',
    position: 'left',
    order: 8,
    isActive: true,
    menuType: 'none',
  },
];

const SEED_FAQ_CATEGORIES = [
  'Ordering',
  'Artwork',
  'Delivery',
  'Billing and payment',
  'Accounts',
  'Marketing',
  'Contact',
  'After-sales',
  'Technical',
];

const SEED_PAGES: CmsPage[] = [
  // Department Landing Pages
  ...[
    { slug: 'materials-substrates', title: 'Materials & Substrates', eyebrow: 'WIDE-FORMAT SUBSTRATES' },
    { slug: 'roller-banners', title: 'Roller Banners', eyebrow: 'PORTABLE DISPLAYS' },
    { slug: 'exhibition-indoor-displays', title: 'Exhibition & Indoor Displays', eyebrow: 'INDOOR HARDWARE' },
    { slug: 'flags', title: 'Flags', eyebrow: 'PROMOTIONAL FLAGS' },
    { slug: 'outdoor-displays', title: 'Outdoor Displays', eyebrow: 'FORECOURT & EVENTS' },
    { slug: 'replacement-graphics', title: 'Replacement Graphics', eyebrow: 'REPRINT GRAPHICS' },
  ].map<CmsPage>((dept) => ({
    id: dept.slug,
    slug: dept.slug,
    title: dept.title,
    breadcrumbLabel: dept.title,
    isActive: true,
    blocks: [
      {
        type: 'hero',
        eyebrow: dept.eyebrow,
        heading: dept.title,
        body: 'Configure this department landing page in CMS → Pages.',
        buttons: [{ label: 'Open Price Calculator', href: '#', action: 'calculator' }],
      },
      {
        type: 'productGrid',
        heading: `Popular ${dept.title}`,
        columns: 6,
        limit: 12,
      },
      {
        type: 'cta',
        heading: 'Need a bespoke trade quote?',
        body: 'Send your specification or upload print-ready artwork for a fast response.',
        buttons: [{ label: 'Contact Us', href: '/contact', action: 'link' }],
      },
    ],
  })),
  // Artwork & Info Pages
  {
    id: 'artwork-info',
    slug: 'artwork-info',
    title: 'Artwork Information',
    breadcrumbLabel: 'Artwork Info',
    isActive: true,
    blocks: [
      {
        type: 'heading',
        eyebrow: 'ARTWORK',
        heading: 'Preparing Print-Ready Files',
      },
      {
        type: 'cards',
        columns: 3,
        items: [
          { title: 'Artwork Requirements', html: '<p>File formats, bleed, resolution and colour profiles.</p>', href: '/pages/artwork-requirements' },
          { title: 'Artwork Templates', html: '<p>Download AI, EPS, INDD &amp; PDF templates.</p>', href: '/pages/artwork-templates' },
          { title: 'Upload Artwork', html: '<p>Send print-ready PDF files directly to our studio.</p>', href: '/upload-artwork' },
        ],
      },
    ],
  },
  {
    id: 'artwork-requirements',
    slug: 'artwork-requirements',
    title: 'Artwork Requirements',
    breadcrumbLabel: 'Artwork Requirements',
    isActive: true,
    blocks: [
      { type: 'heading', eyebrow: 'SPECIFICATION', heading: 'Artwork Requirements' },
      {
        type: 'table',
        title: 'Print Specification Summary',
        headers: ['Specification', 'Requirement'],
        rows: [
          ['File Format', 'Print-ready PDF (fonts outlined, images embedded)'],
          ['Colour Mode', 'CMYK'],
          ['Resolution', '150 DPI at full print size (minimum)'],
        ],
      },
    ],
  },
  {
    id: 'artwork-templates',
    slug: 'artwork-templates',
    title: 'Artwork Templates',
    breadcrumbLabel: 'Artwork Templates',
    isActive: true,
    blocks: [
      { type: 'heading', eyebrow: 'DOWNLOADS', heading: 'Artwork Templates' },
      { type: 'downloadList', title: 'Product Templates', files: [] },
    ],
  },
  {
    id: 'artwork-set-up-guide',
    slug: 'artwork-set-up-guide',
    title: 'Artwork Set-Up Guide',
    breadcrumbLabel: 'Set-Up Guide',
    isActive: true,
    blocks: [
      { type: 'heading', eyebrow: 'GUIDE', heading: 'How to Set Up Your Artwork' },
      { type: 'richText', html: '<p>Add your print artwork setup steps in CMS &rarr; Pages.</p>' },
    ],
  },
  {
    id: 'faqs',
    slug: 'faqs',
    title: 'Frequently Asked Questions',
    breadcrumbLabel: 'FAQs',
    isActive: true,
    blocks: [
      { type: 'heading', eyebrow: 'HELP', heading: 'Frequently Asked Questions' },
      { type: 'faq', title: 'General Questions', items: [] },
    ],
  },
];

const SEED_SECTIONS: Array<DynamicSection & { id: string }> = [
  {
    id: 'home-hero',
    title: 'Trade Wide-Format Print & Display Systems',
    eyebrow: 'SIGN TODAY TRADE PRINT',
    heading: 'Trade Wide-Format Print & Display Hardware',
    body: 'Fast UK dispatch on PVC banners, rigid boards, roller banners, flags and exhibition systems.',
    type: 'hero',
    heroButtons: [
      { label: 'Open Price Calculator', href: '#', action: 'calculator', style: 'primary' },
      { label: 'Explore Materials', href: '/pages/materials-substrates', action: 'link', style: 'outline' },
    ],
    overlapCards: [],
    order: 1,
    isActive: true,
  },
  {
    id: 'home-feature-cards',
    title: 'Featured Highlights',
    type: 'feature_cards',
    featureCards: [],
    order: 2,
    isActive: true,
  },
  {
    id: 'home-departments',
    title: 'Browse by Department',
    eyebrow: 'DEPARTMENTS',
    heading: 'Shop Our Core Print Ranges',
    type: 'department_buttons',
    departmentButtons: [
      { label: 'Materials', href: '/pages/materials-substrates' },
      { label: 'Roller Banners', href: '/pages/roller-banners' },
      { label: 'Exhibition & Indoor', href: '/pages/exhibition-indoor-displays' },
      { label: 'Flags', href: '/pages/flags' },
      { label: 'Outdoor Displays', href: '/pages/outdoor-displays' },
      { label: 'Replacement Graphics', href: '/pages/replacement-graphics' },
    ],
    order: 3,
    isActive: true,
  },
  {
    id: 'home-popular-grid',
    title: 'Popular Products',
    eyebrow: 'BESTSELLERS',
    heading: 'Popular Trade Print Products',
    type: 'product_grid',
    sourceType: 'category',
    columns: 6,
    rows: 2,
    maxTiles: 12,
    order: 4,
    isActive: true,
  },
  {
    id: 'home-usps',
    title: 'Why Trade Resellers Choose Us',
    type: 'usp_row',
    showDivider: true,
    uspItems: [
      { icon: 'truck', title: 'Fast UK Dispatch', body: 'Reliable nationwide plain-label courier delivery.' },
      { icon: 'shield', title: 'Trade-Only Quality', body: 'Consistent colour management across every substrate.' },
      { icon: 'printer', title: 'In-House Production', body: 'Printed, finished and checked under one roof.' },
      { icon: 'clock', title: 'Simple Pricing', body: 'Instant square-metre and hardware quotes online.' },
    ],
    order: 5,
    isActive: true,
  },
  {
    id: 'home-logos',
    title: 'Trusted By',
    eyebrow: 'TRADE PARTNERS',
    heading: 'Trusted to Print For',
    type: 'logo_strip',
    logoStripItems: [],
    order: 6,
    isActive: true,
  },
  {
    id: 'home-cta',
    title: 'Need Instant Pricing?',
    eyebrow: 'BESPOKE SIZES',
    heading: 'Calculate Your Banner or Rigid Board Price in Seconds',
    body: 'Enter your dimensions, select a substrate and finishes, and request a trade quote.',
    type: 'cta_band',
    ctaButtons: [
      { label: 'Open Price Calculator', href: '#', action: 'calculator' },
      { label: 'Contact Our Team', href: '/contact', action: 'link' },
    ],
    order: 7,
    isActive: true,
  },
];

async function run() {
  loadEnvLocal();
  const { getAdminDb } = await import('@/lib/firebaseAdmin');
  const { cleanFirestoreData } = await import('@/lib/utils');
  const db = await getAdminDb();

  // 1. Empty Site Settings (create only if missing)
  const settingsRef = db.collection('site_settings').doc('main');
  if (!(await settingsRef.get()).exists) {
    await settingsRef.set(cleanFirestoreData({ ...DEFAULT_SITE_SETTINGS, updatedAt: Date.now() }));
    console.log('Seeded empty site_settings/main');
  }

  // 2. Navigation structure (A3)
  for (const item of SEED_NAVIGATION) {
    await db.collection('navigation').doc(item.id).set(cleanFirestoreData(item), { merge: true });
  }
  console.log(`Seeded ${SEED_NAVIGATION.length} navigation items`);

  // 3. FAQ category skeleton (empty placeholder questions disabled until edited)
  for (let i = 0; i < SEED_FAQ_CATEGORIES.length; i++) {
    const category = SEED_FAQ_CATEGORIES[i];
    const id = `cat-${category.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
    const placeholder: FaqItem = {
      id,
      question: `[Draft] ${category} FAQ placeholder`,
      answerHtml: '',
      category,
      order: i + 1,
      isActive: false,
    };
    await db.collection('faqs').doc(id).set(cleanFirestoreData(placeholder), { merge: true });
  }
  console.log(`Seeded ${SEED_FAQ_CATEGORIES.length} FAQ category placeholders`);

  // 4. Department & Artwork Pages Skeleton
  for (const pg of SEED_PAGES) {
    await db.collection('pages').doc(pg.slug).set(cleanFirestoreData({ ...pg, updatedAt: Date.now() }), { merge: true });
  }
  console.log(`Seeded ${SEED_PAGES.length} CMS page skeletons`);

  // 5. Default Part B5 homepage sections
  for (const sec of SEED_SECTIONS) {
    await db.collection('landing_sections').doc(sec.id).set(cleanFirestoreData(sec), { merge: true });
  }
  console.log(`Seeded ${SEED_SECTIONS.length} default homepage section skeletons`);
}

run().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
