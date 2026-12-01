import React from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getArtworkGuideBySlug } from '@/lib/db';

export const revalidate = 60;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const guide = await getArtworkGuideBySlug(slug).catch(() => null);
  if (!guide) return { title: 'Artwork Guide Not Found' };
  return {
    title: guide.title,
    description: guide.shortDescription,
  };
}

export default async function ArtworkGuideDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const guide = await getArtworkGuideBySlug(slug).catch(() => null);
  if (!guide) {
    notFound();
  }

  return (
    <article className="bg-[var(--bg-card-2)] border border-white/10 p-5 sm:p-6 space-y-4">
      <div className="space-y-1.5 border-b border-white/15 pb-3">
        {guide.category && (
          <span className="text-[11px] font-bold uppercase text-[var(--accent)]">
            {guide.category}
          </span>
        )}
        <h1 className="text-2xl sm:text-3xl font-black text-white">{guide.title}</h1>
        {guide.shortDescription && (
          <p className="text-sm text-[var(--text-muted)]">{guide.shortDescription}</p>
        )}
      </div>

      {guide.imageUrl && (
        <img
          src={guide.imageUrl}
          alt={guide.title}
          className="w-full max-h-72 object-cover border border-white/10"
        />
      )}

      <div
        className="vb-rich-text text-sm leading-relaxed"
        dangerouslySetInnerHTML={{ __html: guide.content }}
      />

      <div className="pt-4 border-t border-white/15 flex flex-wrap gap-3">
        <Link
          href="/artwork-guides"
          className="px-4 py-2 bg-[var(--bg-panel)] text-white text-xs font-bold rounded-xs"
        >
          &laquo; All Artwork Guides
        </Link>
        <Link
          href="/quote?tab=upload"
          className="px-4 py-2 bg-[var(--accent)] text-white text-xs font-bold rounded-xs"
        >
          Upload Print-Ready Artwork
        </Link>
      </div>
    </article>
  );
}
