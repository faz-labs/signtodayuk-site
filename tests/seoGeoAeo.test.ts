import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import robots from '@/app/robots';
import {
  getGlobalOrganizationSchema,
  getLocalBusinessSchema,
  getProductSchema,
  mergeAeoFaqs,
} from '@/lib/geo-aeo-schemas';
import { buildLlmsFullTxt, buildLlmsTxt } from '@/lib/llmsContent';
import { DEFAULT_SITE_SETTINGS } from '@/lib/siteSettings';
import { Product } from '@/lib/types';

describe('SEO, GEO & AEO Suite (London 75 Green Street E7 8JF)', () => {
  test('1. robots.ts allows ChatGPT, Gemini, Perplexity, Claude and search bots while blocking /cms/ and /api/', () => {
    const config = robots();
    const rules = Array.isArray(config.rules) ? config.rules : [config.rules];
    const allowedAgents = new Set(
      rules.flatMap((r) => (Array.isArray(r.userAgent) ? r.userAgent : [r.userAgent]))
    );

    for (const bot of [
      'OAI-SearchBot',
      'GPTBot',
      'ChatGPT-User',
      'Googlebot',
      'Google-Extended',
      'PerplexityBot',
      'ClaudeBot',
      'Bingbot',
      '*',
    ]) {
      assert.ok(allowedAgents.has(bot), `Expected ${bot} rule in robots.ts`);
    }

    for (const rule of rules) {
      assert.equal(rule.allow, '/');
      assert.ok(Array.isArray(rule.disallow) && rule.disallow.includes('/cms/'));
      assert.ok(Array.isArray(rule.disallow) && rule.disallow.includes('/api/'));
    }

    assert.match(String(config.sitemap || ''), /\/sitemap\.xml$/);
  });

  test('2. LocalBusiness & Organization schemas encode 75 Green Street London E7 8JF, GeoCircle, pickup & London coverage', () => {
    const settings = {
      ...DEFAULT_SITE_SETTINGS,
      phone: '020 8555 1234',
      openingHours: [
        { day: 'Monday', open: '09:00', close: '18:00', closed: false },
        { day: 'Sunday', open: '', close: '', closed: true },
      ],
    };

    const org = getGlobalOrganizationSchema(settings);
    assert.equal(org.address.streetAddress, '75 Green Street');
    assert.equal(org.address.addressLocality, 'London');
    assert.equal(org.address.postalCode, 'E7 8JF');
    assert.equal(org.address.addressCountry, 'GB');

    const bizNoReviews = getLocalBusinessSchema(settings);
    assert.equal(bizNoReviews.address.postalCode, 'E7 8JF');
    assert.equal(bizNoReviews.geo.latitude, 51.5367);
    assert.equal(bizNoReviews.geo.longitude, 0.0272);
    assert.equal(bizNoReviews.serviceArea['@type'], 'GeoCircle');
    assert.equal(bizNoReviews.openingHoursSpecification.length, 1);
    assert.equal(bizNoReviews.openingHoursSpecification[0].dayOfWeek, 'Monday');
    assert.equal(bizNoReviews.aggregateRating, undefined);

    const bizWithReviews = getLocalBusinessSchema(settings, {
      reviews: [
        { id: 'r1', author: 'Alex', rating: 5, review: 'Fast delivery to Stratford!', platform: 'google' },
        { id: 'r2', author: 'Sam', rating: 4, review: 'Easy pickup at E7 8JF', platform: 'trustpilot' },
      ],
    });
    assert.equal(bizWithReviews.aggregateRating.ratingValue, 4.5);
    assert.equal(bizWithReviews.aggregateRating.reviewCount, 2);
  });

  test('3. getProductSchema generates AggregateOffer for variants, UnitPriceSpecification for per-m² materials, and safe Offer when hidePrice', () => {
    const hardware: Product = {
      id: 'p-roller',
      slug: 'raptor-roller-banner',
      title: 'Raptor Roller Banner',
      category: 'Roller Banners',
      description: 'Trade roller banner stand.',
      price: 29,
      imageUrl: 'https://cdn.example.com/raptor.jpg',
      isSameDayAvailable: true,
      createdAt: 1700000000000,
      updatedAt: 1700000000000,
      variants: [
        { id: 'v1', name: '850mm', priceGbp: 29, isActive: true },
        { id: 'v2', name: '1200mm', priceGbp: 55, isActive: true },
      ],
    };
    const hwSchema = getProductSchema(hardware, DEFAULT_SITE_SETTINGS);
    assert.ok(hwSchema.offers);
    assert.equal(hwSchema.offers['@type'], 'AggregateOffer');
    assert.equal(hwSchema.offers.lowPrice, '29.00');
    assert.equal(hwSchema.offers.highPrice, '55.00');
    assert.ok(
      hwSchema.offers.availableDeliveryMethod.includes(
        'http://purl.org/goodrelations/v1#DeliveryModePickUp'
      )
    );

    const material: Product = {
      id: 'm-pvc',
      slug: 'standard-pvc',
      kind: 'material',
      title: 'Standard PVC Banner',
      category: 'Materials',
      description: '440gsm outdoor PVC banner.',
      price: 12.5,
      pricePerSqm: 12.5,
      imageUrl: 'https://cdn.example.com/pvc.jpg',
      isSameDayAvailable: true,
      createdAt: 1700000000000,
      updatedAt: 1700000000000,
    };
    const matSchema = getProductSchema(material, DEFAULT_SITE_SETTINGS);
    assert.ok(matSchema.offers);
    assert.equal(matSchema.offers['@type'], 'Offer');
    assert.equal(matSchema.offers.price, '12.50');
    assert.equal(matSchema.offers.priceSpecification.unitCode, 'MTK');

    const hidden: Product = {
      ...hardware,
      id: 'p-hidden',
      hidePrice: true,
    };
    const hiddenSchema = getProductSchema(hidden, DEFAULT_SITE_SETTINGS);
    assert.ok(hiddenSchema.offers);
    assert.equal(hiddenSchema.offers.price, undefined);
    assert.equal(hiddenSchema.offers.lowPrice, undefined);
  });

  test('4. llms.txt and llms-full.txt expose 75 Green Street E7 8JF, store pickup, London delivery, catalog and AEO answers', () => {
    const sampleProducts: Product[] = [
      {
        id: 'p1',
        slug: 'standard-pvc',
        kind: 'material',
        title: 'Standard PVC Banner',
        category: 'Materials',
        description: 'Heavy-duty 440gsm outdoor PVC banner.',
        price: 14,
        pricePerSqm: 14,
        imageUrl: '',
        isSameDayAvailable: true,
        createdAt: 1700000000000,
        updatedAt: 1700000000000,
        isFeatured: true,
      },
      {
        id: 'p2',
        slug: 'bespoke-sign',
        title: 'Bespoke Shop Fascia',
        category: 'Signage',
        description: 'Custom shopfront sign.',
        price: 0,
        imageUrl: '',
        isSameDayAvailable: false,
        createdAt: 1700000000000,
        updatedAt: 1700000000000,
        hidePrice: true,
      },
    ];

    const shortTxt = buildLlmsTxt({
      settings: DEFAULT_SITE_SETTINGS,
      categories: [{ id: 'c1', name: 'Roller Banners', slug: 'roller-banners' }],
      products: sampleProducts,
    });

    assert.match(shortTxt, /75 Green Street/);
    assert.match(shortTxt, /E7 8JF/);
    assert.match(shortTxt, /In-Store Pickup/i);
    assert.match(shortTxt, /Fast London City Delivery/i);
    assert.match(shortTxt, /Standard PVC Banner/);
    assert.match(shortTxt, /£14\.00 per m² ex\. VAT/);
    assert.match(shortTxt, /Bespoke Shop Fascia.*Quote on request/);
    assert.match(shortTxt, /llms-full\.txt/);

    const fullTxt = buildLlmsFullTxt({
      settings: DEFAULT_SITE_SETTINGS,
      products: sampleProducts,
    });
    assert.match(fullTxt, /Complete London Service Coverage/);
    assert.match(fullTxt, /Canary Wharf/);
    assert.match(fullTxt, /### Standard PVC Banner/);
  });

  test('5. mergeAeoFaqs keeps CMS FAQs first and adds non-duplicate London E7 8JF answers', () => {
    const merged = mergeAeoFaqs(
      [
        {
          question: 'Do you print waterproof banners?',
          answer: '<p>Yes, all outdoor PVC banners are weatherproof.</p>',
        },
      ],
      DEFAULT_SITE_SETTINGS
    );

    assert.equal(merged[0].question, 'Do you print waterproof banners?');
    assert.equal(merged[0].answer, 'Yes, all outdoor PVC banners are weatherproof.');
    assert.ok(merged.some((f) => f.answer.includes('75 Green Street')));
    assert.ok(merged.some((f) => f.answer.includes('E7 8JF')));
  });
});
