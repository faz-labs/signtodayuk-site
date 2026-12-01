'use client';

import React, { useState } from 'react';
import { useStorefront } from './StorefrontContext';
import { isPlaceholderValue, sanitizePhoneForHref, sanitizeWhatsappUrl } from '@/lib/siteSettings';
import { trackFormSubmission } from '@/lib/analytics';
import { CheckCircle2, Send } from 'lucide-react';

export function ContactForm({ defaultSubject = 'General Enquiry' }: { defaultSubject?: string }) {
  const { settings } = useStorefront();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [subject, setSubject] = useState(defaultSubject);
  const [message, setMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const phoneDisplay = !isPlaceholderValue(settings.phone) ? settings.phone : '';
  const phoneHref = sanitizePhoneForHref(settings.phone);
  const waHref = sanitizeWhatsappUrl(settings.whatsapp);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');

    if (!name.trim()) {
      setErrorMessage('Please enter your full name.');
      return;
    }
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setErrorMessage('Please enter a valid email address.');
      return;
    }
    if (!phone.trim()) {
      setErrorMessage('Please enter a contact telephone number.');
      return;
    }
    if (!message.trim()) {
      setErrorMessage('Please provide project details or a message.');
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          phone: phone.trim(),
          subject: subject.trim(),
          message: message.trim(),
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || data.success === false || (!data.emailSent && !data.inquiryId)) {
        throw new Error(data.error || 'Failed to submit contact message.');
      }
      setIsSuccess(true);
      trackFormSubmission('Contact Form', { subject: subject.trim() });
    } catch (err: any) {
      setErrorMessage(err.message || 'Something went wrong. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isSuccess) {
    return (
      <div className="bg-[var(--bg-card-2)] border border-white/10 p-6 text-center space-y-4">
        <CheckCircle2 className="h-12 w-12 text-[var(--success)] mx-auto" />
        <h2 className="text-[19.5px] font-bold text-white">Message Sent Successfully</h2>
        <p className="text-xs text-[var(--text-muted)] max-w-md mx-auto">
          Thank you, <strong>{name}</strong>. Your enquiry has been received by our team and we will respond shortly.
        </p>
        <div className="flex flex-wrap justify-center gap-3 pt-2">
          {waHref && (
            <a
              href={waHref}
              target="_blank"
              rel="noopener noreferrer"
              data-loc="contact_page"
              className="px-4 py-2 bg-[#25D366] text-white text-xs font-bold rounded-xs"
            >
              Chat on WhatsApp
            </a>
          )}
          <button
            type="button"
            onClick={() => {
              setName('');
              setEmail('');
              setPhone('');
              setMessage('');
              setIsSuccess(false);
            }}
            className="px-4 py-2 bg-[var(--bg-panel)] text-white text-xs font-bold rounded-xs cursor-pointer"
          >
            Send Another Message
          </button>
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-[var(--bg-card-2)] border border-white/10 p-5 space-y-4"
    >
      <h2 className="text-[19.5px] font-bold text-white border-b border-white/15 pb-2">
        Send Us a Message
      </h2>

      {errorMessage && (
        <div className="p-3 bg-[var(--danger)]/20 border border-[var(--danger)] text-white text-xs font-semibold">
          {errorMessage}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
          <label className="block text-xs font-bold text-white mb-1">Subject</label>
          <input
            type="text"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            className="w-full h-9 px-3 bg-[var(--bg-panel)] border border-white/15 text-white text-xs rounded-xs"
          />
        </div>
      </div>

      <div>
        <label className="block text-xs font-bold text-white mb-1">Message / Requirements *</label>
        <textarea
          rows={4}
          required
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          className="w-full p-3 bg-[var(--bg-panel)] border border-white/15 text-white text-xs rounded-xs"
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        {phoneDisplay ? (
          <a
            href={`tel:${phoneHref}`}
            data-loc="contact_page"
            className="text-xs font-bold text-[var(--accent)] hover:underline"
          >
            Or call us: {phoneDisplay}
          </a>
        ) : (
          <span />
        )}
        <button
          type="submit"
          disabled={isSubmitting}
          className="inline-flex items-center gap-1.5 px-5 py-2.5 bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-bold rounded-xs cursor-pointer disabled:opacity-50"
        >
          <Send className="h-3.5 w-3.5" />
          <span>{isSubmitting ? 'Sending...' : 'Send Message'}</span>
        </button>
      </div>
    </form>
  );
}
