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
});
