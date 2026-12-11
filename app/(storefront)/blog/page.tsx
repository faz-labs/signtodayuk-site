import React from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';
import { getBlogPostsServer } from '@/lib/db.server';
import { toCdnUrl } from '@/lib/cdn';
import { getBreadcrumbSchema } from '@/lib/geo-aeo-schemas';

export const revalidate = 60;

export const metadata: Metadata = {
  title: 'Blog & Signage Guides | Sign Today London (E7 8JF)',
  description:
    'Large-format printing tips, banner finishing guides, and London trade signage news from Sign Today at 75 Green Street, London E7 8JF.',
  alternates: { canonical: '/blog' },
};

export default async function BlogIndexPage() {
  const posts = await getBlogPostsServer(false).catch(() => []);
  const breadcrumbJsonLd = getBreadcrumbSchema([
    { name: 'Home', path: '/' },
    { name: 'Blog', path: '/blog' },
  ]);

  return (
    <div className="space-y-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />
      <div className="space-y-1">
        <div className="vb-eyebrow">NEWS &amp; INSIGHTS</div>
        <h1 className="text-[28px] font-bold text-white">From Our Blog</h1>
      </div>

      {posts.length === 0 ? (
        <div className="rounded-[4px] bg-[var(--c-secondary)] border border-[var(--line)] p-8 text-center text-xs text-[#cccccc]">
          No published posts yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {posts.map((post) => (
            <Link
              key={post.id || post.slug}
              href={`/blog/${encodeURIComponent(post.slug || post.id || '')}`}
              className="group flex flex-col rounded-[4px] bg-[var(--card-bg)] border border-[var(--line)] hover:border-[var(--c-primary)] overflow-hidden transition-colors"
            >
              {post.coverUrl && (
                <div className="aspect-[16/9] w-full bg-[var(--bg-card-2)] overflow-hidden">
                  <img
                    src={toCdnUrl(post.coverUrl)}
                    alt={post.title}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                </div>
              )}
              <div className="p-4 flex-1 flex flex-col gap-2">
                <div className="text-[11px] text-[#9aa0a6]">
                  {post.publishedAt
                    ? new Date(post.publishedAt).toLocaleDateString('en-GB', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      })
                    : ''}
                </div>
                <h2 className="text-base font-bold text-[var(--c-primary)] group-hover:text-white transition-colors">
                  {post.title}
                </h2>
                {post.excerpt && (
                  <p className="text-xs text-[#cccccc] line-clamp-3 leading-relaxed">
                    {post.excerpt}
                  </p>
                )}
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
