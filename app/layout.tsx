import type { Metadata, Viewport } from 'next';
import { Open_Sans } from 'next/font/google';
import Script from 'next/script';
import './globals.css';
import { ScrollToTop } from '@/components/providers/ScrollToTop';
import { TrackClicks } from '@/components/providers/TrackClicks';
import { getSiteSettingsServer } from '@/lib/db.server';
import { getCloudFrontOrigin, toCdnUrl } from '@/lib/cdn';
import { isPlaceholderValue, normalizeSiteUrl } from '@/lib/siteSettings';
import {
  getGlobalOrganizationSchema,
  getGlobalWebSiteSchema,
  getLocalBusinessSchema,
} from '@/lib/geo-aeo-schemas';

const openSans = Open_Sans({
  subsets: ['latin'],
  weight: ['300', '400', '600', '700'],
  display: 'swap',
  variable: '--font-open-sans',
});

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getSiteSettingsServer().catch(() => null);
  const siteUrl = normalizeSiteUrl(process.env.NEXT_PUBLIC_SITE_URL);
  const title = settings?.seo?.metaTitle || 'Sign Today | Trade Large-Format Signage & Banners';
  const description =
    settings?.seo?.metaDescription ||
    'Trade large-format printing: PVC banners, mesh banners, roller banners, exhibition displays, flags, and rigid signage.';

  return {
    ...(siteUrl ? { metadataBase: new URL(siteUrl) } : {}),
    title: {
      default: title,
      template: `%s | ${settings?.businessName || 'Sign Today'}`,
    },
    description,
    ...(settings?.faviconUrl && !isPlaceholderValue(settings.faviconUrl)
      ? { icons: { icon: toCdnUrl(settings.faviconUrl) } }
      : {}),
    openGraph: {
      title,
      description,
      ...(siteUrl ? { url: siteUrl } : {}),
      siteName: settings?.businessName || 'Sign Today',
      locale: 'en_GB',
      type: 'website',
    },
  };
}

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const settings = await getSiteSettingsServer().catch(() => undefined);
  const ga4Id = (process.env.NEXT_PUBLIC_GA4_ID || '').trim();
  const adsId = (process.env.NEXT_PUBLIC_GOOGLE_ADS_ID || '').trim();
  const gtmId = (process.env.NEXT_PUBLIC_GTM_ID || '').trim();

  const primaryTagId = ga4Id || adsId;

  const globalKnowledgeGraph = {
    '@context': 'https://schema.org',
    '@graph': [
      getGlobalOrganizationSchema(settings),
      getGlobalWebSiteSchema(settings),
      getLocalBusinessSchema(settings),
    ],
  };

  const cdnOrigin = getCloudFrontOrigin();

  return (
    <html lang="en-GB" className={`${openSans.variable} ${openSans.className}`}>
      <head>
        {cdnOrigin && (
          <>
            <link rel="preconnect" href={cdnOrigin} crossOrigin="anonymous" />
            <link rel="dns-prefetch" href={cdnOrigin} />
          </>
        )}
      </head>
      <body className={`${openSans.className} min-h-screen font-sans antialiased selection:bg-[var(--c-primary)] selection:text-white`}>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(globalKnowledgeGraph),
          }}
        />

        {/* Load Google Analytics / Google Ads ONLY when configured in env */}
        {primaryTagId && (
          <>
            <Script
              strategy="afterInteractive"
              src={`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(primaryTagId)}`}
            />
            <Script
              id="google-gtag-init"
              strategy="afterInteractive"
              dangerouslySetInnerHTML={{
                __html: `
                  window.dataLayer = window.dataLayer || [];
                  function gtag(){dataLayer.push(arguments);}
                  gtag('js', new Date());
                  ${ga4Id ? `gtag('config', '${ga4Id}');` : ''}
                  ${adsId ? `gtag('config', '${adsId}');` : ''}
                `,
              }}
            />
          </>
        )}

        {/* Load GTM ONLY when configured in env */}
        {gtmId && (
          <Script
            id="google-gtm-init"
            strategy="afterInteractive"
            dangerouslySetInnerHTML={{
              __html: `(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','${gtmId}');`,
            }}
          />
        )}

        <ScrollToTop />
        <TrackClicks />
        {children}
      </body>
    </html>
  );
}
