'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { FaqItem } from '@/lib/types';
import {
  deleteAdminFaq,
  fetchAdminFaqs,
  saveAdminFaq,
} from '@/lib/contentCollections';
import { Button } from '@/components/ui/Button';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle,
  FloppyDisk,
  Plus,
  Question,
  Trash,
} from '@phosphor-icons/react';

const DEFAULT_FAQ_CATEGORIES = [
  'Ordering',
  'Artwork',
  'Delivery',
  'Billing and payment',
  'Accounts',
  'Marketing',
  'Contact',
  'After-sales',
  'Technical',
];

export function FaqManager() {
  const [faqs, setFaqs] = useState<FaqItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterCat, setFilterCat] = useState<string>('All');
  const [savingId, setSavingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const items = await fetchAdminFaqs();
      setFaqs(items);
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

  const categories = useMemo(() => {
    const set = new Set(DEFAULT_FAQ_CATEGORIES);
    faqs.forEach((f) => {
      if (f.category) set.add(f.category);
    });
    return ['All', ...Array.from(set)];
  }, [faqs]);

  const filtered = useMemo(() => {
    if (filterCat === 'All') return faqs;
    return faqs.filter((f) => f.category === filterCat);
  }, [faqs, filterCat]);

  const handleAdd = () => {
    const newItem: FaqItem = {
      id: `draft-${Date.now()}`,
      question: '',
      answerHtml: '',
      category: filterCat === 'All' ? 'Ordering' : filterCat,
      order: faqs.length + 1,
      isActive: true,
      showOnHomepage: false,
    };
    setFaqs((prev) => [newItem, ...prev]);
  };

  const updateFaq = (id: string | undefined, patch: Partial<FaqItem>) => {
    setFaqs((prev) =>
      prev.map((f) => (f.id === id ? { ...f, ...patch } : f))
    );
  };

  const handleSave = async (item: FaqItem) => {
    if (!item.question.trim()) {
      alert('Please enter a question.');
      return;
    }
    const key = item.id || 'new';
    setSavingId(key);
    try {
      const isDraft = !item.id || item.id.startsWith('draft-');
      const payload: FaqItem = {
        ...item,
        id: isDraft ? undefined : item.id,
      };
      const saved = await saveAdminFaq(payload);
      setFaqs((prev) => prev.map((f) => (f.id === item.id ? saved : f)));
      flash(`Saved FAQ "${saved.question.slice(0, 40)}" & updated storefront.`);
    } catch (err: any) {
      alert(err?.message || 'Failed to save FAQ.');
    } finally {
      setSavingId(null);
    }
  };

  const handleDelete = async (item: FaqItem) => {
    if (!window.confirm('Delete this FAQ item?')) return;
    if (!item.id || item.id.startsWith('draft-')) {
      setFaqs((prev) => prev.filter((f) => f.id !== item.id));
      return;
    }
    try {
      await deleteAdminFaq(item.id);
      setFaqs((prev) => prev.filter((f) => f.id !== item.id));
      flash('Deleted FAQ.');
    } catch (err: any) {
      alert(err?.message || 'Failed to delete FAQ.');
    }
  };

  const moveOrder = (item: FaqItem, dir: -1 | 1) => {
    const idx = faqs.findIndex((f) => f.id === item.id);
    const target = idx + dir;
    if (idx < 0 || target < 0 || target >= faqs.length) return;
    setFaqs((prev) => {
      const next = [...prev];
      const [moved] = next.splice(idx, 1);
      next.splice(target, 0, moved);
      return next.map((f, i) => ({ ...f, order: i + 1 }));
    });
  };

  return (
    <div className="space-y-6 font-sans">
      <div className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-wrap items-center justify-between gap-4 shadow-xs">
        <div>
          <h2 className="text-base font-black text-slate-900 flex items-center gap-2">
            <Question weight="bold" className="h-5 w-5 text-[#012169]" />
            <span>FAQs Manager (2-Column Storefront Accordions)</span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Stored in Firestore <code className="font-mono">faqs</code> collection with automatic FAQPage JSON-LD schema.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={filterCat}
            onChange={(e) => setFilterCat(e.target.value)}
            className="h-9 px-3 rounded-xl border border-slate-200 text-xs font-semibold bg-white"
          >
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <Button variant="uk-blue" size="sm" onClick={handleAdd}>
            <Plus weight="bold" className="h-4 w-4 mr-1" />
            <span>Add FAQ</span>
          </Button>
        </div>
      </div>

      {notice && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800 flex items-center gap-2">
          <CheckCircle weight="fill" className="h-4 w-4 text-emerald-600" />
          <span>{notice}</span>
        </div>
      )}

      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-xs text-slate-500">
          Loading FAQs...
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-xs text-slate-500">
          No FAQs in this category yet. Click &ldquo;Add FAQ&rdquo; above to create one.
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((item) => (
            <div
              key={item.id}
              className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3 shadow-2xs"
            >
              <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-center">
                <div className="md:col-span-6">
                  <input
                    type="text"
                    value={item.question}
                    onChange={(e) => updateFaq(item.id, { question: e.target.value })}
                    placeholder="Question *"
                    className="w-full h-9 px-3 rounded-lg border border-slate-200 text-xs font-bold"
                  />
                </div>
                <div className="md:col-span-3">
                  <select
                    value={item.category}
                    onChange={(e) => updateFaq(item.id, { category: e.target.value })}
                    className="w-full h-9 px-2.5 rounded-lg border border-slate-200 text-xs bg-white"
                  >
                    {categories
                      .filter((c) => c !== 'All')
                      .map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                  </select>
                </div>
                <div className="md:col-span-3 flex items-center justify-end gap-1.5">
                  <label className="text-[11px] font-semibold flex items-center gap-1 mr-1">
                    <input
                      type="checkbox"
                      checked={item.isActive !== false}
                      onChange={(e) => updateFaq(item.id, { isActive: e.target.checked })}
                    />
                    Active
                  </label>
                  <button
                    type="button"
                    onClick={() => moveOrder(item, -1)}
                    className="p-1.5 rounded border border-slate-200 hover:bg-slate-50 cursor-pointer"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveOrder(item, 1)}
                    className="p-1.5 rounded border border-slate-200 hover:bg-slate-50 cursor-pointer"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                  <Button
                    size="sm"
                    variant="uk-blue"
                    isLoading={savingId === item.id}
                    onClick={() => handleSave(item)}
                  >
                    <FloppyDisk weight="bold" className="h-3.5 w-3.5 mr-1" />
                    Save
                  </Button>
                  <button
                    type="button"
                    onClick={() => handleDelete(item)}
                    className="p-1.5 rounded text-rose-600 hover:bg-rose-50 cursor-pointer"
                  >
                    <Trash className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <textarea
                rows={3}
                value={item.answerHtml}
                onChange={(e) => updateFaq(item.id, { answerHtml: e.target.value })}
                placeholder="Answer HTML or plain text..."
                className="w-full p-2.5 rounded-lg border border-slate-200 text-xs"
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
