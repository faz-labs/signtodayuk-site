import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, verifyAdminAuth } from '@/lib/adminAuth';

export async function POST(req: NextRequest) {
  const auth = await verifyAdminAuth(req);
  if (!auth.authenticated) {
    return NextResponse.json(
      { success: false, error: auth.error || 'Unauthorized' },
      { status: 401 }
    );
  }

  const rateLimit = await checkRateLimit(req, { bucket: 'admin' });
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { success: false, error: 'Too many requests. Please try again shortly.' },
      { status: 429 }
    );
  }

  try {
    const body = await req.json().catch(() => ({}));
    const domain = (body.domain || '').trim();

    if (!domain) {
      return NextResponse.json(
        {
          success: false,
          error:
            'Please configure your Trustpilot business URL/domain in Site Settings before syncing Trustpilot reviews, or add verified customer reviews manually.',
        },
        { status: 400 }
      );
    }

    return NextResponse.json(
      {
        success: false,
        error:
          'Automated Trustpilot API sync requires a Trustpilot Business API key. Please add verified reviews manually in the Review Manager.',
      },
      { status: 400 }
    );
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to sync Trustpilot reviews' },
      { status: 500 }
    );
  }
}
