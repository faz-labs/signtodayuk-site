import React from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';
import { getArtworkGuides, getProducts } from '@/lib/db';
import { getPageBySlugServer } from '@/lib/db.server';
import { CmsPageBlocks } from '@/components/storefront/CmsPageBlocks';
import { FileDown } from 'lucide-react';

export const revalidate = 300;

export const metadata: Metadata = {
  title: 'How to Set Up Your Artwork',
};

export default async function ArtworkSetupGuidePage() {
  const [cmsPage, guides, products] = await Promise.all([
    getPageBySlugServer('artwork-setup-guide').catch(() => null),
    getArtworkGuides().catch(() => []),
    getProducts().catch(() => []),
  ]);

  const productsWithTemplates = (products || []).filter(
    (p) => Array.isArray(p.artworkTemplates) && p.artworkTemplates.length > 0
  );

  return (
    <div className="space-y-8">
      {cmsPage && (cmsPage.blocks?.length || 0) > 0 ? (
        <CmsPageBlocks page={cmsPage} />
      ) : (
        <div className="space-y-4">
          <h1 className="text-2xl font-bold text-white vb-heading-rule">
            How to Set Up Your Artwork
          </h1>
          {guides.length === 0 ? (
            <div className="bg-[var(--bg-panel)] border border-white/10 p-6 text-xs text-[var(--text-soft)]">
              Create a page with slug <code className="text-white font-mono">artwork-setup-guide</code> in CMS &rarr; Pages or add setup articles in CMS &rarr; Artwork Guides.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {guides.map((g) => (
                <Link
                  key={g.id}
                  href={`/artwork-guides/${encodeURIComponent(g.slug)}`}
                  className="bg-[var(--bg-panel)] border border-white/10 hover:border-[var(--accent)] p-4 space-y-2 transition-colors"
                >
                  <h2 className="text-base font-bold text-white">{g.title}</h2>
                  {g.shortDescription && (
                    <p className="text-xs text-[var(--text-soft)] line-clamp-2">
                      {g.shortDescription}
                    </p>
                  )}
                </Link>
              ))}
            </div>
          )}
        </div>
      )}

      {productsWithTemplates.length > 0 && (
        <section className="space-y-4" id="templates">
          <h2 className="text-xl font-bold text-white vb-heading-rule">
            Templates for Our Products
          </h2>
          <div className="space-y-4">
            {productsWithTemplates.map((prod) => (
              <div
                key={prod.id || prod.slug}
                className="bg-[var(--bg-panel)] border border-white/10 p-4 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <Link
                    href={`/product/${encodeURIComponent(prod.slug)}`}
                    className="text-sm font-bold text-white hover:text-[var(--accent)]"
                  >
                    {prod.title}
                  </Link>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-[var(--bg-th)] text-white">
                        <th className="py-1.5 px-3">Variant / Size</th>
                        <th className="py-1.5 px-3 text-center">INDD</th>
                        <th className="py-1.5 px-3 text-center">AI</th>
                        <th className="py-1.5 px-3 text-center">EPS</th>
                        <th className="py-1.5 px-3 text-center">PDF</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/10">
                      {prod.artworkTemplates!.map((tpl, idx) => (
                        <tr key={idx} className="bg-[var(--bg-page)]">
                          <td className="py-1.5 px-3 text-white">{tpl.label || tpl.variantName}</td>
                          {(['indd', 'ai', 'eps', 'pdf'] as const).map((fmt) => (
                            <td key={fmt} className="py-1.5 px-2 text-center">
                              {tpl[fmt] ? (
                                <a
                                  href={tpl[fmt]}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 px-2 py-0.5 bg-[var(--bg-raised)] hover:bg-[var(--accent)] text-white rounded-xs font-bold uppercase text-[10px]"
                                >
                                  <FileDown className="h-3 w-3" />
                                  {fmt}
                                </a>
                              ) : (
                                <span className="text-[var(--text-dim)]">—</span>
                              )}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
