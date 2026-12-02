'use client';

import React, { useEffect, useState } from 'react';
import { CategoryConfig, Product, ProductInput } from '@/lib/types';
import { getProductPricingData } from '@/lib/db';
import { slugify } from '@/lib/utils';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import {
  GalleryTab,
  OptionsVariantsTab,
  PriceFinishesTab,
  ProductPicker,
} from './ProductFormTabs';
import {
  ContentTab,
  DEFAULT_VENTURE_PRODUCT_STATE,
  SeoTab,
  SpecificationTab,
  TemplatesTab,
  uploadImageFile,
  VentureProductState,
} from './VentureProductFields';
import { UploadSimple, WarningCircle } from '@phosphor-icons/react';

interface ProductFormProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: ProductInput, id?: string) => Promise<void>;
  initialProduct?: Product | null;
  categories: CategoryConfig[];
  allProducts?: Product[];
}

type FormTabId =
  | 'basics'
  | 'gallery'
  | 'options'
  | 'finishes'
  | 'content'
  | 'spec'
  | 'templates'
  | 'seo';

export function ProductForm({
  isOpen,
  onClose,
  onSubmit,
  initialProduct,
  categories,
  allProducts = [],
}: ProductFormProps) {
  const [activeTab, setActiveTab] = useState<FormTabId>('basics');
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [slugManuallyEdited, setSlugManuallyEdited] = useState(false);
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<string>(categories[0]?.name || '');
  const [subcategory, setSubcategory] = useState<string>('');
  const [quoteOnly, setQuoteOnly] = useState<boolean>(false);
  const [ventureState, setVentureState] = useState<VentureProductState>(
    DEFAULT_VENTURE_PRODUCT_STATE
  );
  const [formError, setFormError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const patchVenture = (partial: Partial<VentureProductState>) =>
    setVentureState((prev) => ({ ...prev, ...partial }));

  const isMaterial = ventureState.kind === 'material';

  const visibleTabs: Array<{ id: FormTabId; label: string }> = isMaterial
    ? [
        { id: 'basics', label: 'Basics' },
        { id: 'gallery', label: 'Gallery' },
        { id: 'finishes', label: 'Price & Finishes' },
        { id: 'content', label: 'Content' },
        { id: 'seo', label: 'SEO' },
      ]
    : [
        { id: 'basics', label: 'Basics' },
        { id: 'gallery', label: 'Gallery' },
        { id: 'options', label: 'Options & Variants' },
        { id: 'content', label: 'Content' },
        { id: 'spec', label: 'Specification' },
        { id: 'templates', label: 'Templates' },
        { id: 'seo', label: 'SEO' },
      ];

  // Hydrate when opening modal or switching initialProduct
  useEffect(() => {
    if (!isOpen) return;
    setFormError('');
    setActiveTab('basics');

    if (initialProduct) {
      setTitle(initialProduct.title || '');
      setSlug(initialProduct.slug || '');
      setSlugManuallyEdited(true);
      setDescription(initialProduct.description || '');
      setCategory(initialProduct.category || categories[0]?.name || '');
      setSubcategory(initialProduct.subcategory || '');
      setQuoteOnly(Boolean(initialProduct.hidePriceTable || initialProduct.hidePrice));

      // Normalize gallery from gallery[] or legacy images[]/imageUrl
      const normalizedGallery =
        Array.isArray(initialProduct.gallery) && initialProduct.gallery.length > 0
          ? initialProduct.gallery
          : Array.from(
              new Set([
                ...(Array.isArray(initialProduct.images) ? initialProduct.images : []),
                ...(initialProduct.imageUrl ? [initialProduct.imageUrl] : []),
              ])
            )
              .filter(Boolean)
              .map((url, idx) => ({ id: `img_${idx}`, url, caption: '', variantId: '' }));

      const kind: 'product' | 'material' =
        initialProduct.kind === 'material' ? 'material' : 'product';

      setVentureState({
        ...DEFAULT_VENTURE_PRODUCT_STATE,
        kind,
        pricingMode: kind === 'material' ? 'per_sqm' : 'variants',
        pricePerSqm:
          initialProduct.pricePerSqm !== undefined
            ? String(initialProduct.pricePerSqm)
            : kind === 'material' && initialProduct.price
            ? String(initialProduct.price)
            : '',
        minChargeGbp:
          initialProduct.minChargeGbp !== undefined ? String(initialProduct.minChargeGbp) : '',
        minChargeSqm:
          initialProduct.minChargeSqm !== undefined ? String(initialProduct.minChargeSqm) : '',
        maxWidthMm:
          initialProduct.maxWidthMm !== undefined ? String(initialProduct.maxWidthMm) : '',
        maxHeightMm:
          initialProduct.maxHeightMm !== undefined ? String(initialProduct.maxHeightMm) : '',
        showPriceMatrix: initialProduct.showPriceMatrix !== false,
        matrixSizesInput:
          Array.isArray(initialProduct.matrixSizes) && initialProduct.matrixSizes.length > 0
            ? initialProduct.matrixSizes.join(', ')
            : '1, 2, 3, 4, 5',
        isNew: Boolean(initialProduct.isNew),
        isFeatured: Boolean(initialProduct.isFeatured),
        strapline: initialProduct.strapline || '',
        tagline: initialProduct.tagline || '',
        logoImageUrl: initialProduct.logoImageUrl || '',
        titleLogoUrl: initialProduct.titleLogoUrl || '',
        tileImageUrl: initialProduct.tileImageUrl || '',
        tileDescription: initialProduct.tileDescription || '',
        replacementFor: initialProduct.replacementFor || '',
        templateNotesHtml: initialProduct.templateNotesHtml || '',
        overviewRichText: initialProduct.overviewRichText || '',
        usesRichText: initialProduct.usesRichText || '',
        noticeRichText: initialProduct.noticeRichText || '',
        overviewBullets: Array.isArray(initialProduct.overviewBullets)
          ? initialProduct.overviewBullets
          : [],
        whatYouGet: Array.isArray(initialProduct.whatYouGet) ? initialProduct.whatYouGet : [],
        gallery: normalizedGallery,
        optionGroups: Array.isArray(initialProduct.optionGroups)
          ? initialProduct.optionGroups
          : [],
        finishes: Array.isArray(initialProduct.finishes) ? initialProduct.finishes : [],
        variants: Array.isArray(initialProduct.variants) ? initialProduct.variants : [],
        specTable: initialProduct.specTable || { rows: [], values: {}, hiddenVariantIds: [] },
        contentSections: Array.isArray(initialProduct.contentSections)
          ? initialProduct.contentSections
          : [],
        alternativesIntroHtml: initialProduct.alternatives?.introHtml || '',
        alternativesProductIds: Array.isArray(initialProduct.alternatives?.productIds)
          ? initialProduct.alternatives.productIds
          : [],
        relatedProductIds: Array.isArray(initialProduct.relatedProductIds)
          ? initialProduct.relatedProductIds
          : [],
        artworkTemplates: Array.isArray(initialProduct.artworkTemplates)
          ? initialProduct.artworkTemplates
          : [],
        seoMetaTitle: initialProduct.seo?.metaTitle || '',
        seoMetaDescription: initialProduct.seo?.metaDescription || '',
        seoOgImage: initialProduct.seo?.ogImage || '',
      });

      const targetId = initialProduct.id || initialProduct.slug;
      if (targetId && initialProduct.pricingDataExternal) {
        getProductPricingData(targetId).then((pricing) => {
          if (!pricing) return;
          setVentureState((prev) => ({
            ...prev,
            variants: pricing.variants || prev.variants,
            artworkTemplates: pricing.artworkTemplates || prev.artworkTemplates,
            specTable: pricing.specTable || prev.specTable,
          }));
        });
      }
    } else {
      setTitle('');
      setSlug('');
      setSlugManuallyEdited(false);
      setDescription('');
      setCategory(categories[0]?.name || '');
      setSubcategory('');
      setQuoteOnly(false);
      setVentureState(DEFAULT_VENTURE_PRODUCT_STATE);
    }
  }, [isOpen, initialProduct, categories]);

  // Switch invalid tab cleanly if Kind changes
  useEffect(() => {
    if (!visibleTabs.some((t) => t.id === activeTab)) {
      setActiveTab('basics');
    }
  }, [isMaterial, activeTab, visibleTabs]);

  const handleSave = async (publishState: boolean) => {
    setFormError('');
    if (!title.trim()) {
      setFormError('Product title is required.');
      setActiveTab('basics');
      return;
    }

    const cleanSlug = (slug.trim() || slugify(title)).toLowerCase();
    const galleryItems = ventureState.gallery.filter((g) => g.url.trim());
    const finalImages = galleryItems.map((g) => g.url.trim());
    const mainImage =
      finalImages[0] || ventureState.tileImageUrl.trim() || '';

    const parsedPerSqm = parseFloat(ventureState.pricePerSqm) || 0;
    const activeVariantPrices = ventureState.variants
      .filter((v) => v.isActive !== false && typeof v.priceGbp === 'number')
      .map((v) => v.priceGbp);
    const derivedFromPrice = quoteOnly
      ? 0
      : isMaterial
      ? parsedPerSqm
      : activeVariantPrices.length > 0
      ? Math.min(...activeVariantPrices)
      : initialProduct?.price || 0;

    if (!quoteOnly && isMaterial && parsedPerSqm <= 0) {
      setFormError('Please enter Price per m² for this material (or mark Quote only).');
      setActiveTab('finishes');
      return;
    }

    const parsedMatrixSizes = ventureState.matrixSizesInput
      .split(',')
      .map((s) => parseFloat(s.trim()))
      .filter((n) => !isNaN(n) && n > 0);

    const payload: ProductInput = {
      title: title.trim(),
      slug: cleanSlug,
      description: description.trim(),
      tagline: ventureState.tagline.trim() || undefined,
      titleLogoUrl: ventureState.titleLogoUrl.trim() || undefined,
      tileImageUrl: ventureState.tileImageUrl.trim() || undefined,
      tileDescription: ventureState.tileDescription.trim() || undefined,
      imageUrl: mainImage,
      images: finalImages,
      gallery: galleryItems,
      category: category || categories[0]?.name || 'General',
      subcategory: subcategory.trim() || undefined,
      kind: ventureState.kind,
      pricingMode: isMaterial ? 'per_sqm' : 'variants',
      price: Number(derivedFromPrice.toFixed(2)),
      fromPrice: Number(derivedFromPrice.toFixed(2)),
      isActive: publishState,
      isSameDayAvailable: false,
      hidePriceTable: quoteOnly,
      hidePrice: quoteOnly,
      isNew: ventureState.isNew,
      isFeatured: ventureState.isFeatured,
      replacementFor: !isMaterial ? ventureState.replacementFor.trim() || undefined : undefined,
      ...(isMaterial
        ? {
            pricePerSqm: parsedPerSqm > 0 ? parsedPerSqm : undefined,
            minChargeGbp: ventureState.minChargeGbp ? parseFloat(ventureState.minChargeGbp) : undefined,
            minChargeSqm: ventureState.minChargeSqm ? parseFloat(ventureState.minChargeSqm) : undefined,
            maxWidthMm: ventureState.maxWidthMm ? parseInt(ventureState.maxWidthMm, 10) : undefined,
            maxHeightMm: ventureState.maxHeightMm ? parseInt(ventureState.maxHeightMm, 10) : undefined,
            showPriceMatrix: ventureState.showPriceMatrix,
            matrixSizes: parsedMatrixSizes.length > 0 ? parsedMatrixSizes : undefined,
            finishes: ventureState.finishes
              .filter((f) => f.name.trim())
              .map((f, idx) => ({ ...f, name: f.name.trim(), order: idx })),
            optionGroups: undefined,
            variants: undefined,
            specTable: undefined,
            artworkTemplates: undefined,
            usesRichText: ventureState.usesRichText.trim() || undefined,
            whatYouGet: undefined,
            alternatives: undefined,
          }
        : {
            optionGroups: ventureState.optionGroups.filter(
              (g) => g.label.trim() && g.options.length > 0
            ),
            variants: ventureState.variants
              .filter((v) => v.name.trim())
              .map((v, idx) => ({ ...v, name: v.name.trim(), order: idx })),
            specTable:
              ventureState.specTable.rows.length > 0 ? ventureState.specTable : undefined,
            artworkTemplates: ventureState.artworkTemplates.filter((t) => t.variantName.trim()),
            templateNotesHtml: ventureState.templateNotesHtml.trim() || undefined,
            whatYouGet: ventureState.whatYouGet.map((s) => s.trim()).filter(Boolean),
            alternatives:
              ventureState.alternativesProductIds.length > 0 ||
              ventureState.alternativesIntroHtml.trim()
                ? {
                    introHtml: ventureState.alternativesIntroHtml.trim(),
                    productIds: ventureState.alternativesProductIds,
                  }
                : undefined,
            finishes: undefined,
            pricePerSqm: undefined,
            usesRichText: undefined,
          }),
      overviewBullets: ventureState.overviewBullets.map((s) => s.trim()).filter(Boolean),
      overviewRichText: ventureState.overviewRichText.trim() || undefined,
      noticeRichText: ventureState.noticeRichText.trim() || undefined,
      relatedProductIds: ventureState.relatedProductIds.slice(0, 4),
      contentSections: ventureState.contentSections
        .filter((s) => s.title.trim())
        .map((s, idx) => ({ ...s, order: idx + 1 })),
      seo:
        ventureState.seoMetaTitle.trim() ||
        ventureState.seoMetaDescription.trim() ||
        ventureState.seoOgImage.trim()
          ? {
              metaTitle: ventureState.seoMetaTitle.trim() || undefined,
              metaDescription: ventureState.seoMetaDescription.trim() || undefined,
              ogImage: ventureState.seoOgImage.trim() || undefined,
            }
          : undefined,
    };

    setIsSubmitting(true);
    try {
      await onSubmit(payload, initialProduct?.id);
      onClose();
    } catch (err: any) {
      setFormError(err.message || 'Failed to save product.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={initialProduct ? `Edit Product — ${initialProduct.title}` : 'Add Product'}
      maxWidth="5xl"
    >
      <div className="flex flex-col max-h-[82vh]">
        {/* Top Kind Bar + Quote Only */}
        <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-3 mb-3 shrink-0">
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-xs font-extrabold uppercase tracking-wider text-slate-600">
              Kind:
            </span>
            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-900 cursor-pointer">
              <input
                type="radio"
                name="productKind"
                checked={!isMaterial}
                onChange={() => patchVenture({ kind: 'product', pricingMode: 'variants' })}
              />
              Hardware product (Variant list)
            </label>
            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-900 cursor-pointer">
              <input
                type="radio"
                name="productKind"
                checked={isMaterial}
                onChange={() => patchVenture({ kind: 'material', pricingMode: 'per_sqm' })}
              />
              Material (per m²)
            </label>
          </div>

          <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-200 text-xs font-bold text-amber-900 cursor-pointer">
            <input
              type="checkbox"
              checked={quoteOnly}
              onChange={(e) => setQuoteOnly(e.target.checked)}
            />
            Quote only (hide prices)
          </label>
        </div>

        {/* Dynamic Tab Strip */}
        <div className="flex flex-wrap gap-1.5 border-b border-slate-200 pb-2.5 mb-4 shrink-0">
          {visibleTabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                activeTab === tab.id
                  ? 'bg-[#012169] text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {formError && (
          <div className="mb-3 p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700 flex items-center gap-2 shrink-0">
            <WarningCircle weight="fill" className="h-4 w-4 shrink-0" />
            <span>{formError}</span>
          </div>
        )}

        {/* Scrollable Tab Body */}
        <div className="flex-1 overflow-y-auto pr-1 space-y-4">
          {activeTab === 'basics' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Title <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => {
                      const val = e.target.value;
                      setTitle(val);
                      if (!slugManuallyEdited) setSlug(slugify(val));
                    }}
                    placeholder="e.g. Raptor Roller Banner"
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    URL Slug <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={slug}
                    onChange={(e) => {
                      setSlug(e.target.value);
                      setSlugManuallyEdited(true);
                    }}
                    placeholder="raptor-roller-banner"
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Category <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={category}
                    data-testid="product-category-select"
                    onChange={(e) => {
                      const nextCatName = e.target.value;
                      setCategory(nextCatName);
                      const nextCatObj = categories.find(
                        (c) => c.name.toLowerCase() === nextCatName.toLowerCase()
                      );
                      const allowedSubs = nextCatObj?.subcategories || [];
                      if (
                        subcategory &&
                        !allowedSubs.some((s) => s.toLowerCase() === subcategory.toLowerCase())
                      ) {
                        setSubcategory('');
                      }
                    }}
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs font-semibold"
                  >
                    {category &&
                      !categories.some((c) => c.name.toLowerCase() === category.toLowerCase()) && (
                        <option value={category}>{category}</option>
                      )}
                    {categories.map((cat) => (
                      <option key={cat.name} value={cat.name}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Subcategory <span className="font-normal text-slate-400">(Hover Menu Group)</span>
                  </label>
                  {(() => {
                    const selectedCatObj = categories.find(
                      (c) => c.name.toLowerCase() === category.toLowerCase()
                    );
                    const subList = (selectedCatObj?.subcategories || []).filter(Boolean);
                    const hasCustom =
                      Boolean(subcategory) &&
                      !subList.some((s) => s.toLowerCase() === subcategory.toLowerCase());
                    return (
                      <select
                        value={subcategory}
                        data-testid="product-subcategory-select"
                        onChange={(e) => setSubcategory(e.target.value)}
                        className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs font-semibold"
                      >
                        <option value="">
                          {subList.length > 0
                            ? '— Select Subcategory —'
                            : '— None (add in Categories tab) —'}
                        </option>
                        {hasCustom && <option value={subcategory}>{subcategory}</option>}
                        {subList.map((sub) => (
                          <option key={sub} value={sub}>
                            {sub}
                          </option>
                        ))}
                      </select>
                    );
                  })()}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Wordmark Logo (Optional — replaces H1 title)
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={ventureState.titleLogoUrl}
                      onChange={(e) => patchVenture({ titleLogoUrl: e.target.value })}
                      placeholder="https://..."
                      className="flex-1 h-9 px-2.5 rounded-lg border border-slate-200 text-xs"
                    />
                    <label className="inline-flex items-center gap-1 px-3 h-9 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-bold cursor-pointer">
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
                            patchVenture({ titleLogoUrl: url });
                          } catch {}
                          e.target.value = '';
                        }}
                      />
                    </label>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Tagline</label>
                  <input
                    type="text"
                    value={ventureState.tagline}
                    onChange={(e) => patchVenture({ tagline: e.target.value })}
                    placeholder="Light subtitle shown below title"
                    className="w-full h-9 px-3 rounded-lg border border-slate-200 text-xs"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-bold text-slate-700">
                    Short Description (Tiles, Menus &amp; Meta Fallback)
                  </label>
                  <span
                    className={`text-[10px] font-bold ${
                      description.length > 160 ? 'text-amber-600' : 'text-slate-400'
                    }`}
                  >
                    {description.length} / 160 chars
                  </span>
                </div>
                <textarea
                  rows={2}
                  maxLength={220}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Concise 1–2 sentence summary shown on category tiles and metadata..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                />
              </div>

              {/* Tile Group */}
              <div className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50 space-y-3">
                <div className="text-xs font-extrabold uppercase tracking-wider text-slate-600">
                  Tile (Homepage / Category Grid)
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Tile Image Override (optional — defaults to 1st Gallery image)
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={ventureState.tileImageUrl}
                        onChange={(e) => patchVenture({ tileImageUrl: e.target.value })}
                        placeholder="https://..."
                        className="flex-1 h-9 px-2.5 rounded-lg border border-slate-200 bg-white text-xs"
                      />
                      <label className="inline-flex items-center gap-1 px-2.5 h-9 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-xs font-bold cursor-pointer">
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
                              patchVenture({ tileImageUrl: url });
                            } catch {}
                            e.target.value = '';
                          }}
                        />
                      </label>
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Tile Short Description Override
                    </label>
                    <input
                      type="text"
                      value={ventureState.tileDescription}
                      onChange={(e) => patchVenture({ tileDescription: e.target.value })}
                      placeholder="Optional shorter copy for homepage tiles"
                      className="w-full h-9 px-2.5 rounded-lg border border-slate-200 bg-white text-xs"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap gap-4 pt-1">
                  <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={ventureState.isFeatured}
                      onChange={(e) => patchVenture({ isFeatured: e.target.checked })}
                    />
                    Featured Tile
                  </label>
                  <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={ventureState.isNew}
                      onChange={(e) => patchVenture({ isNew: e.target.checked })}
                    />
                    NEW Ribbon &amp; Menu Badge
                  </label>
                </div>
              </div>

              {/* Replacement Graphic For (Hardware only) */}
              {!isMaterial && (
                <div className="p-3.5 rounded-2xl border border-slate-200 bg-white space-y-2">
                  <div className="text-xs font-bold text-slate-800">
                    Replacement Graphic For <span className="font-normal text-slate-500">(Optional)</span>
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Select a parent hardware product so this replacement graphic automatically appears in the parent&apos;s &quot;Replacement Graphics&quot; section.
                  </div>
                  <ProductPicker
                    allProducts={allProducts.filter((p) => p.kind !== 'material')}
                    selectedIds={ventureState.replacementFor ? [ventureState.replacementFor] : []}
                    onChange={(next) => patchVenture({ replacementFor: next[0] || '' })}
                    single
                    excludeId={initialProduct?.id || initialProduct?.slug}
                    placeholder="Search parent hardware product..."
                  />
                </div>
              )}
            </div>
          )}

          {activeTab === 'gallery' && (
            <GalleryTab
              gallery={ventureState.gallery}
              variants={ventureState.variants}
              isMaterial={isMaterial}
              onChange={(nextGallery) => patchVenture({ gallery: nextGallery })}
            />
          )}

          {activeTab === 'options' && !isMaterial && (
            <OptionsVariantsTab
              optionGroups={ventureState.optionGroups}
              variants={ventureState.variants}
              gallery={ventureState.gallery}
              quoteOnly={quoteOnly}
              onChange={(optionGroups, variants) => patchVenture({ optionGroups, variants })}
            />
          )}

          {activeTab === 'finishes' && isMaterial && (
            <PriceFinishesTab
              pricePerSqm={ventureState.pricePerSqm}
              minChargeGbp={ventureState.minChargeGbp}
              minChargeSqm={ventureState.minChargeSqm}
              maxWidthMm={ventureState.maxWidthMm}
              maxHeightMm={ventureState.maxHeightMm}
              showPriceMatrix={ventureState.showPriceMatrix}
              matrixSizesInput={ventureState.matrixSizesInput}
              finishes={ventureState.finishes}
              quoteOnly={quoteOnly}
              onPatch={patchVenture}
            />
          )}

          {activeTab === 'content' && (
            <ContentTab
              title={title}
              isMaterial={isMaterial}
              productIdOrSlug={initialProduct?.id || initialProduct?.slug}
              allProducts={allProducts}
              state={ventureState}
              onPatch={patchVenture}
            />
          )}

          {activeTab === 'spec' && !isMaterial && (
            <SpecificationTab
              variants={ventureState.variants}
              specTable={ventureState.specTable}
              onChange={(specTable) => patchVenture({ specTable })}
            />
          )}

          {activeTab === 'templates' && !isMaterial && (
            <TemplatesTab
              variants={ventureState.variants}
              templates={ventureState.artworkTemplates}
              templateNotesHtml={ventureState.templateNotesHtml}
              onPatch={patchVenture}
            />
          )}

          {activeTab === 'seo' && (
            <SeoTab
              metaTitle={ventureState.seoMetaTitle}
              metaDescription={ventureState.seoMetaDescription}
              ogImage={ventureState.seoOgImage}
              onPatch={patchVenture}
            />
          )}
        </div>

        {/* Sticky Footer */}
        <div className="pt-3 mt-4 border-t border-slate-200 flex items-center justify-between gap-3 shrink-0 bg-white">
          <Button type="button" variant="outline" size="sm" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => handleSave(false)}
              disabled={isSubmitting}
            >
              {isSubmitting ? 'Saving...' : 'Save Draft'}
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={() => handleSave(true)}
              disabled={isSubmitting}
            >
              {isSubmitting ? 'Publishing...' : initialProduct ? 'Publish Changes' : 'Publish Product'}
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
