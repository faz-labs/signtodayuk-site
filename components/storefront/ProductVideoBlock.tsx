'use client';

import React, { useEffect, useRef } from 'react';
import { ProductVideoItem } from '@/lib/types';
import { toCdnUrl } from '@/lib/cdn';
import { Download } from 'lucide-react';

interface ProductVideoBlockProps {
  title?: string;
  html?: string;
  videos: ProductVideoItem[];
  layout?: 'single' | 'grid';
}

function getEmbedUrl(rawUrl: string): string | null {
  const url = (rawUrl || '').trim();
  if (!url) return null;
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace(/^www\./, '').toLowerCase();
    if (host === 'youtu.be') {
      const id = parsed.pathname.replace(/^\//, '').split('/')[0];
      return id ? `https://www.youtube.com/embed/${encodeURIComponent(id)}` : null;
    }
    if (host === 'youtube.com' || host === 'm.youtube.com') {
      if (parsed.pathname.startsWith('/embed/')) return url;
      if (parsed.pathname.startsWith('/shorts/')) {
        const id = parsed.pathname.split('/')[2];
        return id ? `https://www.youtube.com/embed/${encodeURIComponent(id)}` : null;
      }
      const v = parsed.searchParams.get('v');
      return v ? `https://www.youtube.com/embed/${encodeURIComponent(v)}` : null;
    }
    if (host === 'vimeo.com') {
      const id = parsed.pathname.replace(/^\//, '').split('/')[0];
      return id && /^\d+$/.test(id)
        ? `https://player.vimeo.com/video/${encodeURIComponent(id)}`
        : null;
    }
    if (host === 'player.vimeo.com' && parsed.pathname.startsWith('/video/')) {
      return url;
    }
  } catch {
    return null;
  }
  return null;
}

function InViewVideoPlayer({ video }: { video: ProductVideoItem }) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const resolvedVideoUrl = toCdnUrl(video.url);
  const resolvedPosterUrl = toCdnUrl(video.posterUrl);
  const embedUrl = getEmbedUrl(resolvedVideoUrl);

  useEffect(() => {
    if (!video.autoplayMuted || embedUrl) return;
    const el = videoRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            el.play().catch(() => {});
          } else {
            el.pause();
          }
        }
      },
      { threshold: 0.35 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [video.autoplayMuted, embedUrl]);

  return (
    <div className="space-y-2">
      {embedUrl ? (
        <div className="relative aspect-video w-full overflow-hidden rounded-[4px] bg-[#13171b] border border-white/10">
          <iframe
            src={embedUrl}
            title={video.caption || 'Product video'}
            loading="lazy"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            className="absolute inset-0 h-full w-full border-0"
          />
        </div>
      ) : (
        <video
          ref={videoRef}
          src={resolvedVideoUrl}
          poster={resolvedPosterUrl || undefined}
          controls={!video.autoplayMuted}
          muted={Boolean(video.autoplayMuted)}
          loop={Boolean(video.loop ?? video.autoplayMuted)}
          playsInline
          preload={video.autoplayMuted ? 'metadata' : 'none'}
          className="w-full rounded-[4px] bg-[#13171b] border border-white/10 block"
        />
      )}

      {(video.caption || (video.showDownload && !embedUrl)) && (
        <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
          {video.caption && (
            <p className="text-[12px] text-[#cccccc] leading-snug">{video.caption}</p>
          )}
          {video.showDownload && !embedUrl && resolvedVideoUrl && (
            <a
              href={resolvedVideoUrl}
              download
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[4px] bg-[var(--c-primary)] hover:bg-[var(--c-primary-dark)] text-[#13171b] text-[12px] font-bold transition-colors shrink-0"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Download video</span>
            </a>
          )}
        </div>
      )}
    </div>
  );
}

export function ProductVideoBlock({
  title,
  html,
  videos,
  layout = 'single',
}: ProductVideoBlockProps) {
  const validVideos = (videos || []).filter((v) => v && v.url?.trim());
  if (validVideos.length === 0 && !html) return null;

  const isGrid = layout === 'grid' && validVideos.length > 1;
  const gridColsClass =
    validVideos.length === 2
      ? 'grid-cols-1 sm:grid-cols-2'
      : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3';

  return (
    <section className="space-y-3">
      {title && <h2 className="vb-heading-rule">{title}</h2>}
      {html && (
        <div className="vb-rich-text" dangerouslySetInnerHTML={{ __html: html }} />
      )}
      {validVideos.length > 0 && (
        <div className={isGrid ? `grid ${gridColsClass} gap-4` : 'space-y-4'}>
          {validVideos.map((v, idx) => (
            <InViewVideoPlayer key={`${v.url}-${idx}`} video={v} />
          ))}
        </div>
      )}
    </section>
  );
}
