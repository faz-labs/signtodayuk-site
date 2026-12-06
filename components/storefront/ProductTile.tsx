import React from 'react';
import Link from 'next/link';
import { Product } from '@/lib/types';
import { formatCardPriceLabel } from '@/lib/pricing';
import { toCdnUrl } from '@/lib/cdn';

interface ProductTileProps {
  product?: Product;
  titleOverride?: string;
  descriptionOverride?: string;
  imageOverride?: string;
  hrefOverride?: string;
  badgeNewOverride?: boolean;
  priceLabelOverride?: string;
  priority?: boolean;
}

export function ProductTile({
  product,
  titleOverride,
  descriptionOverride,
  imageOverride,
  hrefOverride,
  badgeNewOverride,
  priceLabelOverride,
  priority = false,
}: ProductTileProps) {
  const href =
    hrefOverride ||
    `/product/${encodeURIComponent(product?.slug || product?.id || '')}`;

  const title = (titleOverride || product?.title || 'Product').trim();
  const imageUrl = toCdnUrl(
    imageOverride ||
      product?.card?.imageUrl ||
      product?.tileImageUrl ||
      product?.imageUrl ||
      ''
  );

  const rawDescription = (
    descriptionOverride ||
    product?.tileDescription ||
    product?.description ||
    product?.tagline ||
    product?.strapline ||
    ''
  ).trim();

  // B9: Hide description when it simply duplicates the title
  const description =
    rawDescription && rawDescription.toLowerCase() !== title.toLowerCase()
      ? rawDescription
      : '';

  const showNew = badgeNewOverride ?? Boolean(product?.isNew);
  const priceLabel =
    priceLabelOverride !== undefined
      ? priceLabelOverride
      : formatCardPriceLabel(product);

  return (
    <Link
      href={href}
      className="vb-product-card group relative flex flex-col bg-[var(--card-bg)] rounded-[4px] border border-[var(--line)] hover:border-[var(--c-primary)] hover:shadow-lg overflow-hidden"
    >
      {/* Square top image with optional top-right green NEW ribbon + 1.04x hover scale (B8) */}
      <div className="relative aspect-square w-full bg-[var(--bg-card-2)] overflow-hidden">
        {imageUrl ? (
          <img
            src={imageUrl}
            alt={title}
            loading={priority ? 'eager' : 'lazy'}
            fetchPriority={priority ? 'high' : 'auto'}
            decoding="async"
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
          />
        ) : (
          <div className="h-full w-full flex items-center justify-center text-xs text-[#9aa0a6] px-4 text-center">
            {title}
          </div>
        )}

        {showNew && (
          <div className="absolute top-3 -right-7 w-24 text-center rotate-45 bg-[var(--success)] text-white text-[10px] font-bold uppercase py-0.5 shadow-sm tracking-wider">
            NEW
          </div>
        )}
      </div>

      {/* Card body: 2-line title clamp, 3-line description clamp, bottom-right mt-auto price (B9) */}
      <div className="p-3 flex-1 flex flex-col gap-2">
        <div className="space-y-1">
          <h3 className="text-[14px] font-bold text-[var(--c-primary)] group-hover:text-white transition-colors leading-snug line-clamp-2">
            {title}
          </h3>
          {description && (
            <p className="text-[11px] text-[#cccccc] line-clamp-3 leading-[1.35]">
              {description}
            </p>
          )}
        </div>

        {priceLabel && (
          <div className="mt-auto pt-1 text-right text-[12px] font-bold text-[var(--c-primary)]">
            {priceLabel}
          </div>
        )}
      </div>
    </Link>
  );
}
