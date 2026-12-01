import React from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';
import { getProducts } from '@/lib/db';
import { FileDown } from 'lucide-react';

export const revalidate = 60;

export const metadata: Metadata = {
  title: 'Product Artwork Templates',
  description: 'Download INDD, AI, EPS, and PDF artwork templates for banners, roller stands, and displays.',
};

export default async function ProductTemplatesPage() {
  const products = await getProducts().catch(() => []);
  const productsWithTemplates = products.filter(
    (p) => Array.isArray(p.artworkTemplates) && p.artworkTemplates.length > 0
  );

  return (
    <div className="space-y-4">
      <div className="bg-[var(--bg-card-2)] border border-white/10 p-5 space-y-2">
        <h1 className="text-2xl sm:text-3xl font-black text-white">Product Artwork Templates</h1>
        <p className="text-sm text-[var(--text-muted)]">
          Download press-ready artwork templates (INDD, AI, EPS, PDF) configured for Sign Today display hardware and signage.
        </p>
      </div>

      {productsWithTemplates.length === 0 ? (
        <div className="bg-[var(--bg-card-2)] border border-white/10 p-6 space-y-3 text-xs text-[var(--text-muted)]">
          <p>
            Templates are managed per product in the CMS Dashboard. Visit our{' '}
            <Link href="/artwork-guides" className="text-[var(--accent)] font-bold hover:underline">
              Artwork Setup Guides
            </Link>{' '}
            for bleed, safe zone, and resolution specifications, or contact our team if you need a custom template.
          </p>
        </div>
      ) : (
        productsWithTemplates.map((prod) => (
          <section
            key={prod.id || prod.slug}
            className="bg-[var(--bg-card-2)] border border-white/10 p-4 space-y-3"
          >
            <div className="flex items-center justify-between border-b border-white/15 pb-2">
              <h2 className="text-base font-bold text-white">{prod.title}</h2>
              <Link
                href={`/product/${encodeURIComponent(prod.slug)}`}
                className="text-xs font-bold text-[var(--accent)] hover:underline"
              >
                View Product &raquo;
              </Link>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[var(--bg-panel)] text-white">
                    <th className="py-2 px-3">Variant / Size</th>
                    <th className="py-2 px-3 text-center">INDD</th>
                    <th className="py-2 px-3 text-center">AI</th>
                    <th className="py-2 px-3 text-center">EPS</th>
                    <th className="py-2 px-3 text-center">PDF</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {prod.artworkTemplates!.map((row, idx) => (
                    <tr key={idx} className="bg-[var(--bg-card-3)] text-[var(--text-muted)]">
                      <td className="py-2 px-3 font-semibold text-white">{row.variantName}</td>
                      {(['indd', 'ai', 'eps', 'pdf'] as const).map((fmt) => (
                        <td key={fmt} className="py-2 px-3 text-center">
                          {row[fmt] ? (
                            <a
                              href={row[fmt]}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-2 py-1 bg-[var(--bg-panel)] hover:bg-[var(--accent)] text-white rounded-xs font-bold uppercase text-[10px]"
                            >
                              <FileDown className="h-3 w-3" />
                              {fmt}
                            </a>
                          ) : (
                            '—'
                          )}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ))
      )}
    </div>
  );
}
