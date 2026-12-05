import { NextRequest, NextResponse } from 'next/server';
import { getProductById, submitInquiry } from '@/lib/db.server';
import { sendInquiryEmail } from '@/lib/email';
import { checkRateLimit } from '@/lib/adminAuth';
import { calculateProductPriceServer } from '@/lib/pricing';
import { InquiryType } from '@/lib/types';

const ALLOWED_TYPES = new Set<InquiryType>(['call_me', 'quote', 'general']);

function sanitizeSelectedOptions(raw: unknown): Record<string, string> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const result: Record<string, string> = {};
  const entries = Object.entries(raw as Record<string, unknown>).slice(0, 30);
  for (const [k, v] of entries) {
    const cleanKey = String(k).trim().slice(0, 100);
    const cleanVal = String(v ?? '').trim().slice(0, 300);
    if (cleanKey) {
      result[cleanKey] = cleanVal;
    }
  }
  return result;
}

export async function POST(request: NextRequest) {
  const rateLimit = await checkRateLimit(request, { bucket: 'public_form' });
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { success: false, error: 'Too many requests. Please wait a minute and try again.' },
      { status: 429 }
    );
  }

  try {
    const body = await request.json();
    const {
      type,
      name,
      phone,
      email,
      productId,
      productTitle,
      productContext,
      selectedOptions,
      optionValues,
      variantId,
      variantName,
      qty,
      details,
    } = body;

    if (!phone || typeof phone !== 'string' || !phone.trim() || phone.trim().length > 40) {
      return NextResponse.json(
        { success: false, error: 'Please provide a valid phone number (max 40 characters).' },
        { status: 400 }
      );
    }

    if (
      !email ||
      typeof email !== 'string' ||
      !email.trim() ||
      !email.includes('@') ||
      email.trim().length > 200
    ) {
      return NextResponse.json(
        { success: false, error: 'Please provide a valid email address.' },
        { status: 400 }
      );
    }

    if (typeof details === 'string' && details.trim().length > 5000) {
      return NextResponse.json(
        { success: false, error: 'Project details must be under 5000 characters.' },
        { status: 400 }
      );
    }

    const cleanType: InquiryType =
      typeof type === 'string' && ALLOWED_TYPES.has(type as InquiryType)
        ? (type as InquiryType)
        : 'call_me';
    const cleanName =
      (name && typeof name === 'string' ? name.trim().slice(0, 120) : '') || 'Website Customer';
    const cleanPhone = phone.trim();
    const cleanEmail = email.trim();
    const cleanProductId =
      typeof productId === 'string' && productId.trim() ? productId.trim().slice(0, 120) : undefined;
    const cleanProductTitle =
      typeof productTitle === 'string' && productTitle.trim()
        ? productTitle.trim().slice(0, 200)
        : undefined;
    const cleanProductContext =
      (productContext && typeof productContext === 'string'
        ? productContext.trim().slice(0, 300)
        : '') || 'General Product Inquiry';
    const cleanDetails = details && typeof details === 'string' ? details.trim() : '';
    const cleanOptions = sanitizeSelectedOptions(selectedOptions);
    const cleanOptionValues = sanitizeSelectedOptions(optionValues);
    const cleanVariantId =
      typeof variantId === 'string' && variantId.trim() ? variantId.trim().slice(0, 120) : undefined;
    const cleanVariantName =
      typeof variantName === 'string' && variantName.trim() ? variantName.trim().slice(0, 160) : undefined;

    // Server-side price recomputation (Spec B9): never trust browser-sent price
    let quotedPrice: number | undefined;
    let priceSource: 'server' | 'none' = 'none';
    let cleanCalculator:
      | { widthMm: number; heightMm: number; qty: number; finishId?: string; finishName?: string }
      | undefined;

    if (cleanProductId) {
      try {
        const prod = await getProductById(cleanProductId);
        if (prod) {
          const calc = body.calculator && typeof body.calculator === 'object' ? body.calculator : null;
          if (calc) {
            cleanCalculator = {
              widthMm: Number(calc.widthMm) || 0,
              heightMm: Number(calc.heightMm) || 0,
              qty: Math.max(1, Math.floor(Number(calc.qty) || 1)),
              ...(calc.finishId ? { finishId: String(calc.finishId) } : {}),
              ...(calc.finishName ? { finishName: String(calc.finishName) } : {}),
            };
          }
          const verified = calculateProductPriceServer({
            product: prod,
            variantId: cleanVariantId,
            variantName: cleanVariantName,
            optionValues: cleanOptionValues,
            qty: calc ? Number(calc.qty) || 1 : Number(qty) || 1,
            widthMm: calc ? Number(calc.widthMm) || undefined : undefined,
            heightMm: calc ? Number(calc.heightMm) || undefined : undefined,
            finishes: calc?.finishes,
            finishId: calc?.finishId,
            finishName: calc?.finishName,
            perEdgeFinishes: calc?.perEdgeFinishes,
          });
          if (typeof verified.total === 'number' && verified.total > 0) {
            quotedPrice = verified.total;
            priceSource = 'server';
            cleanOptions['Verified Price (ex. VAT)'] =
              verified.status === 'ask'
                ? `£${verified.total.toFixed(2)} + finish to confirm`
                : `£${verified.total.toFixed(2)}`;
          }
          if (verified.breakdown?.length > 0) {
            cleanOptions['Price Breakdown'] = verified.breakdown
              .map((b) => `${b.label}: ${b.amount !== null ? `£${b.amount.toFixed(2)}` : 'Ask'}`)
              .join(' | ');
          }
        }
      } catch (verifyErr) {
        console.warn('Server-side price verification skipped:', verifyErr);
      }
    }

    // 1. Record inquiry in Firestore via Admin SDK
    let inquiryId: string | undefined;
    let dbError: string | undefined;
    try {
      const res = await submitInquiry({
        type: cleanType,
        name: cleanName,
        phone: cleanPhone,
        email: cleanEmail,
        productId: cleanProductId,
        productTitle: cleanProductTitle,
        productContext: cleanProductContext,
        variantId: cleanVariantId,
        variantName: cleanVariantName,
        optionValues: Object.keys(cleanOptionValues).length > 0 ? cleanOptionValues : undefined,
        calculator: cleanCalculator,
        quotedPrice,
        priceSource,
        selectedOptions: cleanOptions,
        details: cleanDetails,
        status: 'pending',
      });
      inquiryId = res.id;
    } catch (dbErr: any) {
      dbError = dbErr?.message || 'Firestore write failed';
      console.error('Inquiry DB record error:', dbError);
    }

    // 2. Dispatch notification email with full product specifications
    let emailSent = false;
    let emailError: string | undefined;
    try {
      const emailRes = await sendInquiryEmail({
        name: cleanName,
        phone: cleanPhone,
        email: cleanEmail,
        productContext: cleanProductContext,
        selectedOptions: cleanOptions,
        details: cleanDetails,
      });
      emailSent = emailRes.sent;
      emailError = emailRes.error;
    } catch (emailErr: any) {
      emailError = emailErr?.message || 'Email dispatch failed';
      console.error('Inquiry email dispatch error:', emailError);
    }

    if (!inquiryId && !emailSent) {
      console.error('Inquiry lead delivery failed completely:', { dbError, emailError });
      return NextResponse.json(
        {
          success: false,
          inquirySaved: false,
          emailSent: false,
          error: "We couldn't send your request right now. Please try again shortly.",
        },
        { status: 503 }
      );
    }

    return NextResponse.json({
      success: true,
      inquiryId,
      emailSent,
      quotedPrice,
      priceSource,
      message: 'Call back request received successfully.',
    });
  } catch (error: any) {
    console.error('Inquiries API error:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to process inquiry' },
      { status: 500 }
    );
  }
}
