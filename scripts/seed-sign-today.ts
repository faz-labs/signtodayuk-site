/**
 * Sign Today local Firestore skeleton seed script (Spec B12).
 *
 * Uses Firebase Admin SDK credentials from `.env.local`.
 * Creates structural navigation menus (A3), FAQ category placeholders (A8),
 * Artwork page skeletons (B6), default homepage layout sections (B5), and empty
 * Site Settings (B1) with NO copied third-party images or copy.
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
    id: 'home',
    label: 'Home',
    href: '/',
    position: 'left',
    order: 1,
    isActive: true,
    menuType: 'none',
  },
  {
    id: 'materials',
    label: 'Materials',
    href: '/materials',
    position: 'left',
    order: 2,
    isActive: true,
    menuType: 'mega',
    columns: [
      {
        groups: [
          {
            heading: 'Banner-Grade',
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
    href: '/products/roller-banners',
    position: 'left',
    order: 3,
    isActive: true,
    menuType: 'mega',
    columns: [
      {
        groups: [
          {
            heading: 'Budget',
            links: [{ label: 'Budget Roller Banner', target: { type: 'category', id: 'roller-banners' } }],
          },
          {
            heading: 'Mid-Range',
            links: [{ label: 'Mid-Range Roller Banner', target: { type: 'category', id: 'roller-banners' } }],
          },
        ],
      },
      {
        groups: [
          {
            heading: 'Premium',
            links: [{ label: 'Premium Roller Banner', target: { type: 'category', id: 'roller-banners' } }],
          },
          {
            heading: 'Double-Sided',
            links: [{ label: 'Double-Sided Roller Banner', target: { type: 'category', id: 'roller-banners' } }],
          },
        ],
      },
      {
        groups: [
          {
            heading: 'Super-Wide',
            links: [{ label: 'Wide Format Roller Banners', target: { type: 'category', id: 'roller-banners' } }],
          },
        ],
      },
      {
        groups: [
          {
            heading: 'Interchangeable Graphics',
            links: [{ label: 'Interchangeable Cassette', target: { type: 'category', id: 'roller-banners' } }],
          },
          {
            heading: 'Outdoor & Desktop',
            links: [{ label: 'Outdoor & Desktop Banners', target: { type: 'category', id: 'roller-banners' } }],
          },
        ],
      },
    ],
  },
  {
    id: 'exhibition-indoor',
    label: 'Exhibition & Indoor Displays',
    href: '/products/exhibition-indoor-displays',
    position: 'left',
    order: 4,
    isActive: true,
    menuType: 'mega',
    columns: [
      {
        groups: [
          {
            heading: 'Pop-Up Stand Systems',
            links: [{ label: 'All Pop-Up Systems', target: { type: 'category', id: 'exhibition-indoor-displays' } }],
          },
          {
            heading: 'Counters',
            links: [{ label: 'Display Counters', target: { type: 'category', id: 'exhibition-indoor-displays' } }],
          },
        ],
      },
      {
        groups: [
          {
            heading: 'Stretch & SEG Displays',
            links: [{ label: 'Stretch & SEG Fabric Displays', target: { type: 'category', id: 'exhibition-indoor-displays' } }],
          },
        ],
      },
      {
        groups: [
          {
            heading: 'Café Barriers & Tables',
            links: [{ label: 'Café Barriers & Tablecloths', target: { type: 'category', id: 'exhibition-indoor-displays' } }],
          },
        ],
      },
      {
        groups: [
          {
            heading: 'Packs & Accessories',
            links: [{ label: 'Exhibition Packs & Accessories', target: { type: 'category', id: 'exhibition-indoor-displays' } }],
          },
        ],
      },
    ],
  },
  {
    id: 'flags-outdoor',
    label: 'Flags & Outdoor Displays',
    href: '/products/flags-outdoor-displays',
    position: 'left',
    order: 5,
    isActive: true,
    menuType: 'mega',
    columns: [
      { groups: [{ heading: 'Flags', links: [{ label: 'Advertising Flags', target: { type: 'category', id: 'flags-outdoor-displays' } }] }] },
      { groups: [{ heading: 'Custom-Made Flags', links: [{ label: 'Custom Flags', target: { type: 'category', id: 'flags-outdoor-displays' } }] }] },
      { groups: [{ heading: 'Outdoor Displays', links: [{ label: 'Café Barriers & Building Displays', target: { type: 'category', id: 'flags-outdoor-displays' } }] }] },
      { groups: [{ heading: 'Pavement & Vertical', links: [{ label: 'Pavement Displays & Vertical Stands', target: { type: 'category', id: 'flags-outdoor-displays' } }] }] },
    ],
  },
  {
    id: 'replacement-graphics',
    label: 'Replacement Graphics',
    href: '/products/replacement-graphics',
    position: 'left',
    order: 6,
    isActive: true,
    menuType: 'mega',
    columns: [
      { groups: [{ heading: 'Pop-Ups & Flags', links: [{ label: 'Pop-Up & Flag Graphics', target: { type: 'category', id: 'replacement-graphics' } }] }] },
      { groups: [{ heading: 'Counters & SEG', links: [{ label: 'Counter & SEG Replacement Prints', target: { type: 'category', id: 'replacement-graphics' } }] }] },
      { groups: [{ heading: 'Stretch & Tablecloths', links: [{ label: 'Stretch & Tablecloth Prints', target: { type: 'category', id: 'replacement-graphics' } }] }] },
      { groups: [{ heading: 'Roller Banners & Café', links: [{ label: 'Roller Banner & Café Graphics', target: { type: 'category', id: 'replacement-graphics' } }] }] },
    ],
  },
  {
    id: 'artwork',
    label: 'Artwork',
    href: '/artwork',
    position: 'right',
    order: 7,
    isActive: true,
    menuType: 'dropdown',
    dropdownLinks: [
      { label: 'Requirements', target: { type: 'page', id: 'artwork/requirements' } },
      { label: 'Setup Guide', target: { type: 'page', id: 'artwork/setup-guide' } },
      { label: 'Upload Artwork', target: { type: 'page', id: 'quote' } },
    ],
  },
  {
    id: 'faqs',
    label: 'FAQs',
    href: '/faqs',
    position: 'right',
    order: 8,
    isActive: true,
    menuType: 'none',
  },
  {
    id: 'contact',
    label: 'Contact',
    href: '/contact-us',
    position: 'right',
    order: 9,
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
  {
    id: 'artwork',
    slug: 'artwork',
    title: 'Artwork',
    breadcrumbLabel: 'Artwork',
    isActive: true,
    blocks: [
      {
        type: 'imageTextRow',
        imageUrl: '',
        heading: 'Artwork Requirements',
        html: '<p>Upload artwork specification details in CMS &rarr; Pages.</p>',
        buttons: [{ label: 'View Artwork Requirements', href: '/artwork/requirements' }],
      },
      {
        type: 'imageTextRow',
        imageUrl: '',
        heading: 'How to Set Up Your Artwork',
        html: '<p>Upload setup instructions and downloadable product templates in CMS &rarr; Pages.</p>',
        buttons: [{ label: 'Read Setup Guide', href: '/artwork/setup-guide' }],
      },
      {
        type: 'imageTextRow',
        imageUrl: '',
        heading: 'Upload Your Artwork',
        html: '<p>Send your print-ready files directly using the Sign Today artwork upload portal.</p>',
        buttons: [{ label: 'Upload Artwork', href: '/quote' }],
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
      {
        type: 'twoColumn',
        leftBlocks: [{ type: 'checklist', title: 'Required', items: [], tone: 'tick' }],
        rightBlocks: [{ type: 'checklist', title: 'Not Accepted', items: [], tone: 'cross' }],
      },
    ],
  },
  {
    id: 'artwork-setup-guide',
    slug: 'artwork-setup-guide',
    title: 'How to Set Up Your Artwork',
    breadcrumbLabel: 'Setup Guide',
    isActive: true,
    blocks: [
      { type: 'contentsList', title: 'Contents', anchors: [] },
      { type: 'richText', html: '<p>Add your print artwork setup steps in CMS &rarr; Pages.</p>' },
    ],
  },
];

const SEED_SECTIONS: Array<DynamicSection & { id: string }> = [
  {
    id: 'featured-grid',
    title: 'Featured Products & Materials',
    type: 'tile_grid_4',
    sourceType: 'category',
    rows: 4,
    maxTiles: 16,
    order: 1,
    isActive: true,
  },
  {
    id: 'trusted-logos',
    title: 'Trusted to print for',
    type: 'logo_strip',
    logoStripItems: [],
    order: 2,
    isActive: true,
  },
  {
    id: 'trade-testimonials',
    title: 'Trade Feedback',
    type: 'testimonial_and_links',
    testimonialButtonText: 'See what others say about us',
    testimonialButtonUrl: '/reviews',
    order: 3,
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

  // 4. Artwork Pages Skeleton
  for (const pg of SEED_PAGES) {
    await db.collection('pages').doc(pg.slug).set(cleanFirestoreData({ ...pg, updatedAt: Date.now() }), { merge: true });
  }
  console.log(`Seeded ${SEED_PAGES.length} CMS page skeletons`);

  // 5. Default homepage sections
  for (const sec of SEED_SECTIONS) {
    await db.collection('landing_sections').doc(sec.id).set(cleanFirestoreData(sec), { merge: true });
  }
  console.log(`Seeded ${SEED_SECTIONS.length} default homepage section skeletons`);
}

run().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
