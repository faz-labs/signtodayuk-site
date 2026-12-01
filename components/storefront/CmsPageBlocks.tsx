import React from 'react';
import Link from 'next/link';
import { CmsPage, PageBlock } from '@/lib/types';
import { Check, X, FileDown } from 'lucide-react';

function RenderBlock({ block }: { block: PageBlock }) {
  if (block.type === 'richText') {
    return (
      <div
        className="vb-rich-text text-sm leading-relaxed"
        dangerouslySetInnerHTML={{ __html: block.html }}
      />
    );
  }

  if (block.type === 'imageTextRow') {
    return (
      <div className="bg-[var(--bg-panel)] border border-white/10 p-5 grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
        {block.imageUrl && (
          <div className="md:col-span-4">
            <img
              src={block.imageUrl}
              alt={block.heading}
              className="w-full h-44 object-cover border border-white/10"
            />
          </div>
        )}
        <div className={`${block.imageUrl ? 'md:col-span-8' : 'md:col-span-12'} space-y-2.5`}>
          {block.heading && (
            <h2 className="text-xl font-bold text-white vb-heading-rule">{block.heading}</h2>
          )}
          {block.html && (
            <div
              className="vb-rich-text text-sm leading-relaxed"
              dangerouslySetInnerHTML={{ __html: block.html }}
            />
          )}
          {Array.isArray(block.buttons) && block.buttons.length > 0 && (
            <div className="flex flex-wrap gap-2.5 pt-1">
              {block.buttons.map((btn, idx) => (
                <Link
                  key={`${btn.href}-${idx}`}
                  href={btn.href}
                  className="inline-block px-[13px] py-[10.4px] bg-[var(--bg-raised)] hover:bg-[var(--accent)] text-white text-xs font-semibold rounded-[4.5px] transition-colors"
                >
                  {btn.label}
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  if (block.type === 'checklist') {
    const isTick = block.tone !== 'cross';
    return (
      <div className="bg-[var(--bg-panel)] border border-white/10 p-5 space-y-3">
        {block.title && (
          <h2 className="text-lg font-bold text-white vb-heading-rule">{block.title}</h2>
        )}
        <ul className="space-y-2 text-sm text-[var(--text-soft)]">
          {(block.items || []).map((item, idx) => (
            <li key={idx} className="flex items-start gap-2.5">
              {isTick ? (
                <Check className="h-4 w-4 text-[var(--success)] shrink-0 mt-0.5" />
              ) : (
                <X className="h-4 w-4 text-[var(--danger)] shrink-0 mt-0.5" />
              )}
              <span>{item}</span>
            </li>
          ))}
        </ul>
      </div>
    );
  }

  if (block.type === 'twoColumn') {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="space-y-4">
          {(block.leftBlocks || []).map((child, idx) => (
            <RenderBlock key={`l-${idx}`} block={child} />
          ))}
        </div>
        <div className="space-y-4">
          {(block.rightBlocks || []).map((child, idx) => (
            <RenderBlock key={`r-${idx}`} block={child} />
          ))}
        </div>
      </div>
    );
  }

  if (block.type === 'contentsList') {
    return (
      <div className="bg-[var(--bg-panel)] border border-white/10 p-4 space-y-2">
        <h2 className="text-base font-bold text-white vb-heading-rule">
          {block.title || 'Contents'}
        </h2>
        <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs">
          {(block.anchors || []).map((a, idx) => (
            <li key={`${a.id}-${idx}`}>
              <a href={`#${a.id}`} className="vb-link font-semibold">
                {a.label}
              </a>
            </li>
          ))}
        </ul>
      </div>
    );
  }

  if (block.type === 'downloadList') {
    return (
      <div className="bg-[var(--bg-panel)] border border-white/10 p-5 space-y-3">
        {block.title && (
          <h2 className="text-lg font-bold text-white vb-heading-rule">{block.title}</h2>
        )}
        <div className="flex flex-wrap gap-2.5">
          {(block.files || []).map((file, idx) => (
            <a
              key={`${file.url}-${idx}`}
              href={file.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-[13px] py-[10.4px] bg-[var(--bg-raised)] hover:bg-[var(--accent)] text-white text-xs font-semibold rounded-[4.5px] transition-colors"
            >
              <FileDown className="h-4 w-4 shrink-0" />
              <span>{file.label}</span>
              {file.format && (
                <span className="uppercase text-[10px] opacity-80">({file.format})</span>
              )}
            </a>
          ))}
        </div>
      </div>
    );
  }

  if (block.type === 'table') {
    return (
      <div className="space-y-2.5">
        {block.title && (
          <h2 className="text-lg font-bold text-white vb-heading-rule">{block.title}</h2>
        )}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            {block.headers && block.headers.length > 0 && (
              <thead>
                <tr className="bg-[var(--bg-th)] text-white">
                  {block.headers.map((h, i) => (
                    <th key={i} className="px-[9.1px] py-[6.5px] font-bold">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
            )}
            <tbody className="divide-y divide-white/10">
              {(block.rows || []).map((row, rIdx) => (
                <tr key={rIdx} className="bg-[var(--bg-panel)] text-[var(--text-soft)]">
                  {row.map((cell, cIdx) => (
                    <td key={cIdx} className="px-[9.1px] py-[6.5px]">
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  return null;
}

export function CmsPageBlocks({ page }: { page: CmsPage }) {
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-white vb-heading-rule">{page.title}</h1>
      <div className="space-y-5">
        {(page.blocks || []).map((block, idx) => (
          <RenderBlock key={idx} block={block} />
        ))}
      </div>
    </div>
  );
}
