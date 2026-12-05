import React from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';
import { getBlogPostsServer } from '@/lib/db.server';

export const revalidate = 60;

export const metadata: Metadata = {
  title: 'Blog',
};

export default async function BlogIndexPage() {
  const posts = await getBlogPostsServer(false).catch(() => []);

  return (
    <div className="space-y-8">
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
                    src={post.coverUrl}
                    alt={post.title}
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
