/**
 * GEO & AEO Structured Data Builders for Sign Today.
 * All business, address, and FAQ fields are driven by SiteSettings and left omitted when blank/placeholder.
 */
import { SiteSettings } from './types';
import { DEFAULT_SITE_SETTINGS, isPlaceholderValue, normalizeSiteUrl } from './siteSettings';

function resolveBaseUrl(): string {
  return normalizeSiteUrl(process.env.NEXT_PUBLIC_SITE_URL);
}

export function getSocialSameAsUrls(settings: SiteSettings = DEFAULT_SITE_SETTINGS): string[] {
  const links = [
    settings.socialLinks?.facebook,
    settings.socialLinks?.instagram,
    settings.socialLinks?.linkedin,
    settings.socialLinks?.x,
    settings.seo?.trustpilotUrl,
  ].filter((u): u is string => Boolean(u && !isPlaceholderValue(u)));
  return links;
}

export function getGlobalOrganizationSchema(settings: SiteSettings = DEFAULT_SITE_SETTINGS) {
  const baseUrl = resolveBaseUrl();
  const sameAs = getSocialSameAsUrls(settings);
  const schema: Record<string, any> = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: settings.businessName || 'Sign Today',
  };

  if (baseUrl) {
    schema['@id'] = `${baseUrl}/#organization`;
    schema.url = baseUrl;
  }
  if (!isPlaceholderValue(settings.legalName)) {
    schema.legalName = settings.legalName;
  }
  if (!isPlaceholderValue(settings.logoUrl)) {
    schema.logo = settings.logoUrl;
  }
  if (!isPlaceholderValue(settings.phone)) {
    schema.telephone = settings.phone;
  }
  if (!isPlaceholderValue(settings.emails?.sales)) {
    schema.email = settings.emails.sales;
  }
  if (sameAs.length > 0) {
    schema.sameAs = sameAs;
  }

  return schema;
}

export function getGlobalWebSiteSchema(settings: SiteSettings = DEFAULT_SITE_SETTINGS) {
  const baseUrl = resolveBaseUrl();
  const schema: Record<string, any> = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: settings.businessName || 'Sign Today',
    inLanguage: 'en-GB',
  };

  if (baseUrl) {
    schema['@id'] = `${baseUrl}/#website`;
    schema.url = baseUrl;
    schema.publisher = { '@id': `${baseUrl}/#organization` };
    schema.potentialAction = {
      '@type': 'SearchAction',
      target: {
        '@type': 'EntryPoint',
        urlTemplate: `${baseUrl}/all-products?q={search_term_string}`,
      },
      'query-input': 'required name=search_term_string',
    };
  }

  return schema;
}

export function getLocalBusinessSchema(settings: SiteSettings = DEFAULT_SITE_SETTINGS) {
  const baseUrl = resolveBaseUrl();
  const businessType = settings.seo?.businessType || 'LocalBusiness';
  const schema: Record<string, any> = {
    '@context': 'https://schema.org',
    '@type': businessType,
    name: settings.businessName || 'Sign Today',
    currenciesAccepted: 'GBP',
  };

  if (baseUrl) {
    schema['@id'] = `${baseUrl}/#business`;
    schema.url = baseUrl;
  }
  if (!isPlaceholderValue(settings.phone)) {
    schema.telephone = settings.phone;
  }
  if (!isPlaceholderValue(settings.emails?.sales)) {
    schema.email = settings.emails.sales;
  }
  if (!isPlaceholderValue(settings.seo?.priceRange)) {
    schema.priceRange = settings.seo?.priceRange;
  }
  if (!isPlaceholderValue(settings.address)) {
    schema.address = {
      '@type': 'PostalAddress',
      streetAddress: settings.address,
      addressCountry: 'GB',
    };
  }
  if (settings.seo?.geoLat && settings.seo?.geoLng) {
    const lat = Number(settings.seo.geoLat);
    const lng = Number(settings.seo.geoLng);
    if (!Number.isNaN(lat) && !Number.isNaN(lng)) {
      schema.geo = {
        '@type': 'GeoCoordinates',
        latitude: lat,
        longitude: lng,
      };
    }
  }
  if (!isPlaceholderValue(settings.seo?.serviceArea)) {
    schema.areaServed = settings.seo?.serviceArea;
  }

  return schema;
}

export function getFaqSchema(faqs: Array<{ question: string; answer: string }>) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((faq) => ({
      '@type': 'Question',
      name: faq.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: faq.answer,
      },
    })),
  };
}

// Left blank until owner supplies AEO FAQ content (Section 2)
export const HOMEPAGE_AEO_FAQS: Array<{ question: string; answer: string }> = [];
