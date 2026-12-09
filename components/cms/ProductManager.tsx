'use client';

import React, { useState, useMemo } from 'react';
import { Product, ProductInput, CategoryConfig, QuantityTier } from '@/lib/types';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { ProductForm } from './ProductForm';
import { ImageWithFallback } from '@/components/storefront/ImageWithFallback';
import { formatCurrency, calculateDiscount, slugify } from '@/lib/utils';
import { invalidateProductsCache, bulkUpdateProductStatus, getProductById } from '@/lib/db';
import { getAdminAuthHeaders } from '@/lib/auth-context';
import { scaleProductPrices } from '@/lib/productImportEngine';
import { ProductImportModal } from './ProductImportModal';
import { ProductRepriceModal } from './ProductRepriceModal';
import {
  Plus,
  MagnifyingGlass,
  PencilSimple,
  Trash,
  ArrowSquareOut,
  Lightning,
  Sparkle,
  ArrowClockwise,
  CheckCircle,
  WarningCircle,
  Percent,
  TrendUp,
  TrendDown,
  Copy,
  Eye,
  EyeSlash,
  WhatsappLogo,
  UploadSimple,
  CurrencyGbp,
  ListPlus,
} from '@phosphor-icons/react';
import Link from 'next/link';

interface ProductManagerProps {
  products: Product[];
  categories: CategoryConfig[];
  selectedCategory?: string;
  onSelectCategory?: (cat: string) => void;
  isAddModalOpen?: boolean;
  onOpenAddModal?: () => void;
  onCloseAddModal?: () => void;
  onCreateProduct: (input: ProductInput) => Promise<Product | void>;
  onUpdateProduct: (id: string, input: Partial<Product> | ProductInput) => Promise<Product | void>;
  onDeleteProduct: (id: string) => Promise<void>;
  onRefreshData?: () => Promise<void>;
}

export function ProductManager({
  products,
  categories,
  selectedCategory,
  onSelectCategory,
  isAddModalOpen: controlledAddModalOpen,
  onOpenAddModal,
  onCloseAddModal,
  onCreateProduct,
  onUpdateProduct,
  onDeleteProduct,
  onRefreshData,
}: ProductManagerProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterCategory, setFilterCategory] = useState<string>(selectedCategory || 'All');
  const [internalFormOpen, setInternalFormOpen] = useState(false);

  const isFormOpen = controlledAddModalOpen !== undefined ? controlledAddModalOpen : internalFormOpen;
  const setIsFormOpen = (open: boolean) => {
    setInternalFormOpen(open);
    if (!open && onCloseAddModal) onCloseAddModal();
    if (open && onOpenAddModal) onOpenAddModal();
  };

  React.useEffect(() => {
    if (selectedCategory !== undefined) {
      setFilterCategory(selectedCategory);
    }
  }, [selectedCategory]);

  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Bulk Price Adjustment state
  const [isBulkPriceModalOpen, setIsBulkPriceModalOpen] = useState(false);
  const [bulkScope, setBulkScope] = useState<'all' | 'category' | 'product'>('all');
  const [bulkCategory, setBulkCategory] = useState<string>(categories?.[0]?.name || '');
  const [bulkProductId, setBulkProductId] = useState<string>('');
  const [bulkDirection, setBulkDirection] = useState<'increase' | 'decrease'>('increase');
  const [bulkPercent, setBulkPercent] = useState<string>('10');
  const [bulkScaleFinishes, setBulkScaleFinishes] = useState<boolean>(false);
  const [isApplyingBulk, setIsApplyingBulk] = useState(false);

  // Process 1 & Process 6 & Process 5 Modal & Selection States
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [repriceProduct, setRepriceProduct] = useState<Product | null>(null);
  const [selectedProductIds, setSelectedProductIds] = useState<string[]>([]);
  const [isBulkStatusUpdating, setIsBulkStatusUpdating] = useState(false);

  React.useEffect(() => {
    if (categories?.length && !bulkCategory) {
      setBulkCategory(categories[0].name);
    }
  }, [categories, bulkCategory]);

  React.useEffect(() => {
    if (products?.length && (!bulkProductId || !products.some((p) => (p.id || p.slug) === bulkProductId))) {
      setBulkProductId(products[0].id || products[0].slug || '');
    }
  }, [products, bulkProductId]);

  const targetBulkProducts = useMemo(() => {
    if (bulkScope === 'all') {
      return products;
    }
    if (bulkScope === 'product') {
      const match = products.find((p) => (p.id || p.slug) === bulkProductId);
      return match ? [match] : [];
    }

    const targetCat = (categories || []).find(
      (c) =>
        c.name.toLowerCase() === bulkCategory.toLowerCase() ||
        c.slug?.toLowerCase() === bulkCategory.toLowerCase() ||
        c.id?.toLowerCase() === bulkCategory.toLowerCase()
    );

    return products.filter((p) => {
      const cat = (p.category || '').toLowerCase().trim();
      const sub = (p.subcategory || '').toLowerCase().trim();
      const target = bulkCategory.toLowerCase().trim();

      if (cat === target || sub === target) return true;
      if (slugify(cat) === slugify(target)) return true;

      if (targetCat) {
        const catName = (targetCat.name || '').toLowerCase().trim();
        const catSlug = (targetCat.slug || '').toLowerCase().trim();
        const catId = (targetCat.id || '').toLowerCase().trim();
        if (cat === catName || cat === catSlug || cat === catId) return true;
        if (slugify(cat) === slugify(catName) || slugify(cat) === slugify(catSlug)) return true;
      }

      return false;
    });
  }, [products, bulkScope, bulkCategory, bulkProductId, categories]);

  const parsedPercent = Math.max(0, parseFloat(bulkPercent) || 0);
  const effectivePct = bulkDirection === 'decrease' ? Math.min(95, parsedPercent) : parsedPercent;
  const adjustmentFactor =
    bulkDirection === 'increase'
      ? 1 + effectivePct / 100
      : Math.max(0.01, 1 - effectivePct / 100);

  const bulkPreviewItems = useMemo(() => {
    return targetBulkProducts.map((p) => {
      const scaled = scaleProductPrices(p, adjustmentFactor, {
        rounding: 'nearest',
        minPrice: 0.5,
        scaleFinishes: bulkScaleFinishes,
      });

      const activeOldVars = (p.variants || []).filter(
        (v) => v && v.isActive !== false && typeof v.priceGbp === 'number' && v.priceGbp > 0
      );
      const activeNewVars = (scaled.variants || []).filter(
        (v) => v && v.isActive !== false && typeof v.priceGbp === 'number' && v.priceGbp > 0
      );

      const isMaterial = p.kind === 'material';
      const oldPrice = isMaterial
        ? p.pricePerSqm || p.price || 0
        : activeOldVars.length > 0
        ? Math.min(...activeOldVars.map((v) => v.priceGbp))
        : p.basePrice || p.fromPrice || p.price || 0;
      const newPrice = isMaterial
        ? scaled.pricePerSqm || scaled.price || 0
        : activeNewVars.length > 0
        ? Math.min(...activeNewVars.map((v) => v.priceGbp))
        : scaled.basePrice || scaled.fromPrice || scaled.price || 0;
      const priceDiff = Number((newPrice - oldPrice).toFixed(2));

      const oldVarMax = activeOldVars.length > 1 ? Math.max(...activeOldVars.map((v) => v.priceGbp)) : undefined;
      const newVarMax = activeNewVars.length > 1 ? Math.max(...activeNewVars.map((v) => v.priceGbp)) : undefined;

      const oldDiscounted = p.discountedPrice && p.discountedPrice > 0 ? p.discountedPrice : undefined;
      const newDiscounted =
        oldDiscounted !== undefined && scaled.discountedPrice !== undefined
          ? scaled.discountedPrice
          : undefined;

      return {
        product: p,
        scaledProduct: scaled,
        isMaterial,
        variantCount: (p.variants || []).length,
        hasExternalPricing: Boolean(p.pricingDataExternal),
        oldPrice,
        newPrice,
        oldVarMax,
        newVarMax,
        priceDiff,
        oldDiscounted,
        newDiscounted,
      };
    });
  }, [targetBulkProducts, adjustmentFactor, bulkScaleFinishes]);

  const handleApplyBulkPrices = async () => {
    if (parsedPercent <= 0) {
      showNotification('error', 'Please enter a percentage greater than 0.');
      return;
    }
    if (bulkPreviewItems.length === 0) {
      showNotification('error', 'No products found in the selected scope.');
      return;
    }

    const actionText = bulkDirection === 'increase' ? 'increase' : 'decrease';
    const scopeText =
      bulkScope === 'all'
        ? 'ALL products'
        : bulkScope === 'product'
        ? `product "${bulkPreviewItems[0]?.product.title || 'Selected'}"`
        : `category "${bulkCategory}"`;
    const confirmPrompt = `Are you sure you want to ${actionText} prices by ${effectivePct}% for ${bulkPreviewItems.length} product(s) in ${scopeText}? This updates base/starting "From" prices, ALL product variations, material per-m² rates, and storefront search prices.`;
    if (!window.confirm(confirmPrompt)) return;

    setIsApplyingBulk(true);

    try {
      const headers = await getAdminAuthHeaders();
      const targetIds = bulkPreviewItems
        .map((item) => item.product.id || item.product.slug)
        .filter(Boolean);

      const res = await fetch('/api/admin/products/bulk-price', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...headers,
        },
        body: JSON.stringify({
          scope: bulkScope,
          category: bulkCategory,
          productId: bulkProductId,
          productIds: targetIds,
          direction: bulkDirection,
          percent: effectivePct,
          scaleFinishes: bulkScaleFinishes,
          rounding: 'nearest',
          minPrice: 0.5,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Bulk price update failed on server.');
      }

      invalidateProductsCache();
      if (onRefreshData) {
        try {
          await onRefreshData();
        } catch (e) {
          console.warn('Failed to refresh data after bulk update:', e);
        }
      }

      const updatedCount = Number(data.updatedCount || 0);
      const failedCount = Number(data.failedCount || 0);
      const variantsCount = Number(data.totalVariantsUpdated || 0);

      if (failedCount === 0) {
        showNotification(
          'success',
          `Successfully ${actionText}d prices by ${effectivePct}% across ${updatedCount} product(s) including ${variantsCount} variation(s), starting "From" prices, and search index.`
        );
        setIsBulkPriceModalOpen(false);
      } else {
        showNotification(
          'error',
          `Updated ${updatedCount} product(s) (${variantsCount} variations), but ${failedCount} failed.`
        );
      }
    } catch (err: any) {
      showNotification('error', err.message || 'Bulk adjustment failed.');
    } finally {
      setIsApplyingBulk(false);
    }
  };

  const showNotification = (type: 'success' | 'error', message: string) => {
    setNotice({ type, message });
    setTimeout(() => setNotice(null), 4000);
  };

  const filteredProducts = useMemo(() => {
    return products.filter((product) => {
      if (!product) return false;
      const title = product.title || '';
      const cat = product.category || '';
      const subcat = product.subcategory || '';
      const q = searchQuery.toLowerCase().trim();

      const matchSearch =
        !q ||
        title.toLowerCase().includes(q) ||
        cat.toLowerCase().includes(q) ||
        subcat.toLowerCase().includes(q);

      const matchCategory =
        filterCategory === 'All'
          ? true
          : cat.toLowerCase() === filterCategory.toLowerCase() ||
            subcat.toLowerCase() === filterCategory.toLowerCase();

      return matchSearch && matchCategory;
    });
  }, [products, searchQuery, filterCategory]);

  const handleOpenCreate = () => {
    setEditingProduct(null);
    setIsFormOpen(true);
  };

  const handleOpenEdit = async (product: Product) => {
    setEditingProduct(product);
    setIsFormOpen(true);
    if (product.pricingDataExternal || !product.priceMatrix) {
      try {
        const full = await getProductById(product.id || product.slug);
        if (full) {
          setEditingProduct(full);
        }
      } catch (err) {
        console.warn('Could not hydrate pricing data for edit:', err);
      }
    }
  };

  const handleFormSubmit = async (data: ProductInput, id?: string) => {
    try {
      if (id) {
        await onUpdateProduct(id, data);
        showNotification('success', `Product "${data.title}" updated successfully.`);
        setEditingProduct((prev) => (prev ? ({ ...prev, ...data, id } as Product) : null));
      } else {
        const created = await onCreateProduct(data);
        showNotification('success', `Product "${data.title}" created successfully.`);
        if (created && typeof created === 'object' && 'id' in created) {
          setEditingProduct(created as Product);
        }
      }
      // Note: Modal intentionally remains open per user request so the merchant
      // can immediately continue re-editing. Closing only happens when the user
      // explicitly clicks Close/Cancel and confirms via the confirmation popup.
    } catch (err: any) {
      showNotification('error', err.message || 'Failed to save product.');
      throw err;
    }
  };

  const handleDelete = async (product: Product) => {
    const targetId = product.id || product.slug;
    if (!targetId) return;

    if (window.confirm(`Are you sure you want to delete "${product.title}"?`)) {
      setDeletingId(targetId);
      try {
        await onDeleteProduct(targetId);
        showNotification('success', `Deleted "${product.title}".`);
      } catch (err: any) {
        showNotification('error', err.message || 'Failed to delete product.');
      } finally {
        setDeletingId(null);
      }
    }
  };

  const handleDuplicateProduct = async (sourceProduct: Product) => {
    try {
      const copyTitle = `${sourceProduct.title} (Copy)`;
      const copySlug = `${slugify(sourceProduct.title)}-copy-${Date.now().toString(36)}`;

      const newProductInput: ProductInput = {
        title: copyTitle,
        slug: copySlug,
        description: sourceProduct.description || '',
        imageUrl: sourceProduct.imageUrl || '',
        images: sourceProduct.images ? [...sourceProduct.images] : (sourceProduct.imageUrl ? [sourceProduct.imageUrl] : []),
        price: sourceProduct.price,
        discountedPrice: sourceProduct.discountedPrice,
        category: sourceProduct.category,
        subcategory: sourceProduct.subcategory,
        isSameDayAvailable: sourceProduct.isSameDayAvailable,
        minQuantity: sourceProduct.minQuantity,
        maxQuantity: sourceProduct.maxQuantity,
        maxSameDayQuantity: sourceProduct.maxSameDayQuantity,
        maxNextDayQuantity: sourceProduct.maxNextDayQuantity,
        sameDayIncreasePercent: sourceProduct.sameDayIncreasePercent,
        nextDayIncreasePercent: sourceProduct.nextDayIncreasePercent,
        quantityTiers: sourceProduct.quantityTiers ? JSON.parse(JSON.stringify(sourceProduct.quantityTiers)) : undefined,
        variantQuantityTiers: sourceProduct.variantQuantityTiers ? JSON.parse(JSON.stringify(sourceProduct.variantQuantityTiers)) : undefined,
        customFields: sourceProduct.customFields ? JSON.parse(JSON.stringify(sourceProduct.customFields)) : undefined,
        features: sourceProduct.features ? [...sourceProduct.features] : undefined,
        isActive: sourceProduct.isActive !== false,
        hidePriceTable: Boolean(sourceProduct.hidePriceTable),
        showInMoreProducts: Boolean(sourceProduct.showInMoreProducts),
      };

      const created = await onCreateProduct(newProductInput);
      showNotification('success', `⚡ Duplicated "${sourceProduct.title}" as "${copyTitle}"!`);
      if (created) {
        handleOpenEdit(created);
      }
    } catch (err: any) {
      console.error('Failed to duplicate product:', err);
      showNotification('error', `Failed to duplicate product: ${err.message || 'Unknown error'}`);
    }
  };

  const handleToggleHidePriceTable = async (product: Product) => {
    const targetId = product.id || product.slug;
    if (!targetId) return;
    const current = Boolean(product.hidePriceTable);
    const newHide = !current;
    try {
      await onUpdateProduct(targetId, { hidePriceTable: newHide });
      showNotification(
        'success',
        newHide
          ? `💬 "${product.title}" price table hidden. Storefront now shows WhatsApp Instant Quote!`
          : `✅ "${product.title}" price table restored to storefront.`
      );
    } catch (err: any) {
      console.error('Failed to toggle price table:', err);
      showNotification('error', `Failed to update price table status: ${err.message || 'Unknown error'}`);
    }
  };

  const handleToggleActive = async (product: Product) => {
    const targetId = product.id || product.slug;
    if (!targetId) return;
    const currentActive = product.isActive !== false;
    const newActive = !currentActive;

    try {
      await onUpdateProduct(targetId, { isActive: newActive });
      showNotification(
        'success',
        `Product "${product.title}" is now ${newActive ? 'Live on Storefront' : 'Hidden from Storefront'}.`
      );
    } catch (err: any) {
      console.error('Failed to toggle product status:', err);
      showNotification('error', `Failed to update status: ${err.message || 'Unknown error'}`);
    }
  };

  const handleToggleShowInMoreProducts = async (product: Product) => {
    const targetId = product.id || product.slug;
    if (!targetId) return;
    const newShow = !Boolean(product.showInMoreProducts);

    try {
      await onUpdateProduct(targetId, { showInMoreProducts: newShow });
      showNotification(
        'success',
        newShow
          ? `"${product.title}" added alphabetically to storefront More Products dropdown.`
          : `"${product.title}" removed from storefront More Products dropdown.`
      );
    } catch (err: any) {
      console.error('Failed to toggle More Products visibility:', err);
      showNotification('error', `Failed to update More Products setting: ${err.message || 'Unknown error'}`);
    }
  };

  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedProductIds(filteredProducts.map((p) => p.id || p.slug).filter(Boolean));
    } else {
      setSelectedProductIds([]);
    }
  };

  const handleToggleSelectOne = (id: string) => {
    setSelectedProductIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const isAllSelected =
    filteredProducts.length > 0 &&
    filteredProducts.every((p) => selectedProductIds.includes(p.id || p.slug));

  const handleBulkToggleActive = async (isActive: boolean) => {
    if (selectedProductIds.length === 0) return;
    const actionLabel = isActive ? 'publish (make live)' : 'hide';
    if (!window.confirm(`Are you sure you want to ${actionLabel} ${selectedProductIds.length} selected product(s)?`)) {
      return;
    }

    setIsBulkStatusUpdating(true);
    try {
      const res = await bulkUpdateProductStatus(selectedProductIds, isActive);
      showNotification(
        'success',
        `Successfully updated ${res.updatedCount} products to ${isActive ? 'Live' : 'Hidden'}.`
      );
      setSelectedProductIds([]);
      if (onRefreshData) {
        await onRefreshData();
      }
    } catch (err: any) {
      showNotification('error', `Failed to update products: ${err.message}`);
    } finally {
      setIsBulkStatusUpdating(false);
    }
  };

  const handleSaveRepricedProduct = async (repriced: Product) => {
    const targetId = repriced.id || repriced.slug;
    if (!targetId) return;
    try {
      await onUpdateProduct(targetId, repriced);
      showNotification('success', `Product "${repriced.title}" repriced successfully!`);
      setRepriceProduct(null);
      if (onRefreshData) {
        await onRefreshData();
      }
    } catch (err: any) {
      showNotification('error', `Failed to reprice product: ${err.message}`);
    }
  };

  return (
    <div className="space-y-6">
      {/* Status Notice Toast */}
      {notice && (
        <div
          className={`p-4 rounded-2xl text-xs font-bold flex items-center justify-between shadow-md transition-all ${
            notice.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
              : 'bg-rose-50 text-rose-800 border border-rose-200'
          }`}
        >
          <div className="flex items-center gap-2">
            {notice.type === 'success' ? (
              <CheckCircle weight="fill" className="h-4 w-4 text-emerald-600" />
            ) : (
              <WarningCircle weight="fill" className="h-4 w-4 text-rose-600" />
            )}
            <span>{notice.message}</span>
          </div>
          <button
            onClick={() => setNotice(null)}
            className="text-slate-400 hover:text-slate-700 ml-4 font-bold"
          >
            ✕
          </button>
        </div>
      )}

      {/* Controls Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
        <div className="flex flex-1 items-center gap-3">
          {/* Search */}
          <div className="relative flex-1 max-w-md">
            <MagnifyingGlass weight="bold" className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search products by title or category..."
              className="w-full h-10 pl-10 pr-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900 focus:outline-hidden focus:bg-white focus:border-[#012169]"
            />
          </div>

          {/* Dynamic Category Filter Dropdown */}
          <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl">
            <select
              value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value)}
              className="bg-transparent text-xs font-bold text-slate-800 px-3 py-1.5 focus:outline-hidden cursor-pointer rounded-lg hover:bg-white"
            >
              <option value="All">All Categories ({products.length})</option>
              {(categories || []).filter((c) => c && c.name).map((c) => (
                <option key={c.name} value={c.name}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Action CTAs */}
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="md"
            data-testid="import-products-btn"
            onClick={() => setIsImportModalOpen(true)}
            className="flex items-center gap-1.5 border-emerald-300 text-emerald-800 hover:text-emerald-950 hover:border-emerald-500 hover:bg-emerald-50/60 font-bold"
          >
            <UploadSimple weight="bold" className="h-4 w-4 text-emerald-600" />
            <span>Import Products</span>
          </Button>

          <Button
            variant="outline"
            size="md"
            onClick={() => setIsBulkPriceModalOpen(true)}
            className="flex items-center gap-1.5 border-slate-300 text-slate-700 hover:text-[#012169] hover:border-[#012169] hover:bg-blue-50/50"
          >
            <Percent weight="bold" className="h-4 w-4 text-[#012169]" />
            <span>Adjust Prices (%)</span>
          </Button>

          <Button variant="uk-blue" size="md" onClick={handleOpenCreate}>
            <Plus weight="bold" className="h-4 w-4" />
            <span>Add Product</span>
          </Button>
        </div>
      </div>

      {/* Product List Table / Grid */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex items-center justify-between">
          <div className="text-xs font-bold text-slate-700">
            Total Products: <span className="text-[#012169]">{filteredProducts.length}</span>
          </div>

          {onRefreshData && (
            <button
              onClick={() => onRefreshData()}
              className="inline-flex items-center gap-1.5 text-xs text-slate-500 hover:text-[#012169] font-semibold transition-colors cursor-pointer"
              title="Refresh product list"
            >
              <ArrowClockwise weight="bold" className="h-3.5 w-3.5" />
              <span>Refresh</span>
            </button>
          )}
        </div>

        {/* Bulk Selection Bar (Process 5) */}
        {selectedProductIds.length > 0 && (
          <div className="p-3 bg-indigo-50 border-b border-indigo-100 flex flex-wrap items-center justify-between gap-3 px-4">
            <div className="flex items-center gap-2 text-xs font-bold text-indigo-900">
              <span className="px-2 py-0.5 rounded-full bg-indigo-200 text-indigo-800">
                {selectedProductIds.length} selected
              </span>
              <span>Bulk Status Actions:</span>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={isBulkStatusUpdating}
                onClick={() => handleBulkToggleActive(true)}
                className="bg-white text-emerald-700 border-emerald-300 hover:bg-emerald-50 text-xs font-bold"
              >
                <Eye weight="bold" className="h-3.5 w-3.5 mr-1 text-emerald-600" />
                <span>Publish Selected (Live)</span>
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={isBulkStatusUpdating}
                onClick={() => handleBulkToggleActive(false)}
                className="bg-white text-slate-700 border-slate-300 hover:bg-slate-100 text-xs font-bold"
              >
                <EyeSlash weight="bold" className="h-3.5 w-3.5 mr-1 text-slate-500" />
                <span>Hide Selected (Hidden)</span>
              </Button>
              <button
                type="button"
                onClick={() => setSelectedProductIds([])}
                className="text-xs text-indigo-700 hover:text-indigo-900 underline font-semibold ml-2 cursor-pointer"
              >
                Clear Selection
              </button>
            </div>
          </div>
        )}

        {filteredProducts.length === 0 ? (
          <div className="p-12 text-center">
            <Sparkle weight="fill" className="h-10 w-10 text-slate-300 mx-auto mb-3" />
            <h4 className="text-sm font-bold text-slate-900">No products found</h4>
            <p className="mt-1 text-xs text-slate-500 max-w-sm mx-auto">
              Your catalog is currently empty or no items match your search. Add a new product above to publish items to your storefront.
            </p>
            <div className="mt-4 flex justify-center gap-3">
              <Button variant="uk-blue" size="sm" onClick={handleOpenCreate}>
                <Plus weight="bold" className="h-3.5 w-3.5 mr-1" />
                <span>Create First Product</span>
              </Button>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/80 text-[11px] font-bold text-slate-500 uppercase tracking-wider border-b border-slate-200">
                  <th className="py-3.5 px-3 w-10 text-center">
                    <input
                      type="checkbox"
                      checked={isAllSelected}
                      onChange={(e) => handleSelectAll(e.target.checked)}
                      className="rounded border-slate-300 text-[#012169] focus:ring-[#012169] cursor-pointer"
                      title="Select all"
                    />
                  </th>
                  <th className="py-3.5 px-4">Product</th>
                  <th className="py-3.5 px-4">Category</th>
                  <th className="py-3.5 px-4">Price</th>
                  <th className="py-3.5 px-4 text-center">Storefront</th>
                  <th className="py-3.5 px-4 text-center">More Menu</th>
                  <th className="py-3.5 px-4">Same-Day</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredProducts.map((product, index) => {
                  const discount = calculateDiscount(product.price, product.discountedPrice);
                  const activePrice = product.discountedPrice || product.price;
                  const itemKey = product.id ? `p-${product.id}` : `p-${product.slug}-${index}`;

                  return (
                    <tr key={itemKey} className="hover:bg-slate-50/80 transition-colors">
                      {/* Selection Checkbox */}
                      <td className="py-3.5 px-3 text-center">
                        <input
                          type="checkbox"
                          checked={selectedProductIds.includes(product.id || product.slug)}
                          onChange={() => handleToggleSelectOne(product.id || product.slug)}
                          className="rounded border-slate-300 text-[#012169] focus:ring-[#012169] cursor-pointer"
                        />
                      </td>
                      {/* Product details */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <div className="relative h-12 w-12 rounded-xl overflow-hidden bg-slate-100 border border-slate-200 shrink-0">
                            <ImageWithFallback
                              src={product.imageUrl}
                              alt={product.title}
                              fallbackText={product.title}
                            />
                          </div>
                          <div>
                            <div className="font-bold text-slate-900 line-clamp-1 max-w-xs flex items-center gap-1.5 flex-wrap">
                              <span>{product.title}</span>
                              {product.kind === 'material' && (
                                <span className="px-1.5 py-0.5 rounded bg-purple-100 text-purple-800 text-[9px] font-black uppercase">
                                  Sidebar Material
                                </span>
                              )}
                              {product.isFeatured && (
                                <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[9px] font-black uppercase">
                                  Featured
                                </span>
                              )}
                              {product.isNew && (
                                <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[9px] font-black uppercase">
                                  New
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-400 font-mono">
                              /{product.slug}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Category & Subcategory */}
                      <td className="py-3.5 px-4">
                        <div className="flex flex-col items-start gap-1">
                          <Badge
                            variant="default"
                            className="font-bold"
                          >
                            {product.category}
                          </Badge>
                          {product.subcategory && (
                            <span className="text-[10px] font-semibold text-slate-500 px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200">
                              {product.subcategory}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Price */}
                      <td className="py-3.5 px-4">
                        {product.hidePriceTable ? (
                          <div>
                            <button
                              type="button"
                              onClick={() => handleToggleHidePriceTable(product)}
                              className="inline-flex items-center gap-1 text-[10px] font-black text-emerald-800 bg-emerald-100/90 hover:bg-emerald-200 border border-emerald-300 px-2 py-0.5 rounded-md cursor-pointer transition-colors shadow-2xs"
                              title="Price table hidden on storefront. Click to restore table."
                            >
                              <WhatsappLogo weight="fill" className="h-3 w-3 text-emerald-600" />
                              <span>WA Quote</span>
                            </button>
                            <div className="text-[10px] text-slate-400 mt-0.5 font-medium">
                              Table Off
                            </div>
                          </div>
                        ) : (
                          <>
                            <div className="font-black text-slate-900">
                              {formatCurrency(
                                (product.kind === 'material' || product.pricingMode === 'per_sqm') &&
                                  product.pricePerSqm
                                  ? product.pricePerSqm
                                  : product.fromPrice ?? product.basePrice ?? activePrice
                              )}
                              {(product.kind === 'material' || product.pricingMode === 'per_sqm') && (
                                <span className="text-[10px] font-bold text-slate-500 ml-1">/m²</span>
                              )}
                            </div>
                            {product.pricingMode && (
                              <div className="text-[10px] text-slate-500 font-semibold uppercase">
                                {product.pricingMode.replace('_', ' ')}
                              </div>
                            )}
                            {product.discountedPrice && (
                              <div className="text-[10px] text-[#C8102E] font-semibold">
                                -{discount}% OFF
                              </div>
                            )}
                          </>
                        )}
                      </td>

                      {/* Storefront Status Toggle */}
                      <td className="py-3.5 px-4 text-center">
                        <button
                          type="button"
                          onClick={() => handleToggleActive(product)}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-black transition-all cursor-pointer border ${
                            product.isActive !== false
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                              : 'bg-slate-100 text-slate-500 border-slate-200 hover:bg-slate-200'
                          }`}
                          title={product.isActive !== false ? 'Click to hide from storefront' : 'Click to make live on storefront'}
                        >
                          <span
                            className={`h-2 w-2 rounded-full ${
                              product.isActive !== false ? 'bg-emerald-500' : 'bg-slate-400'
                            }`}
                          />
                          <span>{product.isActive !== false ? 'Live' : 'Hidden'}</span>
                        </button>
                      </td>

                      {/* Show in More Products Alphabetical Dropdown Toggle */}
                      <td className="py-3.5 px-4 text-center">
                        <button
                          type="button"
                          onClick={() => handleToggleShowInMoreProducts(product)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold transition-all cursor-pointer border ${
                            product.showInMoreProducts
                              ? 'bg-blue-50 text-[#012169] border-blue-200 hover:bg-blue-100 shadow-2xs'
                              : 'bg-slate-50 text-slate-400 border-slate-200 hover:bg-slate-100 hover:text-slate-700'
                          }`}
                          title={
                            product.showInMoreProducts
                              ? 'Shown alphabetically in More Products dropdown. Click to remove.'
                              : 'Hidden from More Products dropdown. Click to show alphabetically.'
                          }
                        >
                          <ListPlus weight="bold" className="h-3.5 w-3.5 shrink-0" />
                          <span>{product.showInMoreProducts ? 'A–Z On' : 'Off'}</span>
                        </button>
                      </td>

                      {/* Same Day */}
                      <td className="py-3.5 px-4">
                        {product.isSameDayAvailable ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md">
                            <Lightning weight="fill" className="h-3 w-3 text-amber-400" />
                            <span>Yes</span>
                          </span>
                        ) : (
                          <span className="text-[11px] text-slate-400 font-medium">Standard</span>
                        )}
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <Link
                            href={`/product/${product.slug || product.id}`}
                            target="_blank"
                            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                            title="View on Storefront"
                          >
                            <ArrowSquareOut weight="bold" className="h-4 w-4" />
                          </Link>

                          <button
                            type="button"
                            onClick={() => setRepriceProduct(product)}
                            className="p-1.5 rounded-lg text-emerald-700 hover:bg-emerald-50 transition-colors cursor-pointer"
                            title="Reprice Product (Rules & Floor)"
                          >
                            <CurrencyGbp weight="bold" className="h-4 w-4" />
                          </button>

                          <button
                            onClick={() => handleDuplicateProduct(product)}
                            className="p-1.5 rounded-lg text-indigo-600 hover:bg-indigo-50 transition-colors cursor-pointer"
                            title="Duplicate / Copy Product"
                          >
                            <Copy weight="bold" className="h-4 w-4" />
                          </button>

                          <button
                            onClick={() => handleOpenEdit(product)}
                            className="p-1.5 rounded-lg text-[#012169] hover:bg-[#012169]/10 transition-colors cursor-pointer"
                            title="Edit Product"
                          >
                            <PencilSimple weight="bold" className="h-4 w-4" />
                          </button>

                          <button
                            onClick={() => handleDelete(product)}
                            disabled={deletingId === (product.id || product.slug)}
                            className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 hover:text-rose-700 transition-colors cursor-pointer disabled:opacity-50"
                            title="Delete Product"
                          >
                            <Trash weight="bold" className="h-4 w-4" />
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

      {/* Form Modal */}
      <ProductForm
        isOpen={isFormOpen}
        onClose={() => {
          setIsFormOpen(false);
          setEditingProduct(null);
        }}
        onSubmit={handleFormSubmit}
        initialProduct={editingProduct}
        categories={categories}
        allProducts={products}
      />

      {/* Bulk Product Import Modal (Process 1) */}
      <ProductImportModal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        onImportComplete={async () => {
          if (onRefreshData) await onRefreshData();
          showNotification('success', 'Import completed successfully!');
        }}
      />

      {/* Product Reprice Modal (Process 6) */}
      <ProductRepriceModal
        product={repriceProduct}
        isOpen={Boolean(repriceProduct)}
        onClose={() => setRepriceProduct(null)}
        onSaveRepriced={handleSaveRepricedProduct}
      />

      {/* Bulk Price Adjustment Modal */}
      <Modal
        isOpen={isBulkPriceModalOpen}
        onClose={() => !isApplyingBulk && setIsBulkPriceModalOpen(false)}
        title="Bulk Price Adjustment (%)"
        description="Increase or decrease base prices, starting 'From' prices, all product variations, material per-m² rates, and fixed card labels across all products or a category."
        maxWidth="3xl"
      >
        <div className="space-y-6 pt-2">
          {/* 1. Scope Selection */}
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
              1. Select Target Scope
            </label>
            {/* Target Scope */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <button
                type="button"
                onClick={() => setBulkScope('all')}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex items-center justify-between ${
                  bulkScope === 'all'
                    ? 'bg-blue-50/80 border-[#012169] text-[#012169] ring-2 ring-[#012169]/20'
                    : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
                }`}
              >
                <div>
                  <div className="text-xs font-bold">All Products</div>
                  <div className="text-[10px] text-slate-500">Entire catalog</div>
                </div>
                <span className="text-xs font-black px-2 py-0.5 rounded-full bg-white border border-slate-200 shadow-xs">
                  {products.length}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setBulkScope('category')}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex items-center justify-between ${
                  bulkScope === 'category'
                    ? 'bg-blue-50/80 border-[#012169] text-[#012169] ring-2 ring-[#012169]/20'
                    : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
                }`}
              >
                <div>
                  <div className="text-xs font-bold">Category-wise</div>
                  <div className="text-[10px] text-slate-500">Category only</div>
                </div>
                <span className="text-xs font-black px-2 py-0.5 rounded-full bg-white border border-slate-200 shadow-xs">
                  {products.filter(
                    (p) =>
                      p.category?.toLowerCase() === bulkCategory.toLowerCase() ||
                      p.subcategory?.toLowerCase() === bulkCategory.toLowerCase()
                  ).length}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setBulkScope('product')}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex items-center justify-between ${
                  bulkScope === 'product'
                    ? 'bg-blue-50/80 border-[#012169] text-[#012169] ring-2 ring-[#012169]/20'
                    : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
                }`}
              >
                <div>
                  <div className="text-xs font-bold">Single Product</div>
                  <div className="text-[10px] text-slate-500">Specific item</div>
                </div>
                <span className="text-xs font-black px-2 py-0.5 rounded-full bg-white border border-slate-200 shadow-xs">
                  1
                </span>
              </button>
            </div>

            {/* Category Dropdown if Scope is Category */}
            {bulkScope === 'category' && (
              <div className="mt-3 bg-slate-50 p-3 rounded-xl border border-slate-200">
                <label className="block text-[11px] font-bold text-slate-600 mb-1.5">
                  Choose Category:
                </label>
                <select
                  value={bulkCategory}
                  onChange={(e) => setBulkCategory(e.target.value)}
                  className="w-full h-10 px-3.5 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-800 focus:outline-hidden focus:border-[#012169] cursor-pointer"
                >
                  {(categories || []).filter((c) => c && c.name).map((c) => {
                    const count = products.filter((p) => {
                      const cat = (p.category || '').toLowerCase().trim();
                      const sub = (p.subcategory || '').toLowerCase().trim();
                      const cName = (c.name || '').toLowerCase().trim();
                      const cSlug = (c.slug || '').toLowerCase().trim();
                      const cId = (c.id || '').toLowerCase().trim();
                      return (
                        cat === cName ||
                        cat === cSlug ||
                        cat === cId ||
                        sub === cName ||
                        slugify(cat) === slugify(cName) ||
                        slugify(cat) === slugify(cSlug)
                      );
                    }).length;
                    return (
                      <option key={c.name} value={c.name}>
                        {c.name} ({count} product{count === 1 ? '' : 's'})
                      </option>
                    );
                  })}
                </select>
              </div>
            )}

            {/* Product Dropdown if Scope is Single Product */}
            {bulkScope === 'product' && (
              <div className="mt-3 bg-slate-50 p-3 rounded-xl border border-slate-200">
                <label className="block text-[11px] font-bold text-slate-600 mb-1.5">
                  Choose Specific Product:
                </label>
                <select
                  value={bulkProductId || (products[0]?.id || products[0]?.slug || '')}
                  onChange={(e) => setBulkProductId(e.target.value)}
                  className="w-full h-10 px-3.5 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-800 focus:outline-hidden focus:border-[#012169] cursor-pointer"
                >
                  {products.map((p) => {
                    const pKey = p.id || p.slug;
                    const activePrice = p.discountedPrice || p.price;
                    return (
                      <option key={pKey} value={pKey}>
                        {p.title} ({p.category}) — £{activePrice.toFixed(2)}
                      </option>
                    );
                  })}
                </select>
              </div>
            )}
          </div>

          {/* 2. Direction & Percentage */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Direction */}
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                2. Adjustment Direction
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setBulkDirection('increase')}
                  className={`py-2.5 px-3 rounded-xl text-xs font-bold border transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                    bulkDirection === 'increase'
                      ? 'bg-emerald-50 border-emerald-500 text-emerald-800 ring-2 ring-emerald-500/20 shadow-xs'
                      : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'
                  }`}
                >
                  <TrendUp weight="bold" className="h-4 w-4 text-emerald-600" />
                  <span>Increase (+)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setBulkDirection('decrease')}
                  className={`py-2.5 px-3 rounded-xl text-xs font-bold border transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                    bulkDirection === 'decrease'
                      ? 'bg-rose-50 border-rose-500 text-rose-800 ring-2 ring-rose-500/20 shadow-xs'
                      : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'
                  }`}
                >
                  <TrendDown weight="bold" className="h-4 w-4 text-rose-600" />
                  <span>Decrease (-)</span>
                </button>
              </div>
            </div>

            {/* Percentage Input */}
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                3. Percentage (%)
              </label>
              <div className="relative">
                <input
                  type="number"
                  min="0.1"
                  max={bulkDirection === 'decrease' ? '95' : '500'}
                  step="0.5"
                  value={bulkPercent}
                  onChange={(e) => setBulkPercent(e.target.value)}
                  placeholder="10"
                  className="w-full h-10 pl-3.5 pr-8 rounded-xl border border-slate-200 bg-white text-xs font-black text-slate-900 focus:outline-hidden focus:border-[#012169]"
                />
                <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-black text-slate-400">
                  %
                </span>
              </div>

              {/* Quick Preset Pills */}
              <div className="flex flex-wrap items-center gap-1.5 mt-2">
                {[5, 10, 15, 20, 25, 50].map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setBulkPercent(val.toString())}
                    className={`text-[11px] px-2.5 py-0.5 rounded-lg border font-bold transition-all cursor-pointer ${
                      bulkPercent === val.toString()
                        ? 'bg-[#012169] text-white border-[#012169]'
                        : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200'
                    }`}
                  >
                    {bulkDirection === 'increase' ? `+${val}%` : `-${val}%`}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Optional: Also scale Material finish surcharges */}
          <label className="flex items-center gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={bulkScaleFinishes}
              onChange={(e) => setBulkScaleFinishes(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-[#012169]"
            />
            <span>
              Also scale Material finish surcharges (e.g. Lamination per m², Corner Holes, Rounded Corners)
            </span>
          </label>

          {/* 3. Live Price Preview */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                4. Live Price Preview ({bulkPreviewItems.length} Products Affected)
              </label>
              <span className="text-[11px] text-slate-400 font-medium">
                Updates base, starting &ldquo;From&rdquo;, all variations &amp; per-m² rates
              </span>
            </div>

            {bulkPreviewItems.length === 0 ? (
              <div className="p-8 text-center bg-slate-50 rounded-xl border border-dashed border-slate-200 text-xs text-slate-500">
                No products match the selected target scope.
              </div>
            ) : (
              <div className="max-h-64 overflow-y-auto border border-slate-200 rounded-xl divide-y divide-slate-100 bg-slate-50/50">
                {bulkPreviewItems.map(
                  ({
                    product,
                    isMaterial,
                    variantCount,
                    hasExternalPricing,
                    oldPrice,
                    newPrice,
                    oldVarMax,
                    newVarMax,
                    priceDiff,
                    oldDiscounted,
                    newDiscounted,
                  }) => (
                    <div
                      key={product.id || product.slug}
                      className="p-3 flex items-center justify-between text-xs bg-white hover:bg-blue-50/30 transition-colors"
                    >
                      <div className="min-w-0 pr-3">
                        <div className="font-bold text-slate-900 truncate max-w-sm">
                          {product.title}
                        </div>
                        <div className="text-[10px] text-slate-400 font-mono flex flex-wrap items-center gap-1.5">
                          <span>{product.category}</span>
                          {isMaterial && (
                            <span className="px-1.5 py-0.2 rounded bg-amber-50 text-amber-700 font-sans font-bold">
                              per m²
                            </span>
                          )}
                          {variantCount > 0 && (
                            <span className="px-1.5 py-0.2 rounded bg-blue-50 text-blue-700 font-sans font-bold">
                              {variantCount} variation{variantCount === 1 ? '' : 's'}
                            </span>
                          )}
                          {hasExternalPricing && variantCount === 0 && (
                            <span className="px-1.5 py-0.2 rounded bg-indigo-50 text-indigo-700 font-sans font-bold">
                              all external variations synced
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        {oldPrice === 0 && (product.hidePrice || product.hidePriceTable) ? (
                          <span className="text-[11px] font-semibold text-slate-400">
                            Quote only (unchanged)
                          </span>
                        ) : (
                          <>
                            <div className="flex items-center gap-2 justify-end">
                              <span className="text-slate-400 line-through font-mono text-[11px]">
                                {variantCount > 0 ? 'From ' : ''}
                                {formatCurrency(oldPrice)}
                                {isMaterial ? '/m²' : ''}
                              </span>
                              <span className="font-black text-slate-900 font-mono">
                                → {variantCount > 0 ? 'From ' : ''}
                                {formatCurrency(newPrice)}
                                {isMaterial ? '/m²' : ''}
                              </span>
                              <span
                                className={`text-[10px] font-black px-1.5 py-0.5 rounded-md ${
                                  priceDiff > 0
                                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                    : priceDiff < 0
                                    ? 'bg-rose-50 text-rose-700 border border-rose-200'
                                    : 'bg-slate-100 text-slate-600'
                                }`}
                              >
                                {priceDiff > 0 ? `+${formatCurrency(priceDiff)}` : formatCurrency(priceDiff)}
                              </span>
                            </div>
                            {oldVarMax !== undefined && newVarMax !== undefined && (
                              <div className="text-[10px] text-slate-500 mt-0.5 font-mono">
                                Top variation: {formatCurrency(oldVarMax)} → {formatCurrency(newVarMax)}
                              </div>
                            )}
                            {oldDiscounted !== undefined && newDiscounted !== undefined && (
                              <div className="text-[10px] text-slate-400 mt-0.5">
                                Sale: {formatCurrency(oldDiscounted)} → {formatCurrency(newDiscounted)}
                              </div>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                  )
                )}
              </div>
            )}
          </div>

          {/* Modal Action Buttons */}
          <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
            <div className="text-xs text-slate-500 font-medium">
              Will update base, &ldquo;From&rdquo; &amp; all variation prices for{' '}
              <strong className="text-slate-900">{bulkPreviewItems.length}</strong> product
              {bulkPreviewItems.length === 1 ? '' : 's'}.
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={isApplyingBulk}
                onClick={() => setIsBulkPriceModalOpen(false)}
              >
                Cancel
              </Button>
              <Button
                variant="uk-blue"
                size="sm"
                disabled={isApplyingBulk || bulkPreviewItems.length === 0 || parsedPercent <= 0}
                onClick={handleApplyBulkPrices}
              >
                {isApplyingBulk ? (
                  <span className="flex items-center gap-2">
                    <ArrowClockwise className="h-3.5 w-3.5 animate-spin" />
                    Updating...
                  </span>
                ) : (
                  <span>
                    Apply {bulkDirection === 'increase' ? `+${parsedPercent}%` : `-${parsedPercent}%`} ({bulkPreviewItems.length})
                  </span>
                )}
              </Button>
            </div>
          </div>
        </div>
      </Modal>
    </div>
  );
}
