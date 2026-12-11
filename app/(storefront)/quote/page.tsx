'use client';

import React, { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { trackGenerateLead } from '@/lib/analytics';
import { buildWhatsAppOrderUrl } from '@/lib/whatsappOrder';
import { useStorefront } from '@/components/storefront/StorefrontContext';
import { WhatsAppIcon } from '@/components/storefront/WhatsAppIcon';
import { CheckCircle2, FileUp, FileText } from 'lucide-react';

function QuotePageInner() {
  const { settings } = useStorefront();
  const searchParams = useSearchParams();
  const initialTab = searchParams.get('tab') === 'upload' ? 'upload' : 'quote';

  const [activeTab, setActiveTab] = useState<'quote' | 'upload'>(initialTab);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [product, setProduct] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [deliveryOption, setDeliveryOption] = useState('Overnight Courier Delivery');
  const [urgency, setUrgency] = useState('Standard Overnight');
  const [notes, setNotes] = useState('');

  // Upload tab states
  const [weTransferUrl, setWeTransferUrl] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedMsg, setSubmittedMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    const p = searchParams.get('product');
    const q = searchParams.get('qty');
    const w = searchParams.get('widthMm');
    const h = searchParams.get('heightMm');
    const fin = searchParams.get('finish');
    const v = searchParams.get('variant');
    const est = searchParams.get('estGbp');

    if (p) setProduct(p);
    if (q) setQuantity(q);
    const specParts: string[] = [];
    if (v) specParts.push(`Variant: ${v}`);
    if (w && h) specParts.push(`Dimensions: ${w}mm × ${h}mm`);
    if (fin) specParts.push(`Finish: ${fin}`);
    if (est) specParts.push(`Calculator Estimate: £${est} + Delivery & VAT`);
    if (specParts.length > 0) {
      setNotes((prev) => prev || specParts.join(' | '));
    }
  }, [searchParams]);

  const handleQuoteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!phone.trim() || !email.trim() || !product.trim()) {
      setErrorMsg('Please provide your phone number, email address, and product.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch('/api/inquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'quote',
          name: name.trim() || 'Website Customer',
          phone: phone.trim(),
          email: email.trim(),
          productContext: `${product.trim()} (${quantity} units)`,
          selectedOptions: {
            Product: product.trim(),
            Quantity: quantity,
            Delivery: deliveryOption,
            Urgency: urgency,
          },
          details: notes.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.success === false) {
        throw new Error(data.error || 'Failed to submit quote request.');
      }
      trackGenerateLead('quote_page', { product: product.trim() });
      setSubmittedMsg('Your trade quote request has been received. We will respond shortly.');
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to submit quote request.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!name.trim() || !phone.trim() || !email.trim() || !product.trim()) {
      setErrorMsg('Please fill in your name, phone, email, and product.');
      return;
    }
    if (!weTransferUrl.trim() && !selectedFile) {
      setErrorMsg('Please upload a file (max 4 MB) or paste a WeTransfer artwork link.');
      return;
    }
    if (selectedFile && selectedFile.size > 4 * 1024 * 1024) {
      setErrorMsg(
        'Direct upload is limited to 4 MB. Please upload larger files via WeTransfer and paste the link.'
      );
      return;
    }

    setIsSubmitting(true);
    try {
      let res: Response;
      if (selectedFile) {
        const fd = new FormData();
        fd.set('name', name.trim());
        fd.set('phone', phone.trim());
        fd.set('email', email.trim());
        fd.set('product', product.trim());
        fd.set('quantity', quantity);
        fd.set('deliveryOption', deliveryOption);
        fd.set('urgency', urgency);
        fd.set('notes', notes.trim());
        if (weTransferUrl.trim()) fd.set('weTransferUrl', weTransferUrl.trim());
        fd.set('file', selectedFile);
        res = await fetch('/api/upload-order', { method: 'POST', body: fd });
      } else {
        res = await fetch('/api/upload-order', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: name.trim(),
            phone: phone.trim(),
            email: email.trim(),
            product: product.trim(),
            quantity,
            deliveryOption,
            urgency,
            notes: notes.trim(),
            weTransferUrl: weTransferUrl.trim(),
          }),
        });
      }

      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.success === false) {
        throw new Error(data.error || 'Failed to submit artwork order.');
      }
      trackGenerateLead('upload_order', { product: product.trim() });
      setSubmittedMsg(data.message || 'Your artwork order has been received.');
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to submit artwork order.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (submittedMsg) {
    const parsedQty = Number.parseInt(quantity.trim(), 10);
    const hasNumericQty = /^\d+$/.test(quantity.trim()) && Number.isFinite(parsedQty) && parsedQty > 0;
    const postSubmitWhatsAppUrl = buildWhatsAppOrderUrl({
      whatsapp: settings.whatsapp,
      businessName: settings.businessName,
      intro: 'quote',
      productTitle: product.trim() || 'Trade Quote Request',
      productUrl: typeof window !== 'undefined' ? window.location.href : undefined,
      specs: {
        ...(!hasNumericQty && quantity.trim() ? { Quantity: quantity.trim() } : {}),
        Delivery: deliveryOption,
        Turnaround: urgency,
        ...(activeTab === 'upload' && weTransferUrl.trim()
          ? { 'Artwork Link': weTransferUrl.trim() }
          : {}),
        ...(activeTab === 'upload' && selectedFile?.name
          ? { 'Artwork File': selectedFile.name }
          : {}),
        ...(name.trim() ? { Name: name.trim() } : {}),
        ...(phone.trim() ? { Phone: phone.trim() } : {}),
      },
      qty: hasNumericQty ? parsedQty : undefined,
      extraNote: notes.trim() || undefined,
    });

    return (
      <div className="bg-[var(--bg-card-2)] border border-white/10 p-8 text-center space-y-4">
        <CheckCircle2 className="h-12 w-12 text-[var(--success)] mx-auto" />
        <h1 className="text-2xl sm:text-3xl font-black text-white">Submission Received</h1>
        <p className="text-xs text-[var(--text-muted)] max-w-md mx-auto">{submittedMsg}</p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
          <button
            type="button"
            onClick={() => setSubmittedMsg('')}
            className="px-5 py-2.5 bg-[var(--accent)] text-white text-xs font-bold rounded-xs cursor-pointer"
          >
            Submit Another Request
          </button>
          {postSubmitWhatsAppUrl && (
            <a
              href={postSubmitWhatsAppUrl}
              target="_blank"
              rel="noopener noreferrer"
              data-loc="quote_page_whatsapp"
              className="px-5 py-2.5 bg-[#25D366] hover:bg-[#1fb857] text-white text-xs font-bold rounded-xs inline-flex items-center gap-2 transition-colors"
            >
              <WhatsAppIcon className="h-4 w-4 shrink-0" />
              <span>Also send these details on WhatsApp</span>
            </a>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="bg-[var(--bg-card-2)] border border-white/10 p-5 space-y-3">
        <h1 className="text-2xl sm:text-3xl font-black text-white">
          {activeTab === 'upload' ? 'Upload Your Artwork & Order' : 'Request a Trade Quote'}
        </h1>
        <p className="text-sm text-[var(--text-muted)]">
          Submit your specifications for a fast trade quote, or send us your print-ready artwork via direct upload (up to 4 MB) or WeTransfer link.
        </p>

        <div className="flex gap-2 pt-1">
          <button
            type="button"
            onClick={() => setActiveTab('quote')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-xs cursor-pointer ${
              activeTab === 'quote'
                ? 'bg-[var(--accent)] text-white'
                : 'bg-[var(--bg-panel)] text-[var(--text-muted)] hover:text-white'
            }`}
          >
            <FileText className="h-3.5 w-3.5" />
            Request Quote
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('upload')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-xs cursor-pointer ${
              activeTab === 'upload'
                ? 'bg-[var(--accent)] text-white'
                : 'bg-[var(--bg-panel)] text-[var(--text-muted)] hover:text-white'
            }`}
          >
            <FileUp className="h-3.5 w-3.5" />
            Upload Artwork
          </button>
        </div>
      </div>

      <form
        onSubmit={activeTab === 'upload' ? handleUploadSubmit : handleQuoteSubmit}
        className="bg-[var(--bg-card-2)] border border-white/10 p-5 space-y-4"
      >
        {errorMsg && (
          <div className="p-3 bg-[var(--danger)]/20 border border-[var(--danger)] text-white text-xs font-semibold">
            {errorMsg}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-bold text-white mb-1">Full Name *</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full h-9 px-3 bg-[var(--bg-panel)] border border-white/15 text-white text-xs rounded-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-white mb-1">Telephone *</label>
            <input
              type="tel"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full h-9 px-3 bg-[var(--bg-panel)] border border-white/15 text-white text-xs rounded-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-white mb-1">Email Address *</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full h-9 px-3 bg-[var(--bg-panel)] border border-white/15 text-white text-xs rounded-xs"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-white mb-1">Product / Material *</label>
            <input
              type="text"
              required
              value={product}
              onChange={(e) => setProduct(e.target.value)}
              placeholder="e.g. Standard PVC Banner, Raptor Roller Banner"
              className="w-full h-9 px-3 bg-[var(--bg-panel)] border border-white/15 text-white text-xs rounded-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-white mb-1">Quantity *</label>
            <input
              type="text"
              required
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              className="w-full h-9 px-3 bg-[var(--bg-panel)] border border-white/15 text-white text-xs rounded-xs"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-white mb-1">Delivery / Collection</label>
            <select
              value={deliveryOption}
              onChange={(e) => setDeliveryOption(e.target.value)}
              className="w-full h-9 px-3 bg-[var(--bg-panel)] border border-white/15 text-white text-xs rounded-xs"
            >
              <option value="Overnight Courier Delivery">Overnight Courier Delivery</option>
              <option value="White-Label Trade Drop Ship">White-Label Trade Drop Ship</option>
              <option value="Trade Counter Collection">Trade Counter Collection</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-white mb-1">Turnaround</label>
            <select
              value={urgency}
              onChange={(e) => setUrgency(e.target.value)}
              className="w-full h-9 px-3 bg-[var(--bg-panel)] border border-white/15 text-white text-xs rounded-xs"
            >
              <option value="Standard Overnight">Standard Overnight</option>
              <option value="Express Turnaround">Express Turnaround</option>
            </select>
          </div>
        </div>

        {activeTab === 'upload' && (
          <div className="p-4 bg-[var(--bg-panel)] border border-[var(--accent)] space-y-3">
            <div>
              <label className="block text-xs font-bold text-white mb-1">
                WeTransfer Download Link (recommended for large print files)
              </label>
              <input
                type="text"
                value={weTransferUrl}
                onChange={(e) => setWeTransferUrl(e.target.value)}
                placeholder="https://we.tl/..."
                className="w-full h-9 px-3 bg-[var(--bg-card-2)] border border-white/15 text-white text-xs rounded-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-white mb-1">
                Or Upload Artwork Directly (max 4 MB: PDF, AI, EPS, JPG, PNG, TIFF, ZIP)
              </label>
              <input
                type="file"
                accept=".pdf,.jpg,.jpeg,.png,.ai,.eps,.tif,.tiff,.zip"
                onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                className="text-xs text-[var(--text-muted)]"
              />
            </div>
          </div>
        )}

        <div>
          <label className="block text-xs font-bold text-white mb-1">
            Dimensions, Finishing &amp; Order Notes
          </label>
          <textarea
            rows={4}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Include exact width × height, finishing (e.g. hem & eyelets), or delivery instructions..."
            className="w-full p-3 bg-[var(--bg-panel)] border border-white/15 text-white text-xs rounded-xs"
          />
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="px-6 py-2.5 bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-bold rounded-xs cursor-pointer disabled:opacity-50"
        >
          {isSubmitting
            ? 'Submitting...'
            : activeTab === 'upload'
            ? 'Submit Artwork & Order'
            : 'Request Trade Quote'}
        </button>
      </form>
    </div>
  );
}

export default function QuotePage() {
  return (
    <Suspense
      fallback={
        <div className="bg-[var(--bg-card-2)] border border-white/10 p-6 text-xs text-[var(--text-muted)]">
          Loading quote form...
        </div>
      }
    >
      <QuotePageInner />
    </Suspense>
  );
}
