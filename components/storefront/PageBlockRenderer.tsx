'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { FaqItem, NavLinkTarget, PageBlock, Product } from '@/lib/types';
import { ProductTile } from './ProductTile';
import { Check, ChevronDown, FileDown, X } from 'lucide-react';

interface PageBlockRendererProps {
  blocks: PageBlock[];
  allProducts?: Product[];
  allFaqs?: FaqItem[];
}

function resolveTarget(target?: NavLinkTarget, fallbackHref?: string): string {
  if (fallbackHref) return fallbackHref;
  if (!target) return '#';
  if (target.url) return target.url;
  const id = (target.id || '').trim();
  switch (target.type) {
    case 'product':
    case 'material':
      return id ? `/product/${encodeURIComponent(id)}` : '/all-products';
    case 'category':
      return id ? `/category/${encodeURIComponent(id)}` : '/all-products';
    case 'page':
      return id ? `/pages/${id.replace(/^\/+/, '').replace(/^pages\//, '')}` : '/';
    default:
      return id || '#';
  }
}

/** 3D Perspective Tilt Card (Part A6) */
function TiltFeatureCard({
  item,
}: {
  item: {
    imageUrl?: string;
    eyebrow?: string;
    title: string;
    html?: string;
    href?: string;
    target?: NavLinkTarget;
  };
}) {
  const [transform, setTransform] = useState('perspective(800px) rotateX(0deg) rotateY(0deg)');
  const href = resolveTarget(item.target, item.href);

  const handleMove = (e: React.MouseEvent<HTMLAnchorElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    setTransform(
      `perspective(800px) rotateX(${(-y * 8).toFixed(2)}deg) rotateY(${(x * 8).toFixed(2)}deg) translateY(-2px)`
    );
  };

  return (
    <Link
      href={href}
      onMouseMove={handleMove}
      onMouseLeave={() => setTransform('perspective(800px) rotateX(0deg) rotateY(0deg)')}
      style={{ transform, transition: 'transform 160ms ease-out' }}
      className="group flex flex-col rounded-[4px] bg-[var(--card-bg)] border border-[var(--line)] hover:border-[var(--c-primary)] overflow-hidden shadow-lg"
    >
      {item.imageUrl && (
        <div className="aspect-[16/10] w-full bg-[var(--bg-card-2)] overflow-hidden">
          <img
            src={item.imageUrl}
            alt={item.title}
            className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
        </div>
      )}
      <div className="p-4 flex-1 flex flex-col gap-1.5">
        {item.eyebrow && <div className="vb-eyebrow">{item.eyebrow}</div>}
        <h3 className="text-[16px] font-bold text-white group-hover:text-[var(--c-primary)] transition-colors">
          {item.title}
        </h3>
        {item.html && (
          <div
            className="vb-rich-text text-xs text-[#cccccc]"
            dangerouslySetInnerHTML={{ __html: item.html }}
          />
        )}
      </div>
    </Link>
  );
}

export function PageBlockRenderer({
  blocks,
  allProducts = [],
  allFaqs = [],
}: PageBlockRendererProps) {
  const [lightboxImage, setLightboxImage] = useState<{ url: string; alt: string } | null>(null);
  const [openFaqKeys, setOpenFaqKeys] = useState<Record<string, boolean>>({});

  const visibleBlocks = (blocks || []).filter((b) => b && !b.hidden);

  const toggleFaq = (key: string) =>
    setOpenFaqKeys((prev) => ({ ...prev, [key]: !prev[key] }));

  return (
    <div className="space-y-10">
      {visibleBlocks.map((block, idx) => {
        const bKey = block.id || `${block.type}-${idx}`;

        switch (block.type) {
          case 'hero': {
            const overlap = (block.overlapCards || []).slice(0, 4);
            return (
              <section key={bKey} className="space-y-0">
                <div
                  className="relative min-h-[360px] sm:min-h-[430px] rounded-[4px] overflow-hidden flex items-center bg-[var(--c-secondary)] border border-[var(--line)]"
                  style={
                    block.imageUrl
                      ? {
                          backgroundImage: `linear-gradient(90deg, rgba(19,23,27,0.92) 0%, rgba(19,23,27,0.68) 55%, rgba(19,23,27,0.35) 100%), url(${block.imageUrl})`,
                          backgroundSize: 'cover',
                          backgroundPosition: 'center',
                        }
                      : undefined
                  }
                >
                  <div className="relative z-10 p-7 sm:p-12 max-w-2xl space-y-3.5">
                    {block.eyebrow && <div className="vb-eyebrow">{block.eyebrow}</div>}
                    {block.heading && (
                      <h1 className="text-3xl sm:text-5xl font-bold text-white leading-tight">
                        {block.heading}
                      </h1>
                    )}
                    {block.text && (
                      <p className="text-sm sm:text-[15px] text-[#e6e6e6] leading-relaxed">
                        {block.text}
                      </p>
                    )}
                    {block.buttons && block.buttons.length > 0 && (
                      <div className="flex flex-wrap gap-3 pt-2">
                        {block.buttons.map((btn, bIdx) => (
                          <Link
                            key={bIdx}
                            href={btn.href || '#'}
                            className={`px-5 py-2.5 rounded-[4px] text-[13px] font-bold transition-colors ${
                              btn.variant === 'secondary'
                                ? 'bg-white/10 hover:bg-white/20 text-white border border-white/25'
                                : 'bg-[var(--c-primary)] hover:bg-[var(--c-primary-dark)] text-[#13171b]'
                            }`}
                          >
                            {btn.label}
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {overlap.length > 0 && (
                  <div className="relative z-20 -mt-12 px-4 sm:px-6 grid grid-cols-2 lg:grid-cols-4 gap-4">
                    {overlap.map((card, cIdx) => (
                      <Link
                        key={cIdx}
                        href={card.href || '#'}
                        className="group rounded-[4px] overflow-hidden bg-[var(--c-secondary)] border border-white/15 hover:border-[var(--c-primary)] shadow-xl transition-all"
                      >
                        <div className="aspect-[16/10] w-full bg-[var(--c-secondary-dark)] overflow-hidden">
                          {card.imageUrl && (
                            <img
                              src={card.imageUrl}
                              alt={card.title}
                              className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
                            />
                          )}
                        </div>
                        <div className="p-3 text-center text-[13px] font-bold text-white group-hover:text-[var(--c-primary)] transition-colors">
                          {card.title}
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
              </section>
            );
          }

          case 'heading':
            return (
              <div
                key={bKey}
                className={`space-y-1 ${block.align === 'center' ? 'text-center' : ''}`}
              >
                {block.eyebrow && <div className="vb-eyebrow">{block.eyebrow}</div>}
                <h2 className="vb-section-h2">{block.heading}</h2>
              </div>
            );

          case 'richText':
            return (
              <div
                key={bKey}
                className="vb-rich-text"
                dangerouslySetInnerHTML={{ __html: block.html }}
              />
            );

          case 'cards': {
            const cols = block.columns || 4;
            const gridCols =
              cols === 2
                ? 'grid-cols-1 sm:grid-cols-2'
                : cols === 3
                ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
                : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4';
            return (
              <section key={bKey} className={`grid ${gridCols} gap-5`}>
                {(block.items || []).map((item, iIdx) =>
                  block.tilt !== false ? (
                    <TiltFeatureCard key={iIdx} item={item} />
                  ) : (
                    <Link
                      key={iIdx}
                      href={resolveTarget(item.target, item.href)}
                      className="group flex flex-col rounded-[4px] bg-[var(--card-bg)] border border-[var(--line)] hover:border-[var(--c-primary)] overflow-hidden"
                    >
                      {item.imageUrl && (
                        <div className="aspect-[16/10] w-full bg-[var(--bg-card-2)] overflow-hidden">
                          <img
                            src={item.imageUrl}
                            alt={item.title}
                            className="h-full w-full object-cover"
                          />
                        </div>
                      )}
                      <div className="p-4 space-y-1.5">
                        {item.eyebrow && <div className="vb-eyebrow">{item.eyebrow}</div>}
                        <h3 className="text-[16px] font-bold text-[var(--c-primary)]">
                          {item.title}
                        </h3>
                        {item.html && (
                          <div
                            className="vb-rich-text text-xs"
                            dangerouslySetInnerHTML={{ __html: item.html }}
                          />
                        )}
                      </div>
                    </Link>
                  )
                )}
              </section>
            );
          }

          case 'table':
            return (
              <section key={bKey} className="space-y-3">
                {block.title && <h2 className="vb-heading-rule">{block.title}</h2>}
                <div className="overflow-x-auto rounded-[4px] border border-[var(--line)]">
                  <table className="w-full text-left border-collapse text-[13px]">
                    <thead>
                      <tr className="bg-[var(--c-secondary-dark)] text-white border-b border-[var(--line)]">
                        {(block.headers || []).map((h, i) => (
                          <th key={i} className="p-3 font-bold">
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--line)] bg-[var(--c-secondary)]">
                      {(block.rows || []).map((row, rIdx) => (
                        <tr key={rIdx}>
                          {row.map((cell, cIdx) => (
                            <td
                              key={cIdx}
                              className={`p-3 ${
                                cIdx === 0 && block.highlightFirstCol !== false
                                  ? 'font-bold text-white bg-black/20'
                                  : 'text-[#eeeeee]'
                              }`}
                            >
                              {cell}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            );

          case 'imageText':
          case 'imageTextRow': {
            const isRight = block.type === 'imageText' && block.imageSide === 'right';
            return (
              <section
                key={bKey}
                className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center rounded-[4px] bg-[var(--card-bg)] border border-[var(--line)] p-6"
              >
                <div className={`lg:col-span-5 ${isRight ? 'lg:order-2' : ''}`}>
                  {block.imageUrl && (
                    <button
                      type="button"
                      onClick={() =>
                        setLightboxImage({ url: block.imageUrl, alt: block.heading })
                      }
                      className="w-full block rounded-[4px] overflow-hidden border border-white/10 hover:border-[var(--c-primary)] cursor-zoom-in transition-colors"
                      title="Click to enlarge"
                    >
                      <img
                        src={block.imageUrl}
                        alt={block.heading}
                        className="w-full max-h-80 object-contain bg-[var(--c-secondary-dark)]"
                      />
                    </button>
                  )}
                </div>
                <div className={`lg:col-span-7 space-y-3 ${isRight ? 'lg:order-1' : ''}`}>
                  {block.heading && <h3 className="text-xl font-bold text-white">{block.heading}</h3>}
                  {block.html && (
                    <div
                      className="vb-rich-text"
                      dangerouslySetInnerHTML={{ __html: block.html }}
                    />
                  )}
                  {block.type === 'imageText' && block.iconList && block.iconList.length > 0 && (
                    <ul className="space-y-2 text-[13px] text-[#eeeeee]">
                      {block.iconList.map((li, i) => (
                        <li key={i} className="flex items-start gap-2.5">
                          <span className="h-5 w-5 rounded-full bg-[var(--c-primary)]/20 text-[var(--c-primary)] flex items-center justify-center shrink-0 mt-0.5">
                            <Check className="h-3.5 w-3.5" />
                          </span>
                          <span>{li.text}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                  {block.buttons && block.buttons.length > 0 && (
                    <div className="flex flex-wrap gap-2.5 pt-2">
                      {block.buttons.map((btn, i) => (
                        <Link
                          key={i}
                          href={btn.href}
                          className="px-4 py-2 rounded-[4px] bg-[var(--c-primary)] hover:bg-[var(--c-primary-dark)] text-[#13171b] text-xs font-bold"
                        >
                          {btn.label}
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              </section>
            );
          }

          case 'faq': {
            const faqItems =
              block.items && block.items.length > 0
                ? block.items
                : allFaqs
                    .filter(
                      (f) =>
                        !block.category ||
                        f.category.toLowerCase() === block.category.toLowerCase()
                    )
                    .map((f) => ({ question: f.question, answerHtml: f.answerHtml }));

            if (faqItems.length === 0) return null;
            return (
              <section key={bKey} className="space-y-3">
                {block.title && <h2 className="vb-heading-rule">{block.title}</h2>}
                <div className="divide-y divide-[var(--line)] rounded-[4px] border border-[var(--line)] bg-[var(--c-secondary)]">
                  {faqItems.map((item, fIdx) => {
                    const key = `${bKey}-${fIdx}`;
                    const open = Boolean(openFaqKeys[key]);
                    return (
                      <div key={key}>
                        <button
                          type="button"
                          onClick={() => toggleFaq(key)}
                          className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left text-[14px] font-bold text-white hover:text-[var(--c-primary)] cursor-pointer transition-colors"
                        >
                          <span>{item.question}</span>
                          <ChevronDown
                            className={`h-4 w-4 shrink-0 transition-transform ${
                              open ? 'rotate-180 text-[var(--c-primary)]' : ''
                            }`}
                          />
                        </button>
                        {open && (
                          <div
                            className="px-4 pb-4 vb-rich-text"
                            dangerouslySetInnerHTML={{ __html: item.answerHtml }}
                          />
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          }

          case 'downloadList': {
            const groups =
              block.groups && block.groups.length > 0
                ? block.groups
                : block.files && block.files.length > 0
                ? [
                    {
                      title: block.title || 'Downloads',
                      files: block.files.map((f) => ({
                        label: f.label,
                        url: f.url,
                        type: f.format,
                      })),
                    },
                  ]
                : [];
            return (
              <section key={bKey} className="space-y-5">
                {groups.map((grp, gIdx) => (
                  <div key={gIdx} className="space-y-2.5">
                    <h2 className="vb-heading-rule">{grp.title}</h2>
                    <div className="divide-y divide-[var(--line)] rounded-[4px] border border-[var(--line)] bg-[var(--c-secondary)]">
                      {grp.files.map((f, fIdx) => (
                        <div
                          key={fIdx}
                          className="px-4 py-2.5 flex items-center justify-between gap-3 text-[13px]"
                        >
                          <span className="font-semibold text-white">{f.label}</span>
                          <a
                            href={f.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-[4px] bg-[var(--c-primary)] hover:bg-[var(--c-primary-dark)] text-[#13171b] text-xs font-bold uppercase shrink-0"
                          >
                            <FileDown className="h-3.5 w-3.5" />
                            <span>{f.type || 'Download'}</span>
                          </a>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </section>
            );
          }

          case 'cta':
            return (
              <section
                key={bKey}
                className={`${
                  block.style === 'solid'
                    ? 'rounded-[4px] bg-[var(--c-primary)] text-[#13171b]'
                    : 'vb-torn-band'
                } py-10 px-6 text-center my-6`}
              >
                <div className="max-w-3xl mx-auto space-y-3">
                  {block.eyebrow && (
                    <div className="text-[11px] font-bold uppercase tracking-[3px] text-[#13171b]/80">
                      {block.eyebrow}
                    </div>
                  )}
                  <h2 className="text-2xl sm:text-3xl font-bold text-[#13171b]">
                    {block.heading}
                  </h2>
                  {block.buttonLabel && block.buttonHref && (
                    <div className="pt-2">
                      <Link
                        href={block.buttonHref}
                        className="inline-block px-6 py-3 rounded-[4px] bg-[#13171b] hover:bg-[#242b33] text-white text-[13px] font-bold transition-colors shadow-md"
                      >
                        {block.buttonLabel}
                      </Link>
                    </div>
                  )}
                </div>
              </section>
            );

          case 'productGrid': {
            let items: Product[] = [];
            if (block.rule === 'new') {
              items = allProducts.filter((p) => p.isNew);
            } else if (block.rule === 'featured') {
              items = allProducts.filter((p) => p.isFeatured);
            } else if (block.rule === 'category' && block.categoryName) {
              items = allProducts.filter(
                (p) => p.category.toLowerCase() === block.categoryName!.toLowerCase()
              );
            } else if (block.productIds && block.productIds.length > 0) {
              const set = new Set(block.productIds);
              items = allProducts.filter((p) => (p.id && set.has(p.id)) || set.has(p.slug));
            } else {
              items = allProducts;
            }
            const limited = items.slice(0, block.maxItems || 12);
            if (limited.length === 0) return null;
            return (
              <section key={bKey} className="space-y-4">
                {(block.eyebrow || block.heading) && (
                  <div className="space-y-1">
                    {block.eyebrow && <div className="vb-eyebrow">{block.eyebrow}</div>}
                    {block.heading && <h2 className="vb-section-h2">{block.heading}</h2>}
                  </div>
                )}
                <div className="grid grid-cols-2 min-[600px]:grid-cols-3 min-[900px]:grid-cols-4 min-[1200px]:grid-cols-6 gap-4">
                  {limited.map((prod) => (
                    <ProductTile key={prod.id || prod.slug} product={prod} />
                  ))}
                </div>
              </section>
            );
          }

          case 'checklist':
            return (
              <section key={bKey} className="space-y-2.5">
                {block.title && <h3 className="text-base font-bold text-white">{block.title}</h3>}
                <ul className="space-y-1.5 text-[13px] text-[#eeeeee]">
                  {(block.items || []).map((it, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span
                        className={`font-bold ${
                          block.tone === 'cross' ? 'text-rose-400' : 'text-[var(--success)]'
                        }`}
                      >
                        {block.tone === 'cross' ? '✕' : '✓'}
                      </span>
                      <span>{it}</span>
                    </li>
                  ))}
                </ul>
              </section>
            );

          case 'twoColumn':
            return (
              <div key={bKey} className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <PageBlockRenderer
                  blocks={block.leftBlocks || []}
                  allProducts={allProducts}
                  allFaqs={allFaqs}
                />
                <PageBlockRenderer
                  blocks={block.rightBlocks || []}
                  allProducts={allProducts}
                  allFaqs={allFaqs}
                />
              </div>
            );

          default:
            return null;
        }
      })}

      {/* Image Modal Lightbox (for imageText blocks per Part A6) */}
      {lightboxImage && (
        <div
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
          onClick={() => setLightboxImage(null)}
        >
          <div
            className="relative max-w-4xl w-full bg-[var(--c-secondary)] rounded-[4px] p-3 border border-white/15"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setLightboxImage(null)}
              className="absolute top-3 right-3 p-1.5 rounded-full bg-black/60 text-white hover:bg-[var(--c-primary)] hover:text-[#13171b] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
            <img
              src={lightboxImage.url}
              alt={lightboxImage.alt}
              className="w-full max-h-[82vh] object-contain"
            />
          </div>
        </div>
      )}
    </div>
  );
}
