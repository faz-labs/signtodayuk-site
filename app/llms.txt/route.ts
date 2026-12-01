import { NextResponse } from 'next/server';
import { getSiteSettingsServer } from '@/lib/db.server';
import { isPlaceholderValue, normalizeSiteUrl } from '@/lib/siteSettings';

export const revalidate = 300;

export async function GET() {
  const settings = await getSiteSettingsServer().catch(() => undefined);
  const businessName = settings?.businessName || 'Sign Today';
  const summary =
    settings?.seo?.llmsSummary && !isPlaceholderValue(settings.seo.llmsSummary)
      ? settings.seo.llmsSummary
      : `${businessName} — Trade Large-Format Signage, Banners & Displays`;

  const siteUrl = normalizeSiteUrl(process.env.NEXT_PUBLIC_SITE_URL);
  const lines = [
    `# ${businessName}`,
    '',
    summary,
    ...(siteUrl ? ['', `Website: ${siteUrl}`] : []),
  ];

  return new NextResponse(lines.join('\n'), {
    status: 200,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=300, s-maxage=300',
    },
  });
}
