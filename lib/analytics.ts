// Google Analytics (GA4) & Google Ads Conversion Tracking
// IDs are read from environment variables and left blank until configured.

declare global {
  interface Window {
    dataLayer?: any[];
    gtag?: (...args: any[]) => void;
  }
}

export type ConversionEventName =
  | 'generate_lead'
  | 'phone_click'
  | 'whatsapp_click'
  | 'directions_click'
  | 'click_call'
  | 'click_whatsapp'
  | 'click_email'
  | 'purchase';

export interface ConversionEventParams {
  event_category?: string;
  event_label?: string;
  form_name?: string;
  phone_number?: string;
  link_location?: string;
  value?: number;
  currency?: string;
  transaction_id?: string;
  [key: string]: any;
}

function getTrackingTargets(): string[] {
  const ga4 = process.env.NEXT_PUBLIC_GA4_ID?.trim();
  const ads = process.env.NEXT_PUBLIC_GOOGLE_ADS_ID?.trim();
  return [ga4, ads].filter((id): id is string => Boolean(id));
}

/**
 * Fires a conversion event to GA4 and Google Ads dataLayer via gtag when configured.
 */
export function trackConversion(
  eventName: string,
  params: ConversionEventParams = {}
) {
  if (typeof window === 'undefined' || typeof window.gtag !== 'function') {
    return;
  }

  try {
    const targets = getTrackingTargets();
    window.gtag('event', eventName, {
      ...(targets.length > 0 ? { send_to: targets } : {}),
      ...params,
    });
  } catch (err) {
    console.warn(`[Analytics] Failed to track ${eventName}:`, err);
  }
}

export function trackGenerateLead(formName: 'callback' | 'upload_order' | string, extra?: Record<string, any>) {
  trackConversion('generate_lead', {
    form_name: formName,
    event_category: 'lead',
    event_label: formName,
    ...extra,
  });
}

export function trackCallClick(phoneNumber: string = '', linkLocation: string = 'storefront') {
  const cleanPhone = phoneNumber.replace(/[^0-9+]/g, '');
  const loc = linkLocation || 'storefront';
  trackConversion('phone_click', {
    phone_number: cleanPhone,
    link_location: loc,
  });
  trackConversion('click_call', {
    phone_number: cleanPhone,
    link_location: loc,
    event_category: 'contact',
    event_label: cleanPhone,
  });
}

export function trackWhatsAppClick(linkLocation: string = 'storefront') {
  const loc = linkLocation || 'storefront';
  trackConversion('whatsapp_click', {
    link_location: loc,
  });
  trackConversion('click_whatsapp', {
    link_location: loc,
    event_category: 'contact',
    event_label: loc,
  });
}

export function trackDirectionsClick(linkLocation: string = 'contact_page') {
  const loc = linkLocation || 'contact_page';
  trackConversion('directions_click', {
    link_location: loc,
    event_category: 'navigation',
    event_label: loc,
  });
}

export function trackEmailClick(email: string = '', linkLocation: string = 'storefront') {
  const loc = linkLocation || 'storefront';
  trackConversion('click_email', {
    link_location: loc,
    event_category: 'contact',
    event_label: email,
  });
}

export function trackFormSubmission(formName: string, details?: Record<string, any>) {
  trackGenerateLead(formName, details);
}
