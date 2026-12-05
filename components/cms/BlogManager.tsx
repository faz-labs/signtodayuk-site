'use client';

import React, { useEffect, useState } from 'react';
import { BlogPost } from '@/lib/types';
import { getAdminAuthHeaders } from '@/lib/auth-context';
import { slugify } from '@/lib/utils';
import { Button } from '@/components/ui/Button';
import { uploadImageFile } from './VentureProductFields';
import { CheckCircle, FloppyDisk, Plus, Trash, UploadSimple } from '@phosphor-icons/react';

export function BlogManager() {
  const [posts, setPosts] = useState<BlogPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [draft, setDraft] = useState<BlogPost>({
    title: '',
    slug: '',
    excerpt: '',
    coverUrl: '',
    html: '',
    publishedAt: Date.now(),
    isPublished: true,
  });

  const loadPosts = async () => {
    setLoading(true);
    try {
      const headers = await getAdminAuthHeaders();
      const res = await fetch('/api/admin/content?collection=posts', { headers });
      if (res.ok) {
        const data = await res.json();
        setPosts(Array.isArray(data.items) ? data.items : []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPosts();
  }, []);

  const flash = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 3500);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.title.trim()) return;
    setSaving(true);
    try {
      const headers = await getAdminAuthHeaders();
      const payload: BlogPost = {
        ...draft,
        title: draft.title.trim(),
        slug: draft.slug.trim() || slugify(draft.title),
      };
      const res = await fetch('/api/admin/content', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify({ collection: 'posts', item: payload }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save blog post.');
      await loadPosts();
      setDraft(data.item);
      flash(`Saved "${data.item.title}" & revalidated /blog.`);
    } catch (err: any) {
      alert(err?.message || 'Save failed.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string, title: string) => {
    if (!window.confirm(`Delete post "${title}"?`)) return;
    const headers = await getAdminAuthHeaders();
    await fetch(`/api/admin/content?collection=posts&id=${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers,
    });
    await loadPosts();
    if (draft.id === id) {
      setDraft({
        title: '',
        slug: '',
        excerpt: '',
        coverUrl: '',
        html: '',
        publishedAt: Date.now(),
        isPublished: true,
      });
    }
    flash(`Deleted "${title}".`);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-slate-900">Blog Posts (Optional)</h2>
          <p className="text-xs text-slate-500">
            Manage articles for /blog and the optional &quot;From Our Blog&quot; footer column (toggleable in Site Settings).
          </p>
        </div>
        <Button
          type="button"
          size="sm"
          onClick={() =>
            setDraft({
              title: '',
              slug: '',
              excerpt: '',
              coverUrl: '',
              html: '',
              publishedAt: Date.now(),
              isPublished: true,
            })
          }
        >
          <Plus weight="bold" className="h-3.5 w-3.5 mr-1" />
          New Post
        </Button>
      </div>

      {notice && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800 flex items-center gap-2">
          <CheckCircle weight="fill" className="h-4 w-4 text-emerald-600" />
          <span>{notice}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-4 rounded-2xl border border-slate-200 bg-white divide-y divide-slate-100 overflow-hidden">
          {loading ? (
            <div className="p-4 text-xs text-slate-500">Loading posts...</div>
          ) : posts.length === 0 ? (
            <div className="p-4 text-xs text-slate-500">No posts yet.</div>
          ) : (
            posts.map((p) => (
              <div
                key={p.id || p.slug}
                className={`p-3 flex items-center justify-between gap-2 cursor-pointer hover:bg-slate-50 ${
                  draft.id === p.id ? 'bg-blue-50/70' : ''
                }`}
                onClick={() => setDraft(p)}
              >
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-900 truncate">{p.title}</div>
                  <div className="text-[10px] text-slate-400">
                    /blog/{p.slug} · {p.isPublished ? 'Published' : 'Draft'}
                  </div>
                </div>
                {p.id && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDelete(p.id!, p.title);
                    }}
                    className="p-1 text-rose-500 hover:text-rose-700 cursor-pointer"
                  >
                    <Trash className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            ))
          )}
        </div>

        <form
          onSubmit={handleSave}
          className="lg:col-span-8 rounded-2xl border border-slate-200 bg-white p-5 space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Post Title *</label>
              <input
                type="text"
                required
                value={draft.title}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    title: e.target.value,
                    slug: draft.id ? draft.slug : slugify(e.target.value),
                  })
                }
                className="w-full h-9 px-3 rounded-lg border border-slate-200 text-xs font-bold"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Slug</label>
              <input
                type="text"
                value={draft.slug}
                onChange={(e) => setDraft({ ...draft, slug: e.target.value })}
                className="w-full h-9 px-3 rounded-lg border border-slate-200 text-xs font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Cover Image</label>
            <div className="flex gap-2">
              <input
                type="text"
                value={draft.coverUrl || ''}
                onChange={(e) => setDraft({ ...draft, coverUrl: e.target.value })}
                placeholder="https://..."
                className="flex-1 h-9 px-3 rounded-lg border border-slate-200 text-xs"
              />
              <label className="inline-flex items-center gap-1 px-3 h-9 rounded-lg border border-slate-200 bg-slate-50 text-xs font-bold cursor-pointer">
                <UploadSimple className="h-3.5 w-3.5" />
                <span>Upload</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    try {
                      const url = await uploadImageFile(file);
                      setDraft((prev) => ({ ...prev, coverUrl: url }));
                    } catch {}
                    e.target.value = '';
                  }}
                />
              </label>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Short Excerpt</label>
            <textarea
              rows={2}
              value={draft.excerpt}
              onChange={(e) => setDraft({ ...draft, excerpt: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Article HTML</label>
            <textarea
              rows={8}
              value={draft.html}
              onChange={(e) => setDraft({ ...draft, html: e.target.value })}
              placeholder="<p>Write your post content here...</p>"
              className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs font-mono"
            />
          </div>

          <div className="flex items-center justify-between pt-2">
            <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={draft.isPublished}
                onChange={(e) => setDraft({ ...draft, isPublished: e.target.checked })}
              />
              Published
            </label>
            <Button type="submit" size="sm" disabled={saving}>
              <FloppyDisk weight="bold" className="h-4 w-4 mr-1" />
              {saving ? 'Saving...' : 'Save Post'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
