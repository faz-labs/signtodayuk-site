'use client';

import React, { useEffect, useState } from 'react';
import { CmsPage, PageBlock } from '@/lib/types';
import {
  deleteAdminPage,
  fetchAdminPages,
  saveAdminPage,
} from '@/lib/contentCollections';
import { uploadImageFile } from './VentureProductFields';
import { Button } from '@/components/ui/Button';
import {
  ArrowDown,
  ArrowSquareOut,
  ArrowUp,
  CheckCircle,
  Copy,
  Eye,
  EyeSlash,
  FloppyDisk,
  Plus,
  Trash,
  UploadSimple,
} from '@phosphor-icons/react';

const KNOWN_PAGE_PRESETS: Array<{ slug: string; title: string }> = [
  { slug: 'roller-banners', title: 'Roller Banners (Department)' },
  { slug: 'materials-substrates', title: 'Materials & Substrates (Department)' },
  { slug: 'exhibition-indoor-displays', title: 'Exhibition & Indoor Displays' },
  { slug: 'flags', title: 'Flags (Department)' },
  { slug: 'outdoor-displays', title: 'Outdoor Displays (Department)' },
  { slug: 'replacement-graphics', title: 'Replacement Graphics (Department)' },
  { slug: 'artwork-info', title: 'Artwork Hub' },
  { slug: 'artwork-requirements', title: 'Artwork Requirements' },
  { slug: 'artwork-templates', title: 'Artwork Templates' },
  { slug: 'artwork-set-up-guide', title: 'Artwork Set-Up Guide' },
  { slug: 'faqs', title: 'FAQs' },
  { slug: 'about', title: 'About Us' },
  { slug: 'delivery', title: 'Delivery & Turnaround' },
  { slug: 'reseller-resources', title: 'Reseller Resources' },
  { slug: 'privacy-policy', title: 'Privacy Policy' },
  { slug: 'terms', title: 'Terms & Conditions' },
  { slug: 'cookies', title: 'Cookie Policy' },
  { slug: 'environmental-policy', title: 'Environmental Policy' },
];

export function PageManager() {
  const [pages, setPages] = useState<CmsPage[]>([]);
  const [selectedSlug, setSelectedSlug] = useState<string>('roller-banners');
  const [customSlugInput, setCustomSlugInput] = useState('');
  const [draft, setDraft] = useState<CmsPage>({
    slug: 'roller-banners',
    title: 'Roller Banners',
    breadcrumbLabel: 'Roller Banners',
    blocks: [],
    metaTitle: '',
    metaDescription: '',
    isActive: true,
  });
  const [newBlockType, setNewBlockType] = useState<PageBlock['type']>('hero');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [tsvInputs, setTsvInputs] = useState<Record<number, string>>({});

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
    const id = `blk_${Date.now()}`;
    let block: PageBlock;
    switch (type) {
      case 'hero':
        block = {
          id,
          type: 'hero',
          eyebrow: 'DEPARTMENT OVERVIEW',
          heading: draft.title || 'Page Heading',
          text: '',
          imageUrl: '',
          buttons: [{ label: 'Browse Range', href: '/all-products', variant: 'primary' }],
          overlapCards: [],
        };
        break;
      case 'heading':
        block = { id, type: 'heading', eyebrow: 'SECTION', heading: 'Section Heading', align: 'left' };
        break;
      case 'cards':
        block = {
          id,
          type: 'cards',
          columns: 4,
          tilt: true,
          items: [{ eyebrow: '', title: 'Feature Card', html: '<p>Short description</p>', href: '/' }],
        };
        break;
      case 'table':
        block = {
          id,
          type: 'table',
          title: 'Comparison Table',
          headers: ['Unit', 'Tier', 'Width', 'Height', 'Best for'],
          rows: [['Example', 'Mid-Range', '850mm', '2150mm', 'Exhibitions']],
          highlightFirstCol: true,
        };
        break;
      case 'imageText':
        block = {
          id,
          type: 'imageText',
          imageUrl: '',
          heading: 'Visual Feature',
          html: '<p>Details...</p>',
          iconList: [{ text: 'Key point 1' }],
          imageSide: 'left',
        };
        break;
      case 'faq':
        block = {
          id,
          type: 'faq',
          title: 'Frequently Asked Questions',
          category: '',
          items: [{ question: 'Sample question?', answerHtml: '<p>Answer...</p>' }],
        };
        break;
      case 'downloadList':
        block = {
          id,
          type: 'downloadList',
          title: 'Artwork Templates',
          groups: [{ title: 'Roller Banners', files: [{ label: '850mm Template', url: '', type: 'PDF' }] }],
        };
        break;
      case 'cta':
        block = {
          id,
          type: 'cta',
          eyebrow: 'TRADE ONLY · ALWAYS',
          heading: 'Ready to get started?',
          buttonLabel: 'Request Quote',
          buttonHref: '/quote',
          style: 'torn_orange',
        };
        break;
      case 'productGrid':
        block = {
          id,
          type: 'productGrid',
          eyebrow: 'POPULAR ITEMS',
          heading: 'Featured Products',
          rule: 'featured',
          columns: 6,
          maxItems: 12,
        };
        break;
      case 'richText':
      default:
        block = { id, type: 'richText', html: '<p>Write content here...</p>' };
        break;
    }
    setDraft((prev) => ({ ...prev, blocks: [...(prev.blocks || []), block] }));
  };

  const updateBlock = (idx: number, nextBlock: PageBlock) => {
    setDraft((prev) => ({
      ...prev,
      blocks: (prev.blocks || []).map((b, i) => (i === idx ? nextBlock : b)),
    }));
  };

  const moveBlock = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    const list = draft.blocks || [];
    if (target < 0 || target >= list.length) return;
    const copy = [...list];
    const [moved] = copy.splice(idx, 1);
    copy.splice(target, 0, moved);
    setDraft((prev) => ({ ...prev, blocks: copy }));
  };

  const duplicateBlock = (idx: number) => {
    const list = draft.blocks || [];
    const src = list[idx];
    if (!src) return;
    const copy = [...list];
    copy.splice(idx + 1, 0, { ...src, id: `blk_${Date.now()}` });
    setDraft((prev) => ({ ...prev, blocks: copy }));
  };

  const handleSave = async () => {
    if (!draft.slug.trim() || !draft.title.trim()) {
      alert('Slug and Title are required.');
      return;
    }
    setSaving(true);
    try {
      const saved = await saveAdminPage(draft);
      setPages((prev) => {
        const exists = prev.some((p) => p.slug === saved.slug);
        return exists ? prev.map((p) => (p.slug === saved.slug ? saved : p)) : [...prev, saved];
      });
      setDraft(saved);
      flash(`Saved /pages/${saved.slug} & revalidated storefront.`);
    } catch (err: any) {
      alert(err?.message || 'Save failed.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!draft.id && !pages.some((p) => p.slug === draft.slug)) return;
    if (!window.confirm(`Delete page "/pages/${draft.slug}"?`)) return;
    await deleteAdminPage(draft.id || draft.slug);
    setPages((prev) => prev.filter((p) => p.slug !== draft.slug));
    flash(`Deleted /pages/${draft.slug}.`);
  };

  const allSlugs = Array.from(
    new Set([...KNOWN_PAGE_PRESETS.map((k) => k.slug), ...pages.map((p) => p.slug)])
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-slate-900">
            Page Builder (Department Landings, Artwork Hub &amp; Info Pages)
          </h2>
          <p className="text-xs text-slate-500">
            Build landing pages at <code>/pages/&lt;slug&gt;</code> with Hero, Cards (3D tilt), Comparison Tables, Image+Text, FAQs, Downloads, Product Grids and Torn Orange CTAs.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <a
            href={`/pages/${encodeURIComponent(draft.slug)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            <ArrowSquareOut className="h-3.5 w-3.5" />
            Preview
          </a>
          <Button type="button" size="sm" onClick={handleSave} disabled={saving}>
            <FloppyDisk weight="bold" className="h-4 w-4 mr-1" />
            {saving ? 'Saving...' : 'Save Page'}
          </Button>
        </div>
      </div>

      {notice && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800 flex items-center gap-2">
          <CheckCircle weight="fill" className="h-4 w-4 text-emerald-600" />
          <span>{notice}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Sidebar Page List */}
        <div className="lg:col-span-3 rounded-2xl border border-slate-200 bg-white p-3 space-y-2">
          <div className="flex gap-1.5">
            <input
              type="text"
              value={customSlugInput}
              onChange={(e) => setCustomSlugInput(e.target.value)}
              placeholder="new-page-slug"
              className="flex-1 h-8 px-2 rounded-lg border border-slate-200 text-xs font-mono"
            />
            <button
              type="button"
              onClick={() => {
                const s = customSlugInput.trim().toLowerCase().replace(/[^a-z0-9-]+/g, '-');
                if (!s) return;
                selectPresetOrPage(s);
                setCustomSlugInput('');
              }}
              className="px-2.5 h-8 rounded-lg bg-[#012169] text-white text-xs font-bold cursor-pointer"
            >
              +
            </button>
          </div>
          <div className="max-h-[540px] overflow-y-auto divide-y divide-slate-100">
            {loading ? (
              <div className="p-3 text-xs text-slate-400">Loading pages...</div>
            ) : (
              allSlugs.map((sl) => {
                const saved = pages.find((p) => p.slug === sl);
                const preset = KNOWN_PAGE_PRESETS.find((k) => k.slug === sl);
                return (
                  <button
                    key={sl}
                    type="button"
                    onClick={() => selectPresetOrPage(sl)}
                    className={`w-full px-2.5 py-2 text-left rounded-lg transition-colors cursor-pointer ${
                      selectedSlug === sl ? 'bg-blue-50 text-[#012169]' : 'hover:bg-slate-50 text-slate-700'
                    }`}
                  >
                    <div className="text-xs font-bold truncate">
                      {saved?.title || preset?.title || sl}
                    </div>
                    <div className="text-[10px] text-slate-400 font-mono">
                      /pages/{sl} {saved ? `· ${saved.blocks?.length || 0} blocks` : '· unsaved'}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Main Block Builder */}
        <div className="lg:col-span-9 space-y-4">
          <div className="p-4 rounded-2xl border border-slate-200 bg-white grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Page Title *</label>
              <input
                type="text"
                value={draft.title}
                onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                className="w-full h-9 px-2.5 rounded-lg border border-slate-200 text-xs font-bold"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Slug *</label>
              <input
                type="text"
                value={draft.slug}
                onChange={(e) => setDraft({ ...draft, slug: e.target.value })}
                className="w-full h-9 px-2.5 rounded-lg border border-slate-200 text-xs font-mono"
              />
            </div>
            <div className="flex items-end justify-between gap-2">
              <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-800 pb-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.isActive !== false}
                  onChange={(e) => setDraft({ ...draft, isActive: e.target.checked })}
                />
                Published
              </label>
              <button
                type="button"
                onClick={handleDelete}
                className="px-2.5 py-1.5 rounded-lg border border-rose-200 text-rose-600 text-xs font-bold hover:bg-rose-50 cursor-pointer"
              >
                Delete Page
              </button>
            </div>
          </div>

          {/* Add Block Bar */}
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-slate-700">Page Blocks ({draft.blocks?.length || 0})</span>
            <div className="flex items-center gap-2">
              <select
                value={newBlockType}
                onChange={(e) => setNewBlockType(e.target.value as PageBlock['type'])}
                className="h-8 px-2.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold"
              >
                <option value="hero">Hero (with optional overlap cards)</option>
                <option value="heading">Heading (Eyebrow + H2)</option>
                <option value="richText">Rich Text / HTML</option>
                <option value="cards">Feature Cards (3D Tilt)</option>
                <option value="table">Comparison Table (Paste from Sheets)</option>
                <option value="imageText">Image + Text / Icon List</option>
                <option value="faq">FAQ Accordion</option>
                <option value="downloadList">Download List (Templates)</option>
                <option value="productGrid">Product Card Grid (6-col)</option>
                <option value="cta">CTA Band (Torn Orange)</option>
              </select>
              <button
                type="button"
                onClick={() => addBlock(newBlockType)}
                className="inline-flex items-center gap-1 px-3 h-8 rounded-lg bg-[#012169] text-white text-xs font-bold cursor-pointer"
              >
                <Plus weight="bold" className="h-3.5 w-3.5" />
                Add Block
              </button>
            </div>
          </div>

          {/* Block Editors */}
          <div className="space-y-3">
            {(draft.blocks || []).map((block, bIdx) => (
              <div
                key={block.id || bIdx}
                className={`p-4 rounded-2xl border space-y-3 ${
                  block.hidden ? 'border-slate-200 bg-slate-50 opacity-65' : 'border-slate-200 bg-white'
                }`}
              >
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
                  <span className="px-2 py-0.5 rounded bg-blue-50 text-[#012169] text-[10px] font-black uppercase">
                    {block.type}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => updateBlock(bIdx, { ...block, hidden: !block.hidden })}
                      className="p-1.5 rounded border border-slate-200 text-slate-600 cursor-pointer"
                      title={block.hidden ? 'Show block' : 'Hide block'}
                    >
                      {block.hidden ? <EyeSlash className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => moveBlock(bIdx, -1)}
                      disabled={bIdx === 0}
                      className="p-1.5 rounded border border-slate-200 disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveBlock(bIdx, 1)}
                      disabled={bIdx === (draft.blocks?.length || 0) - 1}
                      className="p-1.5 rounded border border-slate-200 disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => duplicateBlock(bIdx)}
                      className="p-1.5 rounded border border-slate-200 text-slate-600 cursor-pointer"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setDraft((prev) => ({
                          ...prev,
                          blocks: (prev.blocks || []).filter((_, i) => i !== bIdx),
                        }))
                      }
                      className="p-1.5 rounded border border-rose-200 text-rose-600 hover:bg-rose-50 cursor-pointer"
                    >
                      <Trash className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {block.type === 'hero' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <input
                      type="text"
                      value={block.eyebrow || ''}
                      onChange={(e) => updateBlock(bIdx, { ...block, eyebrow: e.target.value })}
                      placeholder="Eyebrow"
                      className="h-8 px-2.5 rounded-lg border border-slate-200 text-xs"
                    />
                    <input
                      type="text"
                      value={block.heading || ''}
                      onChange={(e) => updateBlock(bIdx, { ...block, heading: e.target.value })}
                      placeholder="Hero Heading"
                      className="h-8 px-2.5 rounded-lg border border-slate-200 text-xs font-bold"
                    />
                    <input
                      type="text"
                      value={block.text || ''}
                      onChange={(e) => updateBlock(bIdx, { ...block, text: e.target.value })}
                      placeholder="Subtitle / paragraph"
                      className="sm:col-span-2 h-8 px-2.5 rounded-lg border border-slate-200 text-xs"
                    />
                    <div className="sm:col-span-2 flex gap-2">
                      <input
                        type="text"
                        value={block.imageUrl || ''}
                        onChange={(e) => updateBlock(bIdx, { ...block, imageUrl: e.target.value })}
                        placeholder="Hero Background Image URL"
                        className="flex-1 h-8 px-2.5 rounded-lg border border-slate-200 text-xs"
                      />
                      <label className="inline-flex items-center gap-1 px-2.5 h-8 rounded-lg border border-slate-200 bg-slate-50 text-xs font-bold cursor-pointer">
                        <UploadSimple className="h-3.5 w-3.5" />
                        <span>Upload</span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={async (e) => {
                            const f = e.target.files?.[0];
                            if (!f) return;
                            try {
                              const url = await uploadImageFile(f);
                              updateBlock(bIdx, { ...block, imageUrl: url });
                            } catch {}
                            e.target.value = '';
                          }}
                        />
                      </label>
                    </div>
                  </div>
                )}

                {block.type === 'heading' && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <input
                      type="text"
                      value={block.eyebrow || ''}
                      onChange={(e) => updateBlock(bIdx, { ...block, eyebrow: e.target.value })}
                      placeholder="Eyebrow"
                      className="h-8 px-2.5 rounded-lg border border-slate-200 text-xs"
                    />
                    <input
                      type="text"
                      value={block.heading}
                      onChange={(e) => updateBlock(bIdx, { ...block, heading: e.target.value })}
                      placeholder="H2 Heading"
                      className="h-8 px-2.5 rounded-lg border border-slate-200 text-xs font-bold"
                    />
                    <select
                      value={block.align || 'left'}
                      onChange={(e) =>
                        updateBlock(bIdx, { ...block, align: e.target.value as 'left' | 'center' })
                      }
                      className="h-8 px-2 rounded-lg border border-slate-200 text-xs bg-white"
                    >
                      <option value="left">Left aligned</option>
                      <option value="center">Centred</option>
                    </select>
                  </div>
                )}

                {block.type === 'richText' && (
                  <textarea
                    rows={5}
                    value={block.html}
                    onChange={(e) => updateBlock(bIdx, { ...block, html: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs font-mono"
                  />
                )}

                {block.type === 'cards' && (
                  <div className="space-y-2.5">
                    <div className="flex items-center gap-4 text-xs">
                      <label className="inline-flex items-center gap-1.5 font-semibold">
                        <input
                          type="checkbox"
                          checked={block.tilt !== false}
                          onChange={(e) => updateBlock(bIdx, { ...block, tilt: e.target.checked })}
                        />
                        3D Hover Tilt
                      </label>
                      <select
                        value={block.columns || 4}
                        onChange={(e) =>
                          updateBlock(bIdx, { ...block, columns: Number(e.target.value) })
                        }
                        className="h-7 px-2 rounded border border-slate-200 bg-white text-xs"
                      >
                        <option value={2}>2 columns</option>
                        <option value={3}>3 columns</option>
                        <option value={4}>4 columns</option>
                      </select>
                    </div>
                    {(block.items || []).map((it, iIdx) => (
                      <div key={iIdx} className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-4 gap-2">
                        <input
                          type="text"
                          value={it.eyebrow || ''}
                          onChange={(e) =>
                            updateBlock(bIdx, {
                              ...block,
                              items: block.items.map((x, k) =>
                                k === iIdx ? { ...x, eyebrow: e.target.value } : x
                              ),
                            })
                          }
                          placeholder="Eyebrow"
                          className="h-8 px-2 rounded border border-slate-200 bg-white text-xs"
                        />
                        <input
                          type="text"
                          value={it.title}
                          onChange={(e) =>
                            updateBlock(bIdx, {
                              ...block,
                              items: block.items.map((x, k) =>
                                k === iIdx ? { ...x, title: e.target.value } : x
                              ),
                            })
                          }
                          placeholder="Card Title"
                          className="h-8 px-2 rounded border border-slate-200 bg-white text-xs font-bold"
                        />
                        <input
                          type="text"
                          value={it.href || ''}
                          onChange={(e) =>
                            updateBlock(bIdx, {
                              ...block,
                              items: block.items.map((x, k) =>
                                k === iIdx ? { ...x, href: e.target.value } : x
                              ),
                            })
                          }
                          placeholder="/product/..."
                          className="h-8 px-2 rounded border border-slate-200 bg-white text-xs font-mono"
                        />
                        <input
                          type="text"
                          value={it.imageUrl || ''}
                          onChange={(e) =>
                            updateBlock(bIdx, {
                              ...block,
                              items: block.items.map((x, k) =>
                                k === iIdx ? { ...x, imageUrl: e.target.value } : x
                              ),
                            })
                          }
                          placeholder="Image URL"
                          className="h-8 px-2 rounded border border-slate-200 bg-white text-xs"
                        />
                        <input
                          type="text"
                          value={it.html || ''}
                          onChange={(e) =>
                            updateBlock(bIdx, {
                              ...block,
                              items: block.items.map((x, k) =>
                                k === iIdx ? { ...x, html: e.target.value } : x
                              ),
                            })
                          }
                          placeholder="Short description / HTML"
                          className="sm:col-span-3 h-8 px-2 rounded border border-slate-200 bg-white text-xs"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            updateBlock(bIdx, {
                              ...block,
                              items: block.items.filter((_, k) => k !== iIdx),
                            })
                          }
                          className="text-xs font-bold text-rose-600 cursor-pointer"
                        >
                          Remove
                        </button>
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={() =>
                        updateBlock(bIdx, {
                          ...block,
                          items: [...(block.items || []), { title: '', href: '/' }],
                        })
                      }
                      className="text-xs font-bold text-[#012169] cursor-pointer"
                    >
                      + Add Feature Card
                    </button>
                  </div>
                )}

                {block.type === 'table' && (
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        value={block.title || ''}
                        onChange={(e) => updateBlock(bIdx, { ...block, title: e.target.value })}
                        placeholder="Table Title"
                        className="flex-1 h-8 px-2.5 rounded-lg border border-slate-200 text-xs font-bold"
                      />
                      <label className="inline-flex items-center gap-1.5 text-xs font-semibold">
                        <input
                          type="checkbox"
                          checked={block.highlightFirstCol !== false}
                          onChange={(e) =>
                            updateBlock(bIdx, { ...block, highlightFirstCol: e.target.checked })
                          }
                        />
                        Highlight First Column
                      </label>
                    </div>
                    <textarea
                      rows={3}
                      value={tsvInputs[bIdx] || ''}
                      onChange={(e) => setTsvInputs((p) => ({ ...p, [bIdx]: e.target.value }))}
                      placeholder="Paste tab-separated rows from Excel/Sheets (row 1 = headers) and click Apply..."
                      className="w-full px-2.5 py-2 rounded-lg border border-slate-200 text-xs font-mono"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const raw = (tsvInputs[bIdx] || '').trim();
                        if (!raw) return;
                        const lines = raw.split(/\r?\n/).map((l) => l.split('\t').map((c) => c.trim()));
                        if (lines.length > 0) {
                          updateBlock(bIdx, {
                            ...block,
                            headers: lines[0],
                            rows: lines.slice(1),
                          });
                          setTsvInputs((p) => ({ ...p, [bIdx]: '' }));
                        }
                      }}
                      className="px-3 py-1 rounded-lg bg-slate-900 text-white text-xs font-bold cursor-pointer"
                    >
                      Apply Pasted Table
                    </button>
                    <div className="text-[11px] text-slate-500">
                      Current: {block.headers?.length || 0} columns × {block.rows?.length || 0} rows
                    </div>
                  </div>
                )}

                {block.type === 'imageText' && (
                  <div className="space-y-2">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <input
                        type="text"
                        value={block.heading}
                        onChange={(e) => updateBlock(bIdx, { ...block, heading: e.target.value })}
                        placeholder="Heading"
                        className="h-8 px-2.5 rounded-lg border border-slate-200 text-xs font-bold"
                      />
                      <input
                        type="text"
                        value={block.imageUrl}
                        onChange={(e) => updateBlock(bIdx, { ...block, imageUrl: e.target.value })}
                        placeholder="Image URL (opens modal on click)"
                        className="h-8 px-2.5 rounded-lg border border-slate-200 text-xs"
                      />
                      <select
                        value={block.imageSide || 'left'}
                        onChange={(e) =>
                          updateBlock(bIdx, {
                            ...block,
                            imageSide: e.target.value as 'left' | 'right',
                          })
                        }
                        className="h-8 px-2 rounded-lg border border-slate-200 text-xs bg-white"
                      >
                        <option value="left">Image Left</option>
                        <option value="right">Image Right</option>
                      </select>
                    </div>
                    <textarea
                      rows={3}
                      value={(block.iconList || []).map((x) => x.text).join('\n')}
                      onChange={(e) =>
                        updateBlock(bIdx, {
                          ...block,
                          iconList: e.target.value
                            .split('\n')
                            .filter(Boolean)
                            .map((text) => ({ text })),
                        })
                      }
                      placeholder="Icon list items (1 per line)"
                      className="w-full px-2.5 py-2 rounded-lg border border-slate-200 text-xs"
                    />
                  </div>
                )}

                {block.type === 'faq' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={block.title || ''}
                      onChange={(e) => updateBlock(bIdx, { ...block, title: e.target.value })}
                      placeholder="FAQ Section Title"
                      className="h-8 px-2.5 rounded-lg border border-slate-200 text-xs font-bold"
                    />
                    <input
                      type="text"
                      value={block.category || ''}
                      onChange={(e) => updateBlock(bIdx, { ...block, category: e.target.value })}
                      placeholder="Pull FAQs by Category (e.g. Ordering, Delivery)"
                      className="h-8 px-2.5 rounded-lg border border-slate-200 text-xs"
                    />
                  </div>
                )}

                {block.type === 'cta' && (
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                    <input
                      type="text"
                      value={block.eyebrow || ''}
                      onChange={(e) => updateBlock(bIdx, { ...block, eyebrow: e.target.value })}
                      placeholder="Eyebrow"
                      className="h-8 px-2.5 rounded-lg border border-slate-200 text-xs"
                    />
                    <input
                      type="text"
                      value={block.heading}
                      onChange={(e) => updateBlock(bIdx, { ...block, heading: e.target.value })}
                      placeholder="Heading"
                      className="h-8 px-2.5 rounded-lg border border-slate-200 text-xs font-bold"
                    />
                    <input
                      type="text"
                      value={block.buttonLabel || ''}
                      onChange={(e) => updateBlock(bIdx, { ...block, buttonLabel: e.target.value })}
                      placeholder="Button label"
                      className="h-8 px-2.5 rounded-lg border border-slate-200 text-xs"
                    />
                    <input
                      type="text"
                      value={block.buttonHref || ''}
                      onChange={(e) => updateBlock(bIdx, { ...block, buttonHref: e.target.value })}
                      placeholder="Button URL"
                      className="h-8 px-2.5 rounded-lg border border-slate-200 text-xs font-mono"
                    />
                  </div>
                )}

                {block.type === 'productGrid' && (
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                    <input
                      type="text"
                      value={block.eyebrow || ''}
                      onChange={(e) => updateBlock(bIdx, { ...block, eyebrow: e.target.value })}
                      placeholder="Eyebrow"
                      className="h-8 px-2.5 rounded-lg border border-slate-200 text-xs"
                    />
                    <input
                      type="text"
                      value={block.heading || ''}
                      onChange={(e) => updateBlock(bIdx, { ...block, heading: e.target.value })}
                      placeholder="Heading"
                      className="h-8 px-2.5 rounded-lg border border-slate-200 text-xs font-bold"
                    />
                    <select
                      value={block.rule || 'featured'}
                      onChange={(e) =>
                        updateBlock(bIdx, {
                          ...block,
                          rule: e.target.value as 'featured' | 'new' | 'category' | 'manual',
                        })
                      }
                      className="h-8 px-2 rounded-lg border border-slate-200 text-xs bg-white"
                    >
                      <option value="featured">Featured Products</option>
                      <option value="new">New Products</option>
                      <option value="category">By Category</option>
                    </select>
                    <input
                      type="text"
                      value={block.categoryName || ''}
                      onChange={(e) => updateBlock(bIdx, { ...block, categoryName: e.target.value })}
                      placeholder="Category Name (if By Category)"
                      className="h-8 px-2.5 rounded-lg border border-slate-200 text-xs"
                    />
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
