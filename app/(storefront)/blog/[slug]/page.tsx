import React from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getBlogPostBySlugServer, getSiteSettingsServer } from '@/lib/db.server';
import { toCdnUrl } from '@/lib/cdn';
import {
  getArticleSchema,
  getBreadcrumbSchema,
  stripHtmlForSchema,
  toAbsoluteUrl,
} from '@/lib/geo-aeo-schemas';

export const revalidate = 60;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const post = await getBlogPostBySlugServer(slug).catch(() => null);
  if (!post) return { title: 'Post Not Found' };
  const canonicalPath = `/blog/${encodeURIComponent(post.slug || slug)}`;
  const description = (post.excerpt || stripHtmlForSchema(post.html)).slice(0, 165);
  const coverAbs = post.coverUrl ? toAbsoluteUrl(toCdnUrl(post.coverUrl)) : '';

  return {
    title: post.title,
    description,
    alternates: { canonical: canonicalPath },
    openGraph: {
      title: post.title,
      description,
      url: toAbsoluteUrl(canonicalPath),
      type: 'article',
      locale: 'en_GB',
      ...(post.publishedAt ? { publishedTime: post.publishedAt } : {}),
      ...(coverAbs ? { images: [{ url: coverAbs, alt: post.title }] } : {}),
    },
    twitter: {
      card: 'summary_large_image',
      title: post.title,
      description,
      ...(coverAbs ? { images: [coverAbs] } : {}),
    },
  };
}

export default async function BlogPostPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [post, settings] = await Promise.all([
    getBlogPostBySlugServer(slug).catch(() => null),
    getSiteSettingsServer().catch(() => undefined),
  ]);
  if (!post) notFound();

  const canonicalPath = `/blog/${encodeURIComponent(post.slug || slug)}`;
  const postGraph = {
    '@context': 'https://schema.org',
    '@graph': [
      getArticleSchema(post, settings),
      getBreadcrumbSchema([
        { name: 'Home', path: '/' },
        { name: 'Blog', path: '/blog' },
        { name: post.title, path: canonicalPath },
      ]),
    ],
  };

  return (
    <article className="max-w-3xl mx-auto space-y-6">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(postGraph) }}
      />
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
          src={toCdnUrl(post.coverUrl)}
          alt={post.title}
          loading="eager"
          decoding="async"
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
