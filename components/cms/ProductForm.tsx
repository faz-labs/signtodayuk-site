'use client';

import React, { useEffect, useState } from 'react';
import {
  CategoryConfig,
  MaterialFinishSection,
  Product,
  ProductCardPriceLabel,
  ProductDownloadItem,
  ProductInput,
  ProductPageSection,
  ProfitTableConfig,
} from '@/lib/types';
import { getProductPricingData } from '@/lib/db';
import { normalizeMaterialFinishSections } from '@/lib/pricing';
import { slugify } from '@/lib/utils';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import {
  GalleryTab,
  OptionsVariantsTab,
  ProductPicker,
} from './ProductFormTabs';
import { MaterialFinishesEditor } from './MaterialFinishesEditor';
import {
  DownloadsEditor,
  OrderedSectionsEditor,
  ProfitTab,
} from './ProductExtendedEditors';
import {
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
  | 'downloads'
  | 'profit'
  | 'seo';

function buildInitialSectionsFromProduct(prod: Product, isMat: boolean): ProductPageSection[] {
  if (Array.isArray(prod.sections) && prod.sections.length > 0) {
    return prod.sections;
  }
  const out: ProductPageSection[] = [
    {
      id: 'sec-desc',
      type: 'description',
      title: 'Product Description',
      isVisible: true,
      items: prod.overviewBullets || [],
      html: prod.overviewRichText || '',
    },
  ];
  if (isMat) {
    out.push(
      {
        id: 'sec-uses',
        type: 'bullets',
        title: `Uses for ${prod.title}`,
        isVisible: Boolean(prod.usesRichText),
        items: prod.usesRichText
          ? prod.usesRichText.replace(/<[^>]+>/g, '\n').split('\n').map((s) => s.trim()).filter(Boolean)
          : [],
      },
      {
        id: 'sec-finishes',
        type: 'finishes',
        title: `Finishes Available for ${prod.title}`,
        isVisible: true,
      },
      {
        id: 'sec-notice',
        type: 'richText',
        title: 'Notice',
        isVisible: Boolean(prod.noticeRichText),
        html: prod.noticeRichText || '',
      }
    );
  } else {
    out.push(
      {
        id: 'sec-profit',
        type: 'profit',
        title: 'Profit Potential',
        isVisible: Boolean(prod.profitTable?.enabled),
      },
      {
        id: 'sec-what',
        type: 'bullets',
        title: 'What You Get',
        isVisible: Boolean(prod.whatYouGet?.length),
        items: prod.whatYouGet || [],
      },
      {
        id: 'sec-spec',
        type: 'specTable',
        title: 'Specification',
        isVisible: Boolean(prod.specTable?.rows?.length),
      },
      {
        id: 'sec-alt',
        type: 'alternatives',
        title: 'Have You Seen Our Alternative Products?',
        isVisible: Boolean(prod.alternatives?.productIds?.length || prod.alternatives?.introHtml),
        html: prod.alternatives?.introHtml || '',
        productIds: prod.alternatives?.productIds || [],
      },
      {
        id: 'sec-rep',
        type: 'replacementGraphics',
        title: 'Replacement Graphics',
        isVisible: true,
      },
      {
        id: 'sec-notice',
        type: 'richText',
        title: 'Notice',
        isVisible: Boolean(prod.noticeRichText),
        html: prod.noticeRichText || '',
      }
    );
  }
  return out;
}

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
  const [basePrice, setBasePrice] = useState<string>('');
  const [defaultVariantId, setDefaultVariantId] = useState<string>('');
  const [artworkSupply, setArtworkSupply] = useState<'both' | 'send_later_only'>('both');
  const [cardPriceLabel, setCardPriceLabel] = useState<ProductCardPriceLabel>({
    prefix: 'From',
    source: 'lowest_variant',
    value: 0,
    suffix: '',
  });
  const [calculatorGroup, setCalculatorGroup] = useState<string>('Banner Grade');
  const [allowPerEdgeFinish, setAllowPerEdgeFinish] = useState<boolean>(true);
  const [eyeletSpacingMm, setEyeletSpacingMm] = useState<string>('1000');
  const [finishSections, setFinishSections] = useState<MaterialFinishSection[]>([]);
  const [sections, setSections] = useState<ProductPageSection[]>([]);
  const [downloads, setDownloads] = useState<ProductDownloadItem[]>([]);
  const [profitTable, setProfitTable] = useState<ProfitTableConfig>({ enabled: false, rows: [] });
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
        { id: 'downloads', label: 'Downloads' },
        { id: 'seo', label: 'SEO' },
      ]
    : [
        { id: 'basics', label: 'Basics' },
        { id: 'gallery', label: 'Gallery' },
        { id: 'options', label: 'Options & Variants' },
        { id: 'content', label: 'Content' },
        { id: 'spec', label: 'Specification' },
        { id: 'templates', label: 'Templates & Downloads' },
        { id: 'profit', label: 'Profit' },
        { id: 'seo', label: 'SEO' },
      ];

  useEffect(() => {
    if (!isOpen) return;
    setFormError('');
    setActiveTab('basics');

    if (initialProduct) {
      const kind: 'product' | 'material' =
        initialProduct.kind === 'material' ? 'material' : 'product';

      setTitle(initialProduct.title || '');
      setSlug(initialProduct.slug || '');
      setSlugManuallyEdited(true);
      setDescription(initialProduct.description || '');
      setCategory(initialProduct.category || categories[0]?.name || '');
      setSubcategory(initialProduct.subcategory || '');
      setQuoteOnly(Boolean(initialProduct.hidePriceTable || initialProduct.hidePrice));
      setBasePrice(
        initialProduct.basePrice !== undefined
          ? String(initialProduct.basePrice)
          : !initialProduct.variants?.length && initialProduct.price
          ? String(initialProduct.price)
          : ''
      );
      setDefaultVariantId(initialProduct.defaultVariantId || '');
      setArtworkSupply(initialProduct.artworkSupply === 'send_later_only' ? 'send_later_only' : 'both');
      setCardPriceLabel(
        initialProduct.card?.priceLabel || {
          prefix: kind === 'material' ? '' : 'From',
          source: 'lowest_variant',
          value: 0,
          suffix: kind === 'material' ? 'per m²' : initialProduct.fromPriceSuffix || '',
        }
      );
      setCalculatorGroup(initialProduct.calculatorGroup || 'Banner Grade');
      setAllowPerEdgeFinish(initialProduct.allowPerEdgeFinish !== false);
      setEyeletSpacingMm(String(initialProduct.eyeletSpacingMm || 1000));
      setFinishSections(normalizeMaterialFinishSections(initialProduct));
      setSections(buildInitialSectionsFromProduct(initialProduct, kind === 'material'));
      setDownloads(Array.isArray(initialProduct.downloads) ? initialProduct.downloads : []);
      setProfitTable(initialProduct.profitTable || { enabled: false, rows: [] });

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
        isNew: Boolean(initialProduct.isNew),
        isFeatured: Boolean(initialProduct.isFeatured),
        tagline: initialProduct.tagline || initialProduct.strapline || '',
        titleLogoUrl: initialProduct.titleLogoUrl || initialProduct.logoImageUrl || '',
        tileImageUrl: initialProduct.card?.imageUrl || initialProduct.tileImageUrl || '',
        tileDescription: initialProduct.tileDescription || '',
        replacementFor: initialProduct.replacementFor || '',
        templateNotesHtml: initialProduct.templateNotesHtml || '',
        gallery: normalizedGallery,
        optionGroups: Array.isArray(initialProduct.optionGroups)
          ? initialProduct.optionGroups
          : [],
        variants: Array.isArray(initialProduct.variants) ? initialProduct.variants : [],
        specTable: initialProduct.specTable || { rows: [], values: {}, hiddenVariantIds: [] },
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
          if (pricing.profitTable) setProfitTable(pricing.profitTable);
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
      setBasePrice('');
      setDefaultVariantId('');
      setArtworkSupply('both');
      setCardPriceLabel({ prefix: 'From', source: 'lowest_variant', value: 0, suffix: '' });
      setCalculatorGroup('Banner Grade');
      setAllowPerEdgeFinish(true);
      setEyeletSpacingMm('1000');
      setFinishSections([]);
      setSections([
        { id: 'sec-desc', type: 'description', title: 'Product Description', isVisible: true, items: [], html: '' },
        { id: 'sec-what', type: 'bullets', title: 'What You Get', isVisible: true, items: [] },
        { id: 'sec-spec', type: 'specTable', title: 'Specification', isVisible: true },
        { id: 'sec-rep', type: 'replacementGraphics', title: 'Replacement Graphics', isVisible: true },
        { id: 'sec-notice', type: 'richText', title: 'Notice', isVisible: false, html: '' },
      ]);
      setDownloads([]);
      setProfitTable({ enabled: false, rows: [] });
      setVentureState(DEFAULT_VENTURE_PRODUCT_STATE);
    }
  }, [isOpen, initialProduct, categories]);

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
    const mainImage = finalImages[0] || ventureState.tileImageUrl.trim() || '';

    const parsedPerSqm = parseFloat(ventureState.pricePerSqm) || 0;
    const parsedBasePrice = parseFloat(basePrice) || 0;
    const activeVariantPrices = ventureState.variants
      .filter((v) => v.isActive !== false && typeof v.priceGbp === 'number' && v.priceGbp > 0)
      .map((v) => v.priceGbp);

    const derivedFromPrice = quoteOnly
      ? 0
      : isMaterial
      ? parsedPerSqm
      : activeVariantPrices.length > 0
      ? Math.min(...activeVariantPrices)
      : parsedBasePrice;

    if (!quoteOnly && isMaterial && parsedPerSqm <= 0) {
      setFormError('Please enter Price per m² for this material (or mark Quote only).');
      setActiveTab('finishes');
      return;
    }

    const relatedSec = sections.find((s) => s.type === 'related');

    const payload: ProductInput = {
      title: title.trim(),
      slug: cleanSlug,
      description: description.trim(),
      tagline: ventureState.tagline.trim() || undefined,
      titleLogoUrl: ventureState.titleLogoUrl.trim() || undefined,
      tileImageUrl: ventureState.tileImageUrl.trim() || undefined,
      tileDescription: ventureState.tileDescription.trim() || undefined,
      card: {
        imageUrl: ventureState.tileImageUrl.trim() || undefined,
        priceLabel: cardPriceLabel,
      },
      artworkSupply,
      imageUrl: mainImage,
      images: finalImages,
      gallery: galleryItems,
      category: category || categories[0]?.name || 'General',
      subcategory: subcategory.trim() || undefined,
      kind: ventureState.kind,
      pricingMode: isMaterial ? 'per_sqm' : 'variants',
      price: Number(derivedFromPrice.toFixed(2)),
      fromPrice: Number(derivedFromPrice.toFixed(2)),
      basePrice: !isMaterial && parsedBasePrice > 0 ? parsedBasePrice : undefined,
      defaultVariantId: !isMaterial ? defaultVariantId || undefined : undefined,
      isActive: publishState,
      isSameDayAvailable: false,
      hidePriceTable: quoteOnly,
      hidePrice: quoteOnly,
      isNew: ventureState.isNew,
      isFeatured: ventureState.isFeatured,
      replacementFor: !isMaterial ? ventureState.replacementFor.trim() || undefined : undefined,
      downloads: downloads.filter((d) => d.label.trim() && d.url.trim()),
      sections,
      showRelatedProducts: Boolean(relatedSec && relatedSec.isVisible),
      relatedProductIds: relatedSec?.productIds?.slice(0, 4) || [],
      ...(isMaterial
        ? {
            pricePerSqm: parsedPerSqm > 0 ? parsedPerSqm : undefined,
            calculatorGroup: calculatorGroup.trim() || 'Materials',
            minChargeGbp: ventureState.minChargeGbp ? parseFloat(ventureState.minChargeGbp) : undefined,
            minChargeSqm: ventureState.minChargeSqm ? parseFloat(ventureState.minChargeSqm) : undefined,
            maxWidthMm: ventureState.maxWidthMm ? parseInt(ventureState.maxWidthMm, 10) : undefined,
            maxHeightMm: ventureState.maxHeightMm ? parseInt(ventureState.maxHeightMm, 10) : undefined,
            allowPerEdgeFinish,
            eyeletSpacingMm: parseInt(eyeletSpacingMm, 10) || 1000,
            finishSections,
            optionGroups: undefined,
            variants: undefined,
            specTable: undefined,
            artworkTemplates: undefined,
            profitTable: undefined,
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
            artworkTemplates: ventureState.artworkTemplates.filter(
              (t) => (t.label || t.variantName || '').trim()
            ),
            templateNotesHtml: ventureState.templateNotesHtml.trim() || undefined,
            profitTable,
            finishSections: undefined,
            pricePerSqm: undefined,
          }),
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
        {/* Top Kind Switch + Quote Only */}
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
              Hardware product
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
            Quote only (no price)
          </label>
        </div>

        {/* Dynamic Tab Bar */}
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

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Category <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={category}
                    data-testid="product-category-select"
                    onChange={(e) => setCategory(e.target.value)}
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
                    Subcategory <span className="font-normal text-slate-400">(optional)</span>
                  </label>
                  {(() => {
                    const selectedCatObj = categories.find(
                      (c) => c.name.toLowerCase() === category.toLowerCase()
                    );
                    const subList = (selectedCatObj?.subcategories || []).filter(Boolean);
                    return (
                      <select
                        value={subcategory}
                        onChange={(e) => setSubcategory(e.target.value)}
                        className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs font-semibold"
                      >
                        <option value="">— None —</option>
                        {subcategory &&
                          !subList.some((s) => s.toLowerCase() === subcategory.toLowerCase()) && (
                            <option value={subcategory}>{subcategory}</option>
                          )}
                        {subList.map((sub) => (
                          <option key={sub} value={sub}>
                            {sub}
                          </option>
                        ))}
                      </select>
                    );
                  })()}
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Artwork Supply Options
                  </label>
                  <select
                    value={artworkSupply}
                    onChange={(e) =>
                      setArtworkSupply(e.target.value as 'both' | 'send_later_only')
                    }
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs font-semibold"
                  >
                    <option value="both">Send Later + Upload Now (Default)</option>
                    <option value="send_later_only">Send It Later Only</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Wordmark Logo (Optional — replaces visible H1)
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={ventureState.titleLogoUrl}
                      onChange={(e) => patchVenture({ titleLogoUrl: e.target.value })}
                      placeholder="https://..."
                      className="flex-1 h-9 px-2.5 rounded-lg border border-slate-200 text-xs"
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
                            patchVenture({ titleLogoUrl: url });
                          } catch {}
                          e.target.value = '';
                        }}
                      />
                    </label>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Sub-heading (Tagline)
                  </label>
                  <input
                    type="text"
                    value={ventureState.tagline}
                    onChange={(e) => patchVenture({ tagline: e.target.value })}
                    placeholder="e.g. Our entry-level roller banner and best-seller"
                    className="w-full h-9 px-3 rounded-lg border border-slate-200 text-xs"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-bold text-slate-700">
                    Short Description (Cards, Search &amp; Meta Fallback)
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
                  maxLength={240}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                />
              </div>

              {/* Card Image + Card Price Label (Spec §3.1 & §1.5) */}
              <div className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50 space-y-3">
                <div className="text-xs font-extrabold uppercase tracking-wider text-slate-600">
                  Card Appearance &amp; Price Label
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Card Image Override (defaults to 1st Gallery image)
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={ventureState.tileImageUrl}
                        onChange={(e) => patchVenture({ tileImageUrl: e.target.value })}
                        placeholder="https://..."
                        className="flex-1 h-9 px-2.5 rounded-lg border border-slate-200 bg-white text-xs"
                      />
                      <label className="inline-flex items-center gap-1 px-2.5 h-9 rounded-lg border border-slate-200 bg-white text-xs font-bold cursor-pointer">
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
                  {!isMaterial && !quoteOnly && (
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        Single Base Price (£) <span className="font-normal text-slate-400">(only when 0 variants)</span>
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={basePrice}
                        onChange={(e) => setBasePrice(e.target.value)}
                        placeholder="Optional single price"
                        className="w-full h-9 px-2.5 rounded-lg border border-slate-200 bg-white text-xs font-bold"
                      />
                    </div>
                  )}
                </div>

                {/* Card Price Label builder */}
                {!quoteOnly && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-600 mb-1">
                        Price Source
                      </label>
                      <select
                        value={cardPriceLabel.source}
                        onChange={(e) =>
                          setCardPriceLabel((p) => ({
                            ...p,
                            source: e.target.value as ProductCardPriceLabel['source'],
                          }))
                        }
                        className="w-full h-8 px-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold"
                      >
                        <option value="lowest_variant">Lowest Variant / £ per m²</option>
                        <option value="fixed">Fixed Price Value</option>
                        <option value="none">No Card Price Label</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-600 mb-1">
                        Prefix (e.g. From / From only)
                      </label>
                      <input
                        type="text"
                        value={cardPriceLabel.prefix || ''}
                        onChange={(e) =>
                          setCardPriceLabel((p) => ({ ...p, prefix: e.target.value }))
                        }
                        placeholder="From"
                        className="w-full h-8 px-2 rounded-lg border border-slate-200 bg-white text-xs"
                      />
                    </div>
                    {cardPriceLabel.source === 'fixed' && (
                      <div>
                        <label className="block text-[10px] font-bold text-slate-600 mb-1">
                          Fixed Value (£)
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          value={cardPriceLabel.value ?? 0}
                          onChange={(e) =>
                            setCardPriceLabel((p) => ({
                              ...p,
                              value: parseFloat(e.target.value) || 0,
                            }))
                          }
                          className="w-full h-8 px-2 rounded-lg border border-slate-200 bg-white text-xs font-bold"
                        />
                      </div>
                    )}
                    <div>
                      <label className="block text-[10px] font-bold text-slate-600 mb-1">
                        Suffix (e.g. for a 3m-wide)
                      </label>
                      <input
                        type="text"
                        value={cardPriceLabel.suffix || ''}
                        onChange={(e) =>
                          setCardPriceLabel((p) => ({ ...p, suffix: e.target.value }))
                        }
                        placeholder="Optional suffix"
                        className="w-full h-8 px-2 rounded-lg border border-slate-200 bg-white text-xs"
                      />
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap gap-4 pt-1">
                  <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={ventureState.isFeatured}
                      onChange={(e) => patchVenture({ isFeatured: e.target.checked })}
                    />
                    Featured
                  </label>
                  <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={ventureState.isNew}
                      onChange={(e) => patchVenture({ isNew: e.target.checked })}
                    />
                    NEW Ribbon &amp; Badge
                  </label>
                </div>
              </div>

              {!isMaterial && (
                <div className="p-3.5 rounded-2xl border border-slate-200 bg-white space-y-2">
                  <div className="text-xs font-bold text-slate-800">
                    Replacement Graphic For <span className="font-normal text-slate-500">(Optional)</span>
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
              defaultVariantId={defaultVariantId}
              gallery={ventureState.gallery}
              quoteOnly={quoteOnly}
              onChange={(optionGroups, variants, nextDefault) => {
                patchVenture({ optionGroups, variants });
                if (nextDefault !== undefined) setDefaultVariantId(nextDefault);
              }}
            />
          )}

          {activeTab === 'finishes' && isMaterial && (
            <MaterialFinishesEditor
              pricePerSqm={ventureState.pricePerSqm}
              calculatorGroup={calculatorGroup}
              minChargeGbp={ventureState.minChargeGbp}
              minChargeSqm={ventureState.minChargeSqm}
              maxWidthMm={ventureState.maxWidthMm}
              maxHeightMm={ventureState.maxHeightMm}
              allowPerEdgeFinish={allowPerEdgeFinish}
              eyeletSpacingMm={eyeletSpacingMm}
              finishSections={finishSections}
              quoteOnly={quoteOnly}
              onPatch={(u) => {
                if (u.calculatorGroup !== undefined) setCalculatorGroup(u.calculatorGroup);
                if (u.allowPerEdgeFinish !== undefined) setAllowPerEdgeFinish(u.allowPerEdgeFinish);
                if (u.eyeletSpacingMm !== undefined) setEyeletSpacingMm(u.eyeletSpacingMm);
                if (u.finishSections !== undefined) setFinishSections(u.finishSections);
                patchVenture({
                  ...(u.pricePerSqm !== undefined ? { pricePerSqm: u.pricePerSqm } : {}),
                  ...(u.minChargeGbp !== undefined ? { minChargeGbp: u.minChargeGbp } : {}),
                  ...(u.minChargeSqm !== undefined ? { minChargeSqm: u.minChargeSqm } : {}),
                  ...(u.maxWidthMm !== undefined ? { maxWidthMm: u.maxWidthMm } : {}),
                  ...(u.maxHeightMm !== undefined ? { maxHeightMm: u.maxHeightMm } : {}),
                });
              }}
            />
          )}

          {activeTab === 'content' && (
            <OrderedSectionsEditor
              sections={sections}
              isMaterial={isMaterial}
              productIdOrSlug={initialProduct?.id || initialProduct?.slug}
              allProducts={allProducts}
              onChange={setSections}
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
            <div className="space-y-6">
              <TemplatesTab
                variants={ventureState.variants}
                templates={ventureState.artworkTemplates}
                templateNotesHtml={ventureState.templateNotesHtml}
                onPatch={patchVenture}
              />
              <DownloadsEditor downloads={downloads} onChange={setDownloads} />
            </div>
          )}

          {activeTab === 'downloads' && isMaterial && (
            <DownloadsEditor downloads={downloads} onChange={setDownloads} />
          )}

          {activeTab === 'profit' && !isMaterial && (
            <ProfitTab
              variants={ventureState.variants}
              profitTable={profitTable}
              onChange={setProfitTable}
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
