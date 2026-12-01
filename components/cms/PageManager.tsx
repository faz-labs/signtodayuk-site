'use client';

import React, { useEffect, useState } from 'react';
import { CmsPage, PageBlock } from '@/lib/types';
import {
  deleteAdminPage,
  fetchAdminPages,
  saveAdminPage,
} from '@/lib/contentCollections';
import { Button } from '@/components/ui/Button';
import {
  CheckCircle,
  FileText,
  FloppyDisk,
  Plus,
  Trash,
} from '@phosphor-icons/react';

const KNOWN_PAGE_PRESETS: Array<{ slug: string; title: string }> = [
  { slug: 'about', title: 'About Us' },
  { slug: 'delivery', title: 'Delivery & Turnaround' },
  { slug: 'reseller-resources', title: 'Reseller Resources' },
  { slug: 'company-info', title: 'Company Information' },
  { slug: 'privacy-policy', title: 'Privacy Policy' },
  { slug: 'terms', title: 'Terms & Conditions' },
  { slug: 'cookies', title: 'Cookie Policy' },
  { slug: 'environmental-policy', title: 'Environmental Policy' },
  { slug: 'artwork', title: 'Artwork Hub' },
  { slug: 'artwork-requirements', title: 'Artwork Requirements' },
  { slug: 'artwork-setup-guide', title: 'How to Set Up Your Artwork' },
];

export function PageManager() {
  const [pages, setPages] = useState<CmsPage[]>([]);
  const [selectedSlug, setSelectedSlug] = useState<string>('about');
  const [draft, setDraft] = useState<CmsPage>({
    slug: 'about',
    title: 'About Us',
    breadcrumbLabel: 'About Us',
    blocks: [],
    metaTitle: '',
    metaDescription: '',
    isActive: true,
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const data = await fetchAdminPages();
      setPages(data);
      const first = data.find((p) => p.slug === selectedSlug) || data[0];
      if (first) {
        setSelectedSlug(first.slug);
        setDraft(first);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const flash = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 3500);
  };

  const selectPresetOrPage = (slug: string) => {
    setSelectedSlug(slug);
    const existing = pages.find((p) => p.slug === slug);
    if (existing) {
      setDraft(existing);
    } else {
      const preset = KNOWN_PAGE_PRESETS.find((k) => k.slug === slug);
      setDraft({
        slug,
        title: preset?.title || slug,
        breadcrumbLabel: preset?.title || slug,
        blocks: [],
        metaTitle: '',
        metaDescription: '',
        isActive: true,
      });
    }
  };

  const addBlock = (type: PageBlock['type']) => {
    let block: PageBlock;
    switch (type) {
      case 'imageTextRow':
        block = {
          type: 'imageTextRow',
          imageUrl: '',
          heading: 'Section Heading',
          html: '<p>Section description</p>',
          buttons: [{ label: 'Learn More', href: '/quote' }],
        };
        break;
      case 'checklist':
        block = {
          type: 'checklist',
          title: 'Required',
          items: ['300dpi CMYK PDF', '3mm bleed all around'],
          tone: 'tick',
        };
        break;
      case 'twoColumn':
        block = {
          type: 'twoColumn',
          leftBlocks: [{ type: 'checklist', title: 'Required', items: [], tone: 'tick' }],
          rightBlocks: [{ type: 'checklist', title: 'Not Accepted', items: [], tone: 'cross' }],
        };
        break;
      case 'contentsList':
        block = {
          type: 'contentsList',
          title: 'Contents',
          anchors: [{ label: 'Section 1', id: 'section-1' }],
        };
        break;
      case 'downloadList':
        block = {
          type: 'downloadList',
          title: 'Downloads',
          files: [{ label: 'Setup Guide PDF', url: '', format: 'PDF' }],
        };
        break;
      case 'table':
        block = {
          type: 'table',
          title: 'Specification Table',
          headers: ['Format', 'Status'],
          rows: [['PDF/X-1a', 'Preferred']],
        };
        break;
      default:
        block = { type: 'richText', html: '<p>Enter HTML content...</p>' };
    }
    setDraft((prev) => ({ ...prev, blocks: [...(prev.blocks || []), block] }));
  };

  const updateBlock = (idx: number, nextBlock: PageBlock) => {
    setDraft((prev) => {
      const blocks = [...(prev.blocks || [])];
      blocks[idx] = nextBlock;
      return { ...prev, blocks };
    });
  };

  const removeBlock = (idx: number) => {
    setDraft((prev) => ({
      ...prev,
      blocks: (prev.blocks || []).filter((_, i) => i !== idx),
    }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const saved = await saveAdminPage(draft);
      setPages((prev) => {
        const exists = prev.some((p) => p.slug === saved.slug);
        return exists
          ? prev.map((p) => (p.slug === saved.slug ? saved : p))
          : [...prev, saved];
      });
      setDraft(saved);
      flash(`Saved page "/${saved.slug}" & revalidated storefront.`);
    } catch (err: any) {
      alert(err?.message || 'Failed to save page.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!draft.id) return;
    if (!window.confirm(`Delete CMS page "${draft.title}"?`)) return;
    try {
      await deleteAdminPage(draft.id);
      setPages((prev) => prev.filter((p) => p.id !== draft.id));
      selectPresetOrPage(KNOWN_PAGE_PRESETS[0].slug);
      flash('Page deleted.');
    } catch (err: any) {
      alert(err?.message || 'Failed to delete page.');
    }
  };

  return (
    <div className="space-y-6 font-sans">
      <div className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-wrap items-center justify-between gap-4 shadow-xs">
        <div>
          <h2 className="text-base font-black text-slate-900 flex items-center gap-2">
            <FileText weight="bold" className="h-5 w-5 text-[#012169]" />
            <span>CMS Info &amp; Artwork Pages</span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Structured block editor for About, Delivery, Artwork Hub, Artwork Requirements, Setup Guide, and Legal pages.
          </p>
        </div>

        <select
          value={selectedSlug}
          onChange={(e) => selectPresetOrPage(e.target.value)}
          className="h-9 px-3 rounded-xl border border-slate-200 text-xs font-bold bg-white"
        >
          {KNOWN_PAGE_PRESETS.map((k) => {
            const exists = pages.some((p) => p.slug === k.slug);
            return (
              <option key={k.slug} value={k.slug}>
                {k.title} ({exists ? 'Saved' : 'Not Created'})
              </option>
            );
          })}
          {pages
            .filter((p) => !KNOWN_PAGE_PRESETS.some((k) => k.slug === p.slug))
            .map((p) => (
              <option key={p.slug} value={p.slug}>
                {p.title} (Custom)
              </option>
            ))}
        </select>
      </div>

      {notice && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800 flex items-center gap-2">
          <CheckCircle weight="fill" className="h-4 w-4 text-emerald-600" />
          <span>{notice}</span>
        </div>
      )}

      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-xs text-slate-500">
          Loading CMS pages...
        </div>
      ) : (
        <form
          onSubmit={handleSave}
          className="bg-white rounded-2xl border border-slate-200 p-5 space-y-5 shadow-xs"
        >
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Title *</label>
              <input
                type="text"
                required
                value={draft.title}
                onChange={(e) => setDraft((p) => ({ ...p, title: e.target.value }))}
                className="w-full h-9 px-3 rounded-lg border border-slate-200 text-xs font-bold"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Slug *</label>
              <input
                type="text"
                required
                value={draft.slug}
                onChange={(e) => setDraft((p) => ({ ...p, slug: e.target.value }))}
                className="w-full h-9 px-3 rounded-lg border border-slate-200 text-xs font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Breadcrumb Label</label>
              <input
                type="text"
                value={draft.breadcrumbLabel || ''}
                onChange={(e) => setDraft((p) => ({ ...p, breadcrumbLabel: e.target.value }))}
                className="w-full h-9 px-3 rounded-lg border border-slate-200 text-xs"
              />
            </div>
            <div className="flex items-end pb-2">
              <label className="flex items-center gap-2 text-xs font-bold text-slate-700">
                <input
                  type="checkbox"
                  checked={draft.isActive !== false}
                  onChange={(e) => setDraft((p) => ({ ...p, isActive: e.target.checked }))}
                />
                Published
              </label>
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-black uppercase text-slate-700">
                Page Content Blocks ({draft.blocks?.length || 0})
              </span>
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    'richText',
                    'imageTextRow',
                    'checklist',
                    'twoColumn',
                    'contentsList',
                    'downloadList',
                    'table',
                  ] as const
                ).map((bType) => (
                  <button
                    key={bType}
                    type="button"
                    onClick={() => addBlock(bType)}
                    className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-[11px] font-bold text-slate-700 cursor-pointer"
                  >
                    + {bType}
                  </button>
                ))}
              </div>
            </div>

            {(draft.blocks || []).map((block, bIdx) => (
              <div
                key={bIdx}
                className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black uppercase text-[#012169]">
                    Block {bIdx + 1}: {block.type}
                  </span>
                  <button
                    type="button"
                    onClick={() => removeBlock(bIdx)}
                    className="text-rose-600 text-xs font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Trash className="h-3.5 w-3.5" />
                    Remove
                  </button>
                </div>

                {block.type === 'richText' && (
                  <textarea
                    rows={4}
                    value={block.html}
                    onChange={(e) =>
                      updateBlock(bIdx, { ...block, html: e.target.value })
                    }
                    className="w-full p-2.5 rounded-lg border border-slate-200 bg-white text-xs font-mono"
                  />
                )}

                {block.type === 'checklist' && (
                  <div className="space-y-2">
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={block.title || ''}
                        onChange={(e) =>
                          updateBlock(bIdx, { ...block, title: e.target.value })
                        }
                        placeholder="Title (e.g. Required)"
                        className="flex-1 h-8 px-2.5 rounded border border-slate-200 text-xs bg-white"
                      />
                      <select
                        value={block.tone}
                        onChange={(e) =>
                          updateBlock(bIdx, {
                            ...block,
                            tone: e.target.value as 'tick' | 'cross',
                          })
                        }
                        className="h-8 px-2 rounded border border-slate-200 text-xs bg-white"
                      >
                        <option value="tick">Green Tick (Required)</option>
                        <option value="cross">Red Cross (Not Accepted)</option>
                      </select>
                    </div>
                    <textarea
                      rows={4}
                      value={(block.items || []).join('\n')}
                      onChange={(e) =>
                        updateBlock(bIdx, {
                          ...block,
                          items: e.target.value.split('\n').filter((x) => x.trim().length > 0),
                        })
                      }
                      placeholder="One checklist item per line"
                      className="w-full p-2.5 rounded-lg border border-slate-200 bg-white text-xs"
                    />
                  </div>
                )}

                {block.type === 'imageTextRow' && (
                  <div className="space-y-2">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={block.heading}
                        onChange={(e) =>
                          updateBlock(bIdx, { ...block, heading: e.target.value })
                        }
                        placeholder="Heading"
                        className="h-8 px-2.5 rounded border border-slate-200 text-xs bg-white"
                      />
                      <input
                        type="text"
                        value={block.imageUrl}
                        onChange={(e) =>
                          updateBlock(bIdx, { ...block, imageUrl: e.target.value })
                        }
                        placeholder="Image URL"
                        className="h-8 px-2.5 rounded border border-slate-200 text-xs bg-white"
                      />
                    </div>
                    <textarea
                      rows={3}
                      value={block.html}
                      onChange={(e) =>
                        updateBlock(bIdx, { ...block, html: e.target.value })
                      }
                      placeholder="Row HTML text"
                      className="w-full p-2.5 rounded-lg border border-slate-200 bg-white text-xs"
                    />
                  </div>
                )}

                {(block.type === 'twoColumn' ||
                  block.type === 'contentsList' ||
                  block.type === 'downloadList' ||
                  block.type === 'table') && (
                  <textarea
                    rows={5}
                    value={JSON.stringify(block, null, 2)}
                    onChange={(e) => {
                      try {
                        const parsed = JSON.parse(e.target.value) as PageBlock;
                        updateBlock(bIdx, parsed);
                      } catch {}
                    }}
                    className="w-full p-2.5 rounded-lg border border-slate-200 bg-white text-[11px] font-mono"
                  />
                )}
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between pt-3 border-t border-slate-200">
            <div>
              {draft.id && (
                <button
                  type="button"
                  onClick={handleDelete}
                  className="text-xs font-bold text-rose-600 hover:underline cursor-pointer"
                >
                  Delete This Page
                </button>
              )}
            </div>
            <Button type="submit" variant="uk-blue" size="md" isLoading={saving}>
              <FloppyDisk weight="bold" className="h-4 w-4 mr-1.5" />
              <span>Save Page &amp; Revalidate</span>
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
