import React from 'react';
import type { Metadata } from 'next';
import { getArtworkGuides } from '@/lib/db';
import { ArtworkGuidesClient } from '@/components/storefront/ArtworkGuidesClient';

export const revalidate = 60;

export const metadata: Metadata = {
  title: 'Artwork Guides',
  description: 'Artwork setup guides, bleed requirements, and prepress checklists for Sign Today.',
};

export default async function ArtworkGuidesPage() {
  const guides = await getArtworkGuides().catch(() => []);
  return <ArtworkGuidesClient initialGuides={guides} />;
}
