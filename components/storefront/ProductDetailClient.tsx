'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Product,
  ProductGalleryItem,
  ProductPageSection,
  ProductVariantItem,
} from '@/lib/types';
import {
  calculateHardwareProductPrice,
  normalizeMaterialFinishSections,
} from '@/lib/pricing';
import { toCdnUrl } from '@/lib/cdn';
import { normalizeSiteUrl } from '@/lib/siteSettings';
import { buildWhatsAppOrderUrl } from '@/lib/whatsappOrder';
import { useCallMe } from './CallMeContext';
import { useStorefront } from './StorefrontContext';
import { ProductTile } from './ProductTile';
import { ProductVideoBlock } from './ProductVideoBlock';
import { WhatsAppIcon } from './WhatsAppIcon';
import {
  Calculator,
  Check,
  CheckCircle2,
  FileDown,
  Info,
  Minus,
  PhoneCall,
  Plus,
  Send,
  ShoppingBasket,
  Upload,
  X,
} from 'lucide-react';

interface ProductDetailClientProps {
  product: Product;
  relatedProducts?: Product[];
  alternativeProducts?: Product[];
  replacementProducts?: Product[];
  allProducts?: Product[];
  forceMaterialView?: boolean;
}

function formatBytes(bytes?: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes}b`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)}kb`;
  return `${(bytes / (1024 * 1024)).toFixed(1)}mb`;
}

/**
 * Builds an ordered list of ProductPageSection items from `product.sections`
 * or synthesizes the exact Venture Banners section order from legacy fields.
 */
function buildOrderedSections(product: Product, isMaterial: boolean): ProductPageSection[] {
  if (Array.isArray(product.sections) && product.sections.length > 0) {
    return product.sections.filter((s) => s && s.isVisible !== false);
  }

  const out: ProductPageSection[] = [];

  if (
    (product.overviewBullets && product.overviewBullets.length > 0) ||
    product.overviewRichText ||
    product.description
  ) {
    out.push({
      id: 'sec-desc',
      type: 'description',
      title: 'Product Description',
      isVisible: true,
      items: product.overviewBullets,
      html: product.overviewRichText || (product.description ? `<p>${product.description}</p>` : ''),
    });
  }

  if (isMaterial) {
    if (product.usesRichText) {
      out.push({
        id: 'sec-uses',
        type: 'bullets',
        title: `Uses for ${product.title}`,
        isVisible: true,
        html: product.usesRichText.trim().startsWith('<') ? product.usesRichText : undefined,
        items: product.usesRichText.trim().startsWith('<')
          ? undefined
          : product.usesRichText.split('\n').map((s) => s.trim()).filter(Boolean),
      });
    }
    if (normalizeMaterialFinishSections(product).length > 0) {
      out.push({
        id: 'sec-finishes',
        type: 'finishes',
        title: `Finishes Available for ${product.title}`,
        isVisible: true,
      });
    }
    if (product.noticeRichText) {
      out.push({
        id: 'sec-notice',
        type: 'richText',
        title: 'Notice',
        isVisible: true,
        html: product.noticeRichText,
      });
    }
    out.push({
      id: 'sec-artwork',
      type: 'richText',
      title: 'Artwork',
      isVisible: true,
      html: '<p>Please view our <a href="/pages/artwork-requirements">Artwork Requirements</a> guide for bleed, resolution, and safe-area instructions before supplying print-ready PDFs.</p>',
    });
    return out;
  }

  // Hardware default order
  if (product.profitTable?.enabled && (product.profitTable.rows?.length || 0) > 0) {
    out.push({ id: 'sec-profit', type: 'profit', title: 'Profit Potential', isVisible: true });
  }
  if (product.whatYouGet && product.whatYouGet.length > 0) {
    out.push({
      id: 'sec-what',
      type: 'bullets',
      title: 'What You Get',
      isVisible: true,
      items: product.whatYouGet,
    });
  }
  if (product.specTable?.rows && product.specTable.rows.length > 0) {
    out.push({ id: 'sec-spec', type: 'specTable', title: 'Specification', isVisible: true });
  }
  if (product.alternatives?.introHtml || (product.alternatives?.productIds?.length || 0) > 0) {
    out.push({
      id: 'sec-alt',
      type: 'alternatives',
      title: 'Have You Seen Our Alternative Products?',
      isVisible: true,
      html: product.alternatives?.introHtml,
      productIds: product.alternatives?.productIds,
    });
  }
  out.push({
    id: 'sec-rep',
    type: 'replacementGraphics',
    title: 'Replacement Graphics',
    isVisible: true,
  });

  (product.contentSections || [])
    .slice()
    .sort((a, b) => (a.order ?? 99) - (b.order ?? 99))
    .forEach((sec, idx) => {
      const mappedType: ProductPageSection['type'] =
        sec.type === 'bullets'
          ? 'bullets'
          : sec.type === 'numbered'
          ? 'numbered'
          : sec.type === 'imageTable'
          ? 'image'
          : sec.type === 'linkList'
          ? 'alternatives'
          : 'richText';
      out.push({
        id: sec.id || `sec-extra-${idx}`,
        type: mappedType,
        title: sec.title,
        isVisible: true,
        html: sec.html,
        items: sec.items,
        imageUrl: sec.imageUrl,
        table: sec.table,
        productIds: sec.productIds,
      });
    });

  if (product.noticeRichText) {
    out.push({
      id: 'sec-notice',
      type: 'richText',
      title: 'Notice',
      isVisible: true,
      html: product.noticeRichText,
    });
  }

  if (product.showRelatedProducts) {
    out.push({ id: 'sec-related', type: 'related', title: 'Related Products', isVisible: true });
  }

  return out;
}

export function ProductDetailClient({
  product,
  relatedProducts = [],
  alternativeProducts = [],
  replacementProducts = [],
  allProducts = [],
  forceMaterialView = false,
}: ProductDetailClientProps) {
  const { openCallMe } = useCallMe();
  const { settings, setBreadcrumbs, openCalculator } = useStorefront();

  const isMaterial = forceMaterialView || product.kind === 'material';
  const hidePrice = Boolean(product.hidePrice || product.hidePriceTable);
  const basketEnabled = process.env.NEXT_PUBLIC_ENABLE_BASKET === 'true';

  // Gallery items (UI Spec §4: main image + 6-per-row square thumbnails, no lightbox, no visible caption bar)
  const galleryItems = useMemo<ProductGalleryItem[]>(() => {
    if (Array.isArray(product.gallery) && product.gallery.length > 0) {
      return product.gallery.filter((g) => g && g.url);
    }
    const urls = [
      ...(Array.isArray(product.images) ? product.images : []),
      ...(product.imageUrl ? [product.imageUrl] : []),
    ].filter(Boolean);
    return Array.from(new Set(urls)).map((url) => ({ url }));
  }, [product]);

  const [activeImageIdx, setActiveImageIdx] = useState(0);

  // Active variants & option groups
  const allVariants = useMemo<ProductVariantItem[]>(
    () =>
      (Array.isArray(product.variants) ? product.variants : [])
        .filter((v) => v && v.isActive !== false)
        .slice()
        .sort((a, b) => (a.order ?? 99) - (b.order ?? 99)),
    [product.variants]
  );

  const optionGroups = useMemo(
    () => (Array.isArray(product.optionGroups) ? product.optionGroups.filter((g) => g.options?.length > 0) : []),
    [product.optionGroups]
  );

  // Determine initial default variant (honors defaultVariantId!)
  const defaultVariant = useMemo(() => {
    if (allVariants.length === 0) return null;
    if (product.defaultVariantId) {
      const found = allVariants.find(
        (v) => v.id === product.defaultVariantId || v.name === product.defaultVariantId
      );
      if (found) return found;
    }
    return allVariants[0];
  }, [allVariants, product.defaultVariantId]);

  // Initialize option chips to match defaultVariant's optionValues if present
  const [selectedPills, setSelectedPills] = useState<Record<string, string>>(() => {
    const init: Record<string, string> = {};
    optionGroups.forEach((grp) => {
      const fromDefault = defaultVariant?.optionValues?.[grp.id];
      if (fromDefault && grp.options.some((o) => o.id === fromDefault)) {
        init[grp.id] = fromDefault;
      } else if (grp.options[0]) {
        init[grp.id] = grp.options[0].id;
      }
    });
    return init;
  });

  // Strict filtering by active option chips (UI Spec §3.1)
  const filteredVariants = useMemo<ProductVariantItem[]>(() => {
    if (allVariants.length === 0 || optionGroups.length === 0) return allVariants;
    return allVariants.filter((v) => {
      if (!v.optionValues) return false;
      return Object.entries(selectedPills).every(([grpId, optId]) => {
        return v.optionValues?.[grpId] === optId;
      });
    });
  }, [allVariants, optionGroups.length, selectedPills]);

  const [selectedVariantKey, setSelectedVariantKey] = useState<string>(
    defaultVariant ? defaultVariant.id || defaultVariant.name : ''
  );

  const activeVariant = useMemo<ProductVariantItem | null>(() => {
    if (filteredVariants.length === 0) return null;
    return (
      filteredVariants.find((v) => (v.id || v.name) === selectedVariantKey) ||
      filteredVariants[0]
    );
  }, [filteredVariants, selectedVariantKey]);

  const MAX_DIRECT_PDF_BYTES = 4 * 1024 * 1024;
  const [qty, setQty] = useState<number>(1);
  const [artworkMode, setArtworkMode] = useState<'send_later' | 'upload_now'>('send_later');
  const [artworkFile, setArtworkFile] = useState<File | null>(null);
  const [artworkFileName, setArtworkFileName] = useState<string>('');
  const [artworkFileError, setArtworkFileError] = useState<string>('');
  const allowUploadNow = product.artworkSupply !== 'send_later_only';

  const [currentPageUrl, setCurrentPageUrl] = useState<string>(() => {
    const origin = normalizeSiteUrl(process.env.NEXT_PUBLIC_SITE_URL);
    const slug = product.slug || product.id;
    return origin && slug ? `${origin}/product/${encodeURIComponent(slug)}` : '';
  });

  useEffect(() => {
    if (typeof window !== 'undefined' && window.location?.href) {
      setCurrentPageUrl(window.location.href);
    }
  }, [product.slug, product.id]);

  const optionLabels = useMemo<Record<string, string>>(() => {
    const map: Record<string, string> = {};
    optionGroups.forEach((grp) => {
      const opt = grp.options.find((o) => o.id === selectedPills[grp.id]);
      if (opt) map[grp.label] = opt.label;
    });
    return map;
  }, [optionGroups, selectedPills]);

  // Instant local calculation + live server POST /api/price verification
  const localPrice = useMemo(() => {
    if (isMaterial || hidePrice) {
      return { status: 'ok' as const, unit: 0, total: 0 };
    }
    const res = calculateHardwareProductPrice({
      product,
      variantId: activeVariant?.id || activeVariant?.name,
      variantName: activeVariant?.name,
      qty,
      optionValues: optionGroups.length > 0 ? selectedPills : undefined,
    });
    return { status: res.status, unit: res.unitPriceGbp, total: res.totalGbp };
  }, [isMaterial, hidePrice, product, activeVariant, qty, optionGroups.length, selectedPills]);

  const [serverPriceState, setServerPriceState] = useState<{
    loading: boolean;
    status: 'ok' | 'no_price' | 'ask';
    unit: number | null;
    total: number | null;
  }>({
    loading: false,
    status: localPrice.status,
    unit: localPrice.status === 'ok' ? localPrice.unit : null,
    total: localPrice.status === 'ok' ? localPrice.total : null,
  });

  useEffect(() => {
    setServerPriceState((prev) => ({
      ...prev,
      status: localPrice.status,
      unit: localPrice.status === 'ok' ? localPrice.unit : null,
      total: localPrice.status === 'ok' ? localPrice.total : null,
    }));

    if (isMaterial || hidePrice || !product.id) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setServerPriceState((prev) => ({ ...prev, loading: true }));
      try {
        const res = await fetch('/api/price', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            productId: product.id || product.slug,
            variantId: activeVariant?.id || activeVariant?.name,
            variantName: activeVariant?.name,
            optionValues: optionGroups.length > 0 ? selectedPills : undefined,
            qty,
          }),
        });
        if (res.ok) {
          const data = await res.json();
          setServerPriceState({
            loading: false,
            status: data.status || 'ok',
            unit: typeof data.unit === 'number' ? data.unit : null,
            total: typeof data.total === 'number' ? data.total : null,
          });
          return;
        }
      } catch {
        // Fallback to local computed price if aborted/offline
      }
      setServerPriceState((prev) => ({ ...prev, loading: false }));
    }, 120);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [
    isMaterial,
    hidePrice,
    product.id,
    product.slug,
    activeVariant?.id,
    activeVariant?.name,
    optionGroups.length,
    selectedPills,
    qty,
    localPrice.status,
    localPrice.unit,
    localPrice.total,
  ]);

  // Inline Request Quote form state
  const [showQuoteForm, setShowQuoteForm] = useState(false);
  const [quoteName, setQuoteName] = useState('');
  const [quoteEmail, setQuoteEmail] = useState('');
  const [quotePhone, setQuotePhone] = useState('');
  const [quoteNotes, setQuoteNotes] = useState('');
  const [quoteSubmitting, setQuoteSubmitting] = useState(false);
  const [quoteResult, setQuoteResult] = useState<{ ok: boolean; msg: string } | null>(null);

  // Set breadcrumb: Home / Category / Product (UI Spec §1)
  useEffect(() => {
    setBreadcrumbs([
      { label: 'Home', href: '/' },
      ...(product.category
        ? [
            {
              label: product.category,
              href: `/category/${encodeURIComponent(product.category.toLowerCase().replace(/[^a-z0-9]+/g, '-'))}`,
            },
          ]
        : []),
      { label: product.title },
    ]);
    return () => setBreadcrumbs(null);
  }, [product.title, product.category, setBreadcrumbs]);

  const handleSubmitQuote = async (e: React.FormEvent) => {
    e.preventDefault();
    setQuoteSubmitting(true);
    setQuoteResult(null);

    try {
      // If customer selected "Upload Now" on a hardware product, send the actual PDF
      // through /api/upload-order (4 MB direct upload limit -> S3 + email attachment + CMS inquiry)
      if (!isMaterial && allowUploadNow && artworkMode === 'upload_now') {
        if (!artworkFile) {
          throw new Error(
            'Please choose your print-ready PDF file (max 4 MB), switch to "Send It Later", or use our WeTransfer upload page for larger files.'
          );
        }
        if (artworkFile.size > MAX_DIRECT_PDF_BYTES) {
          throw new Error(
            'Selected PDF exceeds the 4 MB direct upload limit. Please use our WeTransfer upload page instead.'
          );
        }

        const specLines: string[] = [];
        if (activeVariant) specLines.push(`Variant: ${activeVariant.name}`);
        for (const [label, val] of Object.entries(optionLabels)) {
          specLines.push(`${label}: ${val}`);
        }
        specLines.push(`Artwork Supply: Upload Now (${artworkFile.name})`);
        if (!hidePrice && serverPriceState.status === 'ok' && serverPriceState.total !== null) {
          specLines.push(`Website Trade Price: £${serverPriceState.total.toFixed(2)} ex. VAT`);
        }
        if (quoteNotes.trim()) {
          specLines.push(`Customer Notes: ${quoteNotes.trim()}`);
        }

        const fd = new FormData();
        fd.set('name', quoteName.trim());
        fd.set('email', quoteEmail.trim());
        fd.set('phone', quotePhone.trim());
        fd.set(
          'product',
          activeVariant ? `${product.title} — ${activeVariant.name}` : product.title
        );
        fd.set('quantity', String(qty));
        fd.set('deliveryOption', 'Overnight Courier Delivery');
        fd.set('urgency', 'Standard Overnight');
        fd.set('notes', specLines.join('\n'));
        fd.set('file', artworkFile);

        const uploadRes = await fetch('/api/upload-order', {
          method: 'POST',
          body: fd,
        });
        const uploadData = await uploadRes.json().catch(() => ({}));
        if (!uploadRes.ok || !uploadData.success) {
          throw new Error(uploadData.error || 'Could not upload artwork and submit quote request.');
        }

        const uploadedName = artworkFile.name;
        setQuoteResult({
          ok: true,
          msg:
            !hidePrice && serverPriceState.status === 'ok' && serverPriceState.total !== null
              ? `Quote & artwork (${uploadedName}) submitted! Website Trade Price: £${serverPriceState.total.toFixed(2)} + VAT. We will email you shortly.`
              : `Quote & artwork (${uploadedName}) submitted! Our trade desk will reply shortly.`,
        });
        setQuoteNotes('');
        setArtworkFile(null);
        setArtworkFileName('');
        setArtworkFileError('');
        return;
      }

      const res = await fetch('/api/inquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'quote',
          name: quoteName.trim(),
          email: quoteEmail.trim(),
          phone: quotePhone.trim(),
          productId: product.id || product.slug,
          productTitle: product.title,
          productContext: activeVariant
            ? `${product.title} — ${activeVariant.name} (Qty: ${qty})`
            : `${product.title} (Qty: ${qty})`,
          details: quoteNotes.trim(),
          optionValues: optionGroups.length > 0 ? selectedPills : undefined,
          selectedOptions: {
            ...optionLabels,
            Quantity: String(qty),
            'Artwork Supply': 'Send It Later',
          },
          ...(activeVariant
            ? {
                variantId: activeVariant.id || activeVariant.sku || activeVariant.name,
                variantName: activeVariant.name,
              }
            : {}),
          qty,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Could not submit quote request.');
      }

      setQuoteResult({
        ok: true,
        msg:
          typeof data.quotedPrice === 'number' && data.quotedPrice > 0
            ? `Quote submitted! Verified Trade Price: £${data.quotedPrice.toFixed(2)} + VAT. We will email you shortly.`
            : 'Quote request submitted! Our trade desk will reply shortly.',
      });
      setQuoteNotes('');
    } catch (err: any) {
      setQuoteResult({ ok: false, msg: err?.message || 'Failed to send quote request.' });
    } finally {
      setQuoteSubmitting(false);
    }
  };

  const templates = Array.isArray(product.artworkTemplates) ? product.artworkTemplates : [];
  const downloads = Array.isArray(product.downloads) ? product.downloads : [];
  const activeGallery = galleryItems[activeImageIdx] || galleryItems[0];
  const heroWordmarkUrl = product.titleLogoUrl || product.logoImageUrl;
  const heroTagline = product.tagline || product.strapline || '';
  const orderedSections = useMemo(
    () => buildOrderedSections(product, isMaterial),
    [product, isMaterial]
  );

  const materialFinishSections = useMemo(
    () => normalizeMaterialFinishSections(product),
    [product]
  );

  const primaryActionLabel =
    artworkMode === 'upload_now'
      ? basketEnabled
        ? 'Upload Artwork & Add'
        : 'Upload Artwork & Request Quote'
      : basketEnabled
      ? 'Add To Basket'
      : 'Request Quote';

  const priceErrorText =
    settings.priceErrorText || 'A price could not be found for that configuration.';
  const contactHref = settings.contactHref || '/contact';
  const sendLaterText =
    settings.artworkSupply?.sendLaterText || 'We will give you a link after checkout';
  const uploadNowText =
    settings.artworkSupply?.uploadNowText || 'Accepts .pdf files only';

  const matRate =
    typeof product.pricePerSqm === 'number' && product.pricePerSqm > 0
      ? product.pricePerSqm
      : product.price || 0;

  const uploadViaWeTransferHref = `/quote?tab=upload&product=${encodeURIComponent(
    activeVariant ? `${product.title} — ${activeVariant.name}` : product.title
  )}&qty=${qty}`;

  // Rebuild WhatsApp order/quote URLs on every render from latest selection & verified price
  const currentWhatsappSpecs: Record<string, string> = isMaterial
    ? {
        Material: product.title,
        ...(!hidePrice && matRate > 0 ? { Rate: `£${matRate.toFixed(2)} per m²` } : {}),
      }
    : {
        ...(activeVariant ? { Variant: activeVariant.name } : {}),
        ...optionLabels,
        'Artwork Supply':
          allowUploadNow && artworkMode === 'upload_now'
            ? `Upload Now${artworkFileName ? ` (${artworkFileName})` : ''}`
            : 'Send It Later',
      };

  const useQuoteIntro = isMaterial || hidePrice || serverPriceState.status !== 'ok';
  const whatsappOrderUrl = buildWhatsAppOrderUrl({
    whatsapp: settings.whatsapp,
    businessName: settings.businessName,
    intro: useQuoteIntro ? 'quote' : 'order',
    productTitle: product.title,
    productUrl: currentPageUrl,
    specs: currentWhatsappSpecs,
    qty: isMaterial ? undefined : qty,
    priceExVat: useQuoteIntro ? null : serverPriceState.total,
  });

  const whatsappSpecialistUrl = buildWhatsAppOrderUrl({
    whatsapp: settings.whatsapp,
    businessName: settings.businessName,
    intro: 'quote',
    productTitle: product.title,
    productUrl: currentPageUrl,
    specs: currentWhatsappSpecs,
    qty: isMaterial ? undefined : qty,
    priceExVat: useQuoteIntro ? null : serverPriceState.total,
    extraNote: 'Custom spec or urgent trade deadline — please connect me with a specialist.',
  });

  /* Reusable Gallery JSX */
  const gallerySection = (
    <section className="space-y-3">
      <div className="w-full max-w-[566px] mx-auto flex items-center justify-center min-h-[300px]">
        {activeGallery?.url ? (
          <img
            src={toCdnUrl(activeGallery.url)}
            alt={activeGallery.caption || product.title}
            fetchPriority="high"
            loading="eager"
            decoding="async"
            className="w-full max-h-[520px] object-contain"
          />
        ) : (
          <div className="w-full aspect-square bg-[var(--c-secondary)] rounded-[4px] flex items-center justify-center text-xs text-[#9aa0a6]">
            {product.title}
          </div>
        )}
      </div>

      {/* 6-per-row square thumbnails, no gaps (UI Spec §4) */}
      {galleryItems.length > 1 && (
        <div className="grid grid-cols-6 gap-0 max-w-[566px] mx-auto">
          {galleryItems.map((item, idx) => (
            <button
              key={`${item.url}-${idx}`}
              type="button"
              onClick={() => setActiveImageIdx(idx)}
              className={`aspect-square w-full overflow-hidden cursor-pointer border transition-opacity ${
                idx === activeImageIdx
                  ? 'border-[var(--c-primary)] opacity-100'
                  : 'border-transparent opacity-70 hover:opacity-100'
              }`}
            >
              <img
                src={toCdnUrl(item.url)}
                alt={item.caption || `${product.title} view ${idx + 1}`}
                loading="lazy"
                decoding="async"
                className="h-full w-full object-cover"
              />
            </button>
          ))}
        </div>
      )}
    </section>
  );

  /* Reusable Artwork Templates + Downloads JSX (Left column desktop, bottom mobile) */
  const templatesAndDownloadsSection = (
    <div className="space-y-6">
      {templates.length > 0 && (
        <section className="space-y-3">
          <h2 className="vb-heading-rule">Artwork Templates</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-[13px]">
              <thead>
                <tr className="text-[11px] text-[#9aa0a6] border-b border-[var(--line)]">
                  <th className="py-2 pr-3 font-semibold">File</th>
                  <th className="py-2 px-2 text-center font-semibold">
                    <span title="Adobe Illustrator (.ai)" className="border-b border-dotted border-[#9aa0a6] cursor-help">
                      AI
                    </span>
                  </th>
                  <th className="py-2 px-2 text-center font-semibold">
                    <span title="Encapsulated PostScript (.eps)" className="border-b border-dotted border-[#9aa0a6] cursor-help">
                      EPS
                    </span>
                  </th>
                  <th className="py-2 px-2 text-center font-semibold">
                    <span title="Adobe InDesign (.indd)" className="border-b border-dotted border-[#9aa0a6] cursor-help">
                      INDD
                    </span>
                  </th>
                  <th className="py-2 px-2 text-center font-semibold">
                    <span title="Portable Document Format (.pdf)" className="border-b border-dotted border-[#9aa0a6] cursor-help">
                      PDF
                    </span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--line)]">
                {templates.map((tpl, idx) => {
                  const isMatch = Boolean(
                    activeVariant &&
                      ((tpl.variantId && tpl.variantId === activeVariant.id) ||
                        tpl.variantName.toLowerCase().trim() ===
                          activeVariant.name.toLowerCase().trim())
                  );
                  return (
                    <tr
                      key={tpl.id || `${tpl.variantName}-${idx}`}
                      className={
                        isMatch
                          ? 'outline-1 outline-[var(--c-primary)] rounded-[4px] bg-[var(--c-primary)]/10'
                          : ''
                      }
                    >
                      <td className="py-2.5 pr-3 font-semibold text-white">
                        {tpl.label || tpl.variantName}
                      </td>
                      {(['ai', 'eps', 'indd', 'pdf'] as const).map((fmt) => {
                        const url = tpl[fmt];
                        return (
                          <td key={fmt} className="py-2 px-2 text-center">
                            {url ? (
                              <a
                                href={url}
                                target="_blank"
                                rel="noopener noreferrer"
                                title={`Download ${fmt.toUpperCase()} template`}
                                className={`inline-flex items-center justify-center px-2 py-1 rounded-[4px] text-[10px] font-bold uppercase transition-colors ${
                                  isMatch
                                    ? 'bg-[var(--c-primary)] text-[#13171b]'
                                    : 'bg-[var(--c-secondary-dark)] text-[#cccccc] hover:bg-[var(--c-primary)] hover:text-[#13171b]'
                                }`}
                              >
                                {fmt}
                              </a>
                            ) : (
                              <span className="text-[#555]">—</span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {product.templateNotesHtml && (
            <div
              className="vb-rich-text pt-2"
              dangerouslySetInnerHTML={{ __html: product.templateNotesHtml }}
            />
          )}
        </section>
      )}

      {downloads.length > 0 && (
        <section className="space-y-3">
          <h2 className="vb-heading-rule">Downloads / Resources</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-[13px]">
              <thead>
                <tr className="text-[11px] text-[#9aa0a6] border-b border-[var(--line)]">
                  <th className="py-2 pr-3 font-semibold">File</th>
                  <th className="py-2 px-2 font-semibold">Size</th>
                  <th className="py-2 pl-2 text-right font-semibold">Download</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--line)]">
                {downloads.map((dl) => (
                  <tr key={dl.id}>
                    <td className="py-2.5 pr-3 text-white font-semibold">{dl.label}</td>
                    <td className="py-2.5 px-2 text-[#cccccc] text-xs">
                      {formatBytes(dl.sizeBytes)}
                    </td>
                    <td className="py-2.5 pl-2 text-right">
                      <a
                        href={dl.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[4px] bg-[var(--c-primary)] hover:bg-[var(--c-primary-dark)] text-[#13171b] text-[11px] font-bold uppercase"
                      >
                        <FileDown className="h-3.5 w-3.5" />
                        <span>{dl.type || 'PDF'}</span>
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );

  /* Render an individual CMS-ordered content section */
  const renderSection = (sec: ProductPageSection) => {
    switch (sec.type) {
      case 'description':
        return (
          <section key={sec.id} className="space-y-3">
            <h2 className="vb-heading-rule">{sec.title || 'Product Description'}</h2>
            {Array.isArray(sec.items) && sec.items.length > 0 && (
              <ul className="space-y-2 text-[13px] text-[#eeeeee] list-disc pl-5 leading-[18.2px]">
                {sec.items.filter(Boolean).map((item, idx) => (
                  <li key={idx}>
                    <span className="vb-rich-text" dangerouslySetInnerHTML={{ __html: item }} />
                  </li>
                ))}
              </ul>
            )}
            {sec.statement && (
              <p className="text-[14px] font-bold text-white leading-snug">{sec.statement}</p>
            )}
            {sec.html && (
              <div className="vb-rich-text" dangerouslySetInnerHTML={{ __html: sec.html }} />
            )}
          </section>
        );

      case 'profit': {
        if (!product.profitTable?.enabled || !(product.profitTable.rows?.length > 0)) {
          return null;
        }
        return (
          <section key={sec.id} className="space-y-4">
            <h2 className="vb-heading-rule">{sec.title || 'Profit Potential'}</h2>
            <div className="space-y-4">
              {product.profitTable.rows.map((row, idx) => {
                if (!row.internet && !row.average && !row.localRetail) return null;
                const matchedVar = allVariants.find(
                  (v) =>
                    (row.variantId && v.id === row.variantId) ||
                    v.name.toLowerCase().trim() === row.variantName.toLowerCase().trim()
                );
                const tradePrice = matchedVar ? matchedVar.priceGbp : product.basePrice || product.price || 0;
                const profitInternet = Math.max(0, row.internet - tradePrice);
                const profitAverage = Math.max(0, row.average - tradePrice);
                const profitLocal = Math.max(0, row.localRetail - tradePrice);

                return (
                  <div key={`${row.variantName}-${idx}`} className="overflow-x-auto">
                    <table className="w-full text-center border-collapse text-xs">
                      <thead>
                        <tr className="text-[11px] text-[#cccccc]">
                          <th className="py-1.5 px-2.5 text-left font-semibold text-[#9aa0a6]">
                            {row.variantName}
                          </th>
                          <th className="py-1.5 px-2.5 font-semibold">Internet Price</th>
                          <th className="py-1.5 px-2.5 font-semibold">Average</th>
                          <th className="py-1.5 px-2.5 font-semibold">Local Retail</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr>
                          <td className="py-2 px-2.5 text-left font-semibold text-[#cccccc] bg-[var(--c-secondary)]">
                            You Charge
                          </td>
                          <td className="py-2 px-2.5 font-semibold text-white bg-[var(--profit-internet-muted)]">
                            £{row.internet.toFixed(2)}
                          </td>
                          <td className="py-2 px-2.5 font-semibold text-white bg-[var(--profit-average-muted)]">
                            £{row.average.toFixed(2)}
                          </td>
                          <td className="py-2 px-2.5 font-semibold text-white bg-[var(--profit-local-muted)]">
                            £{row.localRetail.toFixed(2)}
                          </td>
                        </tr>
                        <tr>
                          <td className="py-2 px-2.5 text-left font-bold text-white bg-[var(--c-secondary-dark)]">
                            Your Profit
                          </td>
                          <td className="py-2 px-2.5 font-bold text-white bg-[var(--profit-internet)]">
                            +£{profitInternet.toFixed(2)}
                          </td>
                          <td className="py-2 px-2.5 font-bold text-[#13171b] bg-[var(--profit-average)]">
                            +£{profitAverage.toFixed(2)}
                          </td>
                          <td className="py-2 px-2.5 font-bold text-[#13171b] bg-[var(--profit-local)]">
                            +£{profitLocal.toFixed(2)}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                );
              })}
            </div>
          </section>
        );
      }

      case 'bullets':
        if (!sec.items?.length && !sec.html) return null;
        return (
          <section key={sec.id} className="space-y-3">
            {sec.title && <h2 className="vb-heading-rule">{sec.title}</h2>}
            {sec.items && sec.items.length > 0 && (
              <ul className="space-y-2 text-[13px] text-[#eeeeee] list-disc pl-5 leading-[18.2px]">
                {sec.items.filter(Boolean).map((it, idx) => (
                  <li key={idx} dangerouslySetInnerHTML={{ __html: it }} />
                ))}
              </ul>
            )}
            {sec.html && (
              <div className="vb-rich-text" dangerouslySetInnerHTML={{ __html: sec.html }} />
            )}
          </section>
        );

      case 'numbered':
        if (!sec.items?.length) return null;
        return (
          <section key={sec.id} className="space-y-3">
            {sec.title && <h2 className="vb-heading-rule">{sec.title}</h2>}
            <ol className="space-y-2 text-[13px] text-[#eeeeee] list-decimal pl-5 leading-[18.2px]">
              {sec.items.filter(Boolean).map((it, idx) => (
                <li key={idx}>{it}</li>
              ))}
            </ol>
          </section>
        );

      case 'specTable': {
        if (!product.specTable?.rows?.length) return null;
        const hiddenCols = new Set(product.specTable.hiddenVariantIds || []);
        const visibleCols = Object.entries(product.specTable.values || {}).filter(
          ([colName]) => !hiddenCols.has(colName)
        );
        return (
          <section key={sec.id} className="space-y-3">
            <h2 className="vb-heading-rule">{sec.title || 'Specification'}</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-[13px]">
                <thead>
                  <tr className="border-b border-[var(--line)] text-[11px] text-[#9aa0a6]">
                    <th className="p-[9px] font-bold text-white bg-black/20">Specification</th>
                    {visibleCols.map(([colName]) => (
                      <th key={colName} className="p-[9px] font-semibold">
                        {colName}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--line)]">
                  {product.specTable.rows.map((specName, rowIdx) => (
                    <tr key={`${specName}-${rowIdx}`}>
                      <td className="p-[9px] font-bold text-white bg-black/20 whitespace-nowrap">
                        {specName}
                      </td>
                      {visibleCols.map(([colName, vals]) => (
                        <td key={colName} className="p-[9px] text-[#eeeeee]">
                          {vals?.[rowIdx] || '—'}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        );
      }

      case 'alternatives': {
        const picked =
          sec.productIds && sec.productIds.length > 0
            ? allProducts.filter(
                (p) => (p.id && sec.productIds!.includes(p.id)) || sec.productIds!.includes(p.slug)
              )
            : alternativeProducts;
        if (!sec.html && picked.length === 0) return null;
        return (
          <section key={sec.id} className="space-y-3">
            <h2 className="vb-heading-rule">
              {sec.title || 'Have You Seen Our Alternative Products?'}
            </h2>
            {sec.html && (
              <div className="vb-rich-text" dangerouslySetInnerHTML={{ __html: sec.html }} />
            )}
            {picked.length > 0 && (
              <ul className="space-y-1.5 text-[13px] list-disc pl-5 text-[#eeeeee]">
                {picked.map((alt) => (
                  <li key={alt.id || alt.slug}>
                    <Link
                      href={`/product/${encodeURIComponent(alt.slug || alt.id || '')}`}
                      className="vb-link font-semibold"
                    >
                      {alt.title}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        );
      }

      case 'replacementGraphics': {
        const manualExtra =
          sec.productIds && sec.productIds.length > 0
            ? allProducts.filter(
                (p) => (p.id && sec.productIds!.includes(p.id)) || sec.productIds!.includes(p.slug)
              )
            : [];
        const combined = [...replacementProducts];
        manualExtra.forEach((m) => {
          if (!combined.some((c) => (c.id || c.slug) === (m.id || m.slug))) {
            combined.push(m);
          }
        });
        if (combined.length === 0 && !sec.html) return null;
        return (
          <section key={sec.id} className="space-y-3">
            <h2 className="vb-heading-rule">{sec.title || 'Replacement Graphics'}</h2>
            {sec.html ? (
              <div className="vb-rich-text" dangerouslySetInnerHTML={{ __html: sec.html }} />
            ) : (
              <p className="text-[13px] text-[#eeeeee] leading-[18.2px]">
                Replacement graphics are available without the product hardware if you need to refresh your existing stand.
              </p>
            )}
            <div className="flex flex-wrap gap-2.5">
              {combined.map((rep) => (
                <Link
                  key={rep.id || rep.slug}
                  href={`/product/${encodeURIComponent(rep.slug || rep.id || '')}`}
                  className="inline-flex items-center px-4 py-2.5 rounded-[4px] bg-[var(--c-primary)] hover:bg-[var(--c-primary-dark)] text-[#13171b] text-[13px] font-bold transition-colors"
                >
                  {rep.title}
                </Link>
              ))}
            </div>
          </section>
        );
      }

      case 'video':
        if (!sec.videos?.length && !sec.html) return null;
        return (
          <ProductVideoBlock
            key={sec.id}
            title={sec.title}
            html={sec.html}
            videos={sec.videos || []}
            layout={sec.layout}
          />
        );

      case 'image':
        if (!sec.imageUrl && !sec.table?.length) return null;
        return (
          <section key={sec.id} className="space-y-3">
            {sec.title && <h2 className="vb-heading-rule">{sec.title}</h2>}
            {sec.imageUrl && (
              <img
                src={toCdnUrl(sec.imageUrl)}
                alt={sec.title || 'Dimensions diagram'}
                loading="lazy"
                decoding="async"
                className="w-full object-contain rounded-[4px]"
              />
            )}
            {Array.isArray(sec.table) && sec.table.length > 0 && (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-[13px]">
                  <thead>
                    <tr className="bg-black/25 text-white border-b border-[var(--line)]">
                      {sec.table[0].map((hdr, i) => (
                        <th key={i} className="p-2 font-bold">
                          {hdr}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--line)]">
                    {sec.table.slice(1).map((row, rIdx) => (
                      <tr key={rIdx}>
                        {row.map((cell, cIdx) => (
                          <td key={cIdx} className="p-2 text-[#eeeeee]">
                            {cell || '—'}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        );

      case 'imageCaptionRows':
        if (!sec.rows?.length && !sec.html) return null;
        return (
          <section key={sec.id} className="space-y-3">
            {sec.title && <h2 className="vb-heading-rule">{sec.title}</h2>}
            {sec.html && (
              <div className="vb-rich-text" dangerouslySetInnerHTML={{ __html: sec.html }} />
            )}
            {sec.rows && sec.rows.length > 0 && (
              <div className="space-y-2.5">
                {sec.rows.map((row, idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-1 sm:grid-cols-12 items-center gap-4 rounded-[4px] overflow-hidden border border-white/10"
                    style={{
                      backgroundColor: row.backgroundColour || 'rgba(19, 23, 27, 0.6)',
                    }}
                  >
                    <div className="sm:col-span-5">
                      {row.imageUrl && (
                        <img
                          src={toCdnUrl(row.imageUrl)}
                          alt={row.caption || `Option ${idx + 1}`}
                          loading="lazy"
                          decoding="async"
                          className="w-full h-36 object-contain"
                        />
                      )}
                    </div>
                    <div className="sm:col-span-7 p-3 text-[13px] text-[#eeeeee] font-semibold">
                      {row.caption}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        );

      case 'finishes': {
        const visibleOpts = materialFinishSections.flatMap((s) =>
          (s.options || []).filter((o) => o.showOnPage !== false)
        );
        if (visibleOpts.length === 0) return null;
        return (
          <section key={sec.id} className="space-y-4">
            <h2 className="vb-heading-rule">
              {sec.title || `Finishes Available for ${product.title}`}
            </h2>
            {sec.html && (
              <div className="vb-rich-text" dangerouslySetInnerHTML={{ __html: sec.html }} />
            )}
            <div className="space-y-4">
              {visibleOpts.map((opt) => {
                const chargeNote =
                  opt.charge === 'per_sqm' && opt.value
                    ? `+£${opt.value.toFixed(2)} per m²`
                    : opt.charge === 'per_item' && opt.value
                    ? `+£${opt.value.toFixed(2)} per item`
                    : opt.charge === 'per_metre_edge' && opt.value
                    ? `+£${opt.value.toFixed(2)} per metre edge`
                    : opt.charge === 'ask'
                    ? 'Additional charge, ask us.'
                    : 'There is no charge for this finish.';
                return (
                  <div key={opt.id} className="space-y-1">
                    <h3 className="text-[15px] font-bold text-white">{opt.title}</h3>
                    {opt.description && (
                      <p className="text-[13px] text-[#eeeeee] leading-[18.2px]">
                        {opt.description}
                      </p>
                    )}
                    <p className="text-xs font-semibold text-[#cccccc]">{chargeNote}</p>
                  </div>
                );
              })}
            </div>
            <p className="text-[13px] text-[#eeeeee]">
              See our{' '}
              <Link href="/pages/artwork-set-up-guide" className="vb-link font-semibold">
                Artwork Set-Up Guide
              </Link>{' '}
              for finishing allowances and eyelet spacing details.
            </p>
          </section>
        );
      }

      case 'related':
        if (!product.showRelatedProducts || relatedProducts.length === 0) return null;
        return (
          <section key={sec.id} className="space-y-3">
            <h2 className="vb-heading-rule">{sec.title || 'Related Products'}</h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {relatedProducts.slice(0, 4).map((rp) => (
                <ProductTile key={rp.id || rp.slug} product={rp} />
              ))}
            </div>
          </section>
        );

      case 'richText':
      default:
        if (!sec.html) return null;
        return (
          <section key={sec.id} className="space-y-2.5">
            {sec.title && <h2 className="vb-heading-rule">{sec.title}</h2>}
            <div className="vb-rich-text" dangerouslySetInnerHTML={{ __html: sec.html }} />
          </section>
        );
    }
  };

  return (
    <div className="space-y-8">
      {/* Desktop: 2 equal ~690px columns with 30px gap. Mobile (<900px): Title -> Gallery -> Buy Box -> Content -> Templates -> Downloads */}
      <div className="grid grid-cols-1 min-[900px]:grid-cols-2 gap-[30px] items-start">
        {/* LEFT COLUMN (Desktop: Gallery + Templates + Downloads) */}
        <div className="hidden min-[900px]:block space-y-6">
          {gallerySection}
          {templatesAndDownloadsSection}
        </div>

        {/* RIGHT COLUMN (Title + Mobile Gallery + Buy Box + Ordered Sections + Mobile Templates/Downloads) */}
        <div className="space-y-5 min-w-0">
          {/* 1. Title Block (Wordmark centred + sr-only H1, or visible H1; 19.5px/300 tagline) */}
          <div className="text-center space-y-2">
            {heroWordmarkUrl ? (
              <>
                <h1 className="sr-only">{product.title}</h1>
                <img
                  src={toCdnUrl(heroWordmarkUrl)}
                  alt={product.title}
                  loading="eager"
                  decoding="async"
                  className="max-w-full sm:max-w-[500px] max-h-20 w-auto object-contain mx-auto"
                />
              </>
            ) : (
              <h1 className="text-3xl font-bold text-white leading-tight">{product.title}</h1>
            )}
            {heroTagline && (
              <p className="text-[19.5px] font-light text-[#cccccc] leading-snug">
                {heroTagline}
              </p>
            )}
          </div>

          {/* Mobile-only Gallery right below title */}
          <div className="min-[900px]:hidden">{gallerySection}</div>

          {/* 2. Buy Box */}
          {isMaterial ? (
            /* Material Buy Box (UI Spec §3.6): single Material card + Calculate button */
            <div className="rounded-[4px] bg-[var(--c-secondary)] border border-[var(--line)] overflow-hidden">
              <div className="p-4 space-y-2">
                <div className="text-[13.5px] font-semibold text-[#d1d1d1]">Material</div>
                <div className="min-h-[49px] px-[15px] py-3 rounded-[4px] bg-[var(--c-primary)] text-white flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Check className="h-4 w-4 text-white shrink-0 stroke-[3]" />
                    <span className="text-[16.5px] font-semibold truncate">{product.title}</span>
                  </div>
                  {!hidePrice && matRate > 0 && (
                    <span className="text-sm font-bold shrink-0">
                      £{matRate.toFixed(2)} per m²
                    </span>
                  )}
                </div>
              </div>

              <div className="bg-[var(--price-box)] p-[15px] space-y-2.5">
                {hidePrice ? (
                  <button
                    type="button"
                    onClick={() => setShowQuoteForm((p) => !p)}
                    className="w-full h-[51px] rounded-[4px] bg-[var(--buy-btn)] hover:bg-[var(--c-primary)] text-white text-[18px] font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
                  >
                    <span>Request Quote</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => openCalculator(product.slug || product.id)}
                    className="w-full h-[51px] rounded-[4px] bg-[var(--buy-btn)] hover:bg-[var(--c-primary)] text-white text-[18px] font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
                  >
                    <Calculator className="h-5 w-5" />
                    <span>Calculate</span>
                  </button>
                )}

                {whatsappOrderUrl && (
                  <a
                    href={whatsappOrderUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    data-loc="product_whatsapp"
                    className="w-full h-[46px] rounded-[4px] bg-[#25D366] hover:bg-[#1fb857] text-white text-[15px] font-bold inline-flex items-center justify-center gap-2 transition-colors"
                  >
                    <WhatsAppIcon className="h-5 w-5 shrink-0" />
                    <span>Order on WhatsApp</span>
                  </a>
                )}
              </div>
            </div>
          ) : (
            /* Hardware Buy Box (UI Spec §3.1–3.5) */
            <div
              className={`rounded-[4px] bg-[var(--c-secondary)] border border-[var(--line)] overflow-hidden transition-opacity ${
                serverPriceState.loading ? 'opacity-70' : 'opacity-100'
              }`}
            >
              <div className="p-[15px] space-y-4">
                {/* 3.1 Option Groups (Chips) */}
                {optionGroups.map((grp) => (
                  <div key={grp.id} className="space-y-2">
                    <div className="text-[13.5px] font-semibold text-[#d1d1d1]">{grp.label}</div>
                    <div className="flex flex-wrap gap-2">
                      {grp.options.map((opt) => {
                        const selected = selectedPills[grp.id] === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => {
                              setSelectedPills((prev) => ({ ...prev, [grp.id]: opt.id }));
                              setSelectedVariantKey('');
                            }}
                            className={`h-[32px] px-[11.25px] pl-[9px] rounded-[4px] text-[13px] text-[#eeeeee] inline-flex items-center gap-2 cursor-pointer transition-colors ${
                              selected
                                ? 'bg-[var(--c-primary)] font-semibold'
                                : 'bg-[var(--choice-row)] hover:bg-[#1e242b]'
                            }`}
                          >
                            {selected ? (
                              <Check className="h-3.5 w-3.5 text-white stroke-[3]" />
                            ) : (
                              <span className="h-3.5 w-3.5 rounded-full border border-white/50" />
                            )}
                            <span>{opt.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}

                {/* 3.2 Variant List (hidden label when product has 0 variants per UI Spec §3.2) */}
                {filteredVariants.length > 0 && (
                  <div className="space-y-2">
                    <div className="text-[13.5px] font-semibold text-[#d1d1d1]">Variants</div>
                    <div className="divide-y divide-[var(--line)] rounded-[4px] overflow-hidden border border-[var(--line)]">
                      {filteredVariants.map((v, idx) => {
                        const key = v.id || v.name;
                        const selected =
                          activeVariant && (activeVariant.id || activeVariant.name) === key;
                        return (
                          <div
                            key={`${key}-${idx}`}
                            role="button"
                            tabIndex={0}
                            onClick={() => setSelectedVariantKey(key)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                setSelectedVariantKey(key);
                              }
                            }}
                            className={`min-h-[49px] px-[15px] py-2.5 flex items-center justify-between gap-3 cursor-pointer transition-colors ${
                              selected
                                ? 'bg-[var(--c-primary)] text-white'
                                : 'bg-[var(--choice-row)] text-white hover:bg-[#1d2228]'
                            }`}
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              {selected ? (
                                <Check className="h-4 w-4 text-white shrink-0 stroke-[3]" />
                              ) : (
                                <span className="h-4 w-4 rounded-full border border-white/50 shrink-0" />
                              )}
                              <div className="min-w-0">
                                <span className="text-[16.5px] font-semibold text-white">
                                  {v.name}
                                </span>
                                {v.description && (
                                  <span
                                    className={`ml-2 text-[13px] ${
                                      selected ? 'text-white/90' : 'text-[#cccccc]'
                                    }`}
                                  >
                                    {v.description}
                                  </span>
                                )}
                              </div>
                            </div>
                            {!hidePrice && v.priceGbp > 0 && (
                              <span className="text-[15px] font-bold text-white shrink-0">
                                £{v.priceGbp.toFixed(2)}
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* 3.3 Quantity Stepper ([−] [× qty] [+]) */}
                <div className="space-y-2">
                  <div className="text-[13.5px] font-semibold text-[#d1d1d1]">Quantity</div>
                  <div className="inline-flex items-center">
                    <button
                      type="button"
                      aria-label="Decrease quantity"
                      onClick={() => setQty((q) => Math.max(1, q - 1))}
                      className="h-[37px] w-[37px] flex items-center justify-center rounded-l-[4px] bg-[var(--choice-row)] border border-[var(--c-primary)] text-white hover:bg-[var(--c-primary)] hover:text-[#13171b] cursor-pointer transition-colors"
                    >
                      <Minus className="h-4 w-4" />
                    </button>
                    <div className="h-[37px] px-2.5 bg-white text-[#1a1a1a] flex items-center gap-1 text-[13px] border-y border-[var(--c-primary)]">
                      <span className="text-[#888888] font-semibold">×</span>
                      <input
                        type="number"
                        min={1}
                        value={qty}
                        onChange={(e) => setQty(Math.max(1, parseInt(e.target.value, 10) || 1))}
                        className="w-12 text-center font-bold focus:outline-hidden"
                      />
                    </div>
                    <button
                      type="button"
                      aria-label="Increase quantity"
                      onClick={() => setQty((q) => q + 1)}
                      className="h-[37px] w-[37px] flex items-center justify-center rounded-r-[4px] bg-[var(--choice-row)] border border-[var(--c-primary)] text-white hover:bg-[var(--c-primary)] hover:text-[#13171b] cursor-pointer transition-colors"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {/* 3.4 Artwork Supply Choice Cards */}
                <div className="space-y-2">
                  <div className="text-[13.5px] font-semibold text-[#d1d1d1]">
                    How would you like to supply artwork?
                  </div>
                  <div className={`grid gap-2.5 ${allowUploadNow ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'}`}>
                    <button
                      type="button"
                      onClick={() => setArtworkMode('send_later')}
                      className={`p-3 rounded-[4px] text-left flex items-start gap-2.5 cursor-pointer transition-colors ${
                        artworkMode === 'send_later'
                          ? 'bg-[var(--c-primary)] text-white'
                          : 'bg-[var(--choice-row)] text-[#eeeeee] hover:bg-[#1d2228]'
                      }`}
                    >
                      {artworkMode === 'send_later' ? (
                        <Check className="h-4 w-4 mt-0.5 shrink-0 stroke-[3]" />
                      ) : (
                        <span className="h-4 w-4 mt-0.5 rounded-full border border-white/50 shrink-0" />
                      )}
                      <div>
                        <div className="text-[13px] font-bold leading-snug">Send It Later</div>
                        <div className="text-[11px] opacity-90">{sendLaterText}</div>
                      </div>
                    </button>

                    {allowUploadNow && (
                      <button
                        type="button"
                        onClick={() => setArtworkMode('upload_now')}
                        className={`p-3 rounded-[4px] text-left flex items-start gap-2.5 cursor-pointer transition-colors ${
                          artworkMode === 'upload_now'
                            ? 'bg-[var(--c-primary)] text-white'
                            : 'bg-[var(--choice-row)] text-[#eeeeee] hover:bg-[#1d2228]'
                        }`}
                      >
                        {artworkMode === 'upload_now' ? (
                          <Check className="h-4 w-4 mt-0.5 shrink-0 stroke-[3]" />
                        ) : (
                          <span className="h-4 w-4 mt-0.5 rounded-full border border-white/50 shrink-0" />
                        )}
                        <div>
                          <div className="text-[13px] font-bold leading-snug">Upload Now</div>
                          <div className="text-[11px] opacity-90">{uploadNowText}</div>
                        </div>
                      </button>
                    )}
                  </div>

                  {allowUploadNow && artworkMode === 'upload_now' && (
                    <div className="space-y-1.5">
                      <div className="p-2.5 rounded-[4px] bg-[var(--choice-row)] border border-[var(--c-primary)]/60 flex items-center justify-between gap-2 text-xs">
                        <div className="min-w-0 flex items-center gap-1.5">
                          <span className="truncate text-[#cccccc]">
                            {artworkFile
                              ? `Selected PDF: ${artworkFile.name} (${formatBytes(artworkFile.size)})`
                              : 'Attach your print-ready PDF (max 4 MB):'}
                          </span>
                          {artworkFile && (
                            <button
                              type="button"
                              aria-label="Remove selected PDF"
                              onClick={() => {
                                setArtworkFile(null);
                                setArtworkFileName('');
                                setArtworkFileError('');
                              }}
                              className="p-0.5 text-[#9aa0a6] hover:text-white cursor-pointer shrink-0"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                        <label className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[4px] bg-[var(--c-primary)] text-[#13171b] font-bold cursor-pointer shrink-0">
                          <Upload className="h-3.5 w-3.5" />
                          <span>{artworkFile ? 'Change PDF' : 'Choose PDF'}</span>
                          <input
                            type="file"
                            accept=".pdf,application/pdf"
                            className="hidden"
                            onChange={(e) => {
                              const picked = e.target.files?.[0] || null;
                              setArtworkFileError('');
                              if (!picked) {
                                setArtworkFile(null);
                                setArtworkFileName('');
                                return;
                              }
                              if (picked.size > MAX_DIRECT_PDF_BYTES) {
                                setArtworkFile(null);
                                setArtworkFileName('');
                                setArtworkFileError(
                                  `"${picked.name}" (${formatBytes(picked.size)}) exceeds the 4 MB direct upload limit. Please upload larger artwork via WeTransfer.`
                                );
                                e.target.value = '';
                                return;
                              }
                              setArtworkFile(picked);
                              setArtworkFileName(picked.name);
                            }}
                          />
                        </label>
                      </div>

                      {artworkFileError && (
                        <div className="p-2 rounded-[4px] bg-rose-950/70 border border-rose-500 text-rose-200 text-[11px] font-semibold">
                          {artworkFileError}{' '}
                          <Link
                            href={uploadViaWeTransferHref}
                            className="underline font-bold text-white"
                          >
                            Upload via WeTransfer →
                          </Link>
                        </div>
                      )}

                      <div className="text-[11px] text-[#9aa0a6]">
                        Direct PDF upload up to 4 MB. Larger print files?{' '}
                        <Link
                          href={uploadViaWeTransferHref}
                          className="text-[var(--c-primary)] hover:underline font-semibold"
                        >
                          Upload via WeTransfer
                        </Link>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* 3.5 Price Box (#34404b) OR Error Box ("price could not be found") */}
              {!hidePrice && serverPriceState.status === 'no_price' ? (
                <div className="p-4 bg-[var(--c-primary)] text-[#13171b] flex items-start gap-3">
                  <Info className="h-5 w-5 shrink-0 mt-0.5" />
                  <div className="text-[13px] space-y-1">
                    <div className="font-bold">{priceErrorText}</div>
                    <div>
                      Please try another combination or{' '}
                      <Link href={contactHref} className="underline font-bold">
                        Contact Us
                      </Link>
                      {whatsappOrderUrl && (
                        <>
                          {' '}
                          or{' '}
                          <a
                            href={whatsappOrderUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            data-loc="product_whatsapp"
                            className="underline font-bold"
                          >
                            WhatsApp us for a quote
                          </a>
                        </>
                      )}
                      .
                    </div>
                  </div>
                </div>
              ) : (
                <div className="bg-[var(--price-box)] p-[15px] space-y-3">
                  {!hidePrice && serverPriceState.total !== null && (
                    <div className="flex items-baseline justify-between gap-3">
                      <div className="flex flex-wrap items-baseline gap-2">
                        <span className="text-[37.5px] font-bold text-white leading-none">
                          £ {serverPriceState.total.toFixed(2)}
                        </span>
                        {qty > 1 && serverPriceState.unit !== null && (
                          <span className="text-[13px] text-[#cccccc]">
                            ( £{serverPriceState.unit.toFixed(2)} each )
                          </span>
                        )}
                      </div>
                      <span className="text-xs font-semibold text-[#d1d1d1] shrink-0">
                        Plus VAT
                      </span>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => setShowQuoteForm((p) => !p)}
                    className="w-full h-[51px] rounded-[4px] bg-[var(--buy-btn)] hover:bg-[var(--c-primary)] text-white text-[18px] font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
                  >
                    {basketEnabled && <ShoppingBasket className="h-5 w-5" />}
                    <span>{primaryActionLabel}</span>
                  </button>

                  {whatsappOrderUrl && (
                    <a
                      href={whatsappOrderUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      data-loc="product_whatsapp"
                      className="w-full h-[46px] rounded-[4px] bg-[#25D366] hover:bg-[#1fb857] text-white text-[15px] font-bold inline-flex items-center justify-center gap-2 transition-colors"
                    >
                      <WhatsAppIcon className="h-5 w-5 shrink-0" />
                      <span>Order on WhatsApp</span>
                    </a>
                  )}

                  <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 pt-0.5">
                    <button
                      type="button"
                      onClick={() =>
                        openCallMe(product.title, {
                          ...(activeVariant ? { Variant: activeVariant.name } : {}),
                          ...optionLabels,
                          Quantity: String(qty),
                        })
                      }
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#cccccc] hover:text-[var(--c-primary)] cursor-pointer transition-colors"
                    >
                      <PhoneCall className="h-3.5 w-3.5" />
                      <span>Prefer a callback? Request Call Me Back</span>
                    </button>

                    {whatsappSpecialistUrl && (
                      <a
                        href={whatsappSpecialistUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        data-loc="product_whatsapp_specialist"
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#25D366] hover:text-[#3ee67c] transition-colors"
                      >
                        <WhatsAppIcon className="h-3.5 w-3.5 shrink-0" />
                        <span>WhatsApp a specialist</span>
                      </a>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Inline Request Quote Form */}
          {showQuoteForm && (
            <form
              onSubmit={handleSubmitQuote}
              className="rounded-[4px] bg-[var(--c-secondary)] border border-[var(--c-primary)] p-4 space-y-3"
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-white">
                  Request Quote — {product.title}
                </span>
                <button
                  type="button"
                  onClick={() => setShowQuoteForm(false)}
                  className="text-xs text-[#cccccc] hover:text-white cursor-pointer"
                >
                  Close
                </button>
              </div>
              {quoteResult && (
                <div
                  className={`p-2.5 rounded-[4px] text-xs font-semibold flex items-center gap-2 ${
                    quoteResult.ok
                      ? 'bg-emerald-950/70 border border-emerald-500 text-emerald-200'
                      : 'bg-rose-950/70 border border-rose-500 text-rose-200'
                  }`}
                >
                  {quoteResult.ok && <CheckCircle2 className="h-4 w-4 shrink-0" />}
                  <span>{quoteResult.msg}</span>
                </div>
              )}
              {!isMaterial && allowUploadNow && artworkMode === 'upload_now' && (
                <div className="p-2 rounded-[4px] bg-[var(--c-secondary-dark)] border border-white/15 text-[11px] text-[#cccccc] flex items-center justify-between gap-2">
                  <span className="truncate">
                    {artworkFile
                      ? `Artwork ready to upload: ${artworkFile.name} (${formatBytes(artworkFile.size)})`
                      : 'No PDF selected yet — choose a PDF above (max 4 MB) or switch to "Send It Later".'}
                  </span>
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                <input
                  type="text"
                  required
                  placeholder="Your Name *"
                  value={quoteName}
                  onChange={(e) => setQuoteName(e.target.value)}
                  className="h-9 px-2.5 rounded-[4px] bg-[var(--c-secondary-dark)] border border-white/15 text-white"
                />
                <input
                  type="tel"
                  required
                  placeholder="Phone Number *"
                  value={quotePhone}
                  onChange={(e) => setQuotePhone(e.target.value)}
                  className="h-9 px-2.5 rounded-[4px] bg-[var(--c-secondary-dark)] border border-white/15 text-white"
                />
              </div>
              <input
                type="email"
                required
                placeholder="Email Address *"
                value={quoteEmail}
                onChange={(e) => setQuoteEmail(e.target.value)}
                className="w-full h-9 px-2.5 rounded-[4px] bg-[var(--c-secondary-dark)] border border-white/15 text-white text-xs"
              />
              <textarea
                rows={2}
                placeholder="Additional notes, delivery postcode, or deadline..."
                value={quoteNotes}
                onChange={(e) => setQuoteNotes(e.target.value)}
                className="w-full p-2.5 rounded-[4px] bg-[var(--c-secondary-dark)] border border-white/15 text-white text-xs"
              />
              <button
                type="submit"
                disabled={quoteSubmitting}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-[4px] bg-[var(--c-primary)] hover:bg-[var(--c-primary-dark)] text-[#13171b] text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                <Send className="h-3.5 w-3.5" />
                <span>{quoteSubmitting ? 'Submitting...' : 'Submit Quote Request'}</span>
              </button>
            </form>
          )}

          {/* 3. CMS-Ordered Content Sections */}
          <div className="space-y-2">{orderedSections.map((sec) => renderSection(sec))}</div>

          {/* Mobile-only Templates & Downloads at bottom (UI Spec §10) */}
          <div className="min-[900px]:hidden pt-4">{templatesAndDownloadsSection}</div>
        </div>
      </div>
    </div>
  );
}
