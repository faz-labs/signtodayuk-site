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
    // Per item: (3 * 10) + (2.5 + 3 * 1.5) = 30 + 7 = 37; qty 2 = 74
    assert.equal(res.baseUnitPriceGbp, 30.0);
    assert.equal(res.finishSurchargePerUnitGbp, 7.0);
    assert.equal(res.totalGbp, 74.0);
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
});
