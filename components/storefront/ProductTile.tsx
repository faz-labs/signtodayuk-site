import React from 'react';
import Link from 'next/link';
import { Product } from '@/lib/types';

interface ProductTileProps {
  product?: Product;
  titleOverride?: string;
  descriptionOverride?: string;
  imageOverride?: string;
  hrefOverride?: string;
  badgeNewOverride?: boolean;
}

export function ProductTile({
  product,
  titleOverride,
  descriptionOverride,
  imageOverride,
  hrefOverride,
  badgeNewOverride,
}: ProductTileProps) {
  const href =
    hrefOverride ||
    (product?.kind === 'material'
      ? `/materials/${encodeURIComponent(product.slug || product.id || '')}`
      : `/product/${encodeURIComponent(product?.slug || product?.id || '')}`);

  const title = titleOverride || product?.title || 'Product';
  const imageUrl = imageOverride || product?.tileImageUrl || product?.imageUrl || '';
  const description =
    descriptionOverride || product?.tileDescription || product?.strapline || product?.tagline || product?.description || '';
  const showNew = badgeNewOverride ?? Boolean(product?.isNew);

  return (
    <Link
      href={href}
      className="group relative flex flex-col bg-[var(--bg-panel)] border border-white/10 hover:border-[var(--accent)] transition-colors overflow-hidden"
    >
      {/* Square-ish top image with top-right green NEW corner ribbon */}
      <div className="relative aspect-square w-full bg-[var(--bg-card-2)] overflow-hidden">
        {imageUrl ? (
          <img
            src={imageUrl}
            alt={title}
            className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
        ) : (
          <div className="h-full w-full flex items-center justify-center text-xs text-[var(--text-muted)] px-4 text-center">
            {title}
          </div>
        )}

        {showNew && (
          <div className="absolute top-3 -right-7 w-24 text-center rotate-45 bg-[var(--success)] text-white text-[10px] font-bold uppercase py-0.5 shadow-sm tracking-wider">
            NEW
          </div>
        )}
      </div>

      {/* Tile text body — No price shown when logged out */}
      <div className="p-4 flex-1 flex flex-col justify-start bg-[var(--bg-panel)]">
        <h3 className="text-lg font-bold text-white group-hover:text-[var(--accent)] transition-colors leading-snug">
          {title}
        </h3>
        {description && (
          <p className="mt-1.5 text-xs text-[var(--text-soft)] line-clamp-2 leading-relaxed">
            {description}
          </p>
        )}
      </div>
    </Link>
  );
}
