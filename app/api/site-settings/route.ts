import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { getSiteSettingsServer, updateSiteSettingsServer } from '@/lib/db.server';
import { checkRateLimit, logAdminAudit, verifyAdminAuth } from '@/lib/adminAuth';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const settings = await getSiteSettingsServer();
    return NextResponse.json({ settings });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Failed to load site settings' },
      { status: 500 }
    );
  }
}

export async function PUT(request: NextRequest) {
  const auth = await verifyAdminAuth(request);
  if (!auth.authenticated) {
    return NextResponse.json({ error: auth.error || 'Unauthorized' }, { status: 401 });
  }

  const rateLimit = await checkRateLimit(request, { bucket: 'admin' });
  if (!rateLimit.allowed) {
    return NextResponse.json({ error: 'Too many requests.' }, { status: 429 });
  }

  try {
    const body = await request.json();
    const updated = await updateSiteSettingsServer(body);
    revalidatePath('/', 'layout');
    revalidatePath('/');
    revalidatePath('/contact-us');
    revalidatePath('/faqs');
    await logAdminAudit({
      action: 'update_site_settings',
      identity: auth.identity,
      summary: 'Updated site_settings/main',
    });
    return NextResponse.json({ success: true, settings: updated });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Failed to save site settings' },
      { status: 500 }
    );
  }
}
