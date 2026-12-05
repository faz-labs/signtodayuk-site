import React from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getBlogPostBySlugServer } from '@/lib/db.server';

export const revalidate = 60;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const post = await getBlogPostBySlugServer(slug).catch(() => null);
  if (!post) return { title: 'Post Not Found' };
  return { title: post.title, description: post.excerpt };
}

export default async function BlogPostPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const post = await getBlogPostBySlugServer(slug).catch(() => null);
  if (!post) notFound();

  return (
    <article className="max-w-3xl mx-auto space-y-6">
      <div className="space-y-2">
        <Link href="/blog" className="text-xs font-semibold text-[var(--c-primary)] hover:underline">
          &larr; Back to Blog
        </Link>
        <h1 className="text-3xl font-bold text-white leading-tight">{post.title}</h1>
        {post.publishedAt && (
          <div className="text-xs text-[#9aa0a6]">
            Published{' '}
            {new Date(post.publishedAt).toLocaleDateString('en-GB', {
              day: 'numeric',
              month: 'long',
              year: 'numeric',
            })}
          </div>
        )}
      </div>

      {post.coverUrl && (
        <img
          src={post.coverUrl}
          alt={post.title}
          className="w-full max-h-[420px] object-cover rounded-[4px] border border-[var(--line)]"
        />
      )}

      <div
        className="vb-rich-text"
        dangerouslySetInnerHTML={{ __html: post.html }}
      />
    </article>
  );
}
