import { NextRequest, NextResponse } from 'next/server';
import { submitInquiry } from '@/lib/db.server';
import { sendContactEmail } from '@/lib/email';
import { checkRateLimit } from '@/lib/adminAuth';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(request: NextRequest) {
  try {
    const rateLimit = await checkRateLimit(request, { bucket: 'public_form' });
    if (!rateLimit.allowed) {
      return NextResponse.json(
        { error: 'Too many requests. Please wait a minute and try again.' },
        { status: 429 }
      );
    }

    const body = await request.json();
    const { firstName, surname, name, email, phone, telephone, subject, message } = body;
    const resolvedName =
      typeof name === 'string' && name.trim()
        ? name.trim()
        : `${String(firstName || '').trim()} ${String(surname || '').trim()}`.trim();
    const resolvedPhone =
      typeof phone === 'string' && phone.trim()
        ? phone.trim()
        : String(telephone || '').trim();

    if (!resolvedName || resolvedName.length > 120) {
      return NextResponse.json(
        { error: 'Please provide your full name (max 120 characters).' },
        { status: 400 }
      );
    }

    if (
      !email ||
      typeof email !== 'string' ||
      !EMAIL_REGEX.test(email.trim()) ||
      email.trim().length > 200
    ) {
      return NextResponse.json(
        { error: 'Please provide a valid email address.' },
        { status: 400 }
      );
    }

    if (!resolvedPhone || resolvedPhone.length > 40) {
      return NextResponse.json(
        { error: 'Please provide a valid contact phone number (max 40 characters).' },
        { status: 400 }
      );
    }

    if (!message || typeof message !== 'string' || !message.trim() || message.trim().length > 5000) {
      return NextResponse.json(
        { error: 'Please provide project details or a message (max 5000 characters).' },
        { status: 400 }
      );
    }

    const cleanName = resolvedName;
    const cleanEmail = email.trim();
    const cleanPhone = resolvedPhone;
    const cleanSubject =
      (subject && typeof subject === 'string' ? subject.trim().slice(0, 200) : '') || 'General Enquiry';
    const cleanMessage = message.trim();

    let inquiryId: string | undefined;
    let dbError: string | undefined;

    try {
      const res = await submitInquiry({
        type: 'general',
        name: cleanName,
        email: cleanEmail,
        phone: cleanPhone,
        productContext: `Contact Page: ${cleanSubject}`,
        details: cleanMessage,
        status: 'pending',
      });
      inquiryId = res.id;
    } catch (dbErr: any) {
      dbError = dbErr?.message || 'Firestore write failed';
      console.error('Failed to record contact inquiry in database:', dbError);
    }

    const emailResult = await sendContactEmail({
      name: cleanName,
      email: cleanEmail,
      phone: cleanPhone,
      subject: cleanSubject,
      message: cleanMessage,
    });

    if (!inquiryId && !emailResult.sent) {
      console.error('Contact enquiry delivery failed completely:', {
        dbError,
        emailError: emailResult.error || 'Email delivery failed',
      });
      return NextResponse.json(
        {
          success: false,
          inquirySaved: false,
          emailSent: false,
          emailError: emailResult.error || 'Email delivery failed',
          error:
            "We couldn't send your request right now. Please try again shortly or contact our trade desk directly.",
        },
        { status: 503 }
      );
    }

    return NextResponse.json({
      success: true,
      inquiryId,
      emailSent: emailResult.sent,
      emailError: emailResult.error || null,
      message: emailResult.sent
        ? 'Thank you! Your message has been received. Our team will get back to you shortly.'
        : 'Your enquiry has been saved to our queue, though instant email forwarding is currently delayed.',
    });
  } catch (error: any) {
    console.error('Contact API error:', error);
    return NextResponse.json(
      { error: error.message || 'An unexpected error occurred while sending your message.' },
      { status: 500 }
    );
  }
}
