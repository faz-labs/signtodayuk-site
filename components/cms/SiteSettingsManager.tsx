'use client';

import React, { useState, useEffect } from 'react';
import { SiteSettings, OpeningHourEntry, TrustLogoItem, FooterLinkItem } from '@/lib/types';
import { DEFAULT_SITE_SETTINGS } from '@/lib/siteSettings';
import { getSiteSettings, saveSiteSettings } from '@/lib/db';
import { getAdminAuthHeaders } from '@/lib/auth-context';
import { convertAndOptimizeImage } from '@/lib/image-optimizer';
import { Button } from '@/components/ui/Button';
import {
  CheckCircle,
  WarningCircle,
  FloppyDisk,
  Plus,
  Trash,
  UploadSimple,
  Clock,
  Globe,
  Buildings,
  ShareNetwork,
  FileText,
  Question,
} from '@phosphor-icons/react';

const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export function SiteSettingsManager() {
  const [settings, setSettings] = useState<SiteSettings>(DEFAULT_SITE_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [bankHolidaysText, setBankHolidaysText] = useState('');

  useEffect(() => {
    let active = true;
    getSiteSettings()
      .then((loaded) => {
        if (!active) return;
        setSettings(loaded);
        setBankHolidaysText((loaded.bankHolidays || []).join(', '));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const showToast = (type: 'success' | 'error', text: string) => {
    setNotice({ type, text });
    setTimeout(() => setNotice(null), 4000);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const bankHolidays = bankHolidaysText
        .split(/[,\n]/)
        .map((s) => s.trim())
        .filter((s) => /^\d{4}-\d{2}-\d{2}$/.test(s));

      const payload: SiteSettings = {
        ...settings,
        bankHolidays,
      };

      const headers = await getAdminAuthHeaders();
      if (headers.Authorization) {
        const res = await fetch('/api/site-settings', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', ...headers },
          body: JSON.stringify(payload),
        });
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          throw new Error(err.error || 'Failed to persist site settings on server.');
        }
      }

      const saved = await saveSiteSettings(payload);
      setSettings(saved);
      showToast('success', 'Site settings saved successfully.');
    } catch (err: any) {
      showToast('error', err.message || 'Failed to save site settings.');
    } finally {
      setSaving(false);
    }
  };

  const uploadSingleImage = async (file: File): Promise<string> => {
    const optimized = await convertAndOptimizeImage(file);
    const fd = new FormData();
    fd.append('files', optimized);
    const headers = await getAdminAuthHeaders();
    const res = await fetch('/api/upload', { method: 'POST', headers, body: fd });
    const data = await res.json();
    if (!res.ok || !data.urls?.[0]) {
      throw new Error(data.error || 'Image upload failed.');
    }
    return data.urls[0];
  };

  const updateHour = (idx: number, patch: Partial<OpeningHourEntry>) => {
    setSettings((prev) => {
      const next = [...(prev.openingHours || [])];
      next[idx] = { ...next[idx], ...patch };
      return { ...prev, openingHours: next };
    });
  };

  const initWeekdays = () => {
    setSettings((prev) => ({
      ...prev,
      openingHours: WEEKDAYS.map((day) => ({
        day,
        open: '08:30',
        close: '17:30',
        closed: day === 'Saturday' || day === 'Sunday',
      })),
    }));
  };

  const addTrustLogo = () => {
    setSettings((prev) => ({
      ...prev,
      trustLogos: [...(prev.trustLogos || []), { id: `logo-${Date.now()}`, name: '', imageUrl: '' }],
    }));
  };

  const updateTrustLogo = (idx: number, patch: Partial<TrustLogoItem>) => {
    setSettings((prev) => {
      const next = [...(prev.trustLogos || [])];
      next[idx] = { ...next[idx], ...patch };
      return { ...prev, trustLogos: next };
    });
  };

  const removeTrustLogo = (idx: number) => {
    setSettings((prev) => ({
      ...prev,
      trustLogos: (prev.trustLogos || []).filter((_, i) => i !== idx),
    }));
  };

  const addFooterLink = (key: 'aboutService' | 'resellerResources' | 'legalLinks') => {
    setSettings((prev) => ({
      ...prev,
      footerLinks: {
        ...prev.footerLinks,
        [key]: [...(prev.footerLinks?.[key] || []), { label: '', href: '' }],
      },
    }));
  };

  const updateFooterLinkList = (
    key: 'aboutService' | 'resellerResources' | 'legalLinks',
    idx: number,
    patch: Partial<FooterLinkItem>
  ) => {
    setSettings((prev) => {
      const list = [...(prev.footerLinks?.[key] || [])];
      list[idx] = { ...list[idx], ...patch };
      return {
        ...prev,
        footerLinks: { ...prev.footerLinks, [key]: list },
      };
    });
  };

  const removeFooterLink = (
    key: 'aboutService' | 'resellerResources' | 'legalLinks',
    idx: number
  ) => {
    setSettings((prev) => ({
      ...prev,
      footerLinks: {
        ...prev.footerLinks,
        [key]: (prev.footerLinks?.[key] || []).filter((_, i) => i !== idx),
      },
    }));
  };

  if (loading) {
    return (
      <div className="p-8 bg-white rounded-2xl border border-slate-200 text-sm text-slate-500">
        Loading site settings...
      </div>
    );
  }

  return (
    <form onSubmit={handleSave} className="space-y-6 font-sans">
      {notice && (
        <div
          className={`p-3.5 rounded-xl border text-xs font-bold flex items-center gap-2 ${notice.type === 'success'
            ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
            : 'bg-rose-50 border-rose-200 text-rose-700'
            }`}
        >
          {notice.type === 'success' ? (
            <CheckCircle weight="fill" className="h-4 w-4 text-emerald-600" />
          ) : (
            <WarningCircle weight="fill" className="h-4 w-4 text-rose-600" />
          )}
          <span>{notice.text}</span>
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200">
        <div>
          <h2 className="text-lg font-black text-slate-900">Site Settings &amp; Storefront Content</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Stored in <code className="bg-slate-100 px-1.5 py-0.5 rounded">site_settings/main</code>. Controls header, sidebar, footer, pages, FAQs, trust logos, and SEO.
          </p>
        </div>
        <Button type="submit" variant="uk-blue" size="sm" isLoading={saving}>
          <FloppyDisk weight="bold" className="h-4 w-4 mr-1.5" />
          <span>Save Settings</span>
        </Button>
      </div>

      {/* 0. Header Info Bar, Price Calculator CTA, Artwork Supply & Seasonal Effect (Part B1) */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 space-y-5">
        <div className="flex items-center gap-2 text-sm font-black text-slate-900 border-b border-slate-100 pb-3">
          <Clock weight="bold" className="h-4 w-4 text-[#FF8A14]" />
          <span>Header Info Bar, Calculator CTA, Artwork Supply &amp; Seasonal Effect</span>
        </div>

        {/* Info bar */}
        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-black text-slate-800">Top Info Bar (28px Dispatch &amp; Cutoff Strip)</p>
              <p className="text-[11px] text-slate-500">
                Computes dispatch date in Europe/London skipping weekends &amp; bank holidays. Use <code className="bg-slate-200 px-1 rounded">{'{date}'}</code> in template.
              </p>
            </div>
            <label className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.infoBar?.enabled !== false}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    infoBar: {
                      ...(settings.infoBar || DEFAULT_SITE_SETTINGS.infoBar!),
                      enabled: e.target.checked,
                    },
                  })
                }
              />
              <span>Enabled</span>
            </label>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">Cutoff Time (HH:MM)</label>
              <input
                type="text"
                value={settings.infoBar?.cutoffTime ?? '15:30'}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    infoBar: {
                      ...(settings.infoBar || DEFAULT_SITE_SETTINGS.infoBar!),
                      cutoffTime: e.target.value,
                    },
                  })
                }
                placeholder="15:30"
                className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">Working Days to Dispatch</label>
              <input
                type="number"
                min={0}
                max={30}
                value={settings.infoBar?.dispatchDays ?? 2}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    infoBar: {
                      ...(settings.infoBar || DEFAULT_SITE_SETTINGS.infoBar!),
                      dispatchDays: Number(e.target.value) || 0,
                    },
                  })
                }
                className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-bold text-slate-600 mb-1">Message Template</label>
              <input
                type="text"
                value={settings.infoBar?.template ?? 'Order today before 3:30pm for dispatch on {date}'}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    infoBar: {
                      ...(settings.infoBar || DEFAULT_SITE_SETTINGS.infoBar!),
                      template: e.target.value,
                    },
                  })
                }
                className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
            <label className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(settings.infoBar?.expressBadge?.enabled)}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    infoBar: {
                      ...(settings.infoBar || DEFAULT_SITE_SETTINGS.infoBar!),
                      expressBadge: {
                        ...(settings.infoBar?.expressBadge || { enabled: false, label: 'Express Dispatch', href: '/pages/delivery' }),
                        enabled: e.target.checked,
                      },
                    },
                  })
                }
              />
              <span>Show Express Dispatch Badge</span>
            </label>
            <input
              type="text"
              value={settings.infoBar?.expressBadge?.label ?? 'Express Dispatch Available'}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  infoBar: {
                    ...(settings.infoBar || DEFAULT_SITE_SETTINGS.infoBar!),
                    expressBadge: {
                      ...(settings.infoBar?.expressBadge || { enabled: false, label: '', href: '' }),
                      label: e.target.value,
                    },
                  },
                })
              }
              placeholder="Express badge label"
              className="h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs"
            />
            <input
              type="text"
              value={settings.infoBar?.expressBadge?.href ?? '/pages/delivery'}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  infoBar: {
                    ...(settings.infoBar || DEFAULT_SITE_SETTINGS.infoBar!),
                    expressBadge: {
                      ...(settings.infoBar?.expressBadge || { enabled: false, label: '', href: '' }),
                      href: e.target.value,
                    },
                  },
                })
              }
              placeholder="Express badge link (/pages/delivery)"
              className="h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs"
            />
          </div>
        </div>

        {/* Header CTA, Account Slot, Upload Link & Footer Logo */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-black uppercase tracking-wider text-slate-600">Orange Nav Button</p>
              <label className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.headerCta?.enabled !== false}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      headerCta: {
                        ...(settings.headerCta || { label: 'Price Calculator', enabled: true, action: 'calculator' }),
                        enabled: e.target.checked,
                      },
                    })
                  }
                />
                <span>Show</span>
              </label>
            </div>
            <input
              type="text"
              value={settings.headerCta?.label ?? 'Price Calculator'}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  headerCta: {
                    ...(settings.headerCta || { label: 'Price Calculator', enabled: true, action: 'calculator' }),
                    label: e.target.value,
                  },
                })
              }
              placeholder="Price Calculator"
              className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs"
            />
            <select
              value={settings.headerCta?.action ?? 'calculator'}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  headerCta: {
                    ...(settings.headerCta || { label: 'Price Calculator', enabled: true, action: 'calculator' }),
                    action: e.target.value as 'calculator' | 'link',
                  },
                })
              }
              className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs font-bold"
            >
              <option value="calculator">Open Price Calculator Drawer</option>
              <option value="link">Navigate to Custom URL</option>
            </select>
            {settings.headerCta?.action === 'link' && (
              <input
                type="text"
                value={settings.headerCta?.href ?? ''}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    headerCta: {
                      ...(settings.headerCta || { label: 'Price Calculator', enabled: true, action: 'link' }),
                      href: e.target.value,
                    },
                  })
                }
                placeholder="/quote"
                className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs"
              />
            )}
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-black uppercase tracking-wider text-slate-600">Header Right Slot &amp; Upload</p>
              <label className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.accountSlot?.enabled !== false}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      accountSlot: {
                        ...(settings.accountSlot || { label: 'Request a Quote', href: '/contact', enabled: true }),
                        enabled: e.target.checked,
                      },
                    })
                  }
                />
                <span>Show Slot</span>
              </label>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={settings.accountSlot?.label ?? 'Request a Quote'}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    accountSlot: {
                      ...(settings.accountSlot || { label: 'Request a Quote', href: '/contact', enabled: true }),
                      label: e.target.value,
                    },
                  })
                }
                placeholder="CTA label"
                className="h-9 px-2.5 rounded-lg border border-slate-200 bg-white text-xs"
              />
              <input
                type="text"
                value={settings.accountSlot?.href ?? '/contact'}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    accountSlot: {
                      ...(settings.accountSlot || { label: 'Request a Quote', href: '/contact', enabled: true }),
                      href: e.target.value,
                    },
                  })
                }
                placeholder="/contact"
                className="h-9 px-2.5 rounded-lg border border-slate-200 bg-white text-xs"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={settings.uploadLink?.label ?? 'Artwork Upload'}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    uploadLink: {
                      ...(settings.uploadLink || { label: 'Artwork Upload', href: '/upload-artwork', enabled: true }),
                      label: e.target.value,
                    },
                  })
                }
                placeholder="Upload label"
                className="h-9 px-2.5 rounded-lg border border-slate-200 bg-white text-xs"
              />
              <input
                type="text"
                value={settings.uploadLink?.href ?? '/upload-artwork'}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    uploadLink: {
                      ...(settings.uploadLink || { label: 'Artwork Upload', href: '/upload-artwork', enabled: true }),
                      href: e.target.value,
                    },
                  })
                }
                placeholder="/upload-artwork"
                className="h-9 px-2.5 rounded-lg border border-slate-200 bg-white text-xs"
              />
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
            <p className="text-[11px] font-black uppercase tracking-wider text-slate-600">Seasonal Effect &amp; Footer Toggles</p>
            <select
              value={settings.seasonalEffect?.type ?? 'none'}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  seasonalEffect: {
                    ...(settings.seasonalEffect || { type: 'none' }),
                    type: e.target.value as 'none' | 'snow',
                  },
                })
              }
              className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs font-bold"
            >
              <option value="none">Seasonal Effect: None</option>
              <option value="snow">Seasonal Effect: Winter Snow (with Turn Off button)</option>
            </select>
            {settings.seasonalEffect?.type === 'snow' && (
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 mb-0.5">From (optional)</label>
                  <input
                    type="date"
                    value={settings.seasonalEffect?.from ?? ''}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        seasonalEffect: {
                          ...(settings.seasonalEffect || { type: 'snow' }),
                          from: e.target.value,
                        },
                      })
                    }
                    className="w-full h-8 px-2 rounded-lg border border-slate-200 bg-white text-[11px]"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 mb-0.5">To (optional)</label>
                  <input
                    type="date"
                    value={settings.seasonalEffect?.to ?? ''}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        seasonalEffect: {
                          ...(settings.seasonalEffect || { type: 'snow' }),
                          to: e.target.value,
                        },
                      })
                    }
                    className="w-full h-8 px-2 rounded-lg border border-slate-200 bg-white text-[11px]"
                  />
                </div>
              </div>
            )}
            <input
              type="text"
              value={settings.logoFooterUrl ?? ''}
              onChange={(e) => setSettings({ ...settings, logoFooterUrl: e.target.value })}
              placeholder="Footer white logo URL (optional — falls back to main logo)"
              className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs"
            />
            <div className="flex flex-wrap gap-3 pt-1">
              <label className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(settings.showBlogInFooter)}
                  onChange={(e) => setSettings({ ...settings, showBlogInFooter: e.target.checked })}
                />
                <span>Show Blog in Footer</span>
              </label>
              <label className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(settings.showPaymentLogos)}
                  onChange={(e) => setSettings({ ...settings, showPaymentLogos: e.target.checked })}
                />
                <span>Show Payment Logos</span>
              </label>
            </div>
          </div>
        </div>

        {/* Artwork Supply Defaults & Price Error Copy */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
            <p className="text-[11px] font-black uppercase tracking-wider text-slate-600">Buy Box Artwork Supply Defaults</p>
            <input
              type="text"
              value={settings.artworkSupply?.sendLaterText ?? ''}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  artworkSupply: {
                    ...(settings.artworkSupply || DEFAULT_SITE_SETTINGS.artworkSupply!),
                    sendLaterText: e.target.value,
                  },
                })
              }
              placeholder="Send It Later description"
              className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs"
            />
            <input
              type="text"
              value={settings.artworkSupply?.uploadNowText ?? ''}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  artworkSupply: {
                    ...(settings.artworkSupply || DEFAULT_SITE_SETTINGS.artworkSupply!),
                    uploadNowText: e.target.value,
                  },
                })
              }
              placeholder="Upload It Now description"
              className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs"
            />
            <div className="flex items-center gap-2">
              <label className="text-[11px] font-bold text-slate-600">Max Upload Size (MB):</label>
              <input
                type="number"
                min={1}
                max={250}
                value={settings.artworkSupply?.maxSizeMb ?? 50}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    artworkSupply: {
                      ...(settings.artworkSupply || DEFAULT_SITE_SETTINGS.artworkSupply!),
                      maxSizeMb: Number(e.target.value) || 50,
                    },
                  })
                }
                className="w-24 h-8 px-2.5 rounded-lg border border-slate-200 bg-white text-xs"
              />
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
            <p className="text-[11px] font-black uppercase tracking-wider text-slate-600">Buy Box Error &amp; Contact Link</p>
            <input
              type="text"
              value={settings.priceErrorText ?? ''}
              onChange={(e) => setSettings({ ...settings, priceErrorText: e.target.value })}
              placeholder="There was a problem getting the price of your item. Please try again or contact us."
              className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs"
            />
            <input
              type="text"
              value={settings.contactHref ?? '/contact'}
              onChange={(e) => setSettings({ ...settings, contactHref: e.target.value })}
              placeholder="/contact"
              className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs"
            />
          </div>
        </div>
      </div>

      {/* 1. Business & Contact */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 space-y-4">
        <div className="flex items-center gap-2 text-sm font-black text-slate-900 border-b border-slate-100 pb-3">
          <Buildings weight="bold" className="h-4 w-4 text-blue-600" />
          <span>Business Identity &amp; Contact</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Trading Name</label>
            <input
              type="text"
              value={settings.businessName}
              onChange={(e) => setSettings({ ...settings, businessName: e.target.value })}
              className="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Legal Business Name</label>
            <input
              type="text"
              value={settings.legalName}
              onChange={(e) => setSettings({ ...settings, legalName: e.target.value })}
              className="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Company Number</label>
            <input
              type="text"
              value={settings.companyNo}
              onChange={(e) => setSettings({ ...settings, companyNo: e.target.value })}
              className="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">VAT Number</label>
            <input
              type="text"
              value={settings.vatNo}
              onChange={(e) => setSettings({ ...settings, vatNo: e.target.value })}
              className="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Telephone</label>
            <input
              type="text"
              value={settings.phone}
              onChange={(e) => setSettings({ ...settings, phone: e.target.value })}
              className="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">WhatsApp Number</label>
            <input
              type="text"
              value={settings.whatsapp}
              onChange={(e) => setSettings({ ...settings, whatsapp: e.target.value })}
              placeholder="Optional"
              className="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">Full Street Address &amp; Postcode</label>
          <input
            type="text"
            value={settings.address}
            onChange={(e) => setSettings({ ...settings, address: e.target.value })}
            className="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Sales Email</label>
            <input
              type="text"
              value={settings.emails.sales}
              onChange={(e) =>
                setSettings({ ...settings, emails: { ...settings.emails, sales: e.target.value } })
              }
              className="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Artwork / Trade Email</label>
            <input
              type="text"
              value={settings.emails.artwork}
              onChange={(e) =>
                setSettings({ ...settings, emails: { ...settings.emails, artwork: e.target.value } })
              }
              className="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">General Info Email</label>
            <input
              type="text"
              value={settings.emails.info}
              onChange={(e) =>
                setSettings({ ...settings, emails: { ...settings.emails, info: e.target.value } })
              }
              className="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Careers Email (optional)</label>
            <input
              type="text"
              value={settings.emails.careers || ''}
              onChange={(e) =>
                setSettings({ ...settings, emails: { ...settings.emails, careers: e.target.value } })
              }
              className="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Navbar &amp; Sticky Navbar Logo (SVG/PNG)
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={settings.logoUrl || ''}
                onChange={(e) => setSettings({ ...settings, logoUrl: e.target.value })}
                placeholder="https://..."
                className="flex-1 h-10 px-3 rounded-xl border border-slate-200 text-xs"
              />
              <label className="inline-flex items-center px-3 h-10 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold cursor-pointer">
                <UploadSimple className="h-4 w-4 mr-1" />
                Upload
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    try {
                      const url = await uploadSingleImage(f);
                      setSettings((prev) => ({ ...prev, logoUrl: url }));
                      showToast('success', 'Navbar & sticky navbar logo uploaded.');
                    } catch (err: any) {
                      showToast('error', err.message);
                    }
                  }}
                />
              </label>
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Footer Logo (SVG/PNG)
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={settings.logoIconUrl || ''}
                onChange={(e) => setSettings({ ...settings, logoIconUrl: e.target.value })}
                placeholder="https://..."
                className="flex-1 h-10 px-3 rounded-xl border border-slate-200 text-xs"
              />
              <label className="inline-flex items-center px-3 h-10 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold cursor-pointer">
                <UploadSimple className="h-4 w-4 mr-1" />
                Upload
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    try {
                      const url = await uploadSingleImage(f);
                      setSettings((prev) => ({ ...prev, logoIconUrl: url }));
                      showToast('success', 'Footer logo uploaded.');
                    } catch (err: any) {
                      showToast('error', err.message);
                    }
                  }}
                />
              </label>
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Brand Accent Colour</label>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={settings.accentColour && /^#[0-9a-fA-F]{6}$/.test(settings.accentColour) ? settings.accentColour : '#ff8a14'}
                onChange={(e) => setSettings({ ...settings, accentColour: e.target.value })}
                className="h-10 w-12 p-1 rounded-xl border border-slate-200 cursor-pointer"
              />
              <input
                type="text"
                value={settings.accentColour || ''}
                onChange={(e) => setSettings({ ...settings, accentColour: e.target.value })}
                placeholder="#ff8a14"
                className="flex-1 h-10 px-3 rounded-xl border border-slate-200 text-xs font-mono"
              />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-1">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Google Maps Embed URL (Contact page)</label>
            <input
              type="text"
              value={settings.mapEmbedUrl || ''}
              onChange={(e) => setSettings({ ...settings, mapEmbedUrl: e.target.value })}
              placeholder="Optional iframe src (auto-generated from address/coords if blank)"
              className="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Bank Holidays Note</label>
            <input
              type="text"
              value={settings.bankHolidayNote || ''}
              onChange={(e) => setSettings({ ...settings, bankHolidayNote: e.target.value })}
              placeholder="e.g. Closed on UK Bank Holidays"
              className="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Announcement Banner (optional)</label>
            <input
              type="text"
              value={settings.announcement || ''}
              onChange={(e) => setSettings({ ...settings, announcement: e.target.value })}
              placeholder="Optional site-wide notice..."
              className="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs"
            />
          </div>
        </div>
      </div>

      {/* 2. Turnaround & Opening Hours */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2 text-sm font-black text-slate-900">
            <Clock weight="bold" className="h-4 w-4 text-emerald-600" />
            <span>Dispatch Cut-off, Express Turnaround &amp; Opening Hours (Europe/London)</span>
          </div>
          {(settings.openingHours || []).length === 0 && (
            <button
              type="button"
              onClick={initWeekdays}
              className="px-3 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-bold cursor-pointer"
            >
              + Add Mon–Sun Schedule
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Daily Dispatch Cut-off (HH:mm)</label>
            <input
              type="text"
              value={settings.dispatchCutoff}
              onChange={(e) => setSettings({ ...settings, dispatchCutoff: e.target.value })}
              placeholder="e.g. 15:00 (leave blank to hide)"
              className="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Express Turnaround Message</label>
            <input
              type="text"
              value={settings.expressMessage || ''}
              onChange={(e) => setSettings({ ...settings, expressMessage: e.target.value })}
              placeholder="Optional express message"
              className="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Bank Holidays (YYYY-MM-DD, comma-separated)</label>
            <input
              type="text"
              value={bankHolidaysText}
              onChange={(e) => setBankHolidaysText(e.target.value)}
              placeholder="2026-12-25, 2026-12-26"
              className="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs"
            />
          </div>
        </div>

        {(settings.openingHours || []).length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2">
            {(settings.openingHours || []).map((entry, idx) => (
              <div key={entry.day} className="p-3 rounded-xl border border-slate-200 bg-slate-50 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-800">{entry.day}</span>
                  <label className="flex items-center gap-1 text-[11px] text-slate-600 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(entry.closed)}
                      onChange={(e) => updateHour(idx, { closed: e.target.checked })}
                    />
                    Closed
                  </label>
                </div>
                {!entry.closed && (
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={entry.open}
                      onChange={(e) => updateHour(idx, { open: e.target.value })}
                      className="w-full h-8 px-2 rounded border border-slate-200 bg-white text-xs"
                    />
                    <span className="text-xs text-slate-400">–</span>
                    <input
                      type="text"
                      value={entry.close}
                      onChange={(e) => updateHour(idx, { close: e.target.value })}
                      className="w-full h-8 px-2 rounded border border-slate-200 bg-white text-xs"
                    />
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        <div className="flex flex-wrap gap-6 pt-3 border-t border-slate-100">
          <label className="flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={settings.expressAvailable}
              onChange={(e) => setSettings({ ...settings, expressAvailable: e.target.checked })}
            />
            Express Turnaround AVAILABLE
          </label>
          <label className="flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(settings.showProfitTables)}
              onChange={(e) => setSettings({ ...settings, showProfitTables: e.target.checked })}
            />
            Show Profit Potential tables globally
          </label>
          <label className="flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(settings.showPaymentLogos)}
              onChange={(e) => setSettings({ ...settings, showPaymentLogos: e.target.checked })}
            />
            Show payment logos in footer (Phase 2 — otherwise shows Contact &amp; Opening Hours)
          </label>
        </div>
      </div>

      {/* 3. Navigation Right Links, Trade Block, Social & Trust Logos */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 space-y-5">
        <div className="flex items-center gap-2 text-sm font-black text-slate-900 border-b border-slate-100 pb-3">
          <ShareNetwork weight="bold" className="h-4 w-4 text-orange-500" />
          <span>Header Right Links, Homepage Trade Block, Socials &amp; Trust Logos</span>
        </div>

        {/* Header Right Links */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-800">Header Right Nav Links (e.g. Artwork, FAQs, Contact)</span>
            <button
              type="button"
              onClick={() =>
                setSettings((prev) => ({
                  ...prev,
                  headerRightLinks: [...(prev.headerRightLinks || []), { label: '', href: '' }],
                }))
              }
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-100 text-xs font-bold cursor-pointer"
            >
              <Plus className="h-3 w-3" /> Add Nav Link
            </button>
          </div>
          {(settings.headerRightLinks || []).map((lnk, idx) => (
            <div key={idx} className="flex gap-2 items-center">
              <input
                type="text"
                value={lnk.label}
                onChange={(e) =>
                  setSettings((prev) => ({
                    ...prev,
                    headerRightLinks: (prev.headerRightLinks || []).map((it, i) =>
                      i === idx ? { ...it, label: e.target.value } : it
                    ),
                  }))
                }
                placeholder="Label (e.g. Artwork)"
                className="w-1/2 h-8 px-2.5 rounded border border-slate-200 text-xs"
              />
              <input
                type="text"
                value={lnk.href}
                onChange={(e) =>
                  setSettings((prev) => ({
                    ...prev,
                    headerRightLinks: (prev.headerRightLinks || []).map((it, i) =>
                      i === idx ? { ...it, href: e.target.value } : it
                    ),
                  }))
                }
                placeholder="/artwork-guides"
                className="w-1/2 h-8 px-2.5 rounded border border-slate-200 text-xs"
              />
              <button
                type="button"
                onClick={() =>
                  setSettings((prev) => ({
                    ...prev,
                    headerRightLinks: (prev.headerRightLinks || []).filter((_, i) => i !== idx),
                  }))
                }
                className="p-1.5 text-rose-600 cursor-pointer"
              >
                <Trash className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>

        {/* Socials */}
        <div className="grid grid-cols-1 md:grid-cols-5 gap-3 pt-2 border-t border-slate-100">
          {(['blog', 'linkedin', 'facebook', 'instagram', 'x'] as const).map((key) => (
            <div key={key}>
              <label className="block text-xs font-bold text-slate-700 mb-1 uppercase">{key}</label>
              <input
                type="text"
                value={settings.socialLinks?.[key] || ''}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    socialLinks: { ...settings.socialLinks, [key]: e.target.value },
                  })
                }
                placeholder="Leave blank to hide"
                className="w-full h-9 px-3 rounded-xl border border-slate-200 text-xs"
              />
            </div>
          ))}
        </div>

        {/* Trade Block & Promo */}
        <div className="pt-3 border-t border-slate-100 space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Homepage Right Block Heading</label>
              <input
                type="text"
                value={settings.tradeBlockTitle || ''}
                onChange={(e) => setSettings({ ...settings, tradeBlockTitle: e.target.value })}
                placeholder="Leave blank to hide block"
                className="w-full h-9 px-3 rounded-xl border border-slate-200 text-xs"
              />
            </div>
            <div className="flex items-end pb-1">
              <label className="flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(settings.tradePromo?.enabled)}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      tradePromo: { ...settings.tradePromo, enabled: e.target.checked },
                    })
                  }
                />
                Enable Promo Card inside Trade Block
              </label>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-700">Trade Block Links</span>
              <button
                type="button"
                onClick={() =>
                  setSettings((prev) => ({
                    ...prev,
                    tradeBlockLinks: [...(prev.tradeBlockLinks || []), { label: '', href: '' }],
                  }))
                }
                className="px-2 py-1 rounded bg-slate-100 text-xs font-bold cursor-pointer"
              >
                + Add Link
              </button>
            </div>
            {(settings.tradeBlockLinks || []).map((lnk, idx) => (
              <div key={idx} className="flex gap-2 items-center">
                <input
                  type="text"
                  value={lnk.label}
                  onChange={(e) =>
                    setSettings((prev) => ({
                      ...prev,
                      tradeBlockLinks: (prev.tradeBlockLinks || []).map((it, i) =>
                        i === idx ? { ...it, label: e.target.value } : it
                      ),
                    }))
                  }
                  placeholder="Label"
                  className="w-1/2 h-8 px-2 rounded border border-slate-200 text-xs"
                />
                <input
                  type="text"
                  value={lnk.href}
                  onChange={(e) =>
                    setSettings((prev) => ({
                      ...prev,
                      tradeBlockLinks: (prev.tradeBlockLinks || []).map((it, i) =>
                        i === idx ? { ...it, href: e.target.value } : it
                      ),
                    }))
                  }
                  placeholder="/path"
                  className="w-1/2 h-8 px-2 rounded border border-slate-200 text-xs"
                />
                <button
                  type="button"
                  onClick={() =>
                    setSettings((prev) => ({
                      ...prev,
                      tradeBlockLinks: (prev.tradeBlockLinks || []).filter((_, i) => i !== idx),
                    }))
                  }
                  className="p-1 text-rose-600 cursor-pointer"
                >
                  <Trash className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>

          {settings.tradePromo?.enabled && (
            <div className="grid grid-cols-1 md:grid-cols-4 gap-2 p-3 rounded-xl bg-slate-50 border border-slate-200">
              <input
                type="text"
                value={settings.tradePromo.title || ''}
                onChange={(e) =>
                  setSettings({ ...settings, tradePromo: { ...settings.tradePromo!, title: e.target.value } })
                }
                placeholder="Promo Title"
                className="h-8 px-2 rounded border border-slate-200 bg-white text-xs"
              />
              <input
                type="text"
                value={settings.tradePromo.description || ''}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    tradePromo: { ...settings.tradePromo!, description: e.target.value },
                  })
                }
                placeholder="Short description"
                className="h-8 px-2 rounded border border-slate-200 bg-white text-xs"
              />
              <input
                type="text"
                value={settings.tradePromo.buttonText || ''}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    tradePromo: { ...settings.tradePromo!, buttonText: e.target.value },
                  })
                }
                placeholder="Button Text"
                className="h-8 px-2 rounded border border-slate-200 bg-white text-xs"
              />
              <input
                type="text"
                value={settings.tradePromo.buttonUrl || ''}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    tradePromo: { ...settings.tradePromo!, buttonUrl: e.target.value },
                  })
                }
                placeholder="Button URL"
                className="h-8 px-2 rounded border border-slate-200 bg-white text-xs"
              />
            </div>
          )}
        </div>

        {/* Trust Logos */}
        <div className="pt-3 border-t border-slate-100 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-800">Client Trust Logos</span>
            <Button type="button" variant="outline" size="sm" onClick={addTrustLogo}>
              <Plus className="h-3.5 w-3.5 mr-1" />
              Add Client Logo
            </Button>
          </div>
          {(settings.trustLogos || []).map((logo, idx) => (
            <div key={logo.id || idx} className="flex flex-wrap items-center gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200">
              <input
                type="text"
                value={logo.name}
                onChange={(e) => updateTrustLogo(idx, { name: e.target.value })}
                placeholder="Client name"
                className="h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs w-44"
              />
              <input
                type="text"
                value={logo.imageUrl}
                onChange={(e) => updateTrustLogo(idx, { imageUrl: e.target.value })}
                placeholder="Logo image URL"
                className="flex-1 min-w-[200px] h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs"
              />
              <label className="inline-flex items-center px-3 h-9 rounded-lg bg-white border border-slate-200 text-xs font-bold cursor-pointer hover:bg-slate-100">
                Upload
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    try {
                      const url = await uploadSingleImage(f);
                      updateTrustLogo(idx, { imageUrl: url });
                    } catch (err: any) {
                      showToast('error', err.message);
                    }
                  }}
                />
              </label>
              <button
                type="button"
                onClick={() => removeTrustLogo(idx)}
                className="p-2 text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer"
              >
                <Trash className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* 4. FAQs Manager */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 space-y-3">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2 text-sm font-black text-slate-900">
            <Question weight="bold" className="h-4 w-4 text-blue-600" />
            <span>FAQs (/faqs &amp; AEO Schema)</span>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() =>
              setSettings((prev) => ({
                ...prev,
                faqs: [...(prev.faqs || []), { question: '', answer: '' }],
              }))
            }
          >
            <Plus className="h-3.5 w-3.5 mr-1" /> Add FAQ
          </Button>
        </div>

        {(settings.faqs || []).map((faq, idx) => (
          <div key={idx} className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
            <div className="flex gap-2">
              <input
                type="text"
                value={faq.question}
                onChange={(e) =>
                  setSettings((prev) => ({
                    ...prev,
                    faqs: (prev.faqs || []).map((it, i) =>
                      i === idx ? { ...it, question: e.target.value } : it
                    ),
                  }))
                }
                placeholder="Question"
                className="flex-1 h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs font-bold"
              />
              <button
                type="button"
                onClick={() =>
                  setSettings((prev) => ({
                    ...prev,
                    faqs: (prev.faqs || []).filter((_, i) => i !== idx),
                  }))
                }
                className="p-2 text-rose-600 cursor-pointer"
              >
                <Trash className="h-4 w-4" />
              </button>
            </div>
            <textarea
              rows={2}
              value={faq.answer}
              onChange={(e) =>
                setSettings((prev) => ({
                  ...prev,
                  faqs: (prev.faqs || []).map((it, i) =>
                    i === idx ? { ...it, answer: e.target.value } : it
                  ),
                }))
              }
              placeholder="Answer"
              className="w-full p-2.5 rounded-lg border border-slate-200 bg-white text-xs"
            />
          </div>
        ))}
      </div>

      {/* 5. Static Info & Legal Pages Content */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 space-y-4">
        <div className="flex items-center gap-2 text-sm font-black text-slate-900 border-b border-slate-100 pb-3">
          <FileText weight="bold" className="h-4 w-4 text-blue-600" />
          <span>Info &amp; Legal Page Content (HTML or Text)</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {(
            [
              ['about', 'About Us (/about)'],
              ['delivery', 'Delivery & Turnaround (/delivery)'],
              ['resellerResources', 'Reseller Resources (/reseller-resources)'],
              ['privacy', 'Privacy Policy (/privacy-policy)'],
              ['terms', 'Terms & Conditions (/terms)'],
              ['cookies', 'Cookie Policy (/cookies)'],
              ['environmental', 'Environmental Policy (/environmental-policy)'],
            ] as const
          ).map(([key, label]) => (
            <div key={key}>
              <label className="block text-xs font-bold text-slate-700 mb-1">{label}</label>
              <textarea
                rows={3}
                value={settings.pageContents?.[key] || ''}
                onChange={(e) =>
                  setSettings((prev) => ({
                    ...prev,
                    pageContents: { ...(prev.pageContents || {}), [key]: e.target.value },
                  }))
                }
                className="w-full p-2.5 rounded-xl border border-slate-200 text-xs"
              />
            </div>
          ))}
        </div>
      </div>

      {/* 6. SEO & Footer Links */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 space-y-4">
        <div className="flex items-center gap-2 text-sm font-black text-slate-900 border-b border-slate-100 pb-3">
          <Globe weight="bold" className="h-4 w-4 text-blue-600" />
          <span>SEO, Schema.org, llms.txt &amp; Footer Links</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Default Meta Title</label>
            <input
              type="text"
              value={settings.seo?.metaTitle || ''}
              onChange={(e) =>
                setSettings({ ...settings, seo: { ...settings.seo, metaTitle: e.target.value } })
              }
              placeholder="Sign Today | Fast Signage, Banners & Large-Format Printing in London (E7 8JF)"
              className="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Service Area (GEO / Local SEO)</label>
            <input
              type="text"
              value={settings.seo?.serviceArea || ''}
              onChange={(e) =>
                setSettings({ ...settings, seo: { ...settings.seo, serviceArea: e.target.value } })
              }
              placeholder="In-store pickup at 75 Green Street, London E7 8JF & fast delivery across all of London"
              className="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Default Meta Description</label>
            <textarea
              rows={2}
              value={settings.seo?.metaDescription || ''}
              onChange={(e) =>
                setSettings({ ...settings, seo: { ...settings.seo, metaDescription: e.target.value } })
              }
              placeholder="Fast large-format signage, banners & displays from 75 Green Street, London E7 8JF..."
              className="w-full p-2.5 rounded-xl border border-slate-200 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              llms.txt AI Summary (ChatGPT, Gemini, Perplexity)
            </label>
            <textarea
              rows={2}
              value={settings.seo?.llmsSummary || ''}
              onChange={(e) =>
                setSettings({ ...settings, seo: { ...settings.seo, llmsSummary: e.target.value } })
              }
              placeholder="Leave blank to auto-generate rich London E7 8JF pickup & fast delivery summary..."
              className="w-full p-2.5 rounded-xl border border-slate-200 text-xs"
            />
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs font-bold text-slate-700 mb-1">
              SEO Keywords (comma-separated)
            </label>
            <input
              type="text"
              value={settings.seo?.keywords || ''}
              onChange={(e) =>
                setSettings({ ...settings, seo: { ...settings.seo, keywords: e.target.value } })
              }
              placeholder="signage printing London, banner printing East London, 75 Green Street E7 8JF, fast London banner delivery..."
              className="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Latitude (GeoCoordinates)
            </label>
            <input
              type="text"
              value={settings.seo?.geoLat || ''}
              onChange={(e) =>
                setSettings({ ...settings, seo: { ...settings.seo, geoLat: e.target.value } })
              }
              placeholder="51.5367"
              className="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Longitude (GeoCoordinates)
            </label>
            <input
              type="text"
              value={settings.seo?.geoLng || ''}
              onChange={(e) =>
                setSettings({ ...settings, seo: { ...settings.seo, geoLng: e.target.value } })
              }
              placeholder="0.0272"
              className="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Google Review / Business Profile URL</label>
            <input
              type="text"
              value={settings.seo?.googleReviewUrl || ''}
              onChange={(e) =>
                setSettings({ ...settings, seo: { ...settings.seo, googleReviewUrl: e.target.value } })
              }
              placeholder="https://g.page/r/..."
              className="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Trustpilot Profile URL</label>
            <input
              type="text"
              value={settings.seo?.trustpilotUrl || ''}
              onChange={(e) =>
                setSettings({ ...settings, seo: { ...settings.seo, trustpilotUrl: e.target.value } })
              }
              placeholder="https://uk.trustpilot.com/review/..."
              className="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs"
            />
          </div>
        </div>

        {/* Footer Reseller Intro & Secure Payments Configuration (B5) */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-slate-100">
          <div className="space-y-2">
            <label className="block text-xs font-bold text-slate-700">
              Footer Reseller Resources Intro Paragraph
            </label>
            <textarea
              rows={3}
              value={settings.footerResellerIntro || ''}
              onChange={(e) => setSettings({ ...settings, footerResellerIntro: e.target.value })}
              placeholder="Short paragraph displayed above Reseller Resources links..."
              className="w-full p-2.5 rounded-xl border border-slate-200 text-xs"
            />
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-bold text-slate-700">
              Footer Secure Payments Copy (shown when Payment Logos enabled)
            </label>
            <textarea
              rows={2}
              value={settings.paymentsText || ''}
              onChange={(e) => setSettings({ ...settings, paymentsText: e.target.value })}
              placeholder="e.g. All online card payments are processed securely via Stripe."
              className="w-full p-2.5 rounded-xl border border-slate-200 text-xs"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={settings.paymentsTermsUrl || ''}
                onChange={(e) => setSettings({ ...settings, paymentsTermsUrl: e.target.value })}
                placeholder="Stripe Terms URL (optional)"
                className="h-8 px-2.5 rounded-lg border border-slate-200 text-[11px]"
              />
              <input
                type="text"
                value={settings.paymentsPrivacyUrl || ''}
                onChange={(e) => setSettings({ ...settings, paymentsPrivacyUrl: e.target.value })}
                placeholder="Stripe Privacy URL (optional)"
                className="h-8 px-2.5 rounded-lg border border-slate-200 text-[11px]"
              />
            </div>
          </div>
        </div>

        {/* Payment Logos (real image uploads — Powered by Stripe, VISA, Mastercard) */}
        <div className="space-y-2 pt-2 border-t border-slate-100">
          <div className="flex items-center justify-between">
            <span className="text-xs font-black text-slate-800">
              Footer Payment Logos (images shown under Secure Payments)
            </span>
            <button
              type="button"
              onClick={() =>
                setSettings((prev) => ({
                  ...prev,
                  paymentLogos: [...(prev.paymentLogos || []), { imageUrl: '', alt: '' }],
                }))
              }
              className="px-2.5 py-1 rounded bg-slate-100 text-[11px] font-bold cursor-pointer"
            >
              + Add Payment Logo
            </button>
          </div>
          {(settings.paymentLogos || []).map((pl, idx) => (
            <div key={idx} className="flex flex-wrap items-center gap-2 p-2 rounded-xl bg-slate-50 border border-slate-200">
              <input
                type="text"
                value={pl.alt}
                onChange={(e) =>
                  setSettings((prev) => ({
                    ...prev,
                    paymentLogos: (prev.paymentLogos || []).map((item, i) =>
                      i === idx ? { ...item, alt: e.target.value } : item
                    ),
                  }))
                }
                placeholder="Alt text (e.g. Powered by Stripe, VISA)"
                className="w-44 h-8 px-2.5 rounded border border-slate-200 bg-white text-[11px]"
              />
              <input
                type="text"
                value={pl.imageUrl}
                onChange={(e) =>
                  setSettings((prev) => ({
                    ...prev,
                    paymentLogos: (prev.paymentLogos || []).map((item, i) =>
                      i === idx ? { ...item, imageUrl: e.target.value } : item
                    ),
                  }))
                }
                placeholder="Logo image URL"
                className="flex-1 min-w-[160px] h-8 px-2.5 rounded border border-slate-200 bg-white text-[11px]"
              />
              <label className="inline-flex items-center px-2.5 h-8 rounded bg-white border border-slate-200 text-[11px] font-bold cursor-pointer hover:bg-slate-100">
                Upload
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    try {
                      const url = await uploadSingleImage(f);
                      setSettings((prev) => ({
                        ...prev,
                        paymentLogos: (prev.paymentLogos || []).map((item, i) =>
                          i === idx ? { ...item, imageUrl: url } : item
                        ),
                      }));
                    } catch (err: any) {
                      showToast('error', err.message);
                    }
                  }}
                />
              </label>
              <button
                type="button"
                onClick={() =>
                  setSettings((prev) => ({
                    ...prev,
                    paymentLogos: (prev.paymentLogos || []).filter((_, i) => i !== idx),
                  }))
                }
                className="p-1 text-rose-600 cursor-pointer"
              >
                <Trash className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 border-t border-slate-100">
          {(['aboutService', 'resellerResources', 'legalLinks'] as const).map((colKey) => (
            <div key={colKey} className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-slate-800 uppercase">{colKey}</span>
                <button
                  type="button"
                  onClick={() => addFooterLink(colKey)}
                  className="px-2 py-0.5 rounded bg-slate-100 text-[11px] font-bold cursor-pointer"
                >
                  + Add
                </button>
              </div>
              {(settings.footerLinks?.[colKey] || []).map((link, idx, arr) => (
                <div key={idx} className="flex gap-1 items-center">
                  <div className="flex flex-col">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() =>
                        setSettings((prev) => {
                          const list = [...(prev.footerLinks?.[colKey] || [])];
                          const [moved] = list.splice(idx, 1);
                          list.splice(idx - 1, 0, moved);
                          return {
                            ...prev,
                            footerLinks: { ...prev.footerLinks, [colKey]: list },
                          };
                        })
                      }
                      className="text-[10px] leading-none text-slate-400 hover:text-slate-700 disabled:opacity-25 cursor-pointer"
                      title="Move up"
                    >
                      ▲
                    </button>
                    <button
                      type="button"
                      disabled={idx === arr.length - 1}
                      onClick={() =>
                        setSettings((prev) => {
                          const list = [...(prev.footerLinks?.[colKey] || [])];
                          const [moved] = list.splice(idx, 1);
                          list.splice(idx + 1, 0, moved);
                          return {
                            ...prev,
                            footerLinks: { ...prev.footerLinks, [colKey]: list },
                          };
                        })
                      }
                      className="text-[10px] leading-none text-slate-400 hover:text-slate-700 disabled:opacity-25 cursor-pointer"
                      title="Move down"
                    >
                      ▼
                    </button>
                  </div>
                  <input
                    type="text"
                    value={link.label}
                    onChange={(e) => updateFooterLinkList(colKey, idx, { label: e.target.value })}
                    placeholder="Label"
                    className="w-1/2 h-8 px-2 rounded border border-slate-200 text-[11px]"
                  />
                  <input
                    type="text"
                    value={link.href}
                    onChange={(e) => updateFooterLinkList(colKey, idx, { href: e.target.value })}
                    placeholder="/path"
                    className="w-1/2 h-8 px-2 rounded border border-slate-200 text-[11px]"
                  />
                  <button
                    type="button"
                    onClick={() => removeFooterLink(colKey, idx)}
                    className="p-1 text-rose-600 cursor-pointer"
                  >
                    <Trash className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    </form>
  );
}
