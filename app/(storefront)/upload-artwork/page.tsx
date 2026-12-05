'use client';

import React, { useState } from 'react';
import { AlertCircle, CheckCircle2, Send, UploadCloud } from 'lucide-react';

export default function UploadArtworkPage() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [orderRef, setOrderRef] = useState('');
  const [transferUrl, setTransferUrl] = useState('');
  const [notes, setNotes] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; msg: string } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setResult(null);

    try {
      let finalTransferUrl = transferUrl.trim();

      if (selectedFile && !finalTransferUrl) {
        const presignRes = await fetch('/api/upload-order', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'presign',
            fileName: selectedFile.name,
            fileType: selectedFile.type || 'application/pdf',
            fileSize: selectedFile.size,
          }),
        });
        const presignData = await presignRes.json();
        if (!presignRes.ok || !presignData.uploadUrl) {
          throw new Error(presignData.error || 'Could not prepare S3 upload.');
        }
        const putRes = await fetch(presignData.uploadUrl, {
          method: 'PUT',
          headers: { 'Content-Type': selectedFile.type || 'application/pdf' },
          body: selectedFile,
        });
        if (!putRes.ok) {
          throw new Error('File upload to storage failed.');
        }
        finalTransferUrl = presignData.downloadUrl || presignData.key;
      }

      if (!finalTransferUrl) {
        throw new Error('Please choose a print-ready file or enter a WeTransfer/Cloud link.');
      }

      const res = await fetch('/api/upload-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName: name.trim(),
          customerEmail: email.trim(),
          customerPhone: phone.trim(),
          productName: orderRef.trim() || 'Artwork Upload',
          wetransferUrl: finalTransferUrl,
          notes: notes.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Artwork submission failed.');
      }
      setResult({
        ok: true,
        msg: 'Artwork received! Our pre-press team has been notified and will check your files shortly.',
      });
      setSelectedFile(null);
      setTransferUrl('');
      setNotes('');
    } catch (err: any) {
      setResult({ ok: false, msg: err?.message || 'Upload failed.' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="space-y-1">
        <div className="vb-eyebrow">PRE-PRESS FILE DELIVERY</div>
        <h1 className="text-[28px] font-bold text-white">Artwork Upload</h1>
        <p className="text-[13px] text-[#cccccc]">
          Upload your print-ready PDF directly to our secure S3 dropbox or send a WeTransfer / cloud download link.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="rounded-[4px] bg-[var(--c-secondary)] border border-[var(--line)] p-6 space-y-4"
      >
        {result && (
          <div
            className={`p-3 rounded-[4px] text-xs font-semibold flex items-center gap-2 ${
              result.ok
                ? 'bg-emerald-950/70 border border-emerald-500 text-emerald-200'
                : 'bg-rose-950/70 border border-rose-500 text-rose-200'
            }`}
          >
            {result.ok ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0" />
            )}
            <span>{result.msg}</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-[13px]">
          <div>
            <label className="block text-xs font-semibold text-[#d1d1d1] mb-1">Your Name *</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full h-10 px-3 rounded-[4px] bg-[var(--c-secondary-dark)] border border-white/15 text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#d1d1d1] mb-1">Email Address *</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full h-10 px-3 rounded-[4px] bg-[var(--c-secondary-dark)] border border-white/15 text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#d1d1d1] mb-1">Telephone</label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full h-10 px-3 rounded-[4px] bg-[var(--c-secondary-dark)] border border-white/15 text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#d1d1d1] mb-1">
              Quote / Order Reference
            </label>
            <input
              type="text"
              value={orderRef}
              onChange={(e) => setOrderRef(e.target.value)}
              placeholder="e.g. Raptor 850 or Quote #1024"
              className="w-full h-10 px-3 rounded-[4px] bg-[var(--c-secondary-dark)] border border-white/15 text-white"
            />
          </div>
        </div>

        <div className="p-4 rounded-[4px] border-2 border-dashed border-white/20 bg-[var(--c-secondary-dark)] text-center space-y-2">
          <UploadCloud className="h-8 w-8 text-[var(--c-primary)] mx-auto" />
          <div className="text-xs font-semibold text-white">
            {selectedFile ? `Selected: ${selectedFile.name}` : 'Select a print-ready PDF, AI, EPS, ZIP or TIFF file'}
          </div>
          <label className="inline-block px-4 py-2 rounded-[4px] bg-[var(--c-primary)] hover:bg-[var(--c-primary-dark)] text-[#13171b] text-xs font-bold cursor-pointer">
            Choose File
            <input
              type="file"
              accept=".pdf,.ai,.eps,.zip,.tif,.tiff,.jpg,.jpeg,.png"
              className="hidden"
              onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
            />
          </label>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#d1d1d1] mb-1">
            Or paste a WeTransfer / Dropbox / Google Drive link
          </label>
          <input
            type="url"
            value={transferUrl}
            onChange={(e) => setTransferUrl(e.target.value)}
            placeholder="https://we.tl/..."
            className="w-full h-10 px-3 rounded-[4px] bg-[var(--c-secondary-dark)] border border-white/15 text-white text-[13px]"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#d1d1d1] mb-1">
            Finishing &amp; Print Notes
          </label>
          <textarea
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Any bleed, eyelet, pole pocket or delivery notes..."
            className="w-full p-3 rounded-[4px] bg-[var(--c-secondary-dark)] border border-white/15 text-white text-[13px]"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full sm:w-auto px-6 py-3 rounded-[4px] bg-[var(--buy-btn)] hover:bg-[var(--c-primary)] text-white text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
        >
          <Send className="h-4 w-4" />
          <span>{submitting ? 'Uploading Artwork...' : 'Submit Artwork'}</span>
        </button>
      </form>
    </div>
  );
}
