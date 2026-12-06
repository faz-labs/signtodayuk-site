'use client';

import React, { useState, useRef, useMemo, useEffect } from 'react';
import {
  DynamicSection,
  DynamicSectionInput,
  DynamicSectionType,
  CategoryConfig,
  HeroSliderItem,
  NavItem,
  Product,
} from '@/lib/types';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { moveArrayItem } from '@/lib/utils';
import { getAdminAuthHeaders } from '@/lib/auth-context';
import { convertAndOptimizeImage } from '@/lib/image-optimizer';
import {
  Layout,
  Plus,
  PencilSimple,
  Trash,
  CheckCircle,
  WarningCircle,
  SquaresFour,
  ArrowsHorizontal,
  Package,
  Stack,
  Eye,
  EyeSlash,
  UploadSimple,
  Images,
  ArrowRight,
  Tag,
  Palette,
  MagnifyingGlass,
  X,
  Check,
  DotsSixVertical,
  CaretUp,
  CaretDown,
  CaretDoubleUp,
  CaretDoubleDown,
  ImageSquare,
  DeviceMobile,
  Monitor,
} from '@phosphor-icons/react';

interface SectionManagerProps {
  sections: DynamicSection[];
  categories: CategoryConfig[];
  products: Product[];
  onCreateSection: (input: DynamicSectionInput) => Promise<void>;
  onUpdateSection: (id: string, updates: Partial<DynamicSection>) => Promise<void>;
  onDeleteSection: (id: string) => Promise<void>;
}

const PRESET_BG_COLORS = [
  { name: 'Deep UK Blue', hex: '#012169' },
  { name: 'Midnight Navy', hex: '#00143d' },
  { name: 'Vibrant Crimson', hex: '#C8102E' },
  { name: 'Dark Slate', hex: '#0F172A' },
  { name: 'Pure Charcoal', hex: '#1E293B' },
  { name: 'Clean Light Slate', hex: '#F8FAFC' },
  { name: 'Soft Pearl Grey', hex: '#F1F5F9' },
  { name: 'Forest Emerald', hex: '#064E3B' },
  { name: 'Royal Blue', hex: '#1E3A8A' },
  { name: 'Warm Amber', hex: '#78350F' },
];

export function SectionManager({
  sections,
  categories,
  products,
  onCreateSection,
  onUpdateSection,
  onDeleteSection,
}: SectionManagerProps) {
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingSection, setEditingSection] = useState<DynamicSection | null>(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);

  // Form states
  const [formTitle, setFormTitle] = useState('');
  const [formSubtitle, setFormSubtitle] = useState('');
  const [formType, setFormType] = useState<DynamicSectionType>('tile_grid_4');
  const [formSourceType, setFormSourceType] = useState<
    'category' | 'products' | 'new_items' | 'featured' | 'custom_tiles'
  >('category');
  const [formRows, setFormRows] = useState<number>(4);
  const [formLogoStripItems, setFormLogoStripItems] = useState<
    Array<{ imageUrl: string; alt: string; url?: string }>
  >([]);
  const [formTestimonialBtnText, setFormTestimonialBtnText] = useState('See what others say about us');
  const [formTestimonialBtnUrl, setFormTestimonialBtnUrl] = useState('/reviews');
  const [formCategoryName, setFormCategoryName] = useState(categories[0]?.name || '');
  const [formCategoryNames, setFormCategoryNames] = useState<string[]>([]);
  const [formProductIds, setFormProductIds] = useState<string[]>([]);
  const [formOrder, setFormOrder] = useState<number>(sections.length + 1);
  const [formIsActive, setFormIsActive] = useState(true);

  // Part B5 fields
  const [formEyebrow, setFormEyebrow] = useState('');
  const [formHeading, setFormHeading] = useState('');
  const [formBody, setFormBody] = useState('');
  const [formStartDate, setFormStartDate] = useState('');
  const [formEndDate, setFormEndDate] = useState('');
  const [formColumns, setFormColumns] = useState<number>(6);
  const [formShowDivider, setFormShowDivider] = useState(true);
  const [formBand, setFormBand] = useState<'none' | 'dark' | 'darker'>('none');
  const [formHeroSlides, setFormHeroSlides] = useState<HeroSliderItem[]>([]);
  const [formAutoAdvanceMs, setFormAutoAdvanceMs] = useState<number>(7000);
  const [formLogoAnimate, setFormLogoAnimate] = useState<'static' | 'marquee'>('marquee');
  const [formLogoSpeedSeconds, setFormLogoSpeedSeconds] = useState<number>(40);
  const [formLogoMonochrome, setFormLogoMonochrome] = useState<boolean>(true);
  const [navItems, setNavItems] = useState<NavItem[]>([]);
  const [draggedSlideIdx, setDraggedSlideIdx] = useState<number | null>(null);
  const [draggedProdIdx, setDraggedProdIdx] = useState<number | null>(null);
  const [uploadingSlideKey, setUploadingSlideKey] = useState<string | null>(null);
  const [formHeroButtons, setFormHeroButtons] = useState<
    Array<{ label: string; href: string; action?: 'link' | 'calculator'; style?: 'primary' | 'dark' | 'outline' }>
  >([]);
  const [formOverlapCards, setFormOverlapCards] = useState<
    Array<{ imageUrl: string; title: string; subtitle?: string; href: string }>
  >([]);
  const [formFeatureCards, setFormFeatureCards] = useState<
    Array<{ imageUrl?: string; title: string; subtitle?: string; description?: string; href: string; badge?: string }>
  >([]);
  const [formDepartmentButtons, setFormDepartmentButtons] = useState<
    Array<{ label: string; href: string; navItemId?: string; imageUrl?: string }>
  >([]);

  useEffect(() => {
    let active = true;
    getAdminAuthHeaders()
      .then((headers) =>
        fetch('/api/admin/content?collection=navigation', { headers })
      )
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data?.items) return;
        const list = (data.items as NavItem[])
          .filter((n) => n && n.label)
          .sort((a, b) => (a.order ?? 99) - (b.order ?? 99));
        setNavItems(list);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const uploadSingleImageToS3 = async (file: File): Promise<string> => {
    const optimizedFile = await convertAndOptimizeImage(file);
    const formData = new FormData();
    formData.append('files', optimizedFile);
    const response = await fetch('/api/upload', {
      method: 'POST',
      headers: await getAdminAuthHeaders(),
      body: formData,
    });
    const data = await response.json();
    if (!response.ok || !Array.isArray(data.urls) || !data.urls[0]) {
      throw new Error(data.error || 'Failed to upload image to S3.');
    }
    return data.urls[0];
  };
  const [formUspItems, setFormUspItems] = useState<
    Array<{ icon: string; title: string; subtitle?: string; body?: string }>
  >([]);
  const [formCtaButtons, setFormCtaButtons] = useState<
    Array<{ label: string; href: string; action?: 'link' | 'calculator' }>
  >([]);

  // Search & filter states within modal
  const [categorySearch, setCategorySearch] = useState('');
  const [productSearch, setProductSearch] = useState('');
  const [productCategoryFilter, setProductCategoryFilter] = useState('All');

  // Split banner & single image form states
  const [formBackgroundColor, setFormBackgroundColor] = useState('#012169');
  const [formImageUrl, setFormImageUrl] = useState('');
  const [formMobileImageUrl, setFormMobileImageUrl] = useState('');
  const [formImageWidth, setFormImageWidth] = useState<'contained' | 'full_width'>('contained');
  const [formShowSectionHeader, setFormShowSectionHeader] = useState(false);
  const [formLayoutDirection, setFormLayoutDirection] = useState<'image_left' | 'image_right'>('image_left');
  const [formButtonText, setFormButtonText] = useState('Explore Range');
  const [formButtonUrl, setFormButtonUrl] = useState('/category/Materials');
  const [formBadgeText, setFormBadgeText] = useState('London In-House Production');

  // Reordering states
  const [draggedIdx, setDraggedIdx] = useState<number | null>(null);
  const [dragOverIdx, setDragOverIdx] = useState<number | null>(null);
  const [isReordering, setIsReordering] = useState(false);
  const [optimisticOrderIds, setOptimisticOrderIds] = useState<string[] | null>(null);

  const [uploadingTarget, setUploadingTarget] = useState<'desktop' | 'mobile' | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [modalError, setModalError] = useState('');
  const [successNotice, setSuccessNotice] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const mobileFileInputRef = useRef<HTMLInputElement | null>(null);

  const showSuccess = (msg: string) => {
    setSuccessNotice(msg);
    setTimeout(() => setSuccessNotice(null), 3500);
  };

  const resetForm = () => {
    setFormTitle('');
    setFormSubtitle('');
    setFormType('tile_grid_4');
    setFormSourceType('category');
    setFormRows(4);
    setFormLogoStripItems([]);
    setFormTestimonialBtnText('See what others say about us');
    setFormTestimonialBtnUrl('/reviews');
    setFormCategoryName(categories[0]?.name || '');
    setFormCategoryNames(categories.length > 0 ? [categories[0].name] : []);
    setFormProductIds([]);
    setFormOrder(sections.length + 1);
    setFormIsActive(true);
    setCategorySearch('');
    setProductSearch('');
    setProductCategoryFilter('All');
    setFormBackgroundColor('#012169');
    setFormImageUrl('');
    setFormMobileImageUrl('');
    setFormImageWidth('contained');
    setFormShowSectionHeader(false);
    setFormLayoutDirection('image_left');
    setFormButtonText('Explore Range');
    setFormButtonUrl('/category/Materials');
    setFormBadgeText('London In-House Production');
    setFormEyebrow('');
    setFormHeading('');
    setFormBody('');
    setFormStartDate('');
    setFormEndDate('');
    setFormColumns(6);
    setFormShowDivider(true);
    setFormBand('none');
    setFormHeroSlides([]);
    setFormAutoAdvanceMs(7000);
    setFormLogoAnimate('marquee');
    setFormLogoSpeedSeconds(40);
    setFormLogoMonochrome(true);
    setFormHeroButtons([{ label: 'Price Calculator', href: '#', action: 'calculator', style: 'primary' }]);
    setFormOverlapCards([]);
    setFormFeatureCards([]);
    setFormDepartmentButtons([]);
    setFormUspItems([]);
    setFormCtaButtons([{ label: 'Request a Quote', href: '/contact', action: 'link' }]);
    setModalError('');
  };

  const handleOpenAdd = () => {
    resetForm();
    setIsAddModalOpen(true);
  };

  const handleOpenEdit = (sec: DynamicSection) => {
    setEditingSection(sec);
    setFormTitle(sec.title);
    setFormSubtitle(sec.subtitle || '');
    setFormType(sec.type);
    setFormSourceType(sec.sourceType || 'category');
    setFormRows(sec.rows || 4);
    setFormLogoStripItems(sec.logoStripItems || []);
    setFormTestimonialBtnText(sec.testimonialButtonText || 'See what others say about us');
    setFormTestimonialBtnUrl(sec.testimonialButtonUrl || '/reviews');
    setFormCategoryName(sec.categoryName || categories[0]?.name || '');
    const initialCats = (sec.categoryNames && sec.categoryNames.length > 0)
      ? sec.categoryNames
      : sec.categoryName
        ? [sec.categoryName]
        : categories.length > 0
          ? [categories[0].name]
          : [];
    setFormCategoryNames(initialCats);
    setFormProductIds(sec.productIds || []);
    setFormOrder(sec.order || 1);
    setFormIsActive(sec.isActive);
    setCategorySearch('');
    setProductSearch('');
    setProductCategoryFilter('All');
    setFormBackgroundColor(sec.backgroundColor || '#012169');
    setFormImageUrl(sec.imageUrl || '');
    setFormMobileImageUrl(sec.mobileImageUrl || '');
    setFormImageWidth(sec.imageWidth || 'contained');
    setFormShowSectionHeader(Boolean(sec.showSectionHeader));
    setFormLayoutDirection(sec.layoutDirection || 'image_left');
    setFormButtonText(sec.buttonText || 'Explore Range');
    setFormButtonUrl(sec.buttonUrl || '');
    setFormBadgeText(sec.badgeText || '');
    setFormEyebrow(sec.eyebrow || '');
    setFormHeading(sec.heading || '');
    setFormBody(sec.body || '');
    setFormStartDate(sec.startDate || '');
    setFormEndDate(sec.endDate || '');
    setFormColumns(sec.columns || 6);
    setFormShowDivider(sec.showDivider !== false);
    setFormBand(sec.band || 'none');
    setFormHeroSlides(sec.heroSlides || []);
    setFormAutoAdvanceMs(sec.autoAdvanceMs ?? 7000);
    setFormLogoAnimate(sec.animate || (sec.logoCarousel ? 'marquee' : 'static'));
    setFormLogoSpeedSeconds(sec.speedSeconds ?? 40);
    setFormLogoMonochrome(sec.monochrome !== false);
    setFormHeroButtons(sec.heroButtons || []);
    setFormOverlapCards(sec.overlapCards || []);
    setFormFeatureCards(sec.featureCards || []);
    setFormDepartmentButtons(sec.departmentButtons || []);
    setFormUspItems(sec.uspItems || []);
    setFormCtaButtons(sec.ctaButtons || []);
    setModalError('');
    setIsEditModalOpen(true);
  };

  const handleToggleCategory = (catName: string) => {
    setFormCategoryNames((prev) =>
      prev.includes(catName) ? prev.filter((c) => c !== catName) : [...prev, catName]
    );
  };

  const handleSelectAllCategories = () => {
    setFormCategoryNames(categories.map((c) => c.name));
  };

  const handleClearCategories = () => {
    setFormCategoryNames([]);
  };

  const handleToggleProduct = (prodId: string) => {
    setFormProductIds((prev) =>
      prev.includes(prodId) ? prev.filter((id) => id !== prodId) : [...prev, prodId]
    );
  };

  const handleSelectAllFilteredProducts = (filteredIds: string[]) => {
    setFormProductIds((prev) => Array.from(new Set([...prev, ...filteredIds])));
  };

  const handleClearProductSelection = () => {
    setFormProductIds([]);
  };

  // Shared S3 image upload helper with automatic WebP conversion
  const handleImageUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    target: 'desktop' | 'mobile' = 'desktop'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingTarget(target);
    setModalError('');

    try {
      const optimizedFile = await convertAndOptimizeImage(file);
      const formData = new FormData();
      formData.append('files', optimizedFile);

      const response = await fetch('/api/upload', {
        method: 'POST',
        headers: await getAdminAuthHeaders(),
        body: formData,
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Failed to upload image to S3.');
      }

      if (data.urls && Array.isArray(data.urls) && data.urls.length > 0) {
        if (target === 'mobile') {
          setFormMobileImageUrl(data.urls[0]);
        } else {
          setFormImageUrl(data.urls[0]);
        }
      }
    } catch (err: any) {
      setModalError(err.message || 'Image upload failed.');
    } finally {
      setUploadingTarget(null);
      if (target === 'mobile' && mobileFileInputRef.current) {
        mobileFileInputRef.current.value = '';
      } else if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const buildSectionPayload = () => {
    const isMediaBanner =
      formType === 'split_banner' || formType === 'single_image' || formType === 'hero';
    const isTileGrid =
      formType === 'tile_grid_4' ||
      formType === 'product_grid' ||
      formType === 'feature_cards' ||
      formType === 'horizontal_scroll' ||
      formType === 'grid_8_tiles';
    const hasManualFeatureCards =
      formType === 'feature_cards' &&
      formFeatureCards.some((c) => c.title.trim());

    return {
      title: formTitle.trim(),
      subtitle: formSubtitle.trim() || undefined,
      eyebrow: formEyebrow.trim() || undefined,
      heading: formHeading.trim() || undefined,
      body: formBody.trim() || undefined,
      startDate: formStartDate.trim() || undefined,
      endDate: formEndDate.trim() || undefined,
      type: formType,
      band: formType === 'hero_slider' || formType === 'hero' ? 'none' : formBand,
      sourceType: isTileGrid && !hasManualFeatureCards ? formSourceType : undefined,
      columns:
        formType === 'product_grid' || formType === 'feature_cards'
          ? Number(formColumns) || (formType === 'feature_cards' ? 4 : 6)
          : undefined,
      rows:
        formType === 'tile_grid_4' || formType === 'product_grid'
          ? Number(formRows) || (formType === 'product_grid' ? 2 : 4)
          : undefined,
      maxTiles:
        formType === 'product_grid'
          ? (Number(formColumns) || 6) * (Number(formRows) || 2)
          : formType === 'tile_grid_4'
            ? (Number(formRows) || 4) * 4
            : undefined,
      categoryName:
        isTileGrid && !hasManualFeatureCards && formSourceType === 'category'
          ? formCategoryNames[0] || formCategoryName
          : undefined,
      categoryNames:
        isTileGrid && !hasManualFeatureCards && formSourceType === 'category'
          ? formCategoryNames
          : undefined,
      productIds:
        isTileGrid && !hasManualFeatureCards && formSourceType === 'products'
          ? formProductIds
          : undefined,
      heroSlides:
        formType === 'hero_slider'
          ? formHeroSlides.filter((s) => s.heading.trim() || s.imageUrl.trim())
          : undefined,
      autoAdvanceMs:
        formType === 'hero_slider' ? Math.max(0, Number(formAutoAdvanceMs) || 0) : undefined,
      logoStripItems:
        formType === 'logo_strip' ? formLogoStripItems.filter((l) => l.imageUrl) : undefined,
      animate: formType === 'logo_strip' ? formLogoAnimate : undefined,
      speedSeconds:
        formType === 'logo_strip' ? Math.max(10, Number(formLogoSpeedSeconds) || 40) : undefined,
      monochrome: formType === 'logo_strip' ? formLogoMonochrome : undefined,
      heroButtons: formType === 'hero' ? formHeroButtons.filter((b) => b.label.trim()) : undefined,
      overlapCards: formType === 'hero' ? formOverlapCards.filter((c) => c.title.trim()) : undefined,
      featureCards:
        formType === 'feature_cards' ? formFeatureCards.filter((c) => c.title.trim()) : undefined,
      departmentButtons:
        formType === 'department_buttons'
          ? formDepartmentButtons.filter((d) => d.label.trim() || d.navItemId)
          : undefined,
      uspItems: formType === 'usp_row' ? formUspItems.filter((u) => u.title.trim()) : undefined,
      ctaButtons: formType === 'cta_band' ? formCtaButtons.filter((b) => b.label.trim()) : undefined,
      showDivider: formType === 'usp_row' ? formShowDivider : undefined,
      testimonialButtonText:
        formType === 'testimonial_and_links' ? formTestimonialBtnText.trim() || undefined : undefined,
      testimonialButtonUrl:
        formType === 'testimonial_and_links' ? formTestimonialBtnUrl.trim() || undefined : undefined,
      backgroundColor: formType === 'split_banner' || formType === 'cta_band' ? formBackgroundColor : undefined,
      imageUrl: isMediaBanner ? formImageUrl.trim() || undefined : undefined,
      mobileImageUrl: formType === 'single_image' || formType === 'hero' ? formMobileImageUrl.trim() || undefined : undefined,
      imageWidth: formType === 'single_image' ? formImageWidth : undefined,
      showSectionHeader: formType === 'single_image' ? formShowSectionHeader : undefined,
      layoutDirection: formType === 'split_banner' ? formLayoutDirection : undefined,
      buttonText: formType === 'split_banner' ? formButtonText.trim() || undefined : undefined,
      buttonUrl: isMediaBanner ? formButtonUrl.trim() || undefined : undefined,
      badgeText: formType === 'split_banner' ? formBadgeText.trim() || undefined : undefined,
      order: Number(formOrder) || 1,
      isActive: formIsActive,
    };
  };

  const validateSectionForm = (): string | null => {
    if (!formTitle.trim()) return 'Section title is required.';
    if (formType === 'hero_slider' && formHeroSlides.filter((s) => s.heading.trim()).length === 0) {
      return 'Please add at least one slide with a heading for the Hero Slider.';
    }
    if (formType === 'single_image' && !formImageUrl.trim()) {
      return 'Please upload or provide an image URL for the Single Image section.';
    }
    if (
      formType === 'tile_grid_4' ||
      formType === 'product_grid' ||
      formType === 'horizontal_scroll' ||
      formType === 'grid_8_tiles'
    ) {
      if (formSourceType === 'category' && formCategoryNames.length === 0) {
        return 'Please select at least one category for this section.';
      }
      if (formSourceType === 'products' && formProductIds.length === 0) {
        return 'Please select at least one product for this section.';
      }
    }
    return null;
  };

  const bustLandingCache = async () => {
    try {
      const headers = await getAdminAuthHeaders();
      await fetch('/api/landing-data', { method: 'POST', headers });
    } catch { }
  };

  const handleSubmitAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const validationErr = validateSectionForm();
    if (validationErr) {
      setModalError(validationErr);
      return;
    }

    setIsSubmitting(true);
    setModalError('');
    try {
      await onCreateSection(buildSectionPayload());
      void bustLandingCache();
      showSuccess(`Created landing section "${formTitle.trim()}".`);
      setIsAddModalOpen(false);
    } catch (err: any) {
      setModalError(err.message || 'Failed to create section.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmitEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSection || !editingSection.id) return;
    const validationErr = validateSectionForm();
    if (validationErr) {
      setModalError(validationErr);
      return;
    }

    setIsSubmitting(true);
    setModalError('');
    try {
      await onUpdateSection(editingSection.id, buildSectionPayload());
      void bustLandingCache();
      showSuccess(`Updated section "${formTitle.trim()}".`);
      setIsEditModalOpen(false);
      setEditingSection(null);
    } catch (err: any) {
      setModalError(err.message || 'Failed to update section.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (sec: DynamicSection) => {
    if (!sec.id) return;
    if (!window.confirm(`Delete landing section "${sec.title}"?`)) return;

    try {
      await onDeleteSection(sec.id);
      void bustLandingCache();
      showSuccess(`Deleted section "${sec.title}".`);
    } catch (err: any) {
      alert(err.message || 'Failed to delete section.');
    }
  };

  const handleToggleActive = async (sec: DynamicSection) => {
    if (!sec.id) return;
    try {
      await onUpdateSection(sec.id, { isActive: !sec.isActive });
      void bustLandingCache();
      showSuccess(`Section is now ${!sec.isActive ? 'Active on Storefront' : 'Hidden'}.`);
    } catch (err: any) {
      alert(err.message || 'Failed to update status.');
    }
  };

  const sortedSections = useMemo(() => {
    const base = [...sections].sort((a, b) => (a.order || 0) - (b.order || 0));
    if (!optimisticOrderIds) return base;
    const orderMap = new Map(optimisticOrderIds.map((id, idx) => [id, idx]));
    return [...base].sort((a, b) => {
      const idxA = a.id && orderMap.has(a.id) ? orderMap.get(a.id)! : 9999;
      const idxB = b.id && orderMap.has(b.id) ? orderMap.get(b.id)! : 9999;
      return idxA - idxB;
    });
  }, [sections, optimisticOrderIds]);

  const handleReorderSections = async (fromIndex: number, toIndex: number) => {
    if (isReordering || fromIndex === toIndex) return;
    const reordered = moveArrayItem(sortedSections, fromIndex, toIndex);
    const ids = reordered.map((s) => s.id || '').filter(Boolean);
    setOptimisticOrderIds(ids);
    setIsReordering(true);

    try {
      for (let idx = 0; idx < reordered.length; idx++) {
        const sec = reordered[idx];
        const nextOrder = idx + 1;
        if (sec.id && sec.order !== nextOrder) {
          await onUpdateSection(sec.id, { order: nextOrder });
        }
      }
      void bustLandingCache();
      showSuccess(`Moved "${reordered[toIndex]?.title}" to position #${toIndex + 1}.`);
    } catch (err: any) {
      alert(err.message || 'Failed to save section order.');
    } finally {
      setOptimisticOrderIds(null);
      setIsReordering(false);
    }
  };

  return (
    <div className="space-y-6 font-sans">
      {/* Top Banner Notice */}
      {successNotice && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800 flex items-center gap-2 shadow-xs animate-fade-in">
          <CheckCircle weight="fill" className="h-4 w-4 text-emerald-600 shrink-0" />
          <span>{successNotice}</span>
        </div>
      )}

      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
        <div>
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <span>Dynamic Landing Page Sections</span>
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 font-bold border border-blue-200">
              {sections.length} Sections
            </span>
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Drag rows (or click Top/Up/Down/Bottom arrows) to reorder homepage sections. Supports auto-scrolling rows, 8-tile grids, split banners, or single images.
          </p>
        </div>

        <Button variant="uk-blue" size="md" onClick={handleOpenAdd}>
          <Plus weight="bold" className="h-4 w-4 mr-1.5" />
          <span>Add Section</span>
        </Button>
      </div>

      {/* Sections List */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        {sortedSections.length === 0 ? (
          <div className="p-12 text-center">
            <Layout weight="fill" className="h-10 w-10 text-slate-300 mx-auto mb-3" />
            <h4 className="text-sm font-bold text-slate-900">No landing sections created yet</h4>
            <p className="mt-1 text-xs text-slate-500 max-w-sm mx-auto">
              Add your first dynamic section above. You can showcase a category with auto-scroll, an 8-tile product grid, a split feature banner, or a single promotional image.
            </p>
            <div className="mt-4 flex justify-center">
              <Button variant="uk-blue" size="sm" onClick={handleOpenAdd}>
                <Plus weight="bold" className="h-3.5 w-3.5 mr-1" />
                <span>Create Section</span>
              </Button>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/80 text-[11px] font-bold text-slate-500 uppercase tracking-wider border-b border-slate-200">
                  <th className="py-3.5 px-4 text-left w-44">Order / Drag</th>
                  <th className="py-3.5 px-4">Section Title</th>
                  <th className="py-3.5 px-4">Layout Type</th>
                  <th className="py-3.5 px-4">Details / Content</th>
                  <th className="py-3.5 px-4 text-center">Status</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {sortedSections.map((sec, index) => {
                  const isDraggingThis = draggedIdx === index;
                  const isDragTarget = dragOverIdx === index && draggedIdx !== null && draggedIdx !== index;

                  return (
                    <tr
                      key={sec.id || sec.title}
                      draggable={!isReordering}
                      onDragStart={(e) => {
                        const target = e.target as HTMLElement;
                        if (['INPUT', 'BUTTON', 'A', 'SELECT'].includes(target.tagName)) {
                          e.preventDefault();
                          return;
                        }
                        setDraggedIdx(index);
                        e.dataTransfer.effectAllowed = 'move';
                      }}
                      onDragOver={(e) => {
                        e.preventDefault();
                        if (draggedIdx !== null && draggedIdx !== index && dragOverIdx !== index) {
                          setDragOverIdx(index);
                        }
                      }}
                      onDragLeave={() => {
                        if (dragOverIdx === index) setDragOverIdx(null);
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        if (draggedIdx !== null && draggedIdx !== index) {
                          handleReorderSections(draggedIdx, index);
                        }
                        setDraggedIdx(null);
                        setDragOverIdx(null);
                      }}
                      onDragEnd={() => {
                        setDraggedIdx(null);
                        setDragOverIdx(null);
                      }}
                      className={`transition-colors ${isDraggingThis
                        ? 'opacity-45 bg-blue-50/60'
                        : isDragTarget
                          ? 'bg-blue-50/70 ring-2 ring-inset ring-[#012169]'
                          : 'hover:bg-slate-50/70'
                        }`}
                    >
                      {/* Drag Handle, Order Position & Top/Up/Down/Bottom Quick Controls */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-1.5">
                          <div
                            className="p-1 rounded-md text-slate-400 hover:text-[#012169] hover:bg-slate-100 cursor-grab active:cursor-grabbing shrink-0"
                            title="Drag row to reorder"
                          >
                            <DotsSixVertical weight="bold" className="h-4 w-4" />
                          </div>
                          <span className="h-7 min-w-[28px] px-1.5 rounded-lg bg-slate-100 text-slate-800 font-black text-xs inline-flex items-center justify-center shrink-0">
                            #{index + 1}
                          </span>
                          {sortedSections.length > 1 && (
                            <div className="flex items-center gap-0.5 ml-1">
                              <button
                                type="button"
                                onClick={() => handleReorderSections(index, 0)}
                                disabled={index === 0 || isReordering}
                                title="Move to Top"
                                className="p-1 rounded bg-slate-100 hover:bg-blue-50 text-slate-600 hover:text-[#012169] transition-colors cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
                              >
                                <CaretDoubleUp weight="bold" className="h-3 w-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleReorderSections(index, index - 1)}
                                disabled={index === 0 || isReordering}
                                title="Move Up"
                                className="p-1 rounded bg-slate-100 hover:bg-blue-50 text-slate-600 hover:text-[#012169] transition-colors cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
                              >
                                <CaretUp weight="bold" className="h-3 w-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleReorderSections(index, index + 1)}
                                disabled={index === sortedSections.length - 1 || isReordering}
                                title="Move Down"
                                className="p-1 rounded bg-slate-100 hover:bg-blue-50 text-slate-600 hover:text-[#012169] transition-colors cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
                              >
                                <CaretDown weight="bold" className="h-3 w-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleReorderSections(index, sortedSections.length - 1)}
                                disabled={index === sortedSections.length - 1 || isReordering}
                                title="Move to Bottom"
                                className="p-1 rounded bg-slate-100 hover:bg-blue-50 text-slate-600 hover:text-[#012169] transition-colors cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
                              >
                                <CaretDoubleDown weight="bold" className="h-3 w-3" />
                              </button>
                            </div>
                          )}
                        </div>
                      </td>

                      {/* Section Title & Subtitle */}
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-slate-900 text-sm">{sec.title}</div>
                        {sec.subtitle && (
                          <div className="text-[11px] text-slate-400 line-clamp-1">{sec.subtitle}</div>
                        )}
                      </td>

                      {/* Layout Type */}
                      <td className="py-3.5 px-4">
                        {sec.type === 'horizontal_scroll' && (
                          <Badge variant="uk-blue" className="inline-flex items-center gap-1 text-[11px]">
                            <ArrowsHorizontal weight="bold" className="h-3 w-3" />
                            <span>Auto-Scroll Row</span>
                          </Badge>
                        )}
                        {sec.type === 'grid_8_tiles' && (
                          <Badge variant="default" className="inline-flex items-center gap-1 text-[11px] bg-purple-50 text-purple-700 border-purple-200">
                            <SquaresFour weight="bold" className="h-3 w-3" />
                            <span>8-Tile Grid (2x4)</span>
                          </Badge>
                        )}
                        {sec.type === 'split_banner' && (
                          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold border border-emerald-200 bg-emerald-50 text-emerald-800">
                            <span
                              className="h-2.5 w-2.5 rounded-full border border-black/20 shrink-0"
                              style={{ backgroundColor: sec.backgroundColor || '#012169' }}
                            />
                            <span>Split Banner ({sec.layoutDirection === 'image_right' ? 'Right' : 'Left'})</span>
                          </div>
                        )}
                        {sec.type === 'single_image' && (
                          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold border border-amber-200 bg-amber-50 text-amber-800">
                            <ImageSquare weight="bold" className="h-3.5 w-3.5 text-amber-700" />
                            <span>Single Image ({sec.imageWidth === 'full_width' ? 'Full' : 'Framed'})</span>
                          </div>
                        )}
                        {!['horizontal_scroll', 'grid_8_tiles', 'split_banner', 'single_image'].includes(sec.type) && (
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold border border-orange-200 bg-orange-50 text-orange-800 uppercase">
                            {sec.type.replace(/_/g, ' ')}
                          </span>
                        )}
                      </td>

                      {/* Source Content / Details */}
                      <td className="py-3.5 px-4">
                        {sec.type === 'split_banner' || sec.type === 'single_image' ? (
                          <div className="flex items-center gap-2">
                            {sec.imageUrl && (
                              <div className="h-8 w-12 rounded-lg bg-slate-100 border border-slate-200 overflow-hidden shrink-0 flex items-center justify-center p-0.5">
                                <img
                                  src={sec.imageUrl}
                                  alt={sec.title}
                                  className="h-full w-full object-cover rounded-sm"
                                />
                              </div>
                            )}
                            <span className="text-slate-600 font-medium truncate max-w-[200px]">
                              {sec.type === 'single_image'
                                ? sec.buttonUrl
                                  ? `Link: ${sec.buttonUrl}`
                                  : 'Standalone Image'
                                : sec.buttonText
                                  ? `CTA: "${sec.buttonText}"`
                                  : 'Feature Banner'}
                            </span>
                          </div>
                        ) : sec.sourceType === 'category' ? (
                          <div className="flex flex-col gap-0.5 text-slate-700">
                            <div className="flex items-center gap-1.5 font-bold">
                              <Stack weight="bold" className="h-3.5 w-3.5 text-blue-600" />
                              <span>
                                {sec.categoryNames && sec.categoryNames.length > 1
                                  ? `${sec.categoryNames.length} Categories Selected`
                                  : `Category: ${sec.categoryName || sec.categoryNames?.[0] || 'All'}`}
                              </span>
                            </div>
                            {sec.categoryNames && sec.categoryNames.length > 1 && (
                              <span className="text-[10px] text-slate-400 truncate max-w-[220px]">
                                {sec.categoryNames.join(', ')}
                              </span>
                            )}
                          </div>
                        ) : (
                          <div className="flex items-center gap-1.5 text-slate-700 font-semibold">
                            <Package weight="bold" className="h-3.5 w-3.5 text-emerald-600" />
                            <span>Custom: {sec.productIds?.length || 0} Products</span>
                          </div>
                        )}
                      </td>

                      {/* Status */}
                      <td className="py-3.5 px-4 text-center">
                        <button
                          type="button"
                          onClick={() => handleToggleActive(sec)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold transition-all cursor-pointer ${sec.isActive
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-slate-100 text-slate-500'
                            }`}
                        >
                          {sec.isActive ? (
                            <>
                              <Eye weight="bold" className="h-3 w-3 text-emerald-600" />
                              <span>Live</span>
                            </>
                          ) : (
                            <>
                              <EyeSlash weight="bold" className="h-3 w-3 text-slate-400" />
                              <span>Hidden</span>
                            </>
                          )}
                        </button>
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => handleOpenEdit(sec)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-blue-50 text-slate-700 hover:text-blue-700 text-xs font-bold transition-colors cursor-pointer"
                          >
                            <PencilSimple weight="bold" className="h-3.5 w-3.5" />
                            <span>Edit</span>
                          </button>

                          <button
                            onClick={() => handleDelete(sec)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold transition-colors cursor-pointer"
                          >
                            <Trash weight="bold" className="h-3.5 w-3.5" />
                            <span>Delete</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Hidden File Inputs for Desktop & Mobile Image Uploads with WebP conversion */}
      <input
        type="file"
        ref={fileInputRef}
        onChange={(e) => handleImageUpload(e, 'desktop')}
        accept="image/*"
        className="hidden"
      />
      <input
        type="file"
        ref={mobileFileInputRef}
        onChange={(e) => handleImageUpload(e, 'mobile')}
        accept="image/*"
        className="hidden"
      />

      {/* ADD / EDIT SECTION MODAL */}
      <Modal
        isOpen={isAddModalOpen || isEditModalOpen}
        onClose={() => {
          setIsAddModalOpen(false);
          setIsEditModalOpen(false);
          setEditingSection(null);
        }}
        title={isEditModalOpen ? 'Edit Landing Section' : 'Add New Landing Section'}
        description="Configure layout type, colors, transparent artwork, and positioning on the landing page."
        maxWidth="2xl"
      >
        <form
          onSubmit={isEditModalOpen ? handleSubmitEdit : handleSubmitAdd}
          className="space-y-4 max-h-[75vh] overflow-y-auto pr-1"
        >
          {modalError && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-600 font-semibold flex items-center gap-2">
              <WarningCircle weight="bold" className="h-4 w-4 shrink-0" />
              <span>{modalError}</span>
            </div>
          )}

          {/* Section Title & Subtitle */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Section Title <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={formTitle}
                onChange={(e) => setFormTitle(e.target.value)}
                placeholder="e.g. Popular Products"
                className="w-full h-11 px-3.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 focus:outline-hidden focus:border-[#012169]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Subtitle / Description (Optional)
              </label>
              <input
                type="text"
                value={formSubtitle}
                onChange={(e) => setFormSubtitle(e.target.value)}
                placeholder="Optional short description"
                className="w-full h-11 px-3.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 focus:outline-hidden focus:border-[#012169]"
              />
            </div>
          </div>

          {/* Part B5 Eyebrow, Display Heading & Optional Schedule */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">Eyebrow (Small Uppercase)</label>
              <input
                type="text"
                value={formEyebrow}
                onChange={(e) => setFormEyebrow(e.target.value)}
                placeholder="e.g. BESTSELLERS"
                className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">Display Heading (Overrides Title)</label>
              <input
                type="text"
                value={formHeading}
                onChange={(e) => setFormHeading(e.target.value)}
                placeholder="Optional H2"
                className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">Schedule Start (YYYY-MM-DD)</label>
              <input
                type="date"
                value={formStartDate}
                onChange={(e) => setFormStartDate(e.target.value)}
                className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">Schedule End (YYYY-MM-DD)</label>
              <input
                type="date"
                value={formEndDate}
                onChange={(e) => setFormEndDate(e.target.value)}
                className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs"
              />
            </div>
          </div>

          {/* Full-Bleed Background Band Selector (B2) */}
          {formType !== 'hero_slider' && formType !== 'hero' && (
            <div className="flex flex-wrap items-center gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200">
              <label className="text-xs font-bold text-slate-700">Background Band (Full-Bleed):</label>
              <select
                value={formBand}
                onChange={(e) => setFormBand(e.target.value as 'none' | 'dark' | 'darker')}
                className="h-8 px-3 rounded-lg border border-slate-200 bg-white text-xs font-bold"
              >
                <option value="none">None (Default page background)</option>
                <option value="dark">Dark Band (--c-secondary / #242b33)</option>
                <option value="darker">Darker Band (#13171b)</option>
              </select>
            </div>
          )}

          {/* 4 Layout Type Options */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-2">
              Section Layout Type <span className="text-rose-500">*</span>
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {/* Part B1 + B5 Venture Redesign Section Types */}
              {[
                { id: 'hero_slider', label: 'Hero Slider', desc: '450px full-bleed crossfade slider + 4 overlapping selector cards.' },
                { id: 'hero', label: 'Hero + 4 Cards', desc: 'Static full-bleed hero banner with CTAs & 4 cards.' },
                { id: 'feature_cards', label: 'Feature Cards', desc: '4-up (or 2/3-up) What\'s New / picked product cards.' },
                { id: 'department_buttons', label: 'Department Buttons', desc: '6 full-width orange department buttons.' },
                { id: 'product_grid', label: '6-Col Product Grid', desc: 'Popular grid (6 cols × 2 rows = 12 picked tiles).' },
                { id: 'usp_row', label: 'USP Icon Row', desc: '4-column white outline icons + title + body.' },
                { id: 'cta_band', label: 'Torn-Paper CTA Band', desc: 'Full-bleed orange torn-paper promo band.' },
              ].map((opt) => (
                <label
                  key={opt.id}
                  className={`flex flex-col p-3 rounded-xl border cursor-pointer transition-all ${formType === opt.id
                    ? 'border-[#ff8a14] bg-orange-50/70 ring-2 ring-[#ff8a14]/20'
                    : 'border-slate-200 bg-white hover:bg-slate-50'
                    }`}
                >
                  <div className="flex items-center gap-2 mb-1">
                    <input
                      type="radio"
                      name="sectionType"
                      value={opt.id}
                      checked={formType === opt.id}
                      onChange={() => setFormType(opt.id as DynamicSectionType)}
                      className="text-orange-600"
                    />
                    <span className="text-xs font-bold text-slate-900">{opt.label}</span>
                  </div>
                  <p className="text-[11px] text-slate-500 leading-tight">{opt.desc}</p>
                </label>
              ))}

              {/* Option 0: 4-Col Tile Grid (16 Tiles) */}
              <label
                className={`flex flex-col p-3 rounded-xl border cursor-pointer transition-all ${formType === 'tile_grid_4'
                  ? 'border-[#ff8a14] bg-orange-50/60 ring-2 ring-[#ff8a14]/20'
                  : 'border-slate-200 bg-white hover:bg-slate-50'
                  }`}
              >
                <div className="flex items-center gap-2 mb-1">
                  <input
                    type="radio"
                    name="sectionType"
                    value="tile_grid_4"
                    checked={formType === 'tile_grid_4'}
                    onChange={() => setFormType('tile_grid_4')}
                    className="text-orange-600"
                  />
                  <SquaresFour className="h-4 w-4 text-orange-600 shrink-0" />
                  <span className="text-xs font-bold text-slate-900">4-Col Tile Grid</span>
                </div>
                <p className="text-[11px] text-slate-500 leading-tight">
                  4-column featured grid (e.g. 4 rows = 16 tiles, or all NEW items).
                </p>
              </label>

              {/* Option: Logo Strip */}
              <label
                className={`flex flex-col p-3 rounded-xl border cursor-pointer transition-all ${formType === 'logo_strip'
                  ? 'border-blue-600 bg-blue-50/50 ring-2 ring-blue-600/10'
                  : 'border-slate-200 bg-white hover:bg-slate-50'
                  }`}
              >
                <div className="flex items-center gap-2 mb-1">
                  <input
                    type="radio"
                    name="sectionType"
                    value="logo_strip"
                    checked={formType === 'logo_strip'}
                    onChange={() => setFormType('logo_strip')}
                    className="text-blue-600"
                  />
                  <ImageSquare className="h-4 w-4 text-blue-600 shrink-0" />
                  <span className="text-xs font-bold text-slate-900">Trusted Logo Strip</span>
                </div>
                <p className="text-[11px] text-slate-500 leading-tight">
                  Client logo strip (&ldquo;Trusted to print for&rdquo;).
                </p>
              </label>

              {/* Option: Testimonial & Trade Links */}
              <label
                className={`flex flex-col p-3 rounded-xl border cursor-pointer transition-all ${formType === 'testimonial_and_links'
                  ? 'border-indigo-600 bg-indigo-50/50 ring-2 ring-indigo-600/10'
                  : 'border-slate-200 bg-white hover:bg-slate-50'
                  }`}
              >
                <div className="flex items-center gap-2 mb-1">
                  <input
                    type="radio"
                    name="sectionType"
                    value="testimonial_and_links"
                    checked={formType === 'testimonial_and_links'}
                    onChange={() => setFormType('testimonial_and_links')}
                    className="text-indigo-600"
                  />
                  <Layout className="h-4 w-4 text-indigo-600 shrink-0" />
                  <span className="text-xs font-bold text-slate-900">Testimonial + Links</span>
                </div>
                <p className="text-[11px] text-slate-500 leading-tight">
                  Featured quote on left + Trade block links on right.
                </p>
              </label>

              {/* Option 1: Auto Scroll Row */}
              <label
                className={`flex flex-col p-3 rounded-xl border cursor-pointer transition-all ${formType === 'horizontal_scroll'
                  ? 'border-blue-600 bg-blue-50/50 ring-2 ring-blue-600/10'
                  : 'border-slate-200 bg-white hover:bg-slate-50'
                  }`}
              >
                <div className="flex items-center gap-2 mb-1">
                  <input
                    type="radio"
                    name="sectionType"
                    value="horizontal_scroll"
                    checked={formType === 'horizontal_scroll'}
                    onChange={() => setFormType('horizontal_scroll')}
                    className="text-blue-600"
                  />
                  <ArrowsHorizontal className="h-4 w-4 text-blue-600 shrink-0" />
                  <span className="text-xs font-bold text-slate-900">Auto-Scroll Row</span>
                </div>
                <p className="text-[11px] text-slate-500 leading-tight">
                  Single row with smooth auto-scroll &amp; pause-on-hover.
                </p>
              </label>

              {/* Option 2: 8 Tiles Grid */}
              <label
                className={`flex flex-col p-3 rounded-xl border cursor-pointer transition-all ${formType === 'grid_8_tiles'
                  ? 'border-blue-600 bg-blue-50/50 ring-2 ring-blue-600/10'
                  : 'border-slate-200 bg-white hover:bg-slate-50'
                  }`}
              >
                <div className="flex items-center gap-2 mb-1">
                  <input
                    type="radio"
                    name="sectionType"
                    value="grid_8_tiles"
                    checked={formType === 'grid_8_tiles'}
                    onChange={() => setFormType('grid_8_tiles')}
                    className="text-blue-600"
                  />
                  <SquaresFour className="h-4 w-4 text-purple-600 shrink-0" />
                  <span className="text-xs font-bold text-slate-900">8-Tile Grid</span>
                </div>
                <p className="text-[11px] text-slate-500 leading-tight">
                  Fixed 2 rows × 4 items per row.
                </p>
              </label>

              {/* Option 3: Split Feature Banner */}
              <label
                className={`flex flex-col p-3 rounded-xl border cursor-pointer transition-all ${formType === 'split_banner'
                  ? 'border-emerald-600 bg-emerald-50/50 ring-2 ring-emerald-600/10'
                  : 'border-slate-200 bg-white hover:bg-slate-50'
                  }`}
              >
                <div className="flex items-center gap-2 mb-1">
                  <input
                    type="radio"
                    name="sectionType"
                    value="split_banner"
                    checked={formType === 'split_banner'}
                    onChange={() => setFormType('split_banner')}
                    className="text-emerald-600"
                  />
                  <Palette className="h-4 w-4 text-emerald-600 shrink-0" />
                  <span className="text-xs font-bold text-slate-900">Split Banner</span>
                </div>
                <p className="text-[11px] text-slate-500 leading-tight">
                  Colored banner + cutout image on left/right + CTA.
                </p>
              </label>

              {/* Option 4: Single Image Banner */}
              <label
                className={`flex flex-col p-3 rounded-xl border cursor-pointer transition-all ${formType === 'single_image'
                  ? 'border-amber-600 bg-amber-50/50 ring-2 ring-amber-600/10'
                  : 'border-slate-200 bg-white hover:bg-slate-50'
                  }`}
              >
                <div className="flex items-center gap-2 mb-1">
                  <input
                    type="radio"
                    name="sectionType"
                    value="single_image"
                    checked={formType === 'single_image'}
                    onChange={() => setFormType('single_image')}
                    className="text-amber-600"
                  />
                  <ImageSquare className="h-4 w-4 text-amber-600 shrink-0" />
                  <span className="text-xs font-bold text-slate-900">Single Image</span>
                </div>
                <p className="text-[11px] text-slate-500 leading-tight">
                  Standalone clickable promo or feature image.
                </p>
              </label>
            </div>
          </div>

          {/* ======================================================== */}
          {/* CONDITIONAL: B1 HERO SLIDER CONFIGURATION                */}
          {/* ======================================================== */}
          {formType === 'hero_slider' && (
            <div className="space-y-3 p-4 rounded-2xl bg-orange-50/40 border border-orange-200">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-xs font-black uppercase tracking-wider text-slate-900">
                    Hero Slider Slides (Drag to reorder — up to 4 selector cards on desktop)
                  </h4>
                  <p className="text-[11px] text-slate-500">
                    Recommend 2000px wide WebP background image. First active slide is preloaded as the LCP image.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <label className="text-[11px] font-bold text-slate-700">Auto-advance (ms, 0=off):</label>
                  <input
                    type="number"
                    min={0}
                    step={500}
                    value={formAutoAdvanceMs}
                    onChange={(e) => setFormAutoAdvanceMs(Math.max(0, Number(e.target.value) || 0))}
                    className="w-24 h-8 px-2 rounded border border-slate-200 bg-white text-xs font-bold"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setFormHeroSlides((prev) => [
                        ...prev,
                        {
                          id: `slide_${Date.now()}`,
                          imageUrl: '',
                          thumbUrl: '',
                          cardTitle: `Slide ${prev.length + 1}`,
                          eyebrow: '',
                          heading: '',
                          body: '',
                          button: { label: 'View Range', href: '/all-products', action: 'link' },
                          isActive: true,
                        },
                      ])
                    }
                    className="px-3 h-8 rounded-lg bg-[#012169] text-white text-xs font-bold cursor-pointer"
                  >
                    + Add Slide
                  </button>
                </div>
              </div>

              {formHeroSlides.length === 0 ? (
                <div className="p-4 rounded-xl border border-dashed border-orange-300 bg-white text-xs text-slate-500 text-center">
                  No slides yet. Click &ldquo;+ Add Slide&rdquo; to add up to 4 slides.
                </div>
              ) : (
                <div className="space-y-3">
                  {formHeroSlides.map((slide, sIdx) => (
                    <div
                      key={slide.id || sIdx}
                      draggable
                      onDragStart={() => setDraggedSlideIdx(sIdx)}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={() => {
                        if (draggedSlideIdx === null || draggedSlideIdx === sIdx) return;
                        setFormHeroSlides((prev) => moveArrayItem(prev, draggedSlideIdx, sIdx));
                        setDraggedSlideIdx(null);
                      }}
                      className="p-3 rounded-xl bg-white border border-slate-200 shadow-2xs space-y-2.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <DotsSixVertical weight="bold" className="h-4 w-4 text-slate-400 cursor-grab" />
                          <span className="text-xs font-black text-slate-800">
                            Slide #{sIdx + 1}
                          </span>
                          <label className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-700 cursor-pointer ml-2">
                            <input
                              type="checkbox"
                              checked={slide.isActive !== false}
                              onChange={(e) =>
                                setFormHeroSlides((prev) =>
                                  prev.map((it, i) =>
                                    i === sIdx ? { ...it, isActive: e.target.checked } : it
                                  )
                                )
                              }
                            />
                            <span>Active</span>
                          </label>
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={sIdx === 0}
                            onClick={() =>
                              setFormHeroSlides((prev) => moveArrayItem(prev, sIdx, sIdx - 1))
                            }
                            className="p-1 rounded bg-slate-100 disabled:opacity-30 cursor-pointer"
                            title="Move up"
                          >
                            <CaretUp weight="bold" className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            disabled={sIdx === formHeroSlides.length - 1}
                            onClick={() =>
                              setFormHeroSlides((prev) => moveArrayItem(prev, sIdx, sIdx + 1))
                            }
                            className="p-1 rounded bg-slate-100 disabled:opacity-30 cursor-pointer"
                            title="Move down"
                          >
                            <CaretDown weight="bold" className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setFormHeroSlides((prev) => prev.filter((_, i) => i !== sIdx))
                            }
                            className="p-1 rounded bg-rose-50 text-rose-600 cursor-pointer"
                            title="Remove slide"
                          >
                            <Trash weight="bold" className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Image & Thumb URL + Direct S3 Upload */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <div className="flex gap-1.5">
                          <input
                            type="text"
                            value={slide.imageUrl}
                            onChange={(e) =>
                              setFormHeroSlides((prev) =>
                                prev.map((it, i) =>
                                  i === sIdx ? { ...it, imageUrl: e.target.value } : it
                                )
                              )
                            }
                            placeholder="Background image URL (2000px WebP)"
                            className="flex-1 h-8 px-2 rounded border border-slate-200 text-xs"
                          />
                          <label className="inline-flex items-center gap-1 px-2.5 h-8 rounded bg-slate-900 text-white text-[11px] font-bold cursor-pointer shrink-0">
                            <UploadSimple className="h-3.5 w-3.5" />
                            <span>
                              {uploadingSlideKey === `bg-${sIdx}` ? '...' : 'Upload'}
                            </span>
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={async (e) => {
                                const f = e.target.files?.[0];
                                if (!f) return;
                                setUploadingSlideKey(`bg-${sIdx}`);
                                try {
                                  const url = await uploadSingleImageToS3(f);
                                  setFormHeroSlides((prev) =>
                                    prev.map((it, i) =>
                                      i === sIdx ? { ...it, imageUrl: url } : it
                                    )
                                  );
                                } catch (err: any) {
                                  setModalError(err?.message || 'Upload failed.');
                                } finally {
                                  setUploadingSlideKey(null);
                                  e.target.value = '';
                                }
                              }}
                            />
                          </label>
                        </div>

                        <div className="flex gap-1.5">
                          <input
                            type="text"
                            value={slide.thumbUrl || ''}
                            onChange={(e) =>
                              setFormHeroSlides((prev) =>
                                prev.map((it, i) =>
                                  i === sIdx ? { ...it, thumbUrl: e.target.value } : it
                                )
                              )
                            }
                            placeholder="Optional card thumb URL (falls back to bg)"
                            className="flex-1 h-8 px-2 rounded border border-slate-200 text-xs"
                          />
                          <label className="inline-flex items-center gap-1 px-2.5 h-8 rounded bg-slate-100 hover:bg-slate-200 text-slate-800 text-[11px] font-bold cursor-pointer shrink-0">
                            <UploadSimple className="h-3.5 w-3.5" />
                            <span>
                              {uploadingSlideKey === `th-${sIdx}` ? '...' : 'Thumb'}
                            </span>
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={async (e) => {
                                const f = e.target.files?.[0];
                                if (!f) return;
                                setUploadingSlideKey(`th-${sIdx}`);
                                try {
                                  const url = await uploadSingleImageToS3(f);
                                  setFormHeroSlides((prev) =>
                                    prev.map((it, i) =>
                                      i === sIdx ? { ...it, thumbUrl: url } : it
                                    )
                                  );
                                } catch (err: any) {
                                  setModalError(err?.message || 'Upload failed.');
                                } finally {
                                  setUploadingSlideKey(null);
                                  e.target.value = '';
                                }
                              }}
                            />
                          </label>
                        </div>
                      </div>

                      {/* Card Title, Eyebrow, Heading */}
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <input
                          type="text"
                          value={slide.cardTitle}
                          onChange={(e) =>
                            setFormHeroSlides((prev) =>
                              prev.map((it, i) =>
                                i === sIdx ? { ...it, cardTitle: e.target.value } : it
                              )
                            )
                          }
                          placeholder="Selector card title (short)"
                          className="h-8 px-2 rounded border border-slate-200 text-xs font-bold"
                        />
                        <input
                          type="text"
                          value={slide.eyebrow || ''}
                          onChange={(e) =>
                            setFormHeroSlides((prev) =>
                              prev.map((it, i) =>
                                i === sIdx ? { ...it, eyebrow: e.target.value } : it
                              )
                            )
                          }
                          placeholder="Eyebrow (e.g. UPDATED MATERIAL)"
                          className="h-8 px-2 rounded border border-slate-200 text-xs"
                        />
                        <input
                          type="text"
                          value={slide.heading}
                          onChange={(e) =>
                            setFormHeroSlides((prev) =>
                              prev.map((it, i) =>
                                i === sIdx ? { ...it, heading: e.target.value } : it
                              )
                            )
                          }
                          placeholder="Hero Heading (H1) *"
                          className="h-8 px-2 rounded border border-slate-200 text-xs font-bold"
                        />
                      </div>

                      <textarea
                        rows={2}
                        value={slide.body || ''}
                        onChange={(e) =>
                          setFormHeroSlides((prev) =>
                            prev.map((it, i) =>
                              i === sIdx ? { ...it, body: e.target.value } : it
                            )
                          )
                        }
                        placeholder="Short slide paragraph..."
                        className="w-full p-2 rounded border border-slate-200 text-xs"
                      />

                      {/* Button + Per-Slide Dates */}
                      <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
                        <input
                          type="text"
                          value={slide.button?.label || ''}
                          onChange={(e) =>
                            setFormHeroSlides((prev) =>
                              prev.map((it, i) =>
                                i === sIdx
                                  ? {
                                      ...it,
                                      button: {
                                        ...(it.button || { label: '', href: '', action: 'link' }),
                                        label: e.target.value,
                                      },
                                    }
                                  : it
                              )
                            )
                          }
                          placeholder="Button label"
                          className="h-8 px-2 rounded border border-slate-200 text-xs"
                        />
                        <select
                          value={slide.button?.action || 'link'}
                          onChange={(e) =>
                            setFormHeroSlides((prev) =>
                              prev.map((it, i) =>
                                i === sIdx
                                  ? {
                                      ...it,
                                      button: {
                                        ...(it.button || { label: '', href: '' }),
                                        action: e.target.value as 'link' | 'calculator',
                                      },
                                    }
                                  : it
                              )
                            )
                          }
                          className="h-8 px-2 rounded border border-slate-200 bg-white text-xs font-bold"
                        >
                          <option value="link">Link URL</option>
                          <option value="calculator">Open Price Calculator</option>
                        </select>
                        <input
                          type="text"
                          value={slide.button?.href || ''}
                          disabled={slide.button?.action === 'calculator'}
                          onChange={(e) =>
                            setFormHeroSlides((prev) =>
                              prev.map((it, i) =>
                                i === sIdx
                                  ? {
                                      ...it,
                                      button: {
                                        ...(it.button || { label: '', action: 'link' }),
                                        href: e.target.value,
                                      },
                                    }
                                  : it
                              )
                            )
                          }
                          placeholder="/contact or /pages/flags"
                          className="h-8 px-2 rounded border border-slate-200 text-xs disabled:opacity-40"
                        />
                        <input
                          type="date"
                          title="Slide start date (optional)"
                          value={slide.startDate || ''}
                          onChange={(e) =>
                            setFormHeroSlides((prev) =>
                              prev.map((it, i) =>
                                i === sIdx ? { ...it, startDate: e.target.value } : it
                              )
                            )
                          }
                          className="h-8 px-2 rounded border border-slate-200 text-[11px]"
                        />
                        <input
                          type="date"
                          title="Slide end date (optional)"
                          value={slide.endDate || ''}
                          onChange={(e) =>
                            setFormHeroSlides((prev) =>
                              prev.map((it, i) =>
                                i === sIdx ? { ...it, endDate: e.target.value } : it
                              )
                            )
                          }
                          className="h-8 px-2 rounded border border-slate-200 text-[11px]"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ======================================================== */}
          {/* CONDITIONAL: PART B5 SECTIONS                            */}
          {/* ======================================================== */}
          {formType === 'hero' && (
            <div className="space-y-3 p-4 rounded-2xl bg-orange-50/40 border border-orange-200">
              <h4 className="text-xs font-black uppercase tracking-wider text-slate-800">
                Hero Banner &amp; 4 Overlapping Cards
              </h4>
              <div className="flex gap-2">
                <input
                  type="url"
                  value={formImageUrl}
                  onChange={(e) => setFormImageUrl(e.target.value)}
                  placeholder="Hero background image URL"
                  className="flex-1 h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="h-9 px-3 rounded-lg bg-slate-900 text-white text-xs font-bold cursor-pointer"
                >
                  Upload Image
                </button>
              </div>
              <textarea
                rows={2}
                value={formBody}
                onChange={(e) => setFormBody(e.target.value)}
                placeholder="Hero body copy"
                className="w-full p-2.5 rounded-lg border border-slate-200 bg-white text-xs"
              />
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-slate-700">Hero Buttons</span>
                  <button
                    type="button"
                    onClick={() =>
                      setFormHeroButtons([
                        ...formHeroButtons,
                        { label: 'Explore', href: '/pages/materials-substrates', action: 'link', style: 'primary' },
                      ])
                    }
                    className="text-[11px] font-bold text-orange-700 cursor-pointer"
                  >
                    + Add Button
                  </button>
                </div>
                {formHeroButtons.map((b, idx) => (
                  <div key={idx} className="grid grid-cols-12 gap-1.5">
                    <input
                      value={b.label}
                      onChange={(e) => {
                        const next = [...formHeroButtons];
                        next[idx] = { ...b, label: e.target.value };
                        setFormHeroButtons(next);
                      }}
                      placeholder="Label"
                      className="col-span-4 h-8 px-2 rounded border border-slate-200 bg-white text-xs"
                    />
                    <input
                      value={b.href}
                      onChange={(e) => {
                        const next = [...formHeroButtons];
                        next[idx] = { ...b, href: e.target.value };
                        setFormHeroButtons(next);
                      }}
                      placeholder="/href"
                      className="col-span-4 h-8 px-2 rounded border border-slate-200 bg-white text-xs"
                    />
                    <select
                      value={b.action || 'link'}
                      onChange={(e) => {
                        const next = [...formHeroButtons];
                        next[idx] = { ...b, action: e.target.value as 'link' | 'calculator' };
                        setFormHeroButtons(next);
                      }}
                      className="col-span-3 h-8 px-1.5 rounded border border-slate-200 bg-white text-xs"
                    >
                      <option value="link">Link</option>
                      <option value="calculator">Open Calculator</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => setFormHeroButtons(formHeroButtons.filter((_, i) => i !== idx))}
                      className="col-span-1 text-rose-500 text-xs font-bold cursor-pointer"
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-slate-700">Overlapping Feature Cards (Up to 4)</span>
                  <button
                    type="button"
                    onClick={() =>
                      setFormOverlapCards([
                        ...formOverlapCards,
                        { imageUrl: '', title: '', subtitle: '', href: '/' },
                      ])
                    }
                    className="text-[11px] font-bold text-orange-700 cursor-pointer"
                  >
                    + Add Card
                  </button>
                </div>
                {formOverlapCards.map((c, idx) => (
                  <div key={idx} className="grid grid-cols-12 gap-1.5">
                    <input
                      value={c.title}
                      onChange={(e) => {
                        const next = [...formOverlapCards];
                        next[idx] = { ...c, title: e.target.value };
                        setFormOverlapCards(next);
                      }}
                      placeholder="Card title"
                      className="col-span-3 h-8 px-2 rounded border border-slate-200 bg-white text-xs"
                    />
                    <input
                      value={c.subtitle || ''}
                      onChange={(e) => {
                        const next = [...formOverlapCards];
                        next[idx] = { ...c, subtitle: e.target.value };
                        setFormOverlapCards(next);
                      }}
                      placeholder="Subtitle"
                      className="col-span-3 h-8 px-2 rounded border border-slate-200 bg-white text-xs"
                    />
                    <input
                      value={c.href}
                      onChange={(e) => {
                        const next = [...formOverlapCards];
                        next[idx] = { ...c, href: e.target.value };
                        setFormOverlapCards(next);
                      }}
                      placeholder="/href"
                      className="col-span-2 h-8 px-2 rounded border border-slate-200 bg-white text-xs"
                    />
                    <input
                      value={c.imageUrl}
                      onChange={(e) => {
                        const next = [...formOverlapCards];
                        next[idx] = { ...c, imageUrl: e.target.value };
                        setFormOverlapCards(next);
                      }}
                      placeholder="Image URL"
                      className="col-span-3 h-8 px-2 rounded border border-slate-200 bg-white text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => setFormOverlapCards(formOverlapCards.filter((_, i) => i !== idx))}
                      className="col-span-1 text-rose-500 text-xs font-bold cursor-pointer"
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {formType === 'feature_cards' && (
            <div className="space-y-2 p-4 rounded-2xl bg-slate-50 border border-slate-200">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-black uppercase tracking-wider text-slate-800">Feature Cards</h4>
                <button
                  type="button"
                  onClick={() =>
                    setFormFeatureCards([
                      ...formFeatureCards,
                      { imageUrl: '', title: '', subtitle: '', href: '/', badge: '' },
                    ])
                  }
                  className="text-xs font-bold text-orange-700 cursor-pointer"
                >
                  + Add Feature Card
                </button>
              </div>
              {formFeatureCards.map((c, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-1.5">
                  <input
                    value={c.title}
                    onChange={(e) => {
                      const next = [...formFeatureCards];
                      next[idx] = { ...c, title: e.target.value };
                      setFormFeatureCards(next);
                    }}
                    placeholder="Title"
                    className="col-span-3 h-8 px-2 rounded border border-slate-200 bg-white text-xs"
                  />
                  <input
                    value={c.subtitle || ''}
                    onChange={(e) => {
                      const next = [...formFeatureCards];
                      next[idx] = { ...c, subtitle: e.target.value };
                      setFormFeatureCards(next);
                    }}
                    placeholder="Subtitle"
                    className="col-span-3 h-8 px-2 rounded border border-slate-200 bg-white text-xs"
                  />
                  <input
                    value={c.href}
                    onChange={(e) => {
                      const next = [...formFeatureCards];
                      next[idx] = { ...c, href: e.target.value };
                      setFormFeatureCards(next);
                    }}
                    placeholder="/href"
                    className="col-span-2 h-8 px-2 rounded border border-slate-200 bg-white text-xs"
                  />
                  <input
                    value={c.imageUrl || ''}
                    onChange={(e) => {
                      const next = [...formFeatureCards];
                      next[idx] = { ...c, imageUrl: e.target.value };
                      setFormFeatureCards(next);
                    }}
                    placeholder="Image URL"
                    className="col-span-3 h-8 px-2 rounded border border-slate-200 bg-white text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => setFormFeatureCards(formFeatureCards.filter((_, i) => i !== idx))}
                    className="col-span-1 text-rose-500 text-xs font-bold cursor-pointer"
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          )}

          {formType === 'department_buttons' && (
            <div className="space-y-2 p-4 rounded-2xl bg-slate-50 border border-slate-200">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-black uppercase tracking-wider text-slate-800">Department Buttons (6-Col Row)</h4>
                <button
                  type="button"
                  onClick={() =>
                    setFormDepartmentButtons([
                      ...formDepartmentButtons,
                      { label: '', href: '/pages/', imageUrl: '' },
                    ])
                  }
                  className="text-xs font-bold text-orange-700 cursor-pointer"
                >
                  + Add Department
                </button>
              </div>
              {formDepartmentButtons.map((d, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-1.5">
                  <select
                    value={d.navItemId || ''}
                    onChange={(e) => {
                      const chosenNavId = e.target.value;
                      const matchedNav = navItems.find((n) => n.id === chosenNavId);
                      const next = [...formDepartmentButtons];
                      next[idx] = {
                        ...d,
                        navItemId: chosenNavId || undefined,
                        label: matchedNav ? matchedNav.label : d.label,
                        href: matchedNav?.href ? matchedNav.href : d.href,
                      };
                      setFormDepartmentButtons(next);
                    }}
                    className="col-span-3 h-8 px-1.5 rounded border border-slate-200 bg-white text-xs font-semibold"
                  >
                    <option value="">Custom link</option>
                    {navItems.map((n) => (
                      <option key={n.id} value={n.id}>
                        Nav: {n.label}
                      </option>
                    ))}
                  </select>
                  <input
                    value={d.label}
                    onChange={(e) => {
                      const next = [...formDepartmentButtons];
                      next[idx] = { ...d, label: e.target.value };
                      setFormDepartmentButtons(next);
                    }}
                    placeholder="Department label"
                    className="col-span-4 h-8 px-2 rounded border border-slate-200 bg-white text-xs"
                  />
                  <input
                    value={d.href}
                    onChange={(e) => {
                      const next = [...formDepartmentButtons];
                      next[idx] = { ...d, href: e.target.value };
                      setFormDepartmentButtons(next);
                    }}
                    placeholder="/pages/roller-banners"
                    className="col-span-4 h-8 px-2 rounded border border-slate-200 bg-white text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => setFormDepartmentButtons(formDepartmentButtons.filter((_, i) => i !== idx))}
                    className="col-span-1 text-rose-500 text-xs font-bold cursor-pointer"
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          )}

          {formType === 'usp_row' && (
            <div className="space-y-2 p-4 rounded-2xl bg-slate-50 border border-slate-200">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-black uppercase tracking-wider text-slate-800">USP Icon Row (4 Columns)</h4>
                <button
                  type="button"
                  onClick={() =>
                    setFormUspItems([...formUspItems, { icon: 'truck', title: '', body: '' }])
                  }
                  className="text-xs font-bold text-orange-700 cursor-pointer"
                >
                  + Add USP
                </button>
              </div>
              <label className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formShowDivider}
                  onChange={(e) => setFormShowDivider(e.target.checked)}
                />
                <span>Show top &amp; bottom dividers</span>
              </label>
              {formUspItems.map((u, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-1.5">
                  <select
                    value={u.icon}
                    onChange={(e) => {
                      const next = [...formUspItems];
                      next[idx] = { ...u, icon: e.target.value };
                      setFormUspItems(next);
                    }}
                    className="col-span-2 h-8 px-1.5 rounded border border-slate-200 bg-white text-xs"
                  >
                    <option value="truck">Truck (Delivery)</option>
                    <option value="factory">Factory (In-house)</option>
                    <option value="pound">Pound (Trade pricing)</option>
                    <option value="clock">Clock / Calendar (Turnaround)</option>
                    <option value="shield">Shield</option>
                    <option value="check">Check</option>
                    <option value="star">Star</option>
                    <option value="award">Award</option>
                    <option value="zap">Zap</option>
                    <option value="printer">Printer</option>
                    <option value="package">Package</option>
                  </select>
                  <input
                    value={u.title}
                    onChange={(e) => {
                      const next = [...formUspItems];
                      next[idx] = { ...u, title: e.target.value };
                      setFormUspItems(next);
                    }}
                    placeholder="USP title"
                    className="col-span-4 h-8 px-2 rounded border border-slate-200 bg-white text-xs"
                  />
                  <input
                    value={u.body || u.subtitle || ''}
                    onChange={(e) => {
                      const next = [...formUspItems];
                      next[idx] = { ...u, body: e.target.value, subtitle: e.target.value };
                      setFormUspItems(next);
                    }}
                    placeholder="Short copy"
                    className="col-span-5 h-8 px-2 rounded border border-slate-200 bg-white text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => setFormUspItems(formUspItems.filter((_, i) => i !== idx))}
                    className="col-span-1 text-rose-500 text-xs font-bold cursor-pointer"
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          )}

          {formType === 'cta_band' && (
            <div className="space-y-2 p-4 rounded-2xl bg-orange-50/40 border border-orange-200">
              <h4 className="text-xs font-black uppercase tracking-wider text-slate-800">Torn-Paper Orange CTA Band</h4>
              <textarea
                rows={2}
                value={formBody}
                onChange={(e) => setFormBody(e.target.value)}
                placeholder="CTA band copy"
                className="w-full p-2.5 rounded-lg border border-slate-200 bg-white text-xs"
              />
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-slate-700">Buttons</span>
                <button
                  type="button"
                  onClick={() =>
                    setFormCtaButtons([
                      ...formCtaButtons,
                      { label: 'Get Instant Quote', href: '/contact', action: 'link' },
                    ])
                  }
                  className="text-xs font-bold text-orange-700 cursor-pointer"
                >
                  + Add Button
                </button>
              </div>
              {formCtaButtons.map((b, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-1.5">
                  <input
                    value={b.label}
                    onChange={(e) => {
                      const next = [...formCtaButtons];
                      next[idx] = { ...b, label: e.target.value };
                      setFormCtaButtons(next);
                    }}
                    placeholder="Button label"
                    className="col-span-4 h-8 px-2 rounded border border-slate-200 bg-white text-xs"
                  />
                  <input
                    value={b.href}
                    onChange={(e) => {
                      const next = [...formCtaButtons];
                      next[idx] = { ...b, href: e.target.value };
                      setFormCtaButtons(next);
                    }}
                    placeholder="/contact"
                    className="col-span-4 h-8 px-2 rounded border border-slate-200 bg-white text-xs"
                  />
                  <select
                    value={b.action || 'link'}
                    onChange={(e) => {
                      const next = [...formCtaButtons];
                      next[idx] = { ...b, action: e.target.value as 'link' | 'calculator' };
                      setFormCtaButtons(next);
                    }}
                    className="col-span-3 h-8 px-1.5 rounded border border-slate-200 bg-white text-xs"
                  >
                    <option value="link">Link</option>
                    <option value="calculator">Open Calculator</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => setFormCtaButtons(formCtaButtons.filter((_, i) => i !== idx))}
                    className="col-span-1 text-rose-500 text-xs font-bold cursor-pointer"
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* ======================================================== */}
          {/* CONDITIONAL: SPLIT BANNER CONFIGURATION                  */}
          {/* ======================================================== */}
          {formType === 'split_banner' && (
            <div className="space-y-4 p-4 rounded-2xl bg-slate-50 border border-slate-200">
              <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                <Palette weight="bold" className="h-4 w-4 text-[#012169]" />
                <span>Split Banner Appearance & Styling</span>
              </h4>

              {/* Background Color Selector */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Background Color
                </label>
                <div className="flex flex-wrap items-center gap-2 mb-2">
                  {PRESET_BG_COLORS.map((color) => (
                    <button
                      key={color.hex}
                      type="button"
                      onClick={() => setFormBackgroundColor(color.hex)}
                      className={`h-7 px-2.5 rounded-lg text-[11px] font-bold flex items-center gap-1.5 border transition-all cursor-pointer ${formBackgroundColor.toLowerCase() === color.hex.toLowerCase()
                        ? 'border-black ring-2 ring-[#012169]'
                        : 'border-slate-200 hover:scale-105'
                        }`}
                      style={{
                        backgroundColor: color.hex,
                        color: ['#f8fafc', '#f1f5f9'].includes(color.hex.toLowerCase()) ? '#000' : '#fff',
                      }}
                    >
                      <span>{color.name}</span>
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-3">
                  <input
                    type="color"
                    value={formBackgroundColor}
                    onChange={(e) => setFormBackgroundColor(e.target.value)}
                    className="h-10 w-12 rounded-xl border border-slate-200 cursor-pointer bg-white"
                  />
                  <input
                    type="text"
                    value={formBackgroundColor}
                    onChange={(e) => setFormBackgroundColor(e.target.value)}
                    placeholder="#012169"
                    className="h-10 px-3 w-36 rounded-xl border border-slate-200 bg-white text-xs font-mono font-bold text-slate-900 uppercase"
                  />
                  <span className="text-[11px] text-slate-500">Pick any custom HEX color code</span>
                </div>
              </div>

              {/* Layout Direction (Left vs Right) */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Layout Direction
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setFormLayoutDirection('image_left')}
                    className={`p-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition-all ${formLayoutDirection === 'image_left'
                      ? 'border-[#012169] bg-white ring-2 ring-[#012169]/10 text-[#012169]'
                      : 'border-slate-200 bg-white/50 text-slate-600 hover:bg-white'
                      }`}
                  >
                    <span>🖼️ Picture on Left • Text on Right</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setFormLayoutDirection('image_right')}
                    className={`p-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition-all ${formLayoutDirection === 'image_right'
                      ? 'border-[#012169] bg-white ring-2 ring-[#012169]/10 text-[#012169]'
                      : 'border-slate-200 bg-white/50 text-slate-600 hover:bg-white'
                      }`}
                  >
                    <span>Text on Left • 🖼️ Picture on Right</span>
                  </button>
                </div>
              </div>

              {/* Transparent Picture Upload */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Transparent Picture (PNG or WebP)
                </label>
                <div className="flex gap-2">
                  <input
                    type="url"
                    value={formImageUrl}
                    onChange={(e) => setFormImageUrl(e.target.value)}
                    placeholder="https://... image URL or upload below"
                    className="flex-1 h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs text-slate-900 focus:outline-hidden focus:border-[#012169]"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploadingTarget === 'desktop'}
                    className="h-10 px-3.5 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 transition-colors flex items-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-50"
                  >
                    <UploadSimple weight="bold" className="h-4 w-4" />
                    <span>{uploadingTarget === 'desktop' ? 'Converting to WebP...' : 'Upload Picture'}</span>
                  </button>
                </div>
                <span className="text-[10px] text-slate-500 mt-1 block">
                  Transparent PNG or WebP recommended. Uploaded files are automatically optimized and converted to .webp before upload.
                </span>

                {formImageUrl && (
                  <div className="mt-2.5 p-3 rounded-xl bg-slate-200/50 border border-slate-300 flex items-center gap-3">
                    <div className="h-14 w-14 rounded-lg bg-white/80 border border-slate-200 overflow-hidden flex items-center justify-center p-1 shrink-0">
                      <img
                        src={formImageUrl}
                        alt="Preview"
                        className="h-full w-full object-contain"
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <span className="text-xs font-bold text-slate-800 block truncate">Image loaded successfully</span>
                      <span className="text-[10px] text-slate-500 block truncate">{formImageUrl}</span>
                    </div>
                  </div>
                )}
              </div>

              {/* Optional Badge Tag */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Highlight Badge Tag (Optional)
                </label>
                <input
                  type="text"
                  value={formBadgeText}
                  onChange={(e) => setFormBadgeText(e.target.value)}
                  placeholder="e.g. Same-Day Dispatch Available"
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs text-slate-900 focus:outline-hidden focus:border-[#012169]"
                />
              </div>

              {/* CTA Button Text & Link */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Button Label
                  </label>
                  <input
                    type="text"
                    value={formButtonText}
                    onChange={(e) => setFormButtonText(e.target.value)}
                    placeholder="e.g. Shop Collection"
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs text-slate-900 focus:outline-hidden focus:border-[#012169]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Button Target Link
                  </label>
                  <input
                    type="text"
                    value={formButtonUrl}
                    onChange={(e) => setFormButtonUrl(e.target.value)}
                    placeholder="e.g. /category/Materials or /product/slug"
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs text-slate-900 focus:outline-hidden focus:border-[#012169]"
                  />
                </div>
              </div>
            </div>
          )}

          {/* ======================================================== */}
          {/* CONDITIONAL: SINGLE IMAGE CONFIGURATION                  */}
          {/* ======================================================== */}
          {formType === 'single_image' && (
            <div className="space-y-4 p-4 rounded-2xl bg-amber-50/40 border border-amber-200/80">
              <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                <ImageSquare weight="bold" className="h-4 w-4 text-amber-700" />
                <span>Single Image Settings</span>
              </h4>

              {/* Desktop / Primary Image Upload */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5 flex items-center gap-1.5">
                  <Monitor weight="bold" className="h-3.5 w-3.5 text-[#012169]" />
                  <span>Primary / Desktop Image <span className="text-rose-500">*</span></span>
                </label>
                <div className="flex gap-2">
                  <input
                    type="url"
                    value={formImageUrl}
                    onChange={(e) => setFormImageUrl(e.target.value)}
                    placeholder="https://... image URL or upload below"
                    className="flex-1 h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs text-slate-900 focus:outline-hidden focus:border-[#012169]"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploadingTarget === 'desktop'}
                    className="h-10 px-3.5 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 transition-colors flex items-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-50"
                  >
                    <UploadSimple weight="bold" className="h-4 w-4" />
                    <span>{uploadingTarget === 'desktop' ? 'Uploading...' : 'Upload Image'}</span>
                  </button>
                </div>
                {formImageUrl && (
                  <div className="mt-2.5 p-2.5 rounded-xl bg-white border border-slate-200 flex items-center gap-3">
                    <div className="h-14 w-24 rounded-lg bg-slate-100 border border-slate-200 overflow-hidden shrink-0">
                      <img
                        src={formImageUrl}
                        alt="Single image preview"
                        className="h-full w-full object-cover"
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <span className="text-xs font-bold text-slate-800 block">Primary image ready</span>
                      <span className="text-[10px] text-slate-500 block truncate">{formImageUrl}</span>
                    </div>
                  </div>
                )}
              </div>

              {/* Optional Mobile Image Upload */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5 flex items-center gap-1.5">
                  <DeviceMobile weight="bold" className="h-3.5 w-3.5 text-purple-600" />
                  <span>Mobile Image (Optional — falls back to desktop image)</span>
                </label>
                <div className="flex gap-2">
                  <input
                    type="url"
                    value={formMobileImageUrl}
                    onChange={(e) => setFormMobileImageUrl(e.target.value)}
                    placeholder="Optional mobile version URL"
                    className="flex-1 h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs text-slate-900 focus:outline-hidden focus:border-[#012169]"
                  />
                  <button
                    type="button"
                    onClick={() => mobileFileInputRef.current?.click()}
                    disabled={uploadingTarget === 'mobile'}
                    className="h-10 px-3.5 rounded-xl bg-purple-700 text-white text-xs font-bold hover:bg-purple-800 transition-colors flex items-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-50"
                  >
                    <UploadSimple weight="bold" className="h-4 w-4" />
                    <span>{uploadingTarget === 'mobile' ? 'Uploading...' : 'Upload Mobile'}</span>
                  </button>
                  {formMobileImageUrl && (
                    <button
                      type="button"
                      onClick={() => setFormMobileImageUrl('')}
                      className="h-10 px-2.5 rounded-xl border border-slate-200 bg-white text-slate-400 hover:text-rose-600 text-xs font-bold cursor-pointer"
                      title="Clear mobile image"
                    >
                      ✕
                    </button>
                  )}
                </div>
              </div>

              {/* Display Width & Click Target Link */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Width Style
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setFormImageWidth('contained')}
                      className={`h-10 px-2.5 rounded-xl border text-xs font-bold cursor-pointer transition-all ${formImageWidth === 'contained'
                        ? 'border-[#012169] bg-white text-[#012169] ring-2 ring-[#012169]/10'
                        : 'border-slate-200 bg-white/70 text-slate-600 hover:bg-white'
                        }`}
                    >
                      Framed (Rounded)
                    </button>
                    <button
                      type="button"
                      onClick={() => setFormImageWidth('full_width')}
                      className={`h-10 px-2.5 rounded-xl border text-xs font-bold cursor-pointer transition-all ${formImageWidth === 'full_width'
                        ? 'border-[#012169] bg-white text-[#012169] ring-2 ring-[#012169]/10'
                        : 'border-slate-200 bg-white/70 text-slate-600 hover:bg-white'
                        }`}
                    >
                      Full Width
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Click Link URL (Optional)
                  </label>
                  <input
                    type="text"
                    value={formButtonUrl}
                    onChange={(e) => setFormButtonUrl(e.target.value)}
                    placeholder="e.g. /category/Flyers or https://..."
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs text-slate-900 focus:outline-hidden focus:border-[#012169]"
                  />
                </div>
              </div>

              {/* Optional Header Toggle */}
              <label className="flex items-center gap-2 text-xs font-bold text-slate-800 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={formShowSectionHeader}
                  onChange={(e) => setFormShowSectionHeader(e.target.checked)}
                  className="h-4 w-4 rounded-md border-slate-300 text-[#012169]"
                />
                <span>Display Section Title &amp; Subtitle Header above image</span>
              </label>
            </div>
          )}

          {formType === 'logo_strip' && (
            <div className="space-y-3 p-4 rounded-2xl bg-slate-50 border border-slate-200">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-800">Client Logos &amp; Marquee Settings (B4)</span>
                <button
                  type="button"
                  onClick={() =>
                    setFormLogoStripItems((prev) => [...prev, { imageUrl: '', alt: '', url: '' }])
                  }
                  className="px-2.5 py-1 rounded bg-white border border-slate-200 text-xs font-bold cursor-pointer"
                >
                  + Add Logo
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 p-2.5 rounded-xl bg-white border border-slate-200">
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 mb-1">Animation Mode</label>
                  <select
                    value={formLogoAnimate}
                    onChange={(e) => setFormLogoAnimate(e.target.value as 'static' | 'marquee')}
                    className="w-full h-8 px-2 rounded border border-slate-200 text-xs font-bold"
                  >
                    <option value="marquee">Continuous Marquee (pause on hover)</option>
                    <option value="static">Static Row</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 mb-1">Marquee Speed (seconds)</label>
                  <input
                    type="number"
                    min={10}
                    max={120}
                    value={formLogoSpeedSeconds}
                    onChange={(e) => setFormLogoSpeedSeconds(Math.max(10, Number(e.target.value) || 40))}
                    className="w-full h-8 px-2 rounded border border-slate-200 text-xs font-bold"
                  />
                </div>
                <div className="flex items-end pb-1">
                  <label className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formLogoMonochrome}
                      onChange={(e) => setFormLogoMonochrome(e.target.checked)}
                    />
                    <span>White monochrome logos</span>
                  </label>
                </div>
              </div>
              {formLogoStripItems.map((l, lIdx) => (
                <div key={lIdx} className="grid grid-cols-1 sm:grid-cols-3 gap-2 items-center">
                  <div className="flex gap-1">
                    <input
                      type="text"
                      value={l.imageUrl}
                      onChange={(e) =>
                        setFormLogoStripItems((prev) =>
                          prev.map((x, i) => (i === lIdx ? { ...x, imageUrl: e.target.value } : x))
                        )
                      }
                      placeholder="Logo image URL"
                      className="flex-1 h-8 px-2 rounded border border-slate-200 bg-white text-xs"
                    />
                    <label className="inline-flex items-center px-2 h-8 rounded bg-slate-900 text-white text-[10px] font-bold cursor-pointer shrink-0">
                      Up
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={async (e) => {
                          const f = e.target.files?.[0];
                          if (!f) return;
                          try {
                            const url = await uploadSingleImageToS3(f);
                            setFormLogoStripItems((prev) =>
                              prev.map((x, i) => (i === lIdx ? { ...x, imageUrl: url } : x))
                            );
                          } catch {}
                          e.target.value = '';
                        }}
                      />
                    </label>
                  </div>
                  <input
                    type="text"
                    value={l.alt}
                    onChange={(e) =>
                      setFormLogoStripItems((prev) =>
                        prev.map((x, i) => (i === lIdx ? { ...x, alt: e.target.value } : x))
                      )
                    }
                    placeholder="Client name / alt"
                    className="h-8 px-2 rounded border border-slate-200 bg-white text-xs"
                  />
                  <div className="flex gap-1">
                    <input
                      type="text"
                      value={l.url || ''}
                      onChange={(e) =>
                        setFormLogoStripItems((prev) =>
                          prev.map((x, i) => (i === lIdx ? { ...x, url: e.target.value } : x))
                        )
                      }
                      placeholder="Optional link"
                      className="flex-1 h-8 px-2 rounded border border-slate-200 bg-white text-xs"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setFormLogoStripItems((prev) => prev.filter((_, i) => i !== lIdx))
                      }
                      className="text-rose-600 text-xs px-2 cursor-pointer"
                    >
                      ×
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {formType === 'testimonial_and_links' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 rounded-2xl bg-slate-50 border border-slate-200">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Testimonial Button Label
                </label>
                <input
                  type="text"
                  value={formTestimonialBtnText}
                  onChange={(e) => setFormTestimonialBtnText(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Testimonial Button URL
                </label>
                <input
                  type="text"
                  value={formTestimonialBtnUrl}
                  onChange={(e) => setFormTestimonialBtnUrl(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs"
                />
              </div>
            </div>
          )}

          {/* ======================================================== */}
          {/* CONDITIONAL: PRODUCTS SOURCE (FOR TILE GRID & SCROLLER)  */}
          {/* ======================================================== */}
          {(formType === 'tile_grid_4' ||
            formType === 'product_grid' ||
            formType === 'feature_cards' ||
            formType === 'horizontal_scroll' ||
            formType === 'grid_8_tiles') && (
            <div className="space-y-3 pt-2 border-t border-slate-100">
              {(formType === 'tile_grid_4' || formType === 'product_grid' || formType === 'feature_cards') && (
                <div className="flex flex-wrap items-center gap-4">
                  {(formType === 'product_grid' || formType === 'feature_cards') && (
                    <div className="flex items-center gap-2">
                      <label className="text-xs font-bold text-slate-700">Number of Rows:</label>
                      <input
                        type="number"
                        min={2}
                        max={6}
                        value={formColumns}
                        onChange={(e) => setFormColumns(Math.max(2, Math.min(6, Number(e.target.value) || 4)))}
                        className="w-16 h-8 px-2 rounded border border-slate-200 text-xs"
                      />
                    </div>
                  )}
                  {formType !== 'feature_cards' && (
                    <div className="flex items-center gap-2">
                      <label className="text-xs font-bold text-slate-700">Number of Rows:</label>
                      <input
                        type="number"
                        min={1}
                        max={8}
                        value={formRows}
                        onChange={(e) => setFormRows(Math.max(1, Number(e.target.value) || 2))}
                        className="w-16 h-8 px-2 rounded border border-slate-200 text-xs"
                      />
                    </div>
                  )}
                </div>
              )}
              <label className="block text-xs font-bold text-slate-700">
                Products Source {formType === 'feature_cards' ? '(used when no manual feature cards are added above)' : <span className="text-rose-500">*</span>}
              </label>
              <div className="flex flex-wrap gap-4">
                <label className="flex items-center gap-2 text-xs font-semibold text-slate-800 cursor-pointer">
                  <input
                    type="radio"
                    name="sourceType"
                    value="category"
                    checked={formSourceType === 'category'}
                    onChange={() => setFormSourceType('category')}
                    className="text-blue-600"
                  />
                  <span>By Category</span>
                </label>

                    <label className="flex items-center gap-2 text-xs font-semibold text-slate-800 cursor-pointer">
                      <input
                        type="radio"
                        name="sourceType"
                        value="products"
                        checked={formSourceType === 'products'}
                        onChange={() => setFormSourceType('products')}
                        className="text-blue-600"
                      />
                      <span>Pick Specific Products</span>
                    </label>

                    <label className="flex items-center gap-2 text-xs font-semibold text-slate-800 cursor-pointer">
                      <input
                        type="radio"
                        name="sourceType"
                        value="new_items"
                        checked={formSourceType === 'new_items'}
                        onChange={() => setFormSourceType('new_items')}
                        className="text-blue-600"
                      />
                      <span>All &ldquo;NEW&rdquo; Items</span>
                    </label>
                  </div>

                  {formSourceType === 'category' ? (
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between">
                        <label className="block text-[11px] font-bold text-slate-700">
                          Select Categories ({formCategoryNames.length} selected)
                        </label>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={handleSelectAllCategories}
                            className="text-[11px] font-bold text-[#012169] hover:underline cursor-pointer"
                          >
                            Select All ({categories.length})
                          </button>
                          <span className="text-slate-300">•</span>
                          <button
                            type="button"
                            onClick={handleClearCategories}
                            className="text-[11px] font-bold text-slate-500 hover:text-slate-800 cursor-pointer"
                          >
                            Clear
                          </button>
                        </div>
                      </div>

                      {/* Selected Categories Badge Chips */}
                      {formCategoryNames.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 p-2 bg-slate-100/70 rounded-xl border border-slate-200">
                          {formCategoryNames.map((catName) => (
                            <span
                              key={catName}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-xs font-bold text-slate-800 shadow-2xs"
                            >
                              <span>{catName}</span>
                              <button
                                type="button"
                                onClick={() => handleToggleCategory(catName)}
                                className="p-0.5 hover:bg-slate-100 rounded text-slate-400 hover:text-rose-600 cursor-pointer"
                              >
                                <X weight="bold" className="h-3 w-3" />
                              </button>
                            </span>
                          ))}
                        </div>
                      )}

                      {/* Category Search Filter */}
                      {categories.length > 5 && (
                        <div className="relative">
                          <MagnifyingGlass weight="bold" className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                          <input
                            type="text"
                            value={categorySearch}
                            onChange={(e) => setCategorySearch(e.target.value)}
                            placeholder="Search categories..."
                            className="w-full h-8 pl-8 pr-3 text-xs bg-white border border-slate-200 rounded-lg focus:outline-hidden focus:border-[#012169]"
                          />
                        </div>
                      )}

                      {/* Category Selection Checklist - Existing Categories Only */}
                      <div className="max-h-56 overflow-y-auto p-2 rounded-xl border border-slate-200 bg-slate-50 space-y-1.5">
                        {categories
                          .filter((c) => c && c.name && (!categorySearch.trim() || c.name.toLowerCase().includes(categorySearch.toLowerCase().trim())))
                          .map((c) => {
                            const isChecked = formCategoryNames.includes(c.name);
                            const prodCount = products.filter(
                              (p) => p.category && p.category.toLowerCase().trim() === c.name.toLowerCase().trim()
                            ).length;

                            return (
                              <label
                                key={c.name}
                                className={`flex items-center justify-between p-2 rounded-xl text-xs cursor-pointer transition-colors ${isChecked
                                  ? 'bg-blue-50 text-blue-900 font-bold border border-blue-200 shadow-2xs'
                                  : 'bg-white hover:bg-slate-100 text-slate-700 border border-slate-200/60'
                                  }`}
                              >
                                <div className="flex items-center gap-2.5 truncate">
                                  <input
                                    type="checkbox"
                                    checked={isChecked}
                                    onChange={() => handleToggleCategory(c.name)}
                                    className="rounded border-slate-300 text-blue-600 h-4 w-4 shrink-0"
                                  />
                                  {/* Category Cover Image Preview */}
                                  <div className="h-8 w-8 rounded-lg bg-slate-100 overflow-hidden shrink-0 border border-slate-200 flex items-center justify-center">
                                    {c.imageUrl ? (
                                      <img
                                        src={c.imageUrl}
                                        alt={c.name}
                                        className="h-full w-full object-cover"
                                      />
                                    ) : (
                                      <SquaresFour weight="bold" className="h-4 w-4 text-slate-400" />
                                    )}
                                  </div>
                                  <span className="truncate">{c.name}</span>
                                </div>
                                <span className="text-[10px] text-slate-400 shrink-0 ml-2 font-medium">
                                  {prodCount} products
                                </span>
                              </label>
                            );
                          })}
                      </div>
                      <span className="text-[11px] text-slate-500 block">
                        Selected categories with their cover images will be showcased in this section on the landing page.
                      </span>
                    </div>
                  ) : formSourceType === 'products' ? (
                    <div className="space-y-2.5">
                    {/* Ordered Selected Products List — drag or Up/Down to set exact storefront display order (B3) */}
                    {formProductIds.length > 0 && (
                      <div className="p-2.5 rounded-xl bg-blue-50/60 border border-blue-200 space-y-1.5">
                        <div className="text-[11px] font-black text-blue-900">
                          Selected Product Order ({formProductIds.length}) — drag or click arrows to reorder
                        </div>
                        <div className="space-y-1 max-h-40 overflow-y-auto">
                          {formProductIds.map((pid, pIdx) => {
                            const matchedProd = products.find(
                              (p) => p.id === pid || p.slug === pid
                            );
                            return (
                              <div
                                key={`${pid}-${pIdx}`}
                                draggable
                                onDragStart={() => setDraggedProdIdx(pIdx)}
                                onDragOver={(e) => e.preventDefault()}
                                onDrop={() => {
                                  if (draggedProdIdx === null || draggedProdIdx === pIdx) return;
                                  setFormProductIds((prev) =>
                                    moveArrayItem(prev, draggedProdIdx, pIdx)
                                  );
                                  setDraggedProdIdx(null);
                                }}
                                className="flex items-center justify-between gap-2 px-2 py-1 rounded-lg bg-white border border-blue-200 text-xs"
                              >
                                <div className="flex items-center gap-1.5 min-w-0">
                                  <DotsSixVertical weight="bold" className="h-3.5 w-3.5 text-slate-400 cursor-grab shrink-0" />
                                  <span className="text-[10px] font-mono text-slate-400 w-4">
                                    {pIdx + 1}.
                                  </span>
                                  <span className="font-bold text-slate-800 truncate">
                                    {matchedProd?.title || pid}
                                  </span>
                                </div>
                                <div className="flex items-center gap-0.5 shrink-0">
                                  <button
                                    type="button"
                                    disabled={pIdx === 0}
                                    onClick={() =>
                                      setFormProductIds((prev) =>
                                        moveArrayItem(prev, pIdx, pIdx - 1)
                                      )
                                    }
                                    className="p-0.5 rounded hover:bg-slate-100 disabled:opacity-30 cursor-pointer"
                                    title="Move up"
                                  >
                                    <CaretUp weight="bold" className="h-3 w-3" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={pIdx === formProductIds.length - 1}
                                    onClick={() =>
                                      setFormProductIds((prev) =>
                                        moveArrayItem(prev, pIdx, pIdx + 1)
                                      )
                                    }
                                    className="p-0.5 rounded hover:bg-slate-100 disabled:opacity-30 cursor-pointer"
                                    title="Move down"
                                  >
                                    <CaretDown weight="bold" className="h-3 w-3" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleToggleProduct(pid)}
                                    className="p-0.5 rounded text-rose-500 hover:bg-rose-50 cursor-pointer"
                                    title="Remove"
                                  >
                                    <X weight="bold" className="h-3 w-3" />
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    <div className="flex items-center justify-between">
                      <label className="block text-[11px] font-bold text-slate-700">
                        Select Products ({formProductIds.length} selected{formType === 'grid_8_tiles' ? ' — recommended 8 for 2x4' : ''})
                      </label>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            const filtered = products
                              .filter((p) => {
                                const matchesSearch = !productSearch.trim() ||
                                  p.title.toLowerCase().includes(productSearch.toLowerCase().trim()) ||
                                  (p.slug && p.slug.toLowerCase().includes(productSearch.toLowerCase().trim()));
                                const matchesCat = productCategoryFilter === 'All' ||
                                  (p.category && p.category.toLowerCase().trim() === productCategoryFilter.toLowerCase().trim());
                                return matchesSearch && matchesCat;
                              })
                              .map((p) => p.id || p.slug);
                            handleSelectAllFilteredProducts(filtered);
                          }}
                          className="text-[11px] font-bold text-[#012169] hover:underline cursor-pointer"
                        >
                          Select All Filtered
                        </button>
                        <span className="text-slate-300">•</span>
                        <button
                          type="button"
                          onClick={handleClearProductSelection}
                          className="text-[11px] font-bold text-slate-500 hover:text-slate-800 cursor-pointer"
                        >
                          Clear
                        </button>
                      </div>
                    </div>

                    {/* Search and Category Filter Bar */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <div className="relative">
                          <MagnifyingGlass weight="bold" className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                          <input
                            type="text"
                            value={productSearch}
                            onChange={(e) => setProductSearch(e.target.value)}
                            placeholder="Search products by title..."
                            className="w-full h-8 pl-8 pr-3 text-xs bg-white border border-slate-200 rounded-lg focus:outline-hidden focus:border-[#012169]"
                          />
                        </div>

                        <select
                          value={productCategoryFilter}
                          onChange={(e) => setProductCategoryFilter(e.target.value)}
                          className="w-full h-8 px-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-hidden focus:border-[#012169]"
                        >
                          <option value="All">All Categories ({products.length} products)</option>
                          {categories.map((c) => (
                            <option key={c.name} value={c.name}>
                              {c.name}
                            </option>
                          ))}
                        </select>
                      </div>

                      {/* Product Checklist */}
                      <div className="max-h-56 overflow-y-auto p-2 rounded-xl border border-slate-200 bg-slate-50 space-y-1">
                        {products
                          .filter((p) => {
                            const matchesSearch = !productSearch.trim() ||
                              p.title.toLowerCase().includes(productSearch.toLowerCase().trim()) ||
                              (p.slug && p.slug.toLowerCase().includes(productSearch.toLowerCase().trim()));
                            const matchesCat = productCategoryFilter === 'All' ||
                              (p.category && p.category.toLowerCase().trim() === productCategoryFilter.toLowerCase().trim());
                            return matchesSearch && matchesCat;
                          })
                          .map((p) => {
                            const prodKey = p.id || p.slug;
                            const isChecked = formProductIds.includes(prodKey);

                            return (
                              <label
                                key={prodKey}
                                className={`flex items-center justify-between p-2 rounded-lg text-xs cursor-pointer transition-colors ${isChecked
                                  ? 'bg-blue-50 text-blue-900 font-bold border border-blue-200'
                                  : 'bg-white hover:bg-slate-100 text-slate-700'
                                  }`}
                              >
                                <div className="flex items-center gap-2.5 truncate">
                                  <input
                                    type="checkbox"
                                    checked={isChecked}
                                    onChange={() => handleToggleProduct(prodKey)}
                                    className="rounded border-slate-300 text-blue-600 h-4 w-4"
                                  />
                                  {p.images && p.images[0] && (
                                    <img
                                      src={p.images[0]}
                                      alt=""
                                      className="h-6 w-6 rounded object-cover border border-slate-200 shrink-0"
                                    />
                                  )}
                                  <span className="truncate">{p.title}</span>
                                </div>
                                <span className="text-[10px] text-slate-400 shrink-0 ml-2 font-mono">
                                  £{p.price} • {p.category}
                                </span>
                              </label>
                            );
                          })}
                      </div>
                    </div>
                  ) : null}
                </div>
            )}

                {/* Position Order & Active Status */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      Display Order Position
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={formOrder}
                      onChange={(e) => setFormOrder(parseInt(e.target.value, 10) || 1)}
                      className="w-full h-11 px-3.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 focus:outline-hidden focus:border-[#012169]"
                    />
                    <span className="text-[10px] text-slate-400 mt-1 block">
                      Lower numbers appear higher on the homepage.
                    </span>
                  </div>

                  <div className="flex items-center pt-6">
                    <label className="flex items-center gap-2 text-xs font-bold text-slate-800 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={formIsActive}
                        onChange={(e) => setFormIsActive(e.target.checked)}
                        className="h-4 w-4 rounded-md border-slate-300 text-blue-600"
                      />
                      <span>Active (Display on Homepage)</span>
                    </label>
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-4 border-t border-slate-100">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setIsAddModalOpen(false);
                      setIsEditModalOpen(false);
                    }}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" variant="uk-blue" size="sm" isLoading={isSubmitting}>
                    {isEditModalOpen ? 'Save Changes' : 'Create Section'}
                  </Button>
                </div>
              </form>
      </Modal>
    </div>
  );
}
