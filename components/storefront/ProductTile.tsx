import React from 'react';
import Link from 'next/link';
import { Product } from '@/lib/types';

interface ProductTileProps {
  product: Product;
}

export function ProductTile({ product }: ProductTileProps) {
  const href =
    product.kind === 'material'
      ? `/materials/${encodeURIComponent(product.slug || product.id || '')}`
      : `/product/${encodeURIComponent(product.slug || product.id || '')}`;

  const displayPrice =
    typeof product.fromPrice === 'number' && product.fromPrice > 0
      ? product.fromPrice
      : typeof product.pricePerSqm === 'number' && product.pricePerSqm > 0
      ? product.pricePerSqm
      : product.discountedPrice && product.discountedPrice > 0
      ? product.discountedPrice
      : product.price || 0;

  const priceSuffix =
    product.fromPriceSuffix ||
    (product.pricingMode === 'per_sqm' || product.kind === 'material'
      ? 'per square metre'
      : '+ Delivery & VAT');

  return (
    <Link
      href={href}
      className="group relative flex flex-col bg-[var(--bg-panel)] border border-white/10 hover:border-[var(--accent)] transition-colors overflow-hidden"
    >
      {/* Square full-bleed image */}
      <div className="relative aspect-square w-full bg-[var(--bg-card-2)] overflow-hidden">
        {product.imageUrl ? (
          <img
            src={product.imageUrl}
            alt={product.title}
            className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
        ) : (
          <div className="h-full w-full flex items-center justify-center text-xs text-[var(--text-dim)] px-4 text-center">
            {product.title}
          </div>
        )}

        {/* Green NEW corner ribbon */}
        {product.isNew && (
          <div className="absolute top-3 -left-7 w-24 text-center -rotate-45 bg-[var(--success)] text-[#1a2200] text-[10px] font-extrabold uppercase py-0.5 shadow-sm">
            NEW
          </div>
        )}
      </div>

      {/* Tile text body */}
      <div className="p-3 flex-1 flex flex-col justify-between bg-[var(--bg-panel)]">
        <div>
          <h3 className="text-[14px] font-bold text-white group-hover:text-[var(--accent)] transition-colors leading-snug">
            {product.title}
          </h3>
          {(product.strapline || product.description) && (
            <p className="mt-1 text-[12px] text-[var(--text-muted)] line-clamp-2 leading-snug">
              {product.strapline || product.description}
            </p>
          )}
        </div>

        <div className="mt-3 pt-2 border-t border-white/10">
          {displayPrice > 0 ? (
            <div className="flex flex-col">
              <span className="text-[10px] uppercase tracking-wider text-[var(--text-subtle)]">
                From
              </span>
              <div className="flex items-baseline gap-1.5 flex-wrap">
                <span className="text-lg font-extrabold text-white leading-none">
                  £{displayPrice.toFixed(2)}
                </span>
                <span className="text-[11px] text-[var(--text-subtle)]">
                  {priceSuffix}
                </span>
              </div>
            </div>
          ) : (
            <span className="text-xs font-bold text-[var(--accent)]">
              Request Trade Quote &raquo;
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}
