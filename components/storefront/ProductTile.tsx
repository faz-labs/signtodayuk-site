import React from 'react';
import Link from 'next/link';
import { Product } from '@/lib/types';
import { formatCardPriceLabel } from '@/lib/pricing';

interface ProductTileProps {
  product?: Product;
  titleOverride?: string;
  descriptionOverride?: string;
  imageOverride?: string;
  hrefOverride?: string;
  badgeNewOverride?: boolean;
  priceLabelOverride?: string;
}

export function ProductTile({
  product,
  titleOverride,
  descriptionOverride,
  imageOverride,
  hrefOverride,
  badgeNewOverride,
  priceLabelOverride,
}: ProductTileProps) {
  const href =
    hrefOverride ||
    `/product/${encodeURIComponent(product?.slug || product?.id || '')}`;

  const title = titleOverride || product?.title || 'Product';
  const imageUrl =
    imageOverride ||
    product?.card?.imageUrl ||
    product?.tileImageUrl ||
    product?.imageUrl ||
    '';
  const description =
    descriptionOverride ||
    product?.tileDescription ||
    product?.description ||
    product?.tagline ||
    product?.strapline ||
    '';
  const showNew = badgeNewOverride ?? Boolean(product?.isNew);
  const priceLabel =
    priceLabelOverride !== undefined
      ? priceLabelOverride
      : formatCardPriceLabel(product);

  return (
    <Link
      href={href}
      className="group relative flex flex-col bg-[var(--card-bg)] rounded-[4px] border border-[var(--line)] hover:border-[var(--c-primary)] transition-colors overflow-hidden"
    >
      {/* Square top image with optional top-right green NEW ribbon */}
      <div className="relative aspect-square w-full bg-[var(--bg-card-2)] overflow-hidden">
        {imageUrl ? (
          <img
            src={imageUrl}
            alt={title}
            className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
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

      {/* Card body: orange bold title, ~10px grey description, bottom-right orange bold price label */}
      <div className="p-3 flex-1 flex flex-col justify-between gap-2">
        <div className="space-y-1">
          <h3 className="text-[14px] font-bold text-[var(--c-primary)] group-hover:text-white transition-colors leading-snug">
            {title}
          </h3>
          {description && (
            <p className="text-[11px] text-[#cccccc] line-clamp-2 leading-[1.35]">
              {description}
            </p>
          )}
        </div>

        {priceLabel && (
          <div className="pt-1 text-right text-[12px] font-bold text-[var(--c-primary)]">
            {priceLabel}
          </div>
        )}
      </div>
    </Link>
  );
}
