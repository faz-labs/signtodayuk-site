'use client';

import React, { useState } from 'react';
import { useCallMe } from './CallMeContext';
import { useStorefront } from './StorefrontContext';
import { Modal } from '@/components/ui/Modal';
import { isPlaceholderValue, sanitizePhoneForHref } from '@/lib/siteSettings';
import { buildWhatsAppOrderUrl } from '@/lib/whatsappOrder';
import { trackGenerateLead } from '@/lib/analytics';
import { WhatsAppIcon } from './WhatsAppIcon';
import { Phone, CheckCircle2, Mail, User, MessageSquare } from 'lucide-react';

export function CallMeModal() {
  const { isOpen, closeCallMe, productContext, selectedOptions } = useCallMe();
  const { settings } = useStorefront();

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [details, setDetails] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');

  const phoneDisplay = !isPlaceholderValue(settings.phone) ? settings.phone : '';
  const phoneHref = sanitizePhoneForHref(settings.phone);

  const postSubmitWhatsAppUrl = submitted
    ? buildWhatsAppOrderUrl({
        whatsapp: settings.whatsapp,
        businessName: settings.businessName,
        intro: 'quote',
        productTitle: productContext || 'Trade Callback Request',
        productUrl: typeof window !== 'undefined' ? window.location.href : undefined,
        specs: {
          ...(selectedOptions || {}),
          ...(name.trim() ? { Name: name.trim() } : {}),
          ...(phone.trim() ? { Phone: phone.trim() } : {}),
          ...(email.trim() ? { Email: email.trim() } : {}),
        },
        extraNote: details.trim() || 'I just requested a trade callback on the website.',
      })
    : '';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!phone.trim()) {
      setError('Please enter your contact phone number.');
      return;
    }
    if (!email.trim() || !email.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch('/api/inquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'call_me',
          name: name.trim() || 'Website Customer',
          phone: phone.trim(),
          email: email.trim(),
          productContext: productContext || 'Trade Callback Request',
          selectedOptions: selectedOptions || {},
          details: details.trim(),
        }),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.success) {
        throw new Error(data.error || 'Could not send callback request. Please try again.');
      }

      trackGenerateLead('callback', { product: productContext || 'general' });
      setSubmitted(true);
    } catch (err: any) {
      setError(err.message || 'Could not send request. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleClose = () => {
    setSubmitted(false);
    setError('');
    setName('');
    setPhone('');
    setEmail('');
    setDetails('');
    closeCallMe();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title="Request a Trade Call Back"
      description={
        productContext
          ? `Regarding: ${productContext}`
          : 'Enter your contact details and our trade desk will call you back.'
      }
      maxWidth="md"
    >
      {submitted ? (
        <div className="py-6 text-center space-y-3">
          <CheckCircle2 className="h-12 w-12 text-[#8ecc00] mx-auto" />
          <h3 className="text-base font-bold text-slate-900">Request Received</h3>
          <p className="text-xs text-slate-600">
            Thank you. Our team has received your callback request and will get in touch shortly.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-2 pt-1">
            <button
              type="button"
              onClick={handleClose}
              className="px-5 py-2 bg-[#ff8a14] hover:bg-[#e57606] text-white text-xs font-bold rounded cursor-pointer transition-colors"
            >
              Done
            </button>
            {postSubmitWhatsAppUrl && (
              <a
                href={postSubmitWhatsAppUrl}
                target="_blank"
                rel="noopener noreferrer"
                data-loc="callme_whatsapp"
                className="px-4 py-2 bg-[#25D366] hover:bg-[#1fb857] text-white text-xs font-bold rounded inline-flex items-center gap-1.5 transition-colors"
              >
                <WhatsAppIcon className="h-3.5 w-3.5 shrink-0" />
                <span>Also send these details on WhatsApp</span>
              </a>
            )}
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-3">
          {error && (
            <div className="p-2.5 bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold rounded">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Your Name</label>
            <div className="relative">
              <User className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your name or company"
                className="w-full h-9 pl-9 pr-3 border border-slate-300 rounded text-xs text-slate-900"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Phone Number <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <Phone className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="07... or 01..."
                className="w-full h-9 pl-9 pr-3 border border-slate-300 rounded text-xs text-slate-900"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Email Address <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <Mail className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.co.uk"
                className="w-full h-9 pl-9 pr-3 border border-slate-300 rounded text-xs text-slate-900"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Notes (optional)</label>
            <div className="relative">
              <MessageSquare className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <textarea
                rows={2}
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                placeholder="Dimensions, quantity, or deadline..."
                className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded text-xs text-slate-900"
              />
            </div>
          </div>

          <div className="flex items-center justify-between pt-2">
            {phoneDisplay ? (
              <a
                href={`tel:${phoneHref}`}
                data-loc="callme_modal"
                className="text-xs font-bold text-slate-600 hover:text-[#ff8a14]"
              >
                Or call {phoneDisplay}
              </a>
            ) : (
              <span />
            )}
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2 bg-[#ff8a14] hover:bg-[#e57606] text-white text-xs font-bold rounded cursor-pointer disabled:opacity-50"
            >
              {isSubmitting ? 'Sending...' : 'Request Call Back'}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}
