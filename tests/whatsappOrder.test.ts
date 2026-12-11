import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { buildWhatsAppOrderUrl } from '@/lib/whatsappOrder';

function decodeMessage(url: string): string {
  const parsed = new URL(url);
  return parsed.searchParams.get('text') || '';
}

describe('buildWhatsAppOrderUrl', () => {
  test('1. Returns empty string when whatsapp number is empty, whitespace, or placeholder', () => {
    const baseOpts = {
      intro: 'order' as const,
      productTitle: 'Raptor Roller Banner',
      specs: { Width: '850mm' },
      qty: 2,
      priceExVat: 58.0,
    };

    assert.equal(buildWhatsAppOrderUrl({ ...baseOpts, whatsapp: '' }), '');
    assert.equal(buildWhatsAppOrderUrl({ ...baseOpts, whatsapp: '   ' }), '');
    assert.equal(buildWhatsAppOrderUrl({ ...baseOpts, whatsapp: undefined }), '');
    assert.equal(
      buildWhatsAppOrderUrl({ ...baseOpts, whatsapp: 'TODO_ASK_OWNER_WHATSAPP' }),
      ''
    );
  });

  test('2. Builds order URL with normalized UK number, product, link, specs, qty and ex. VAT price', () => {
    const url = buildWhatsAppOrderUrl({
      whatsapp: '07969 559 746',
      businessName: 'Sign Today',
      intro: 'order',
      productTitle: 'Raptor Roller Banner',
      productUrl: 'https://www.signtoday.co.uk/product/raptor-roller-banner',
      specs: {
        Variant: '850mm Standard',
        'Graphic Material': 'Greyback Stayflat',
        EmptyField: '   ',
        'Artwork Supply': 'Send It Later',
      },
      qty: 5,
      priceExVat: 145.5,
    });

    assert.ok(url.startsWith('https://wa.me/447969559746?text='), `Unexpected prefix: ${url}`);

    const text = decodeMessage(url);
    assert.match(text, /^Hi Sign Today, I would like to order \/ enquire for:/);
    assert.match(text, /📄 \*Product:\* Raptor Roller Banner/);
    assert.match(
      text,
      /🔗 \*Product Link:\* https:\/\/www\.signtoday\.co\.uk\/product\/raptor-roller-banner/
    );
    assert.match(text, /📋 \*Specifications:\*/);
    assert.match(text, /• Variant: 850mm Standard/);
    assert.match(text, /• Graphic Material: Greyback Stayflat/);
    assert.match(text, /• Artwork Supply: Send It Later/);
    assert.doesNotMatch(text, /EmptyField/);
    assert.match(text, /🔢 \*Quantity:\* 5 units/);
    assert.match(text, /💰 \*Website Price:\* £145\.50 ex\. VAT/);
    assert.match(text, /Please confirm price, artwork and delivery\. Thank you!$/);
  });

  test('3. Uses quote intro and omits website price line when priceExVat is null or 0', () => {
    const urlHidden = buildWhatsAppOrderUrl({
      whatsapp: '+44 7969 559746',
      businessName: 'Sign Today Trade',
      intro: 'quote',
      productTitle: 'Bespoke Exhibition Stand',
      specs: { Size: '3m × 2m' },
      qty: 1,
      priceExVat: null,
    });

    const textHidden = decodeMessage(urlHidden);
    assert.match(textHidden, /^Hi Sign Today Trade, I would like to request a quote for:/);
    assert.match(textHidden, /🔢 \*Quantity:\* 1 unit\b/);
    assert.doesNotMatch(textHidden, /Website Price/);

    const urlZero = buildWhatsAppOrderUrl({
      whatsapp: '447969559746',
      intro: 'quote',
      productTitle: 'Custom Foamboard',
      specs: {},
      priceExVat: 0,
    });
    assert.doesNotMatch(decodeMessage(urlZero), /Website Price/);
  });

  test('4. Includes priceNote and extraNote when provided', () => {
    const url = buildWhatsAppOrderUrl({
      whatsapp: '07969559746',
      intro: 'quote',
      productTitle: 'Standard PVC',
      productUrl: 'https://www.signtoday.co.uk/product/standard-pvc',
      specs: {
        Material: 'Standard PVC',
        Dimensions: '3m × 1.5m (4.50m²)',
        Edges: 'Hems & Eyelets',
      },
      qty: 2,
      priceExVat: 76.5,
      priceNote: '+ finish to confirm',
      extraNote: 'Need delivery by Friday',
    });

    const text = decodeMessage(url);
    assert.match(text, /💰 \*Website Price:\* £76\.50 ex\. VAT \(\+ finish to confirm\)/);
    assert.match(text, /💬 \*Note:\* Need delivery by Friday/);
  });

  test('5. Special characters (&, #, £, %, +, newlines) survive URL encoding intact', () => {
    const url = buildWhatsAppOrderUrl({
      whatsapp: '07969559746',
      intro: 'order',
      productTitle: 'Hems & Eyelets Banner #1 (100% PVC)',
      productUrl: 'https://www.signtoday.co.uk/product/pvc?ref=calc&cat=banners#top',
      specs: {
        Finish: 'Hem & Eyelets + Rope (#A1)',
        Rate: '£12.50/m² — 100% waterproof',
      },
      qty: 3,
      priceExVat: 88.25,
      extraNote: 'Line 1: Black & Gold\nLine 2: Deliver to Unit #4 (100% ready)',
    });

    // Encoded query string must not contain raw unescaped # or & breaking the text parameter
    assert.equal(new URL(url).hash, '');

    const text = decodeMessage(url);
    assert.ok(text.includes('Hems & Eyelets Banner #1 (100% PVC)'));
    assert.ok(text.includes('https://www.signtoday.co.uk/product/pvc?ref=calc&cat=banners#top'));
    assert.ok(text.includes('Hem & Eyelets + Rope (#A1)'));
    assert.ok(text.includes('£12.50/m² — 100% waterproof'));
    assert.ok(text.includes('Line 1: Black & Gold\nLine 2: Deliver to Unit #4 (100% ready)'));
  });

  test('6. Caps spec values at 120 chars and keeps total URL under 2,000 characters', () => {
    const longVal = 'A'.repeat(250);
    const singleLongUrl = buildWhatsAppOrderUrl({
      whatsapp: '07969559746',
      intro: 'order',
      productTitle: 'Standard PVC',
      specs: { Notes: longVal },
      qty: 1,
      priceExVat: 40,
    });

    const decodedSingle = decodeMessage(singleLongUrl);
    const noteLine = decodedSingle.split('\n').find((l) => l.startsWith('• Notes: ')) || '';
    const extractedValue = noteLine.replace('• Notes: ', '');
    assert.ok(
      extractedValue.length <= 120,
      `Spec value exceeded 120 chars: ${extractedValue.length}`
    );
    assert.ok(extractedValue.endsWith('...'));

    const massiveSpecs: Record<string, string> = {};
    for (let i = 1; i <= 25; i++) {
      massiveSpecs[`Specification Field ${i}`] = `Detailed finishing option #${i} & custom cut ${'X'.repeat(110)}`;
    }
    const massiveUrl = buildWhatsAppOrderUrl({
      whatsapp: '07969559746',
      intro: 'order',
      productTitle: 'Oversized Exhibition Kit with Extra Panels',
      productUrl: 'https://www.signtoday.co.uk/product/oversized-exhibition-kit',
      specs: massiveSpecs,
      qty: 10,
      priceExVat: 1299.99,
      extraNote: 'Extra delivery instructions '.repeat(15),
    });

    assert.ok(
      massiveUrl.length <= 2000,
      `Expected URL <= 2000 chars, got ${massiveUrl.length}`
    );
    const decodedMassive = decodeMessage(massiveUrl);
    assert.ok(decodedMassive.includes('Oversized Exhibition Kit'));
    assert.ok(decodedMassive.includes('£1299.99 ex. VAT'));
  });
});
