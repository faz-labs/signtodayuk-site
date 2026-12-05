'use client';

import React, { useState } from 'react';
import { CheckCircle2, Send } from 'lucide-react';

export function ContactFormClient() {
  const [firstName, setFirstName] = useState('');
  const [surname, setSurname] = useState('');
  const [email, setEmail] = useState('');
  const [telephone, setTelephone] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; msg: string } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setResult(null);
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          firstName: firstName.trim(),
          surname: surname.trim(),
          name: `${firstName.trim()} ${surname.trim()}`.trim(),
          email: email.trim(),
          phone: telephone.trim(),
          telephone: telephone.trim(),
          message: message.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to send message.');
      }
      setResult({
        ok: true,
        msg: 'Thank you! Your message has been sent to our trade team.',
      });
      setFirstName('');
      setSurname('');
      setEmail('');
      setTelephone('');
      setMessage('');
    } catch (err: any) {
      setResult({ ok: false, msg: err?.message || 'Submission failed.' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-[4px] bg-[var(--c-secondary)] border border-[var(--line)] p-6 space-y-4"
    >
      <h2 className="text-lg font-bold text-white">Send us a message</h2>

      {result && (
        <div
          className={`p-3 rounded-[4px] text-xs font-semibold flex items-center gap-2 ${
            result.ok
              ? 'bg-emerald-950/70 border border-emerald-500 text-emerald-200'
              : 'bg-rose-950/70 border border-rose-500 text-rose-200'
          }`}
        >
          {result.ok && <CheckCircle2 className="h-4 w-4 shrink-0" />}
          <span>{result.msg}</span>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-[13px]">
        <div>
          <label className="block text-xs font-semibold text-[#d1d1d1] mb-1">First name *</label>
          <input
            type="text"
            required
            value={firstName}
            onChange={(e) => setFirstName(e.target.value)}
            className="w-full h-10 px-3 rounded-[4px] bg-[var(--c-secondary-dark)] border border-white/15 text-white"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-[#d1d1d1] mb-1">Surname *</label>
          <input
            type="text"
            required
            value={surname}
            onChange={(e) => setSurname(e.target.value)}
            className="w-full h-10 px-3 rounded-[4px] bg-[var(--c-secondary-dark)] border border-white/15 text-white"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-[#d1d1d1] mb-1">Email *</label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full h-10 px-3 rounded-[4px] bg-[var(--c-secondary-dark)] border border-white/15 text-white"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-[#d1d1d1] mb-1">Telephone *</label>
          <input
            type="tel"
            required
            value={telephone}
            onChange={(e) => setTelephone(e.target.value)}
            className="w-full h-10 px-3 rounded-[4px] bg-[var(--c-secondary-dark)] border border-white/15 text-white"
          />
        </div>
      </div>

      <div>
        <label className="block text-xs font-semibold text-[#d1d1d1] mb-1">Message *</label>
        <textarea
          rows={5}
          required
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          className="w-full p-3 rounded-[4px] bg-[var(--c-secondary-dark)] border border-white/15 text-white text-[13px]"
        />
      </div>

      <button
        type="submit"
        disabled={submitting}
        className="px-6 py-3 rounded-[4px] bg-[var(--c-primary)] hover:bg-[var(--c-primary-dark)] text-[#13171b] text-[13px] font-bold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
      >
        <Send className="h-4 w-4" />
        <span>{submitting ? 'Sending...' : 'Send Message'}</span>
      </button>
    </form>
  );
}
