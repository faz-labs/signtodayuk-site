'use client';

import React, { useState } from 'react';
import { Navigation } from 'lucide-react';

interface ContactMapClientProps {
  address?: string;
  geoLat?: string;
  geoLng?: string;
  mapEmbedUrl?: string;
}

export function ContactMapClient({
  address,
  geoLat,
  geoLng,
  mapEmbedUrl,
}: ContactMapClientProps) {
  const [originPostcode, setOriginPostcode] = useState('');

  const destinationQuery =
    geoLat && geoLng ? `${geoLat},${geoLng}` : address || '';

  const fallbackEmbed = destinationQuery
    ? `https://www.google.com/maps?q=${encodeURIComponent(destinationQuery)}&output=embed`
    : '';
  const embedSrc = (mapEmbedUrl && mapEmbedUrl.trim()) || fallbackEmbed;

  const handleDirections = (e: React.FormEvent) => {
    e.preventDefault();
    if (!destinationQuery) return;
    const url = originPostcode.trim()
      ? `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(
          originPostcode.trim()
        )}&destination=${encodeURIComponent(destinationQuery)}`
      : `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(
          destinationQuery
        )}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  if (!embedSrc && !destinationQuery) {
    return null;
  }

  return (
    <div className="bg-[var(--bg-panel)] border border-white/10 p-5 space-y-4">
      <h2 className="text-xl font-bold text-white vb-heading-rule">Where to Find Us</h2>

      {embedSrc && (
        <div className="w-full h-64 bg-[var(--bg-page)] border border-white/10 overflow-hidden">
          <iframe
            title="Sign Today Location Map"
            src={embedSrc}
            className="w-full h-full border-0"
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
          />
        </div>
      )}

      {destinationQuery && (
        <form onSubmit={handleDirections} className="space-y-2">
          <label className="block text-xs font-bold text-white">
            Driving Directions (Enter your postcode or town)
          </label>
          <div className="flex flex-wrap gap-2">
            <input
              type="text"
              value={originPostcode}
              onChange={(e) => setOriginPostcode(e.target.value)}
              placeholder="e.g. SW1A 1AA"
              className="flex-1 min-w-[180px] h-9 px-3 bg-[var(--bg-page)] border border-white/15 text-white text-xs rounded-xs"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-[13px] py-[10.4px] bg-[var(--bg-raised)] hover:bg-[var(--accent)] text-white text-xs font-semibold rounded-[4.5px] cursor-pointer transition-colors"
            >
              <Navigation className="h-3.5 w-3.5" />
              <span>Get Directions</span>
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
