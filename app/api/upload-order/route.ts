import { NextRequest, NextResponse } from 'next/server';
import { submitInquiry } from '@/lib/db.server';
import { sendUploadOrderEmail } from '@/lib/email';
import { buildOrderS3Key, getS3Config, uploadBufferToS3 } from '@/lib/s3';
import { checkRateLimit } from '@/lib/adminAuth';
import { normalizeTransferUrl } from '@/lib/utils';

export const dynamic = 'force-dynamic';

const MAX_ORDER_FILE_BYTES = 4 * 1024 * 1024; // 4 MB (Vercel function request body limit ~4.5 MB; use WeTransfer for larger files)
const ALLOWED_ARTWORK_EXTENSIONS = new Set([
  'pdf',
  'jpg',
  'jpeg',
  'png',
  'ai',
  'eps',
  'tiff',
  'tif',
  'zip',
]);
const ALLOWED_ARTWORK_MIME_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/tiff',
  'application/postscript',
  'application/illustrator',
  'application/zip',
  'application/x-zip-compressed',
  'application/octet-stream',
]);

function validateArtworkFile(file: File): { valid: boolean; error?: string } {
  if (file.size > MAX_ORDER_FILE_BYTES) {
    return {
      valid: false,
      error: 'Artwork file exceeds the 4 MB direct upload limit. Please upload via WeTransfer and paste the link instead.',
    };
  }

  const extMatch = file.name.match(/\.([a-zA-Z0-9]+)$/);
  const ext = extMatch ? extMatch[1].toLowerCase() : '';
  if (!ext || !ALLOWED_ARTWORK_EXTENSIONS.has(ext)) {
    return {
      valid: false,
      error: `Unsupported artwork file type ".${ext}". Allowed: PDF, JPG, PNG, AI, EPS, TIFF, or ZIP.`,
    };
  }

  const mime = (file.type || '').toLowerCase().trim();
  if (mime && !ALLOWED_ARTWORK_MIME_TYPES.has(mime)) {
    return {
      valid: false,
      error: `Unsupported content type "${mime}". Allowed: PDF, JPG, PNG, AI, EPS, TIFF, or ZIP.`,
    };
  }

  return { valid: true };
}

/**
 * POST /api/upload-order
 * Receives customer order details and WeTransfer artwork link (or validated direct artwork upload).
 * Rate-limited customer-facing endpoint using Admin SDK for Firestore persistence
 * and fixed server-generated `orders/YYYY/MM/<uuid>-<name>` keys if S3 upload is used.
 */
export async function POST(req: NextRequest) {
  const rateLimit = await checkRateLimit(req, { bucket: 'upload_order' });
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: 'Too many submissions. Please wait a minute and try again.' },
      { status: 429 }
    );
  }

  try {
    const contentType = req.headers.get('content-type') || '';

    let name = '';
    let phone = '';
    let email = '';
    let product = '';
    let quantity: string | number = '';
    let deliveryOption = '';
    let urgency = '';
    let notes = '';
    let weTransferUrl = '';
    let fileName = '';
    let fileSize = 0;
    let fileBuffer: Buffer | undefined;
    let uploadedFileUrl = '';

    if (contentType.includes('application/json')) {
      const body = await req.json();
      name = body.name?.trim().slice(0, 120) || '';
      phone = body.phone?.trim().slice(0, 40) || '';
      email = body.email?.trim().slice(0, 200) || '';
      product = body.product?.trim().slice(0, 200) || '';
      quantity = body.quantity || '';
      deliveryOption = body.deliveryOption?.trim().slice(0, 200) || '';
      urgency = body.urgency?.trim().slice(0, 100) || '';
      notes = body.notes?.trim().slice(0, 4000) || '';
      weTransferUrl =
        body.weTransferUrl?.trim() ||
        body.downloadUrl?.trim() ||
        body.fileUrl?.trim() ||
        '';
      fileName = body.fileName?.trim().slice(0, 200) || (weTransferUrl ? 'WeTransfer Artwork Link' : '');
      fileSize = Number(body.fileSize) || 0;
    } else if (contentType.includes('multipart/form-data')) {
      const formData = await req.formData();
      name = String(formData.get('name') || '').trim().slice(0, 120);
      phone = String(formData.get('phone') || '').trim().slice(0, 40);
      email = String(formData.get('email') || '').trim().slice(0, 200);
      product = String(formData.get('product') || '').trim().slice(0, 200);
      quantity = String(formData.get('quantity') || '').trim().slice(0, 50);
      deliveryOption = String(formData.get('deliveryOption') || '').trim().slice(0, 200);
      urgency = String(formData.get('urgency') || '').trim().slice(0, 100);
      notes = String(formData.get('notes') || '').trim().slice(0, 4000);
      weTransferUrl = String(
        formData.get('weTransferUrl') || formData.get('fileUrl') || formData.get('downloadUrl') || ''
      ).trim();

      const rawFile = formData.get('file');
      if (rawFile instanceof File && rawFile.size > 0) {
        const validation = validateArtworkFile(rawFile);
        if (!validation.valid) {
          return NextResponse.json({ error: validation.error }, { status: 400 });
        }

        fileName = rawFile.name;
        fileSize = rawFile.size;
        const arrayBuf = await rawFile.arrayBuffer();
        const buf = Buffer.from(arrayBuf);
        if (rawFile.size <= 10 * 1024 * 1024) {
          fileBuffer = buf;
        }

        // Upload under fixed server-generated key prefix `orders/YYYY/MM/<uuid>-<name>`
        const s3Config = getS3Config();
        if (s3Config.isConfigured) {
          try {
            const uploaded = await uploadBufferToS3({
              buffer: buf,
              fileName: rawFile.name,
              contentType: rawFile.type || 'application/octet-stream',
              key: buildOrderS3Key(rawFile.name),
            });
            uploadedFileUrl = uploaded.url;
          } catch (s3Err) {
            console.warn('S3 order upload skipped, continuing with email attachment/details:', s3Err);
          }
        }
      } else {
        fileName = String(
          formData.get('fileName') || (weTransferUrl ? 'WeTransfer Artwork Link' : '')
        )
          .trim()
          .slice(0, 200);
        fileSize = Number(formData.get('fileSize')) || 0;
      }
    } else {
      return NextResponse.json(
        { error: 'Invalid content type. Expected application/json or multipart/form-data.' },
        { status: 400 }
      );
    }

    // Required field validation
    if (!name) {
      return NextResponse.json({ error: 'Please provide your full name.' }, { status: 400 });
    }
    if (!phone) {
      return NextResponse.json({ error: 'Please provide a contact phone number.' }, { status: 400 });
    }
    if (!email || !email.includes('@')) {
      return NextResponse.json(
        { error: 'Please provide a valid email address so our team can communicate with you.' },
        { status: 400 }
      );
    }
    if (!product) {
      return NextResponse.json({ error: 'Please specify the product you want printed.' }, { status: 400 });
    }
    if (!quantity) {
      return NextResponse.json({ error: 'Please provide the quantity needed.' }, { status: 400 });
    }
    if (!weTransferUrl && !fileName && !uploadedFileUrl) {
      return NextResponse.json(
        { error: 'Please provide your WeTransfer artwork download link.' },
        { status: 400 }
      );
    }

    let normalizedLink = uploadedFileUrl || '';
    if (weTransferUrl) {
      const linkCheck = normalizeTransferUrl(weTransferUrl);
      if (!linkCheck.valid) {
        return NextResponse.json(
          {
            error:
              'Please enter a valid WeTransfer link (e.g. https://we.tl/... or https://wetransfer.com/...).',
          },
          { status: 400 }
        );
      }
      normalizedLink = linkCheck.url;
    }

    // 1. Record inquiry in Firestore via Admin SDK for CMS Leads & Quotes Inbox
    let inquiryId: string | undefined;
    let dbError: string | undefined;
    const isDirectFileUpload = !weTransferUrl && Boolean(fileName || uploadedFileUrl);
    const artworkLabel = isDirectFileUpload ? 'Uploaded Artwork' : 'WeTransfer Link';
    const artworkRef = normalizedLink || fileName || 'Attached via email';
    try {
      const dbRes = await submitInquiry({
        type: 'quote',
        name,
        email,
        phone,
        productTitle: product,
        productContext: `${isDirectFileUpload ? 'Artwork Upload Order' : 'WeTransfer Order'}: ${product} (${quantity} units)`,
        details: `${artworkLabel}: ${artworkRef}\nCustomer Email: ${email}\nCustomer Phone: ${phone}\nItem: ${product}\nQuantity: ${quantity}\nDelivery/Collection: ${deliveryOption || 'Overnight Courier'}\nUrgency: ${urgency || 'Standard'}\nNotes: ${notes || 'None'}`,
        status: 'pending',
      });
      inquiryId = dbRes.id;
    } catch (dbErr: any) {
      dbError = dbErr?.message || 'Firestore write failed';
      console.error('Failed to record upload inquiry in Firestore:', dbError);
    }

    // 2. Dispatch notification email to configured artwork/sales inbox
    const emailRes = await sendUploadOrderEmail({
      name,
      phone,
      email,
      product,
      quantity,
      deliveryOption: deliveryOption || 'Overnight Courier',
      urgency,
      notes,
      weTransferUrl: normalizedLink,
      fileName: fileName || 'WeTransfer Link',
      fileSize,
      downloadUrl: normalizedLink,
      fileBuffer,
    });

    if (!inquiryId && !emailRes.sent) {
      console.error('Upload order delivery failed completely:', {
        dbError,
        emailError: emailRes.error || 'Email delivery failed',
      });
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
      emailSent: emailRes.sent,
      emailError: emailRes.error || null,
      weTransferUrl: normalizedLink,
      fileUrl: normalizedLink,
      message: isDirectFileUpload
        ? 'Your print order and artwork file have been sent to our team!'
        : 'Your print order and WeTransfer artwork link have been sent to our team!',
    });
  } catch (error: any) {
    console.error('Upload order error:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to process artwork upload order.' },
      { status: 500 }
    );
  }
}
