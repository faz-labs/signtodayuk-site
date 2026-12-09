import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { calculatePerSqmPrice, convertToMm } from '@/lib/pricingEngine';
import { getNextDispatchInfo, isStoreOpenLondon } from '@/lib/turnaround';
import { normalizeSiteUrl } from '@/lib/siteSettings';
import { OpeningHourEntry } from '@/lib/types';

describe('Per-SQM Calculator & Unit Conversions', () => {
  test('1. convertToMm converts m, cm, mm, ft, in accurately', () => {
    assert.equal(convertToMm(2, 'm'), 2000);
    assert.equal(convertToMm(150, 'cm'), 1500);
    assert.equal(convertToMm(850, 'mm'), 850);
    assert.equal(Number(convertToMm(1, 'ft').toFixed(1)), 304.8);
    assert.equal(Number(convertToMm(10, 'in').toFixed(1)), 254.0);
  });

  test('2. calculatePerSqmPrice computes area, quantity, and 2dp rounding', () => {
    const res = calculatePerSqmPrice({
      widthMm: 2000,
      heightMm: 1000,
      qty: 3,
      pricePerSqm: 10.5,
    });
    assert.equal(res.areaSqm, 2);
    assert.equal(res.totalAreaSqm, 6);
    assert.equal(res.minChargeApplied, false);
    assert.equal(res.totalGbp, 63.0);
    assert.equal(res.unitPriceGbp, 21.0);
  });

  test('3. calculatePerSqmPrice enforces minCharge when raw total is below minimum', () => {
    const res = calculatePerSqmPrice({
      widthMm: 500,
      heightMm: 500,
      qty: 1,
      pricePerSqm: 10.5,
      minCharge: 15.0,
    });
    assert.equal(res.areaSqm, 0.25);
    assert.equal(res.minChargeApplied, true);
    assert.equal(res.totalGbp, 15.0);
    assert.equal(res.unitPriceGbp, 15.0);
  });

  test('4. calculatePerSqmPrice applies flat and per-sqm finish surcharges', () => {
    const res = calculatePerSqmPrice({
      widthMm: 2000,
      heightMm: 1500, // 3 sqm
      qty: 2,
      pricePerSqm: 10.0,
      finish: {
        name: 'Reinforced Hem & Eyelets',
        surchargeGbp: 2.5,
        surchargePerSqm: 1.5,
      },
    });
    // 3 * 10 = 30 + (2.5 + 3 * 1.5) = 37; qty 2 = 74
    assert.equal(res.baseUnitPriceGbp, 30.0);
    assert.equal(res.finishSurchargePerUnitGbp, 7.0);
    assert.equal(res.totalGbp, 74.0);
  });

  test('4b. calculatePerSqmPrice supports minChargeSqm, maxWidthMm/maxHeightMm, and surchargeType', async () => {
    const { calculateHardwareProductPrice } = await import('@/lib/pricing');

    const withPercent = calculatePerSqmPrice({
      widthMm: 1000,
      heightMm: 500, // 0.5 sqm
      qty: 1,
      pricePerSqm: 20.0,
      minChargeSqm: 1.0, // bumps billable area to 1.0 sqm => £20 base
      maxWidthMm: 5000,
      maxHeightMm: 2000,
      finish: { name: 'Fire Retardant', surchargeType: 'percent', surchargeValue: 25 },
    });
    assert.equal(withPercent.billableAreaSqm, 1);
    assert.equal(withPercent.baseUnitPriceGbp, 20);
    assert.equal(withPercent.finishSurchargePerUnitGbp, 5);
    assert.equal(withPercent.totalGbp, 25);
    assert.equal(withPercent.exceedsLimit, false);

    const overLimit = calculatePerSqmPrice({
      widthMm: 6000,
      heightMm: 1000,
      qty: 1,
      pricePerSqm: 10,
      maxWidthMm: 5000,
    });
    assert.equal(overLimit.exceedsLimit, true);

    const hw = calculateHardwareProductPrice({
      product: {
        title: 'Roller Banner',
        slug: 'roller-banner',
        description: '',
        imageUrl: '',
        price: 50,
        category: 'Roller Banners',
        isSameDayAvailable: false,
        createdAt: 0,
        updatedAt: 0,
        variants: [
          { id: 'v800', name: '800mm', priceGbp: 45 },
          { id: 'v1000', name: '1000mm', priceGbp: 65 },
        ],
      },
      variantId: 'v1000',
      qty: 3,
    });
    assert.equal(hw.unitPriceGbp, 65);
    assert.equal(hw.totalGbp, 195);
  });
});

describe('Turnaround & Opening Hours (Europe/London, DST & Bank Holidays)', () => {
  const standardHours: OpeningHourEntry[] = [
    { day: 'Monday', open: '08:30', close: '17:30' },
    { day: 'Tuesday', open: '08:30', close: '17:30' },
    { day: 'Wednesday', open: '08:30', close: '17:30' },
    { day: 'Thursday', open: '08:30', close: '17:30' },
    { day: 'Friday', open: '08:30', close: '17:30' },
    { day: 'Saturday', open: '09:00', close: '13:00', closed: true },
    { day: 'Sunday', open: '09:00', close: '13:00', closed: true },
  ];

  test('5. Before 15:00 cutoff on a working Wednesday dispatches same day', () => {
    // 2026-06-10 is a Wednesday in BST (UTC+1). 13:30 UTC = 14:30 BST (before 15:00)
    const now = new Date('2026-06-10T13:30:00Z');
    const info = getNextDispatchInfo({ dispatchCutoff: '15:00', bankHolidays: [] }, now);
    assert.equal(info.isSameDayWindowOpen, true);
    assert.equal(info.dispatchIsoDate, '2026-06-10');
    assert.match(info.headline, /before 15:00 today/);
  });

  test('6. BST DST check: 14:30 UTC in summer is 15:30 London time (past 15:00 cutoff)', () => {
    // 2026-06-10 14:30 UTC = 15:30 BST -> past 15:00 cutoff -> dispatches Thursday 2026-06-11
    const now = new Date('2026-06-10T14:30:00Z');
    const info = getNextDispatchInfo({ dispatchCutoff: '15:00', bankHolidays: [] }, now);
    assert.equal(info.isSameDayWindowOpen, false);
    assert.equal(info.dispatchIsoDate, '2026-06-11');
  });

  test('7. Friday after cutoff skips weekend and configured bank holiday Monday', () => {
    // 2026-08-28 is a Friday (16:00 BST). Skip Sat 29, Sun 30, and Bank Holiday Mon 31 -> Tue 2026-09-01
    const now = new Date('2026-08-28T15:00:00Z'); // 16:00 BST
    const info = getNextDispatchInfo(
      { dispatchCutoff: '15:00', bankHolidays: ['2026-08-31'] },
      now
    );
    assert.equal(info.dispatchIsoDate, '2026-09-01');
  });

  test('8. isStoreOpenLondon handles GMT/BST DST and bank holidays accurately', () => {
    // Winter GMT (UTC+0): Mon 2026-01-12 08:45 UTC = 08:45 London -> OPEN
    const winterOpen = isStoreOpenLondon(standardHours, new Date('2026-01-12T08:45:00Z'));
    assert.equal(winterOpen.isOpen, true);
    assert.equal(winterOpen.statusText, 'OPEN');

    // Summer BST (UTC+1): Mon 2026-07-13 16:45 UTC = 17:45 London -> CLOSED (after 17:30)
    const summerClosed = isStoreOpenLondon(standardHours, new Date('2026-07-13T16:45:00Z'));
    assert.equal(summerClosed.isOpen, false);
    assert.equal(summerClosed.statusText, 'CLOSED');

    // Bank holiday override -> CLOSED even at midday
    const bankHoliday = isStoreOpenLondon(
      standardHours,
      new Date('2026-12-25T12:00:00Z'),
      ['2026-12-25']
    );
    assert.equal(bankHoliday.isOpen, false);
    assert.equal(bankHoliday.statusText, 'CLOSED');
  });

  test('9. normalizeSiteUrl prepends https:// when missing and rejects invalid URLs without throwing', () => {
    assert.equal(normalizeSiteUrl('www.signtoday.co.uk'), 'https://www.signtoday.co.uk');
    assert.equal(normalizeSiteUrl('https://www.signtoday.co.uk/'), 'https://www.signtoday.co.uk');
    assert.equal(normalizeSiteUrl(''), '');
    assert.equal(normalizeSiteUrl('not a valid url !!!'), '');
  });

  test('10. ACM material spec check (1000x500mm qty 2 + £9/m² Gloss Lamination = £42.50, ask finish, 5x5 matrix)', async () => {
    const { generateMaterialPriceMatrix } = await import('@/lib/pricing');
    const { validateProductImport } = await import('@/lib/productImportEngine');

    const acmCalc = calculatePerSqmPrice({
      widthMm: 1000,
      heightMm: 500,
      qty: 2,
      pricePerSqm: 33.5,
      finish: {
        name: 'Gloss Lamination',
        surchargeType: 'per_sqm',
        surchargeValue: 9,
      },
    });
    assert.equal(acmCalc.totalGbp, 42.5);
    assert.equal(acmCalc.priceToConfirm, false);

    const askCalc = calculatePerSqmPrice({
      widthMm: 1000,
      heightMm: 1000,
      qty: 1,
      pricePerSqm: 33.5,
      finish: { name: 'Cut to Shape', surchargeType: 'ask' },
    });
    assert.equal(askCalc.totalGbp, 33.5);
    assert.equal(askCalc.priceToConfirm, true);

    const matMetres = generateMaterialPriceMatrix({ pricePerSqm: 10.5, unit: 'm' });
    assert.deepEqual(matMetres.sizes, [1, 2, 3, 4, 5]);
    assert.equal(matMetres.cells['2x3'], 63.0);

    const matFeet = generateMaterialPriceMatrix({ pricePerSqm: 10.5, unit: 'ft' });
    assert.deepEqual(matFeet.sizes, [3, 6, 9, 12, 15]);
    assert.ok(matFeet.cells['3x3'] > 0);

    const importReport = validateProductImport([
      {
        title: 'Raptor Roller Banner',
        slug: 'raptor-roller-banner',
        category: 'Roller Banners',
        kind: 'product',
        variants: [{ id: 'v1', name: '850mm Raptor', priceGbp: 35 }],
      },
      {
        title: 'Aluminium Composite Material',
        slug: 'acm',
        category: 'Materials',
        kind: 'material',
        pricePerSqm: 33.5,
      },
      {
        title: 'Custom Printed Tablecloths',
        slug: 'tablecloths',
        category: 'Exhibition',
        kind: 'product',
        quoteOnly: true,
      },
    ]);
    assert.equal(importReport.valid, true);
    assert.equal(importReport.validCount, 3);
  });

  test('11. 2026-12-06 Venture Spec acceptance: Info bar dispatch, Hardware variants/error, Material drawer breakdown, Card labels & Profit math', async () => {
    const { formatInfoBarDispatch } = await import('@/lib/turnaround');
    const {
      calculateMaterialDrawerPrice,
      calculateHardwareProductPrice,
      formatCardPriceLabel,
    } = await import('@/lib/pricing');

    // A. Info bar dispatch: Fri 2026-08-28 16:00 BST (after 15:30 cutoff), Mon 2026-08-31 bank holiday, 2 working days
    const infoBar = formatInfoBarDispatch(
      {
        cutoffTime: '15:30',
        dispatchDays: 2,
        template: 'Order today before 3:30pm for dispatch on {date}',
        holidays: ['2026-08-31'],
      },
      ['2026-08-31'],
      new Date('2026-08-28T15:00:00Z') // 16:00 BST
    );
    // Skips Sat 29, Sun 30, Bank Holiday Mon 31 -> base Tue 2026-09-01 + 2 working days -> Thu 2026-09-03
    assert.equal(infoBar.dispatchIsoDate, '2026-09-03');
    assert.match(infoBar.text, /Thu/);

    // B. Hardware: Raptor 4 variants + qty 2 × £45 = £90 / £45 each
    const raptor: any = {
      title: 'Raptor Roller Banner',
      slug: 'raptor',
      category: 'Roller Banners',
      kind: 'product',
      price: 35,
      defaultVariantId: 'v850',
      variants: [
        { id: 'v800', name: '800mm', priceGbp: 35, isActive: true },
        { id: 'v850', name: '850mm', priceGbp: 38, isActive: true },
        { id: 'v1000', name: '1000mm', priceGbp: 45, isActive: true },
        { id: 'v1200', name: '1200mm', priceGbp: 62, isActive: true },
      ],
    };
    const raptorDefault = calculateHardwareProductPrice({ product: raptor, qty: 1 });
    assert.equal(raptorDefault.status, 'ok');
    assert.equal(raptorDefault.matchedVariant?.id, 'v850');
    assert.equal(raptorDefault.unitPriceGbp, 38);

    const raptorQty2 = calculateHardwareProductPrice({ product: raptor, variantId: 'v1000', qty: 2 });
    assert.equal(raptorQty2.status, 'ok');
    assert.equal(raptorQty2.unitPriceGbp, 45);
    assert.equal(raptorQty2.totalGbp, 90);

    // C. Hardware: Feather flag Material × Type with impossible combo -> status: 'no_price'
    const feather: any = {
      title: 'Feather Flag',
      slug: 'feather-flag',
      category: 'Flags',
      kind: 'product',
      price: 44,
      optionGroups: [
        { id: 'mat', name: 'Material', values: ['Standard', 'Blockout'] },
        { id: 'type', name: 'Type', values: ['Single-Sided', 'Double-Sided'] },
      ],
      variants: [
        {
          id: 'std-ss',
          name: 'Small Single-Sided',
          priceGbp: 44,
          optionValues: { Material: 'Standard', Type: 'Single-Sided' },
          isActive: true,
        },
        {
          id: 'blk-ds',
          name: 'Small Double-Sided',
          priceGbp: 68,
          optionValues: { Material: 'Blockout', Type: 'Double-Sided' },
          isActive: true,
        },
      ],
    };
    const featherValid = calculateHardwareProductPrice({
      product: feather,
      selectedOptions: { Material: 'Blockout', Type: 'Double-Sided' },
      qty: 1,
    });
    assert.equal(featherValid.status, 'ok');
    assert.equal(featherValid.totalGbp, 68);

    const featherImpossible = calculateHardwareProductPrice({
      product: feather,
      selectedOptions: { Material: 'Standard', Type: 'Double-Sided' },
      qty: 1,
    });
    assert.equal(featherImpossible.status, 'no_price');
    assert.equal(featherImpossible.totalGbp, 0);

    // D. Material Drawer: Standard PVC 2×1m (£10.50/m²) -> £21.00 & 6 eyelets
    const pvc: any = {
      title: 'Standard PVC',
      slug: 'standard-pvc',
      category: 'Materials',
      kind: 'material',
      price: 10.5,
      pricePerSqm: 10.5,
      finishSections: [
        {
          id: 'edge',
          title: 'Edge Finish',
          type: 'single',
          perEdge: true,
          options: [
            { id: 'hems-eyelets', title: 'Hems & Eyelets', charge: 'none', value: 0, isDefault: true },
            { id: 'pole-pockets-eyelets', title: 'Pole Pockets & Eyelets', charge: 'none', value: 0 },
          ],
        },
      ],
    };
    const pvcHems = calculateMaterialDrawerPrice({
      product: pvc,
      width: 2,
      height: 1,
      unit: 'm',
      qty: 1,
      finishes: { edge: 'hems-eyelets' },
    });
    assert.equal(pvcHems.status, 'ok');
    assert.equal(pvcHems.total, 21.0);
    assert.equal(pvcHems.eyeletCount, 6);

    const pvcPockets = calculateMaterialDrawerPrice({
      product: pvc,
      width: 2,
      height: 1,
      unit: 'm',
      qty: 1,
      finishes: { edge: 'pole-pockets-eyelets' },
    });
    assert.equal(pvcPockets.status, 'ok');
    assert.equal(pvcPockets.total, 21.0);

    // E. Material Drawer: ACM 2×1m (£33.50/m²) = £67.00 -> + corner holes (£2) + rounded corners (£2) = £71.00 -> + Gloss Lamination (£9/m²) = £89.00
    const acm: any = {
      title: 'Aluminium Composite Material (ACM)',
      slug: 'acm',
      category: 'Materials',
      kind: 'material',
      price: 33.5,
      pricePerSqm: 33.5,
      finishSections: [
        {
          id: 'holes',
          title: 'Drilling & Corners',
          type: 'multi',
          options: [
            { id: 'corner-holes', title: 'Corner Holes', charge: 'per_item', value: 2 },
            { id: 'rounded-corners', title: 'Rounded Corners', charge: 'per_item', value: 2 },
          ],
        },
        {
          id: 'lamination',
          title: 'Lamination',
          type: 'select',
          options: [
            { id: 'none', title: 'None', charge: 'none', value: 0, isDefault: true },
            { id: 'gloss', title: 'Gloss Lamination', charge: 'per_sqm', value: 9 },
          ],
        },
      ],
    };
    const acmBase = calculateMaterialDrawerPrice({ product: acm, width: 2, height: 1, unit: 'm', qty: 1 });
    assert.equal(acmBase.total, 67.0);

    const acmExtras = calculateMaterialDrawerPrice({
      product: acm,
      width: 2,
      height: 1,
      unit: 'm',
      qty: 1,
      finishes: { holes: ['corner-holes', 'rounded-corners'] },
    });
    assert.equal(acmExtras.total, 71.0);

    const acmFull = calculateMaterialDrawerPrice({
      product: acm,
      width: 2,
      height: 1,
      unit: 'm',
      qty: 1,
      finishes: { holes: ['corner-holes', 'rounded-corners'], lamination: 'gloss' },
    });
    assert.equal(acmFull.status, 'ok');
    assert.equal(acmFull.total, 89.0);
    assert.equal(acmFull.breakdown.length, 4);
    assert.deepEqual(
      acmFull.breakdown.map((b) => b.amount),
      [67, 2, 2, 18]
    );

    // F. Card price labels
    assert.equal(formatCardPriceLabel({ ...raptor, variants: [{ id: 'v1', name: '800', priceGbp: 35 }] } as any), 'From £35.00');
    assert.equal(
      formatCardPriceLabel({
        ...feather,
        card: { priceLabel: { source: 'min_variant', prefix: 'From only', suffix: '' } },
      } as any),
      'From only £44.00'
    );
    assert.equal(
      formatCardPriceLabel({
        title: 'Pop-Up Display',
        slug: 'pop-up',
        kind: 'product',
        price: 260,
        card: { priceLabel: { source: 'fixed', value: 260, prefix: 'Only', suffix: 'for a 3m-wide' } },
      } as any),
      'Only £260.00 for a 3m-wide'
    );
    assert.equal(formatCardPriceLabel({ ...raptor, hidePrice: true } as any), '');

    // G. Profit math: sell prices 59/69/79 minus £35 trade cost = 24/34/44
    const tradeCost = 35;
    const profits = [59, 69, 79].map((sell) => sell - tradeCost);
    assert.deepEqual(profits, [24, 34, 44]);
  });

  test('12. AWS CloudFront CDN URL rewriting and slim RSC product card summary', async () => {
    const { toCdnUrl, toProductCardSummary } = await import('@/lib/cdn');

    // Rewrites virtual-hosted & path-style direct S3 URLs to CloudFront edge CDN
    assert.equal(
      toCdnUrl(
        'https://signtoday-bucket.s3.eu-west-2.amazonaws.com/Sign%20Today/hero.webp',
        'd12345abcdef.cloudfront.net'
      ),
      'https://d12345abcdef.cloudfront.net/Sign%20Today/hero.webp'
    );
    assert.equal(
      toCdnUrl(
        'https://s3.eu-west-2.amazonaws.com/signtoday-bucket/Sign%20Today/video.mp4',
        'https://d12345abcdef.cloudfront.net/'
      ),
      'https://d12345abcdef.cloudfront.net/Sign%20Today/video.mp4'
    );
    // Preserves already-CDN URLs and non-S3 external URLs untouched
    assert.equal(
      toCdnUrl('https://d12345abcdef.cloudfront.net/Sign%20Today/a.webp', 'd12345abcdef.cloudfront.net'),
      'https://d12345abcdef.cloudfront.net/Sign%20Today/a.webp'
    );
    assert.equal(
      toCdnUrl('https://example.com/image.png', 'd12345abcdef.cloudfront.net'),
      'https://example.com/image.png'
    );

    // Slim summary drops heavy fields (sections, gallery, finishes, artworkTemplates) to save Vercel transfer
    const slim = toProductCardSummary({
      id: 'p1',
      slug: 'raptor',
      title: 'Raptor Roller Banner',
      category: 'Roller Banners',
      price: 35,
      description: 'Trade roller banner',
      imageUrl: 'https://signtoday-bucket.s3.eu-west-2.amazonaws.com/raptor.webp',
      isSameDayAvailable: false,
      createdAt: 1,
      updatedAt: 1,
      variants: [{ id: 'v1', name: '850mm', priceGbp: 35, isActive: true }],
      sections: [{ id: 's1', type: 'richText', html: '<p>Huge HTML</p>', isVisible: true }],
      gallery: [{ url: 'https://example.com/1.webp' }],
    } as any);
    assert.equal(slim.sections, undefined);
    assert.equal(slim.gallery, undefined);
    assert.equal(slim.fromPrice, 35);
  });

  test('13. Bulk price increase/decrease scales base, starting From price, all variations, material per-m², fixed card labels & finishes', async () => {
    const { scaleProductPrices } = await import('@/lib/productImportEngine');
    const { calculateHardwareProductPrice, formatCardPriceLabel } = await import('@/lib/pricing');

    // A. Hardware product with 4 variations + nested tiers -> +10% increase
    const raptor: any = {
      id: 'p-raptor',
      title: 'Raptor Roller Banner',
      slug: 'raptor',
      category: 'Roller Banners',
      kind: 'product',
      price: 35,
      fromPrice: 35,
      variants: [
        { id: 'v800', name: '800mm', priceGbp: 35, isActive: true },
        { id: 'v850', name: '850mm', priceGbp: 38, isActive: true },
        {
          id: 'v1000',
          name: '1000mm',
          priceGbp: 45,
          isActive: true,
          tiers: [{ quantity: 1, price: 45 }, { quantity: 5, price: 200 }],
        },
        { id: 'v1200', name: '1200mm', priceGbp: 62, isActive: true },
      ],
    };

    const up10 = scaleProductPrices(raptor, 1.1, { rounding: 'nearest', minPrice: 0.5 });
    assert.equal(up10.price, 38.5);
    assert.equal(up10.fromPrice, 38.5);
    assert.equal(formatCardPriceLabel(up10), 'From £38.50');
    assert.deepEqual(
      up10.variants?.map((v) => v.priceGbp),
      [38.5, 41.8, 49.5, 68.2]
    );
    assert.equal(up10.variants?.[2]?.tiers?.[1]?.price, 220);

    // Selecting standard variation 850mm qty 2 & tiered variation 1000mm qty 5 both reflect scaled prices
    const selectedVar = calculateHardwareProductPrice({ product: up10, variantId: 'v850', qty: 2 });
    assert.equal(selectedVar.unitPriceGbp, 41.8);
    assert.equal(selectedVar.totalGbp, 83.6);
    const tieredVar = calculateHardwareProductPrice({ product: up10, variantId: 'v1000', qty: 5 });
    assert.equal(tieredVar.totalGbp, 220);
    assert.equal(tieredVar.unitPriceGbp, 44);

    // Decreasing by 10% lowers base, fromPrice, and every variation
    const down10 = scaleProductPrices(raptor, 0.9, { rounding: 'nearest', minPrice: 0.5 });
    assert.equal(down10.price, 31.5);
    assert.equal(down10.fromPrice, 31.5);
    assert.equal(formatCardPriceLabel(down10), 'From £31.50');
    assert.deepEqual(
      down10.variants?.map((v) => v.priceGbp),
      [31.5, 34.2, 40.5, 55.8]
    );

    // B. Material product -> +20% with scaleFinishes=false vs true
    const acm: any = {
      id: 'm-acm',
      title: 'ACM',
      slug: 'acm',
      category: 'Materials',
      kind: 'material',
      price: 33.5,
      pricePerSqm: 33.5,
      minChargeGbp: 15,
      finishSections: [
        {
          id: 'lam',
          title: 'Lamination',
          type: 'select',
          options: [{ id: 'gloss', title: 'Gloss Lamination', charge: 'per_sqm', value: 9 }],
        },
      ],
    };
    const acmNoFin = scaleProductPrices(acm, 1.2, { scaleFinishes: false });
    assert.equal(acmNoFin.pricePerSqm, 40.2);
    assert.equal(acmNoFin.price, 40.2);
    assert.equal(acmNoFin.minChargeGbp, 18);
    assert.equal(formatCardPriceLabel(acmNoFin), '£40.20 per m²');
    assert.equal(acmNoFin.finishSections?.[0]?.options?.[0]?.value, 9);

    const acmWithFin = scaleProductPrices(acm, 1.2, { scaleFinishes: true });
    assert.equal(acmWithFin.finishSections?.[0]?.options?.[0]?.value, 10.8);

    // C. Fixed card price label override updates too
    const popup: any = {
      id: 'p-pop',
      title: '3x3 Pop-Up',
      slug: 'popup',
      category: 'Exhibition',
      kind: 'product',
      price: 260,
      basePrice: 260,
      card: { priceLabel: { source: 'fixed', value: 260, prefix: 'Only', suffix: 'for a 3m-wide' } },
    };
    const popupUp = scaleProductPrices(popup, 1.1);
    assert.equal(popupUp.basePrice, 286);
    assert.equal(formatCardPriceLabel(popupUp), 'Only £286.00 for a 3m-wide');

    // D. Quote-only £0 product stays £0
    const quoteOnly: any = {
      id: 'p-q',
      title: 'Custom Tablecloth',
      slug: 'custom-tablecloth',
      category: 'Exhibition',
      kind: 'product',
      price: 0,
      hidePrice: true,
    };
    const quoteScaled = scaleProductPrices(quoteOnly, 1.2, { minPrice: 0.5 });
    assert.equal(quoteScaled.price, 0);
    assert.equal(formatCardPriceLabel(quoteScaled), '');
  });
});
