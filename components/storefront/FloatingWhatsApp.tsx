'use client';

import React from 'react';
import { useStorefront } from './StorefrontContext';
import { sanitizeWhatsappUrl } from '@/lib/siteSettings';
import { MessageCircle } from 'lucide-react';

export function FloatingWhatsApp() {
  const { settings } = useStorefront();
  const waUrl = sanitizeWhatsappUrl(settings.whatsapp);

  // Do not render when WhatsApp number is not yet configured
  if (!waUrl) return null;

  return (
    <a
      href={waUrl}
      target="_blank"
      rel="noopener noreferrer"
      data-loc="floating_whatsapp"
      aria-label="Chat on WhatsApp"
      className="fixed bottom-4 right-4 z-40 h-12 w-12 rounded-full bg-[#25D366] hover:bg-[#1fb857] text-white shadow-lg flex items-center justify-center transition-transform hover:scale-105"
    >
      <MessageCircle className="h-6 w-6" />
    </a>
  );
}
