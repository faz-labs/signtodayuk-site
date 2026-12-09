import { getAdminDb, getAdminFieldValue, hasAdminSdkCredentials } from './firebaseAdmin';
import {
  ArtworkTemplateRow,
  BlogPost,
  CmsPage,
  CmsPageInput,
  FaqItem,
  FinishLibraryItem,
  Inquiry,
  NavItem,
  PriceMatrixConfig,
  Product,
  ProductInput,
  ProductSpecTable,
  ProductVariantItem,
  ProfitTableConfig,
  QuantityTier,
  ReviewInput,
  ReviewItem,
  SearchIndexEntry,
  SiteSettings,
} from './types';
import { DEFAULT_SITE_SETTINGS } from './siteSettings';
import { formatCardPriceLabel } from './pricing';
import { cleanFirestoreData, slugify } from './utils';

if (typeof window !== 'undefined') {
  throw new Error('lib/db.server must only be imported on the server.');
}

async function resolveProductDocId(idOrSlug: string): Promise<string | null> {
  const db = await getAdminDb();
  const decoded = decodeURIComponent(idOrSlug).trim();

  const directSnap = await db.collection('products').doc(decoded).get();
  if (directSnap.exists) {
    return directSnap.id;
  }

  const slugSnap = await db.collection('products').where('slug', '==', decoded).limit(1).get();
  if (!slugSnap.empty) {
    return slugSnap.docs[0].id;
  }

  if (idOrSlug !== decoded) {
    const rawSlugSnap = await db.collection('products').where('slug', '==', idOrSlug).limit(1).get();
    if (!rawSlugSnap.empty) {
      return rawSlugSnap.docs[0].id;
    }
  }

  const allSnap = await db.collection('products').get();
  const targetLower = decoded.toLowerCase();
  const found = allSnap.docs.find((d) => {
    const data = d.data() as any;
    const prodSlug = (data.slug || '').toLowerCase().trim();
    return prodSlug === targetLower || d.id === decoded || d.id === idOrSlug || data.id === idOrSlug;
  });
  return found ? found.id : null;
}

export interface ExternalPricingPayload {
  variantQuantityTiers?: Record<string, QuantityTier[]>;
  priceMatrix?: PriceMatrixConfig;
  variants?: ProductVariantItem[];
  artworkTemplates?: ArtworkTemplateRow[];
  profitTable?: ProfitTableConfig;
  specTable?: ProductSpecTable;
}

export async function saveProductPricingData(
  productId: string,
  pricingData: ExternalPricingPayload
): Promise<void> {
  if (!productId) return;
  const db = await getAdminDb();
  const targetDocId = (await resolveProductDocId(productId)) || productId;
  const cleanData = cleanFirestoreData(pricingData);
  await db
    .collection('products')
    .doc(targetDocId)
    .collection('pricingData')
    .doc('default')
    .set(cleanData, { merge: true });
}

export async function getProductPricingData(
  productId: string
): Promise<ExternalPricingPayload | null> {
  if (!productId) return null;
  const db = await getAdminDb();
  const targetDocId = (await resolveProductDocId(productId)) || productId;
  const subSnap = await db
    .collection('products')
    .doc(targetDocId)
    .collection('pricingData')
    .doc('default')
    .get();

  if (!subSnap.exists) {
    return null;
  }

  const data = subSnap.data() as any;
  return {
    variantQuantityTiers: data.variantQuantityTiers,
    priceMatrix: data.priceMatrix,
    variants: data.variants,
    artworkTemplates: data.artworkTemplates,
    profitTable: data.profitTable,
    specTable: data.specTable,
  };
}

export async function getProducts(
  category?: string,
  includeInactive: boolean = false
): Promise<Product[]> {
  const db = await getAdminDb();
  const snap = category
    ? await db.collection('products').where('category', '==', category).get()
    : await db.collection('products').get();

  const products = snap.docs.map((d) => {
    const data = d.data() as any;
    const { variantQuantityTiers, priceMatrix, specTable, ...summary } = data;
    return {
      id: d.id,
      ...summary,
      title: data.title || '',
      category: data.category || '',
      subcategory: data.subcategory || '',
      price: typeof data.price === 'number' ? data.price : Number(data.price) || 0,
    };
  }) as Product[];

  return includeInactive ? products : products.filter((p) => p.isActive !== false);
}

export async function getProductById(idOrSlug: string): Promise<Product | null> {
  if (!idOrSlug) return null;
  const db = await getAdminDb();
  const decoded = decodeURIComponent(idOrSlug).trim();
  let resolvedProduct: Product | null = null;

  const slugSnap = await db.collection('products').where('slug', '==', decoded).limit(1).get();
  if (!slugSnap.empty) {
    const firstDoc = slugSnap.docs[0];
    resolvedProduct = { id: firstDoc.id, ...firstDoc.data() } as Product;
  }

  if (!resolvedProduct && idOrSlug !== decoded) {
    const rawSlugSnap = await db.collection('products').where('slug', '==', idOrSlug).limit(1).get();
    if (!rawSlugSnap.empty) {
      const firstDoc = rawSlugSnap.docs[0];
      resolvedProduct = { id: firstDoc.id, ...firstDoc.data() } as Product;
    }
  }

  if (!resolvedProduct) {
    const directSnap = await db.collection('products').doc(decoded).get();
    if (directSnap.exists) {
      resolvedProduct = { id: directSnap.id, ...directSnap.data() } as Product;
    }
  }

  if (!resolvedProduct) {
    const allSnap = await db.collection('products').get();
    const targetLower = decoded.toLowerCase();
    for (const d of allSnap.docs) {
      const data = d.data() as any;
      const prodSlug = (data.slug || '').toLowerCase().trim();
      if (prodSlug === targetLower || d.id === decoded || d.id === idOrSlug) {
        resolvedProduct = { id: d.id, ...data } as Product;
        break;
      }
    }
  }

  if (resolvedProduct) {
    const productId = resolvedProduct.id || resolvedProduct.slug;
    if (
      resolvedProduct.pricingDataExternal ||
      (!resolvedProduct.variantQuantityTiers && !resolvedProduct.priceMatrix)
    ) {
      const externalPricing = await getProductPricingData(productId);
      if (externalPricing) {
        if (externalPricing.variantQuantityTiers) {
          resolvedProduct.variantQuantityTiers = externalPricing.variantQuantityTiers;
        }
        if (externalPricing.priceMatrix) {
          resolvedProduct.priceMatrix = externalPricing.priceMatrix;
        }
        if (externalPricing.variants) {
          resolvedProduct.variants = externalPricing.variants;
        }
        if (externalPricing.artworkTemplates) {
          resolvedProduct.artworkTemplates = externalPricing.artworkTemplates;
        }
        if (externalPricing.profitTable) {
          resolvedProduct.profitTable = externalPricing.profitTable;
        }
        if (externalPricing.specTable) {
          resolvedProduct.specTable = externalPricing.specTable;
        }
        if (externalPricing.specTable) {
          resolvedProduct.specTable = externalPricing.specTable;
        }
      }
    }
  }

  return resolvedProduct;
}

export async function createProduct(productInput: ProductInput): Promise<Product> {
  const db = await getAdminDb();
  const slug = productInput.slug || slugify(productInput.title);

  let safeQuantityTiers = productInput.quantityTiers;
  if (typeof safeQuantityTiers === 'string') {
    try {
      safeQuantityTiers = JSON.parse(safeQuantityTiers);
    } catch {}
  }

  const variantKeysCount = productInput.variantQuantityTiers
    ? Object.keys(productInput.variantQuantityTiers).length
    : 0;
  const hasExtendedLargeData =
    (productInput.variants?.length || 0) > 10 ||
    (productInput.artworkTemplates?.length || 0) > 10 ||
    (productInput.profitTable?.rows?.length || 0) > 10 ||
    (productInput.specTable?.rows?.length || 0) > 8;
  const isLargePricingData =
    variantKeysCount > 5 ||
    Boolean(productInput.priceMatrix) ||
    hasExtendedLargeData ||
    Boolean(productInput.pricingDataExternal);

  const newProduct: Product = {
    ...productInput,
    quantityTiers: Array.isArray(safeQuantityTiers) ? safeQuantityTiers : productInput.quantityTiers,
    slug,
    pricingDataExternal: isLargePricingData ? true : productInput.pricingDataExternal,
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };

  const pricingPayload: ExternalPricingPayload = {
    variantQuantityTiers: productInput.variantQuantityTiers,
    priceMatrix: productInput.priceMatrix,
    variants: hasExtendedLargeData ? productInput.variants : undefined,
    artworkTemplates: hasExtendedLargeData ? productInput.artworkTemplates : undefined,
    profitTable: hasExtendedLargeData ? productInput.profitTable : undefined,
    specTable: hasExtendedLargeData ? productInput.specTable : undefined,
  };

  if (isLargePricingData) {
    delete (newProduct as any).variantQuantityTiers;
    delete (newProduct as any).priceMatrix;
    if (hasExtendedLargeData) {
      delete (newProduct as any).variants;
      delete (newProduct as any).artworkTemplates;
      delete (newProduct as any).profitTable;
      delete (newProduct as any).specTable;
    }
  }

  const cleanData = cleanFirestoreData(newProduct);
  const docRef = await db.collection('products').add(cleanData);
  newProduct.id = docRef.id;

  if (isLargePricingData) {
    await db
      .collection('products')
      .doc(docRef.id)
      .collection('pricingData')
      .doc('default')
      .set(cleanFirestoreData(pricingPayload), { merge: true });
    newProduct.variantQuantityTiers = pricingPayload.variantQuantityTiers;
    newProduct.priceMatrix = pricingPayload.priceMatrix;
    if (pricingPayload.variants) newProduct.variants = pricingPayload.variants;
    if (pricingPayload.artworkTemplates) newProduct.artworkTemplates = pricingPayload.artworkTemplates;
    if (pricingPayload.profitTable) newProduct.profitTable = pricingPayload.profitTable;
    if (pricingPayload.specTable) newProduct.specTable = pricingPayload.specTable;
  }

  await syncSearchIndexForProductServer(newProduct).catch(() => {});

  return newProduct;
}

export async function updateProduct(
  id: string,
  updates: Partial<Product>
): Promise<Product | null> {
  const db = await getAdminDb();

  let safeQuantityTiers = updates.quantityTiers;
  if (typeof safeQuantityTiers === 'string') {
    try {
      safeQuantityTiers = JSON.parse(safeQuantityTiers);
    } catch {}
  }

  const payload: any = {
    ...updates,
    ...(safeQuantityTiers !== undefined
      ? { quantityTiers: Array.isArray(safeQuantityTiers) ? safeQuantityTiers : updates.quantityTiers }
      : {}),
    updatedAt: Date.now(),
  };

  const isDiscountCleared = updates.discountedPrice === null;
  const isVariantTiersCleared =
    updates.variantQuantityTiers === null ||
    (updates.variantQuantityTiers !== undefined &&
      typeof updates.variantQuantityTiers === 'object' &&
      Object.keys(updates.variantQuantityTiers).length === 0);

  const hasVariantsInUpdate = updates.variantQuantityTiers !== undefined;
  const hasMatrixInUpdate = updates.priceMatrix !== undefined;
  const variantKeysCount = updates.variantQuantityTiers
    ? Object.keys(updates.variantQuantityTiers).length
    : 0;
  const hasExtendedLarge =
    (updates.variants?.length || 0) > 10 ||
    (updates.artworkTemplates?.length || 0) > 10 ||
    (updates.profitTable?.rows?.length || 0) > 10 ||
    (updates.specTable?.rows?.length || 0) > 8;
  const isLargePricing =
    variantKeysCount > 5 ||
    Boolean(updates.priceMatrix) ||
    hasExtendedLarge ||
    updates.pricingDataExternal === true;

  const targetDocId = await resolveProductDocId(id);
  if (!targetDocId) {
    return null;
  }

  // Check if the existing product already stores pricing in the external subcollection
  const existingDocSnap = await db.collection('products').doc(targetDocId).get();
  const existingData = (existingDocSnap.data() as any) || {};
  const alreadyExternal = Boolean(existingData.pricingDataExternal);

  const shouldUseExternal = isLargePricing || alreadyExternal;
  const hasExternalFieldsInUpdate =
    hasVariantsInUpdate ||
    hasMatrixInUpdate ||
    updates.variants !== undefined ||
    updates.artworkTemplates !== undefined ||
    updates.profitTable !== undefined ||
    updates.specTable !== undefined;

  if (shouldUseExternal && hasExternalFieldsInUpdate) {
    payload.pricingDataExternal = true;
    const pricingPayload: any = {};
    if (hasVariantsInUpdate) pricingPayload.variantQuantityTiers = updates.variantQuantityTiers;
    if (hasMatrixInUpdate) pricingPayload.priceMatrix = updates.priceMatrix;
    if (updates.variants !== undefined) pricingPayload.variants = updates.variants;
    if (updates.artworkTemplates !== undefined) pricingPayload.artworkTemplates = updates.artworkTemplates;
    if (updates.profitTable !== undefined) pricingPayload.profitTable = updates.profitTable;
    if (updates.specTable !== undefined) pricingPayload.specTable = updates.specTable;

    await db
      .collection('products')
      .doc(targetDocId)
      .collection('pricingData')
      .doc('default')
      .set(cleanFirestoreData(pricingPayload), { merge: true });

    delete payload.variantQuantityTiers;
    delete payload.priceMatrix;
    if (hasExtendedLarge || (alreadyExternal && updates.variants !== undefined && (updates.variants.length || 0) > 10)) {
      delete payload.variants;
      delete payload.artworkTemplates;
      delete payload.profitTable;
      delete payload.specTable;
    }
  }

  const cleanData: any = cleanFirestoreData(payload);
  if (isDiscountCleared || isVariantTiersCleared) {
    const FieldValue = await getAdminFieldValue();
    if (isDiscountCleared) {
      cleanData.discountedPrice = FieldValue.delete();
    }
    if (isVariantTiersCleared) {
      cleanData.variantQuantityTiers = FieldValue.delete();
    }
  }

  await db.collection('products').doc(targetDocId).update(cleanData);
  const updatedSnap = await db.collection('products').doc(targetDocId).get();
  const updatedProduct: Product = !updatedSnap.exists
    ? ({ id: targetDocId, ...payload } as Product)
    : ({
        id: updatedSnap.id,
        ...updatedSnap.data(),
        ...(updates.variants !== undefined ? { variants: updates.variants } : {}),
      } as Product);
  await syncSearchIndexForProductServer(updatedProduct).catch(() => {});
  return updatedProduct;
}

export async function submitInquiry(
  inquiry: Omit<Inquiry, 'id' | 'createdAt'>
): Promise<{ success: boolean; id?: string }> {
  const db = await getAdminDb();
  const payload = cleanFirestoreData({
    ...inquiry,
    status: inquiry.status || 'pending',
    createdAt: Date.now(),
  });
  const docRef = await db.collection('inquiries').add(payload);
  return { success: true, id: docRef.id };
}

export async function getReviews(): Promise<ReviewItem[]> {
  const db = await getAdminDb();
  const snap = await db.collection('reviews').get();
  const reviews: ReviewItem[] = snap.docs.map((d) => ({
    ...(d.data() as any),
    id: d.id,
  }));
  reviews.sort(
    (a, b) => (a.order ?? 999) - (b.order ?? 999) || (b.createdAt || 0) - (a.createdAt || 0)
  );
  return reviews;
}

export async function createReview(input: ReviewInput): Promise<ReviewItem> {
  const db = await getAdminDb();
  const payload: any = {
    ...input,
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
  delete payload.id;
  const cleanData = cleanFirestoreData(payload);
  const docRef = await db.collection('reviews').add(cleanData);
  return {
    id: docRef.id,
    ...cleanData,
  } as ReviewItem;
}

export async function updateReview(
  id: string,
  updates: Partial<ReviewItem>
): Promise<ReviewItem | null> {
  const db = await getAdminDb();
  const payload: any = {
    ...updates,
    updatedAt: Date.now(),
  };
  delete payload.id;
  const cleanData = cleanFirestoreData(payload);

  const directRef = db.collection('reviews').doc(id);
  const directSnap = await directRef.get();

  if (directSnap.exists) {
    await directRef.update(cleanData);
    return { id: directSnap.id, ...directSnap.data(), ...cleanData } as ReviewItem;
  }

  const legacySnap = await db.collection('reviews').where('id', '==', id).get();
  if (legacySnap.empty) {
    return null;
  }

  let updatedDoc: ReviewItem | null = null;
  for (const d of legacySnap.docs) {
    await db.collection('reviews').doc(d.id).update(cleanData);
    updatedDoc = { id: d.id, ...d.data(), ...cleanData } as ReviewItem;
  }
  return updatedDoc;
}

export async function deleteReview(id: string): Promise<boolean> {
  const db = await getAdminDb();
  const directRef = db.collection('reviews').doc(id);
  const directSnap = await directRef.get();
  if (directSnap.exists) {
    await directRef.delete();
  }

  const legacySnap = await db.collection('reviews').where('id', '==', id).get();
  for (const d of legacySnap.docs) {
    await db.collection('reviews').doc(d.id).delete();
  }

  return true;
}

export async function getSiteSettingsServer(): Promise<SiteSettings> {
  try {
    if (!hasAdminSdkCredentials()) {
      return DEFAULT_SITE_SETTINGS;
    }
    const db = await getAdminDb();
    const snap = await db.collection('site_settings').doc('main').get();
    if (!snap.exists) {
      return DEFAULT_SITE_SETTINGS;
    }
    const data = snap.data() as Partial<SiteSettings>;
    return {
      ...DEFAULT_SITE_SETTINGS,
      ...data,
      emails: { ...DEFAULT_SITE_SETTINGS.emails, ...(data.emails || {}) },
      socialLinks: { ...DEFAULT_SITE_SETTINGS.socialLinks, ...(data.socialLinks || {}) },
      footerLinks: { ...DEFAULT_SITE_SETTINGS.footerLinks, ...(data.footerLinks || {}) },
      seo: { ...DEFAULT_SITE_SETTINGS.seo, ...(data.seo || {}) },
      tradePromo: {
        ...DEFAULT_SITE_SETTINGS.tradePromo,
        ...(data.tradePromo || {}),
        enabled: data.tradePromo?.enabled ?? DEFAULT_SITE_SETTINGS.tradePromo?.enabled ?? false,
      },
      pageContents: {
        ...DEFAULT_SITE_SETTINGS.pageContents,
        ...(data.pageContents || {}),
      },
    };
  } catch (err) {
    console.warn('getSiteSettingsServer fallback to defaults:', err);
    return DEFAULT_SITE_SETTINGS;
  }
}

export async function updateSiteSettingsServer(updates: Partial<SiteSettings>): Promise<SiteSettings> {
  const db = await getAdminDb();
  const current = await getSiteSettingsServer();
  const merged: SiteSettings = {
    ...current,
    ...updates,
    emails: { ...current.emails, ...(updates.emails || {}) },
    socialLinks: { ...current.socialLinks, ...(updates.socialLinks || {}) },
    footerLinks: { ...current.footerLinks, ...(updates.footerLinks || {}) },
    seo: { ...current.seo, ...(updates.seo || {}) },
    tradePromo: {
      ...current.tradePromo,
      ...(updates.tradePromo || {}),
      enabled: updates.tradePromo?.enabled ?? current.tradePromo?.enabled ?? false,
    },
    pageContents: {
      ...current.pageContents,
      ...(updates.pageContents || {}),
    },
    updatedAt: Date.now(),
  };
  await db.collection('site_settings').doc('main').set(cleanFirestoreData(merged), { merge: true });
  return merged;
}

export async function logAdminAudit(entry: {
  action: string;
  identity: string;
  slug?: string;
  productCount?: number;
  dryRun?: boolean;
  summary: string;
  clientIp?: string;
}): Promise<void> {
  try {
    if (!hasAdminSdkCredentials()) {
      console.warn('[AdminAudit]', entry.action, entry.identity, entry.summary);
      return;
    }
    const db = await getAdminDb();
    await db.collection('admin_audit_logs').add(
      cleanFirestoreData({
        ...entry,
        timestamp: Date.now(),
        dateIso: new Date().toISOString(),
        createdAt: Date.now(),
      })
    );
  } catch (err) {
    console.warn('Could not write admin audit log via Admin SDK:', err);
  }
}

export async function getNavigationServer(includeInactive: boolean = false): Promise<NavItem[]> {
  try {
    if (!hasAdminSdkCredentials()) return [];
    const db = await getAdminDb();
    const snap = await db.collection('navigation').get();
    const items = snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<NavItem, 'id'>),
    })) as NavItem[];
    return items
      .filter((item) => includeInactive || item.isActive !== false)
      .sort((a, b) => (a.order ?? 99) - (b.order ?? 99));
  } catch (err) {
    console.warn('getNavigationServer fallback empty:', err);
    return [];
  }
}

export async function saveNavItemServer(input: NavItem): Promise<NavItem> {
  const db = await getAdminDb();
  const docId = input.id && input.id.trim() ? input.id.trim() : slugify(input.label) || `nav-${Date.now()}`;
  const clean = cleanFirestoreData({
    ...input,
    id: docId,
  });
  await db.collection('navigation').doc(docId).set(clean, { merge: false });
  return { ...input, id: docId };
}

export async function deleteNavItemServer(id: string): Promise<void> {
  const db = await getAdminDb();
  await db.collection('navigation').doc(id).delete();
}

export async function getFaqsServer(includeInactive: boolean = false): Promise<FaqItem[]> {
  try {
    if (!hasAdminSdkCredentials()) return [];
    const db = await getAdminDb();
    const snap = await db.collection('faqs').get();
    const items = snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<FaqItem, 'id'>),
    })) as FaqItem[];
    return items
      .filter((item) => includeInactive || item.isActive !== false)
      .sort((a, b) => (a.order ?? 99) - (b.order ?? 99));
  } catch (err) {
    console.warn('getFaqsServer fallback empty:', err);
    return [];
  }
}

export async function saveFaqServer(input: FaqItem): Promise<FaqItem> {
  const db = await getAdminDb();
  const payload = cleanFirestoreData({
    question: input.question,
    answerHtml: input.answerHtml,
    category: input.category || 'Ordering',
    order: typeof input.order === 'number' ? input.order : 99,
    isActive: input.isActive !== false,
    showOnHomepage: Boolean(input.showOnHomepage),
  });
  if (input.id && input.id.trim()) {
    await db.collection('faqs').doc(input.id.trim()).set(payload, { merge: true });
    return { ...input, id: input.id.trim() };
  }
  const ref = await db.collection('faqs').add(payload);
  return { ...input, id: ref.id };
}

export async function deleteFaqServer(id: string): Promise<void> {
  const db = await getAdminDb();
  await db.collection('faqs').doc(id).delete();
}

export async function getPagesServer(includeInactive: boolean = false): Promise<CmsPage[]> {
  try {
    if (!hasAdminSdkCredentials()) return [];
    const db = await getAdminDb();
    const snap = await db.collection('pages').get();
    const items = snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<CmsPage, 'id'>),
    })) as CmsPage[];
    return items.filter((item) => includeInactive || item.isActive !== false);
  } catch (err) {
    console.warn('getPagesServer fallback empty:', err);
    return [];
  }
}

export async function getPageBySlugServer(slug: string): Promise<CmsPage | null> {
  if (!slug) return null;
  const pages = await getPagesServer(false);
  const target = slug.replace(/^\/+/, '').toLowerCase();
  return pages.find((p) => (p.slug || p.id || '').replace(/^\/+/, '').toLowerCase() === target) || null;
}

export async function savePageServer(input: CmsPageInput & { id?: string }): Promise<CmsPage> {
  const db = await getAdminDb();
  const cleanSlug = (input.slug || slugify(input.title) || `page-${Date.now()}`).replace(/^\/+/, '');
  const docId = input.id && input.id.trim() ? input.id.trim() : cleanSlug;
  const payload = cleanFirestoreData({
    slug: cleanSlug,
    title: input.title,
    breadcrumbLabel: input.breadcrumbLabel || input.title,
    blocks: Array.isArray(input.blocks) ? input.blocks : [],
    metaTitle: input.metaTitle || '',
    metaDescription: input.metaDescription || '',
    isActive: input.isActive !== false,
    updatedAt: Date.now(),
  });
  await db.collection('pages').doc(docId).set(payload, { merge: false });
  return { ...payload, id: docId } as CmsPage;
}

export async function deletePageServer(id: string): Promise<void> {
  const db = await getAdminDb();
  await db.collection('pages').doc(id).delete();
}

export async function getFinishLibraryServer(): Promise<FinishLibraryItem[]> {
  try {
    if (!hasAdminSdkCredentials()) return [];
    const db = await getAdminDb();
    const snap = await db.collection('finish_library').get();
    const items = snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<FinishLibraryItem, 'id'>),
    })) as FinishLibraryItem[];
    return items.sort((a, b) => (a.order ?? 99) - (b.order ?? 99));
  } catch (err) {
    console.warn('getFinishLibraryServer fallback empty:', err);
    return [];
  }
}

export async function saveFinishLibraryItemServer(
  input: FinishLibraryItem
): Promise<FinishLibraryItem> {
  const db = await getAdminDb();
  const payload = cleanFirestoreData({
    name: input.name,
    description: input.description || '',
    diagramUrl: input.diagramUrl || '',
    surchargeType: input.surchargeType || 'none',
    surchargeValue:
      typeof input.surchargeValue === 'number' ? input.surchargeValue : undefined,
    order: typeof input.order === 'number' ? input.order : 99,
    updatedAt: Date.now(),
  });
  if (input.id && input.id.trim()) {
    await db.collection('finish_library').doc(input.id.trim()).set(payload, { merge: true });
    return { ...input, id: input.id.trim() };
  }
  const ref = await db.collection('finish_library').add({
    ...payload,
    createdAt: Date.now(),
  });
  return { ...input, id: ref.id };
}

export async function deleteFinishLibraryItemServer(id: string): Promise<void> {
  const db = await getAdminDb();
  await db.collection('finish_library').doc(id).delete();
}

export async function getSearchIndexServer(): Promise<SearchIndexEntry[]> {
  try {
    if (!hasAdminSdkCredentials()) return [];
    const db = await getAdminDb();
    const snap = await db.collection('search_index').get();
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<SearchIndexEntry, 'id'>),
    })) as SearchIndexEntry[];
  } catch (err) {
    console.warn('getSearchIndexServer fallback empty:', err);
    return [];
  }
}

export async function syncSearchIndexForProductServer(product: Product): Promise<void> {
  if (!hasAdminSdkCredentials()) return;
  const db = await getAdminDb();
  const docId = product.id || product.slug;
  if (!docId) return;
  if (product.isActive === false) {
    await db.collection('search_index').doc(docId).delete().catch(() => {});
    return;
  }
  const entry: SearchIndexEntry = {
    id: docId,
    title: product.title,
    slug: product.slug,
    category: product.category || '',
    kind: product.kind === 'material' ? 'material' : 'product',
    imageUrl: product.card?.imageUrl || product.tileImageUrl || product.imageUrl || '',
    cardPriceLabel: formatCardPriceLabel(product),
    shortDescription: (product.description || '').slice(0, 180),
  };
  await db.collection('search_index').doc(docId).set(cleanFirestoreData(entry), { merge: true });
}

export async function deleteSearchIndexForProductServer(idOrSlug: string): Promise<void> {
  if (!hasAdminSdkCredentials() || !idOrSlug) return;
  const db = await getAdminDb();
  await db.collection('search_index').doc(idOrSlug).delete().catch(() => {});
}

export async function getBlogPostsServer(includeDrafts: boolean = false): Promise<BlogPost[]> {
  try {
    if (!hasAdminSdkCredentials()) return [];
    const db = await getAdminDb();
    const snap = await db.collection('posts').get();
    const items = snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<BlogPost, 'id'>),
    })) as BlogPost[];
    return items
      .filter((p) => includeDrafts || p.isPublished !== false)
      .sort((a, b) => (b.publishedAt || 0) - (a.publishedAt || 0));
  } catch (err) {
    console.warn('getBlogPostsServer fallback empty:', err);
    return [];
  }
}

export async function getBlogPostBySlugServer(slug: string): Promise<BlogPost | null> {
  if (!slug) return null;
  const posts = await getBlogPostsServer(false);
  const norm = decodeURIComponent(slug).trim().toLowerCase();
  return posts.find((p) => (p.slug || p.id || '').toLowerCase() === norm) || null;
}

export async function saveBlogPostServer(input: BlogPost): Promise<BlogPost> {
  const db = await getAdminDb();
  const cleanSlug = (input.slug || slugify(input.title) || `post-${Date.now()}`).replace(/^\/+/, '');
  const docId = input.id && input.id.trim() ? input.id.trim() : cleanSlug;
  const payload = cleanFirestoreData({
    title: input.title,
    slug: cleanSlug,
    excerpt: input.excerpt || '',
    coverUrl: input.coverUrl || '',
    html: input.html || '',
    publishedAt: typeof input.publishedAt === 'number' && input.publishedAt > 0 ? input.publishedAt : Date.now(),
    isPublished: input.isPublished !== false,
    updatedAt: Date.now(),
  });
  await db.collection('posts').doc(docId).set(payload, { merge: true });
  return { ...payload, id: docId } as BlogPost;
}

export async function deleteBlogPostServer(id: string): Promise<void> {
  const db = await getAdminDb();
  await db.collection('posts').doc(id).delete();
}
