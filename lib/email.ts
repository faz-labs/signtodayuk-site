import nodemailer from 'nodemailer';
import { getSiteSettingsServer } from './db.server';
import { isPlaceholderValue, sanitizeWhatsappUrl } from './siteSettings';

interface SendContactEmailParams {
  name: string;
  email: string;
  phone: string;
  subject?: string;
  message: string;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeHeaderValue(value: string): string {
  return value.replace(/[\r\n]+/g, ' ').trim();
}

export interface EmailTransporter {
  sendMail: (mailOptions: Record<string, any>) => Promise<{ messageId?: string }>;
}

type TransporterFactory = (config: { user: string; pass: string }) => EmailTransporter | null;

let testTransporterFactory: TransporterFactory | null = null;

/**
 * Allows unit tests to inject a stub Nodemailer transport so zero live SMTP calls occur.
 * Pass `null` to restore real Nodemailer transport.
 */
export function setEmailTransporterFactoryForTests(factory: TransporterFactory | null): void {
  testTransporterFactory = factory;
}

function getTransporter(): EmailTransporter | null {
  const user = (process.env.GMAIL_USER || process.env.SMTP_USER || '').trim();
  const pass = (process.env.GMAIL_APP_PASSWORD || process.env.SMTP_PASS || '').trim();

  if (!user || !pass) {
    return null;
  }

  if (testTransporterFactory) {
    return testTransporterFactory({ user, pass });
  }

  return nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user,
      pass,
    },
  });
}

async function getBrandEmailFooter() {
  const settings = await getSiteSettingsServer().catch(() => null);
  const businessName = settings?.businessName || 'Sign Today';
  const address = !isPlaceholderValue(settings?.address) ? settings!.address : '';
  const phone = !isPlaceholderValue(settings?.phone) ? settings!.phone : '';
  const salesEmail = !isPlaceholderValue(settings?.emails?.sales) ? settings!.emails.sales : '';
  const artworkEmail = !isPlaceholderValue(settings?.emails?.artwork) ? settings!.emails.artwork : '';
  const parts = [businessName, address, phone].filter(Boolean);
  return {
    businessName,
    address,
    phone,
    salesEmail,
    artworkEmail,
    footerLine: parts.join(' · '),
  };
}

/**
 * Sends a notification email when a customer submits the Contact Us form.
 */
export async function sendContactEmail(params: SendContactEmailParams): Promise<{
  sent: boolean;
  messageId?: string;
  error?: string;
}> {
  const transporter = getTransporter();

  if (!transporter) {
    console.warn(
      'Nodemailer: GMAIL_USER and GMAIL_APP_PASSWORD (or SMTP_USER/SMTP_PASS) are not set in .env.local. Skipping email dispatch.'
    );
    return {
      sent: false,
      error: 'SMTP credentials not configured in .env.local',
    };
  }

  const brand = await getBrandEmailFooter();
  const senderUser = (process.env.GMAIL_USER || process.env.SMTP_USER || '').trim();
  const receiverEmail = (
    process.env.CONTACT_RECEIVER_EMAIL ||
    brand.salesEmail ||
    senderUser
  ).trim();

  const cleanSubject = sanitizeHeaderValue(params.subject || '') || 'New Customer Enquiry';
  const cleanName = sanitizeHeaderValue(params.name) || 'Website Customer';
  const cleanEmail = params.email.trim();
  const cleanPhone = sanitizeHeaderValue(params.phone);
  const safeSubject = escapeHtml(cleanSubject);
  const safeName = escapeHtml(cleanName);
  const safeEmail = escapeHtml(cleanEmail);
  const safePhone = escapeHtml(cleanPhone);
  const safeMessage = escapeHtml(params.message);

  const htmlContent = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f8fafc; margin: 0; padding: 20px; color: #1e293b; }
    .container { max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 8px; border: 1px solid #e2e8f0; overflow: hidden; }
    .header { background: #2c2d30; color: #ffffff; padding: 24px; text-align: center; border-bottom: 4px solid #ff8a14; }
    .header h1 { margin: 0; font-size: 20px; font-weight: 800; }
    .header p { margin: 6px 0 0 0; font-size: 13px; color: #e4e5e7; }
    .body-content { padding: 28px 24px; }
    .badge { display: inline-block; background: #fff7ed; color: #c2410c; font-size: 11px; font-weight: 700; padding: 4px 10px; border-radius: 4px; border: 1px solid #fed7aa; margin-bottom: 16px; text-transform: uppercase; }
    .detail-row { margin-bottom: 16px; }
    .detail-label { font-size: 11px; font-weight: 700; text-transform: uppercase; color: #64748b; letter-spacing: 0.5px; margin-bottom: 4px; }
    .detail-val { font-size: 15px; font-weight: 600; color: #0f172a; }
    .message-box { background: #f8fafc; border: 1px solid #e2e8f0; border-left: 4px solid #ff8a14; padding: 16px; border-radius: 4px; font-size: 14px; line-height: 1.6; color: #334155; white-space: pre-wrap; margin-top: 8px; }
    .btn { display: inline-block; background: #ff8a14; color: #ffffff !important; text-decoration: none; padding: 10px 18px; border-radius: 4px; font-size: 13px; font-weight: 700; }
    .footer { background: #f1f5f9; padding: 16px; text-align: center; font-size: 11px; color: #64748b; border-top: 1px solid #e2e8f0; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>${escapeHtml(brand.businessName.toUpperCase())}</h1>
      <p>New Website Contact Form Enquiry</p>
    </div>
    <div class="body-content">
      <div class="badge">Enquiry: ${safeSubject}</div>
      <div class="detail-row">
        <div class="detail-label">Customer Name</div>
        <div class="detail-val">${safeName}</div>
      </div>
      <div class="detail-row">
        <div class="detail-label">Email Address</div>
        <div class="detail-val"><a href="mailto:${safeEmail}" style="color: #2c2d30;">${safeEmail}</a></div>
      </div>
      <div class="detail-row">
        <div class="detail-label">Phone Number</div>
        <div class="detail-val"><a href="tel:${safePhone}" style="color: #2c2d30;">${safePhone}</a></div>
      </div>
      <div class="detail-row">
        <div class="detail-label">Subject / Service Required</div>
        <div class="detail-val">${safeSubject}</div>
      </div>
      <div class="detail-row">
        <div class="detail-label">Message &amp; Project Details</div>
        <div class="message-box">${safeMessage}</div>
      </div>
      <div style="margin-top: 24px;">
        <a href="mailto:${encodeURIComponent(cleanEmail)}?subject=Re:%20${encodeURIComponent(cleanSubject)}%20-%20${encodeURIComponent(brand.businessName)}" class="btn">
          Reply to ${safeName} &rarr;
        </a>
      </div>
    </div>
    <div class="footer">${escapeHtml(brand.footerLine)}</div>
  </div>
</body>
</html>`;

  try {
    const info = await transporter.sendMail({
      from: `"${brand.businessName} Website" <${senderUser}>`,
      to: receiverEmail,
      replyTo: { name: cleanName, address: cleanEmail },
      subject: `[Contact Form] ${cleanSubject} - ${cleanName}`,
      text: `New contact enquiry from ${cleanName}\n\nEmail: ${cleanEmail}\nPhone: ${cleanPhone}\nSubject: ${cleanSubject}\n\nMessage:\n${params.message}\n\n${brand.footerLine}`,
      html: htmlContent,
    });

    return { sent: true, messageId: info.messageId };
  } catch (error: any) {
    console.error('Nodemailer sendMail failed:', error);
    return { sent: false, error: error.message || 'Failed to dispatch email' };
  }
}

export interface SendInquiryEmailParams {
  name: string;
  phone: string;
  email?: string;
  productContext?: string;
  selectedOptions?: Record<string, string>;
  details?: string;
}

/**
 * Sends a notification email when a customer requests a Call Back or trade quote.
 */
export async function sendInquiryEmail(params: SendInquiryEmailParams): Promise<{
  sent: boolean;
  messageId?: string;
  error?: string;
}> {
  const transporter = getTransporter();

  if (!transporter) {
    console.warn(
      'Nodemailer: SMTP credentials not set in .env.local. Skipping inquiry email dispatch.'
    );
    return {
      sent: false,
      error: 'SMTP credentials not configured in .env.local',
    };
  }

  const brand = await getBrandEmailFooter();
  const senderUser = (process.env.GMAIL_USER || process.env.SMTP_USER || '').trim();
  const receiverEmail = (
    process.env.CONTACT_RECEIVER_EMAIL ||
    brand.salesEmail ||
    senderUser
  ).trim();

  const customerName = sanitizeHeaderValue(params.name) || 'Website Customer';
  const phone = sanitizeHeaderValue(params.phone);
  const productContext = sanitizeHeaderValue(params.productContext || '') || 'Trade Quote / Callback Request';
  const waHref = sanitizeWhatsappUrl(phone);

  const specRows =
    params.selectedOptions && Object.keys(params.selectedOptions).length > 0
      ? Object.entries(params.selectedOptions)
          .map(
            ([k, v]) => `
            <tr>
              <td style="padding: 8px 12px; font-weight: 700; color: #475569; font-size: 13px; border-bottom: 1px solid #e2e8f0; width: 40%; background: #f8fafc;">${escapeHtml(k)}</td>
              <td style="padding: 8px 12px; font-weight: 600; color: #0f172a; font-size: 13px; border-bottom: 1px solid #e2e8f0;">${escapeHtml(String(v))}</td>
            </tr>`
          )
          .join('')
      : '<tr><td colspan="2" style="padding: 10px; color: #64748b; font-size: 12px; text-align: center;">Standard product specifications</td></tr>';

  const plainSpecs = params.selectedOptions
    ? Object.entries(params.selectedOptions)
        .map(([k, v]) => `  • ${k}: ${v}`)
        .join('\n')
    : '  • Standard product specifications';

  const htmlContent = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f8fafc; margin: 0; padding: 20px; color: #1e293b; }
    .container { max-width: 620px; margin: 0 auto; background: #ffffff; border-radius: 8px; border: 1px solid #e2e8f0; overflow: hidden; }
    .header { background: #2c2d30; color: #ffffff; padding: 24px; text-align: center; border-bottom: 4px solid #ff8a14; }
    .header h1 { margin: 0; font-size: 20px; font-weight: 800; }
    .header p { margin: 6px 0 0 0; font-size: 13px; color: #e4e5e7; }
    .body-content { padding: 28px 24px; }
    .badge-urgent { display: inline-block; background: #fff7ed; color: #c2410c; font-size: 11px; font-weight: 800; padding: 4px 10px; border-radius: 4px; border: 1px solid #fed7aa; margin-bottom: 16px; text-transform: uppercase; }
    .section-title { font-size: 13px; font-weight: 800; text-transform: uppercase; color: #2c2d30; margin: 20px 0 8px 0; border-bottom: 2px solid #e2e8f0; padding-bottom: 4px; }
    .spec-table { width: 100%; border-collapse: collapse; margin-top: 8px; border: 1px solid #e2e8f0; }
    .detail-row { margin-bottom: 12px; }
    .detail-label { font-size: 11px; font-weight: 700; text-transform: uppercase; color: #64748b; margin-bottom: 2px; }
    .detail-val { font-size: 15px; font-weight: 600; color: #0f172a; }
    .message-box { background: #f8fafc; border: 1px solid #e2e8f0; border-left: 4px solid #ff8a14; padding: 14px; border-radius: 4px; font-size: 13px; line-height: 1.6; color: #334155; margin-top: 6px; white-space: pre-wrap; }
    .btn-call { display: inline-block; background: #ff8a14; color: #ffffff !important; text-decoration: none; padding: 10px 18px; border-radius: 4px; font-size: 13px; font-weight: 700; }
    .btn-wa { display: inline-block; background: #25D366; color: #ffffff !important; text-decoration: none; padding: 10px 18px; border-radius: 4px; font-size: 13px; font-weight: 700; margin-left: 8px; }
    .footer { background: #f1f5f9; padding: 16px; text-align: center; font-size: 11px; color: #64748b; border-top: 1px solid #e2e8f0; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>${escapeHtml(brand.businessName.toUpperCase())}</h1>
      <p>Customer Quote / Call Back Request</p>
    </div>
    <div class="body-content">
      <div class="badge-urgent">Quote / Call Back Request</div>
      <div class="detail-row">
        <div class="detail-label">Customer Name</div>
        <div class="detail-val">${escapeHtml(customerName)}</div>
      </div>
      <div class="detail-row">
        <div class="detail-label">Phone Number</div>
        <div class="detail-val"><a href="tel:${escapeHtml(phone)}" style="color: #2c2d30; font-weight: 800; font-size: 18px; text-decoration: none;">${escapeHtml(phone)}</a></div>
      </div>
      ${
        params.email
          ? `<div class="detail-row"><div class="detail-label">Email Address</div><div class="detail-val"><a href="mailto:${escapeHtml(params.email)}" style="color: #2c2d30;">${escapeHtml(params.email)}</a></div></div>`
          : ''
      }
      <div class="section-title">Product &amp; Order Request</div>
      <div class="detail-val" style="color: #2c2d30; font-size: 16px; font-weight: 800;">${escapeHtml(productContext)}</div>
      <div class="section-title">Selected Specifications</div>
      <table class="spec-table"><tbody>${specRows}</tbody></table>
      ${
        params.details
          ? `<div class="section-title">Customer Notes</div><div class="message-box">${escapeHtml(params.details)}</div>`
          : ''
      }
      <div style="margin-top: 24px; padding-top: 20px; border-top: 1px solid #e2e8f0;">
        <a href="tel:${escapeHtml(phone)}" class="btn-call">Call ${escapeHtml(customerName)}</a>
        ${waHref ? `<a href="${waHref}" class="btn-wa">WhatsApp</a>` : ''}
      </div>
    </div>
    <div class="footer">${escapeHtml(brand.footerLine)}</div>
  </div>
</body>
</html>`;

  try {
    const info = await transporter.sendMail({
      from: `"${brand.businessName} Leads" <${senderUser}>`,
      to: receiverEmail,
      subject: `[Quote / Call Back] ${productContext} - ${customerName} (${phone})`,
      text: `NEW QUOTE / CALL BACK REQUEST\n\nCustomer: ${customerName}\nPhone: ${phone}\nProduct: ${productContext}\n\nSelected Specifications:\n${plainSpecs}\n\n${
        params.details ? `Notes: ${params.details}\n\n` : ''
      }${brand.footerLine}`,
      html: htmlContent,
    });

    return { sent: true, messageId: info.messageId };
  } catch (error: any) {
    console.error('Nodemailer sendInquiryEmail failed:', error);
    return { sent: false, error: error.message || 'Failed to dispatch email' };
  }
}

export interface SendUploadOrderEmailParams {
  name: string;
  phone: string;
  email: string;
  product: string;
  quantity: string | number;
  deliveryOption: string;
  urgency?: string;
  notes?: string;
  weTransferUrl?: string;
  fileName?: string;
  fileSize?: number;
  downloadUrl?: string;
  fileBuffer?: Buffer;
  contentType?: string;
}

/**
 * Dispatches an artwork upload order email to the configured artwork/sales receiver addresses.
 */
export async function sendUploadOrderEmail(params: SendUploadOrderEmailParams): Promise<{
  sent: boolean;
  messageId?: string;
  error?: string;
}> {
  const transporter = getTransporter();

  if (!transporter) {
    console.warn('Nodemailer: SMTP credentials not set. Skipping upload order email dispatch.');
    return {
      sent: false,
      error: 'SMTP credentials not configured in .env.local',
    };
  }

  const brand = await getBrandEmailFooter();
  const senderUser = (process.env.GMAIL_USER || process.env.SMTP_USER || '').trim();
  const targetEmails =
    Array.from(
      new Set(
        [
          process.env.ARTWORK_RECEIVER_EMAIL,
          process.env.CONTACT_RECEIVER_EMAIL,
          brand.artworkEmail,
          brand.salesEmail,
        ]
          .map((e) => (e || '').trim())
          .filter(Boolean)
      )
    ).join(', ') || senderUser;

  const activeLink = (params.weTransferUrl || params.downloadUrl || '').trim();
  const waHref = sanitizeWhatsappUrl(params.phone);
  const safeName = escapeHtml(params.name);
  const safeEmail = escapeHtml(params.email);
  const safePhone = escapeHtml(params.phone);
  const safeProduct = escapeHtml(params.product);
  const safeQty = escapeHtml(String(params.quantity));
  const safeDelivery = escapeHtml(params.deliveryOption);
  const safeUrgency = params.urgency ? escapeHtml(params.urgency) : '';
  const safeNotes = params.notes ? escapeHtml(params.notes) : '';
  const safeActiveLink = escapeHtml(activeLink);

  const htmlContent = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f1f5f9; margin: 0; padding: 20px; color: #0f172a; }
    .container { max-width: 640px; margin: 0 auto; background: #ffffff; border-radius: 8px; border: 1px solid #cbd5e1; overflow: hidden; }
    .header { background: #2c2d30; color: #ffffff; padding: 24px; text-align: center; border-bottom: 4px solid #ff8a14; }
    .header h1 { margin: 0; font-size: 22px; font-weight: 900; }
    .header p { margin: 6px 0 0 0; font-size: 13px; color: #e4e5e7; font-weight: 600; text-transform: uppercase; }
    .body-content { padding: 28px 24px; }
    .transfer-card { background: #f0fdf4; border: 2px solid #8ecc00; border-radius: 8px; padding: 20px; margin: 16px 0; text-align: center; }
    .btn-transfer { display: inline-block; background: #ff8a14; color: #ffffff !important; text-decoration: none; padding: 12px 24px; border-radius: 4px; font-size: 14px; font-weight: 800; margin-top: 10px; }
    .table-details { width: 100%; border-collapse: collapse; margin-top: 16px; font-size: 14px; }
    .table-details th { text-align: left; padding: 10px 12px; background: #f8fafc; color: #475569; font-size: 11px; text-transform: uppercase; border-bottom: 1px solid #e2e8f0; width: 38%; }
    .table-details td { padding: 10px 12px; border-bottom: 1px solid #e2e8f0; font-weight: 600; color: #0f172a; }
    .message-box { background: #f8fafc; border: 1px solid #e2e8f0; border-left: 4px solid #ff8a14; padding: 14px; border-radius: 4px; font-size: 13px; line-height: 1.6; color: #334155; white-space: pre-wrap; margin-top: 8px; }
    .footer { background: #f8fafc; padding: 16px; text-align: center; font-size: 11px; color: #64748b; border-top: 1px solid #e2e8f0; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>${escapeHtml(brand.businessName.toUpperCase())}</h1>
      <p>Artwork &amp; Print Order Submission</p>
    </div>
    <div class="body-content">
      <div class="transfer-card">
        <div style="font-size: 16px; font-weight: 800; color: #3f6212;">Customer Artwork Link</div>
        ${
          activeLink
            ? `<div style="margin-top: 10px;"><a href="${safeActiveLink}" class="btn-transfer" target="_blank" rel="noopener noreferrer">Download Artwork &rarr;</a></div><div style="margin-top: 12px; font-size: 12px; word-break: break-all;">${safeActiveLink}</div>`
            : '<p style="color: #64748b; font-size: 13px;">No external link provided.</p>'
        }
      </div>
      <table class="table-details">
        <tr><th>Customer Email</th><td><a href="mailto:${safeEmail}">${safeEmail}</a></td></tr>
        <tr><th>Customer Name</th><td>${safeName}</td></tr>
        <tr><th>Phone Number</th><td><a href="tel:${safePhone}">${safePhone}</a></td></tr>
        <tr><th>Requested Item</th><td>${safeProduct}</td></tr>
        <tr><th>Quantity</th><td>${safeQty} units</td></tr>
        <tr><th>Delivery / Collection</th><td>${safeDelivery}</td></tr>
        ${safeUrgency ? `<tr><th>Urgency</th><td>${safeUrgency}</td></tr>` : ''}
      </table>
      ${
        safeNotes
          ? `<div style="margin-top: 18px; font-size: 11px; font-weight: 800; text-transform: uppercase; color: #64748b;">Customer Notes:</div><div class="message-box">${safeNotes}</div>`
          : ''
      }
      <div style="margin-top: 20px;">
        <a href="mailto:${encodeURIComponent(params.email)}?subject=Re:%20Artwork%20Submission%20-%20${encodeURIComponent(params.product)}" class="btn-transfer">Reply to Client</a>
        ${waHref ? `<a href="${waHref}" style="display:inline-block;margin-left:8px;background:#25D366;color:#fff;padding:12px 18px;border-radius:4px;text-decoration:none;font-weight:700;font-size:13px;">WhatsApp</a>` : ''}
      </div>
    </div>
    <div class="footer">${escapeHtml(brand.footerLine)}</div>
  </div>
</body>
</html>`;

  const attachments: any[] = [];
  if (params.fileBuffer && params.fileBuffer.length <= 10 * 1024 * 1024) {
    attachments.push({
      filename: params.fileName || 'artwork.pdf',
      content: params.fileBuffer,
      contentType: params.contentType || 'application/octet-stream',
    });
  }

  try {
    const info = await transporter.sendMail({
      from: `"${brand.businessName} Artwork" <${senderUser}>`,
      to: targetEmails,
      replyTo: params.email,
      subject: `[Artwork Upload] ${params.product} (${params.quantity} qty) - ${params.name} (${params.email})`,
      text: `NEW ARTWORK ORDER\n\nArtwork Link: ${activeLink}\nCustomer Email: ${params.email}\nCustomer Name: ${params.name}\nCustomer Phone: ${params.phone}\nProduct: ${params.product}\nQuantity: ${params.quantity}\nFulfilment: ${params.deliveryOption}\n${params.urgency ? `Urgency: ${params.urgency}\n` : ''}${params.notes ? `Notes: ${params.notes}\n` : ''}\n${brand.footerLine}`,
      html: htmlContent,
      attachments: attachments.length > 0 ? attachments : undefined,
    });

    return { sent: true, messageId: info.messageId };
  } catch (error: any) {
    console.error('Nodemailer sendUploadOrderEmail failed:', error);
    return { sent: false, error: error.message || 'Failed to dispatch email' };
  }
}
