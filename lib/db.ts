import {
  collection,
  getDocs,
  getDoc,
  doc,
  addDoc,
  updateDoc,
  deleteDoc,
  setDoc,
  query,
  where,
  deleteField,
} from 'firebase/firestore';
import { db, isConfigured } from './firebase';
import {
  Product,
  CategoryConfig,
  FinishLibraryItem,
  Inquiry,
  ProductInput,
  HeroSlide,
  DynamicSection,
  DynamicSectionInput,
  ReviewItem,
  ReviewInput,
  ArtworkGuide,
  ArtworkGuideInput,
  PriceMatrixConfig,
  QuantityTier,
  ProductVariantItem,
  ArtworkTemplateRow,
  ProfitTableConfig,
  ProductSpecTable,
  SiteSettings,
} from './types';
import { DEFAULT_SITE_SETTINGS } from './siteSettings';
import {
  INITIAL_CATEGORIES,
  SEED_PRODUCTS,
  DEFAULT_HERO_SLIDES,
  DEFAULT_ARTWORK_GUIDES,
  DUMMY_CATEGORY_NAMES,
  DUMMY_PRODUCT_IDS,
} from './data';
import { cleanFirestoreData, slugify } from './utils';

export { cleanFirestoreData };


// Helper to get local stored products if offline or for immediate synchronous hydration
export function getLocalProducts(): Product[] {
  if (typeof window === 'undefined') return [];
  try {
    const data = localStorage.getItem('sign_today_products');
    if (data) {
      const parsed = JSON.parse(data);
      if (Array.isArray(parsed)) {
        return parsed;
      }
    }
  } catch {}
  return [];
}

export function saveLocalProducts(products: Product[]) {
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem('sign_today_products', JSON.stringify(products));
      window.dispatchEvent(new CustomEvent('sign_today_products_updated', { detail: products }));
    } catch {}
  }
}

export function getDeletedCategories(): Set<string> {
  if (typeof window === 'undefined') return new Set();
  try {
    const data = localStorage.getItem('sign_today_deleted_categories');
    if (data) {
      const arr = JSON.parse(data);
      if (Array.isArray(arr)) {
        return new Set(arr.map((s) => String(s).toLowerCase().trim()));
      }
    }
  } catch {}
  return new Set();
}

export function saveDeletedCategories(deleted: Set<string>) {
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem('sign_today_deleted_categories', JSON.stringify(Array.from(deleted)));
    } catch {}
  }
}

export function getLocalCategories(): CategoryConfig[] {
  const deletedSet = getDeletedCategories();

  if (typeof window === 'undefined') {
    return [];
  }

  try {
    const data = localStorage.getItem('sign_today_categories');
    if (data !== null) {
      const parsed = JSON.parse(data);
      if (Array.isArray(parsed)) {
        return parsed
          .filter(
            (c: any) =>
              c &&
              c.name &&
              typeof c.name === 'string' &&
              c.name.toLowerCase() !== 'printing' &&
              c.name.toLowerCase() !== 'clothing' &&
              !deletedSet.has(c.name.toLowerCase().trim())
          )
          .map((c: any) => ({
            id: c.id,
            name: c.name || '',
            slug: c.slug || slugify(c.name || ''),
            kind: c.kind === 'material' ? ('material' as const) : ('product' as const),
            parentId: c.parentId || '',
            breadcrumbLabel: c.breadcrumbLabel || '',
            introHtml: c.introHtml || '',
            order: typeof c.order === 'number' ? c.order : 99,
            description: c.description || '',
            imageUrl: c.imageUrl || '',
            metaTitle: c.metaTitle || '',
            metaDescription: c.metaDescription || '',
            subcategories: Array.isArray(c.subcategories) ? c.subcategories : [],
            subcategoryColumns:
              c.subcategoryColumns && typeof c.subcategoryColumns === 'object'
                ? c.subcategoryColumns
                : {},
            subcategoryImages:
              c.subcategoryImages && typeof c.subcategoryImages === 'object'
                ? c.subcategoryImages
                : {},
            isBestSeller: Boolean(c.isBestSeller),
            navOrder: typeof c.navOrder === 'number' ? c.navOrder : 99,
            showInNav: c.showInNav !== undefined ? Boolean(c.showInNav) : true,
            navSide: c.navSide === 'right' ? 'right' : 'left',
            menuGroups: Array.isArray(c.menuGroups) ? c.menuGroups : [],
          }));
      }
    }
  } catch {}

  return [];
}

export function saveLocalCategories(cats: CategoryConfig[]) {
  if (typeof window !== 'undefined') {
    try {
      const deletedSet = getDeletedCategories();
      const sanitized = cats.filter((c) => c && c.name && !deletedSet.has(c.name.toLowerCase().trim()));
      localStorage.setItem('sign_today_categories_initialized', 'true');
      localStorage.setItem('sign_today_categories', JSON.stringify(sanitized));
      window.dispatchEvent(new CustomEvent('sign_today_categories_updated', { detail: sanitized }));
    } catch {}
  }
}

function getLocalInquiries(): Inquiry[] {
  if (typeof window === 'undefined') return [];
  try {
    const data = localStorage.getItem('sign_today_inquiries');
    if (data) {
      return JSON.parse(data);
    }
  } catch {}
  return [];
}

function saveLocalInquiries(inquiries: Inquiry[]) {
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem('sign_today_inquiries', JSON.stringify(inquiries));
    } catch {}
  }
}

// ---------------- PRODUCTS CRUD ----------------

let memoryProducts: { data: Product[]; timestamp: number } | null = null;
export interface ExternalPricingData {
  variantQuantityTiers?: Record<string, QuantityTier[]>;
  priceMatrix?: PriceMatrixConfig;
  variants?: ProductVariantItem[];
  artworkTemplates?: ArtworkTemplateRow[];
  profitTable?: ProfitTableConfig;
  specTable?: ProductSpecTable;
}
const memoryPricingCache: Map<string, { data: ExternalPricingData; timestamp: number }> = new Map();
const MEMORY_CACHE_TTL_MS = 60 * 1000; // 60 seconds

export function invalidateProductsCache() {
  memoryProducts = null;
  memoryPricingCache.clear();
}

/**
 * Process 3: Saves variant tables, variants, templates, profit tables, and price matrix to a subcollection
 * avoiding Firestore 1 MB document limits.
 */
export async function saveProductPricingData(
  productId: string,
  pricingData: ExternalPricingData
): Promise<void> {
  if (!productId) return;

  if (isConfigured && db) {
    try {
      let targetDocId = productId;
      const cleanData = cleanFirestoreData(pricingData);
      let subRef = doc(db, 'products', targetDocId, 'pricingData', 'default');

      // Check if targetDocId exists as a direct doc; if not, resolve slug
      const parentSnap = await getDoc(doc(db, 'products', targetDocId));
      if (!parentSnap.exists()) {
        const qSlug = query(collection(db, 'products'), where('slug', '==', productId));
        const snapSlug = await getDocs(qSlug);
        if (!snapSlug.empty) {
          targetDocId = snapSlug.docs[0].id;
          subRef = doc(db, 'products', targetDocId, 'pricingData', 'default');
        }
      }

      await setDoc(subRef, cleanData, { merge: true });
      memoryPricingCache.set(productId, { data: pricingData, timestamp: Date.now() });
      memoryPricingCache.set(targetDocId, { data: pricingData, timestamp: Date.now() });
    } catch (err) {
      console.error(`Firestore saveProductPricingData failed for ${productId}:`, err);
      throw err;
    }
  } else {
    memoryPricingCache.set(productId, { data: pricingData, timestamp: Date.now() });
  }

  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(`sign_today_pricing_${productId}`, JSON.stringify(pricingData));
    } catch {}
  }
}

/**
 * Process 3: Loads variant tables, variants, templates, profit tables, and price matrix from the subcollection on demand.
 */
export async function getProductPricingData(
  productId: string
): Promise<ExternalPricingData | null> {
  if (!productId) return null;

  const cached = memoryPricingCache.get(productId);
  if (cached && Date.now() - cached.timestamp < MEMORY_CACHE_TTL_MS) {
    return cached.data;
  }

  if (isConfigured && db) {
    try {
      let targetDocId = productId;
      let subRef = doc(db, 'products', targetDocId, 'pricingData', 'default');
      let subSnap = await getDoc(subRef);

      // If doc does not exist, productId might be a slug rather than a doc ID
      if (!subSnap.exists()) {
        const qSlug = query(collection(db, 'products'), where('slug', '==', productId));
        const snapSlug = await getDocs(qSlug);
        if (!snapSlug.empty) {
          targetDocId = snapSlug.docs[0].id;
          subRef = doc(db, 'products', targetDocId, 'pricingData', 'default');
          subSnap = await getDoc(subRef);
        }
      }

      if (subSnap.exists()) {
        const data = subSnap.data() as any;
        memoryPricingCache.set(productId, { data, timestamp: Date.now() });
        memoryPricingCache.set(targetDocId, { data, timestamp: Date.now() });
        return data;
      }
    } catch (err) {
      console.warn(`Firestore getProductPricingData failed for ${productId}:`, err);
    }
  }

  if (typeof window !== 'undefined') {
    try {
      const local = localStorage.getItem(`sign_today_pricing_${productId}`);
      if (local) {
        const parsed = JSON.parse(local);
        memoryPricingCache.set(productId, { data: parsed, timestamp: Date.now() });
        return parsed;
      }
    } catch {}
  }

  return null;
}

/**
 * Process 3: Product list screens load only the product summary, not large variant tables.
 */
export async function getProducts(category?: string, includeInactive: boolean = false): Promise<Product[]> {
  const now = Date.now();
  if (!category && memoryProducts && now - memoryProducts.timestamp < MEMORY_CACHE_TTL_MS) {
    return includeInactive
      ? memoryProducts.data
      : memoryProducts.data.filter((p) => p.isActive !== false);
  }

  if (isConfigured && db) {
    try {
      const q = collection(db, 'products');
      let snap;
      if (category) {
        snap = await getDocs(query(q, where('category', '==', category)));
      } else {
        snap = await getDocs(q);
      }

      const products = snap.docs.map((d) => {
        const data = d.data() as any;
        // Strip heavy variant tables from list calls for instant loading and minimal bandwidth
        const { variantQuantityTiers, priceMatrix, ...summary } = data;
        return {
          id: d.id,
          ...summary,
          title: data.title || '',
          category: data.category || '',
          subcategory: data.subcategory || '',
          price: typeof data.price === 'number' ? data.price : Number(data.price) || 0,
        };
      }) as Product[];
      if (!category && Array.isArray(products) && products.length > 0) {
        memoryProducts = { data: products, timestamp: now };
        saveLocalProducts(products);
      }
      return includeInactive
        ? products
        : products.filter((p) => p.isActive !== false);
    } catch (error) {
      console.warn('Firestore fetch products failed, using local fallback:', error);
    }
  }

  const local = getLocalProducts();
  const source = includeInactive ? local : local.filter((p) => p.isActive !== false);
  if (category) {
    return source.filter((p) => p.category.toLowerCase() === category.toLowerCase());
  }
  return source;
}

/**
 * Process 3: getProductById loads full pricing data on demand (from subcollection if external).
 */
export async function getProductById(idOrSlug: string): Promise<Product | null> {
  if (!idOrSlug) return null;
  const decoded = decodeURIComponent(idOrSlug).trim();

  let resolvedProduct: Product | null = null;

  if (isConfigured && db) {
    try {
      // 1. Slug query check first
      const qSlug = query(collection(db, 'products'), where('slug', '==', decoded));
      const snapSlug = await getDocs(qSlug);
      if (!snapSlug.empty) {
        const firstDoc = snapSlug.docs[0];
        resolvedProduct = { id: firstDoc.id, ...firstDoc.data() } as Product;
      }

      if (!resolvedProduct && idOrSlug !== decoded) {
        const qRaw = query(collection(db, 'products'), where('slug', '==', idOrSlug));
        const snapRaw = await getDocs(qRaw);
        if (!snapRaw.empty) {
          const firstDoc = snapRaw.docs[0];
          resolvedProduct = { id: firstDoc.id, ...firstDoc.data() } as Product;
        }
      }

      // 2. Direct doc ID check
      if (!resolvedProduct) {
        const docRef = doc(db, 'products', decoded);
        const docSnap = await getDoc(docRef);
        if (docSnap.exists()) {
          resolvedProduct = { id: docSnap.id, ...docSnap.data() } as Product;
        }
      }

      // 3. Fallback scan
      if (!resolvedProduct) {
        const allSnap = await getDocs(collection(db, 'products'));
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
    } catch (error) {
      console.warn('Firestore fetch single product error:', error);
    }
  }

  if (!resolvedProduct) {
    const local = getLocalProducts();
    const targetLower = decoded.toLowerCase();
    resolvedProduct = local.find(
      (p) =>
        (p.slug && p.slug.toLowerCase().trim() === targetLower) ||
        p.slug === decoded ||
        p.slug === idOrSlug ||
        p.id === decoded ||
        p.id === idOrSlug
    ) || null;
  }

  // Hydrate external subcollection pricing data if needed
  if (resolvedProduct) {
    const productId = resolvedProduct.id || resolvedProduct.slug;
    if (resolvedProduct.pricingDataExternal || (!resolvedProduct.variantQuantityTiers && !resolvedProduct.priceMatrix)) {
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
      }
    }
  }

  return resolvedProduct;
}

export async function createProduct(productInput: ProductInput): Promise<Product> {
  invalidateProductsCache();
  const slug = productInput.slug || slugify(productInput.title);

  // Normalise quantityTiers if passed as string
  let safeQuantityTiers = productInput.quantityTiers;
  if (typeof safeQuantityTiers === 'string') {
    try {
      safeQuantityTiers = JSON.parse(safeQuantityTiers);
    } catch {}
  }

  const variantKeysCount = productInput.variantQuantityTiers ? Object.keys(productInput.variantQuantityTiers).length : 0;
  const hasExtendedLargeData =
    (productInput.variants?.length || 0) > 10 ||
    (productInput.artworkTemplates?.length || 0) > 10 ||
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

  const pricingPayload: ExternalPricingData = {
    variantQuantityTiers: productInput.variantQuantityTiers,
    priceMatrix: productInput.priceMatrix,
    variants: hasExtendedLargeData ? productInput.variants : undefined,
    artworkTemplates: hasExtendedLargeData ? productInput.artworkTemplates : undefined,
    specTable: hasExtendedLargeData ? productInput.specTable : undefined,
  };

  if (isLargePricingData) {
    delete (newProduct as any).variantQuantityTiers;
    delete (newProduct as any).priceMatrix;
    if (hasExtendedLargeData) {
      delete (newProduct as any).variants;
      delete (newProduct as any).artworkTemplates;
      delete (newProduct as any).specTable;
    }
  }

  if (isConfigured && db) {
    try {
      const cleanData = cleanFirestoreData(newProduct);
      const docRef = await addDoc(collection(db, 'products'), cleanData);
      newProduct.id = docRef.id;

      if (isLargePricingData) {
        await saveProductPricingData(docRef.id, pricingPayload);
        newProduct.variantQuantityTiers = pricingPayload.variantQuantityTiers;
        newProduct.priceMatrix = pricingPayload.priceMatrix;
      }

      const local = getLocalProducts();
      local.unshift(newProduct);
      saveLocalProducts(local);
      return newProduct;
    } catch (error) {
      console.error('Firestore createProduct failed:', error);
      throw error;
    }
  }

  newProduct.id = `prod-${Date.now()}`;
  if (isLargePricingData) {
    await saveProductPricingData(newProduct.id, pricingPayload);
    newProduct.variantQuantityTiers = pricingPayload.variantQuantityTiers;
    newProduct.priceMatrix = pricingPayload.priceMatrix;
  }
  const local = getLocalProducts();
  local.unshift(newProduct);
  saveLocalProducts(local);
  return newProduct;
}

export async function updateProduct(
  id: string,
  updates: Partial<Product>
): Promise<Product | null> {
  invalidateProductsCache();

  let safeQuantityTiers = updates.quantityTiers;
  if (typeof safeQuantityTiers === 'string') {
    try {
      safeQuantityTiers = JSON.parse(safeQuantityTiers);
    } catch {}
  }

  const payload: any = {
    ...updates,
    ...(safeQuantityTiers !== undefined ? { quantityTiers: Array.isArray(safeQuantityTiers) ? safeQuantityTiers : updates.quantityTiers } : {}),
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
  const hasVentureVariants = updates.variants !== undefined;
  const variantKeysCount = updates.variantQuantityTiers ? Object.keys(updates.variantQuantityTiers).length : 0;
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

  // Separate / sync subcollection pricing data if large (keeps pricingData/default.variants in sync!)
  if (isLargePricing && (hasVariantsInUpdate || hasMatrixInUpdate || hasVentureVariants || hasExtendedLarge)) {
    payload.pricingDataExternal = true;
    const pricingPayload: any = {};
    if (hasVariantsInUpdate) pricingPayload.variantQuantityTiers = updates.variantQuantityTiers;
    if (hasMatrixInUpdate) pricingPayload.priceMatrix = updates.priceMatrix;
    if (hasVentureVariants) pricingPayload.variants = updates.variants;
    if (updates.artworkTemplates !== undefined) pricingPayload.artworkTemplates = updates.artworkTemplates;
    if (updates.profitTable !== undefined) pricingPayload.profitTable = updates.profitTable;
    if (updates.specTable !== undefined) pricingPayload.specTable = updates.specTable;

    await saveProductPricingData(id, pricingPayload);
    delete payload.variantQuantityTiers;
    delete payload.priceMatrix;
    if (hasExtendedLarge) {
      delete payload.variants;
      delete payload.artworkTemplates;
      delete payload.profitTable;
      delete payload.specTable;
    }
  }

  if (isConfigured && db) {
    try {
      const cleanData: any = cleanFirestoreData(payload);
      if (isDiscountCleared) {
        cleanData.discountedPrice = deleteField();
      }
      if (isVariantTiersCleared) {
        cleanData.variantQuantityTiers = deleteField();
      }

      // Resilient ID lookup: Check direct ID, then fallback to slug
      const docRef = doc(db, 'products', id);
      const docSnap = await getDoc(docRef);

      if (docSnap.exists()) {
        await updateDoc(docRef, cleanData);
      } else {
        // Fallback 1: Query by slug
        const qSlug = query(collection(db, 'products'), where('slug', '==', id));
        const snapSlug = await getDocs(qSlug);
        if (!snapSlug.empty) {
          const matchedId = snapSlug.docs[0].id;
          await updateDoc(doc(db, 'products', matchedId), cleanData);
          if (isLargePricing) {
            await saveProductPricingData(matchedId, {
              variantQuantityTiers: updates.variantQuantityTiers,
              priceMatrix: updates.priceMatrix,
            });
          }
        } else {
          // Fallback 2: Search across all products
          const allSnap = await getDocs(collection(db, 'products'));
          const found = allSnap.docs.find((d) => {
            const data = d.data() as any;
            return d.id === id || data.slug === id || data.id === id;
          });
          if (found) {
            await updateDoc(doc(db, 'products', found.id), cleanData);
          } else {
            throw new Error(`Product document not found for update in Firestore: ${id}`);
          }
        }
      }
    } catch (error) {
      console.error('Firestore updateProduct failed:', error);
      throw error;
    }
  }

  const local = getLocalProducts();
  const index = local.findIndex((p) => p.id === id || p.slug === id);
  if (index !== -1) {
    local[index] = { ...local[index], ...payload };
    if (isDiscountCleared) {
      delete local[index].discountedPrice;
    }
    if (isVariantTiersCleared) {
      delete local[index].variantQuantityTiers;
    }
    saveLocalProducts(local);
    return local[index];
  }

  return { id, ...payload } as Product;
}

export async function getFinishLibrary(): Promise<FinishLibraryItem[]> {
  if (isConfigured && db) {
    try {
      const snap = await getDocs(collection(db, 'finish_library'));
      const items = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<FinishLibraryItem, 'id'>),
      })) as FinishLibraryItem[];
      return items.sort((a, b) => (a.order ?? 99) - (b.order ?? 99));
    } catch (error) {
      console.warn('getFinishLibrary fallback empty:', error);
    }
  }
  return [];
}

export async function deleteProduct(id: string): Promise<boolean> {
  invalidateProductsCache();
  if (isConfigured && db) {
    try {
      const docRef = doc(db, 'products', id);
      await deleteDoc(docRef);
    } catch (error) {
      console.error('Firestore deleteProduct failed:', error);
      throw error;
    }
  }

  const local = getLocalProducts();
  const filtered = local.filter((p) => p.id !== id && p.slug !== id);
  saveLocalProducts(filtered);
  return true;
}

/**
 * Process 5: Bulk Live/Hidden toggle on the catalog list.
 */
export async function bulkUpdateProductStatus(
  productIds: string[],
  isActive: boolean
): Promise<{ updatedCount: number; errors: string[] }> {
  invalidateProductsCache();
  let updatedCount = 0;
  const errors: string[] = [];

  for (const id of productIds) {
    try {
      await updateProduct(id, { isActive });
      updatedCount++;
    } catch (err: any) {
      errors.push(`Failed to update status for ${id}: ${err.message}`);
    }
  }

  return { updatedCount, errors };
}

/**
 * Process 3: Migration script moves existing inline variantQuantityTiers & priceMatrix
 * to the new subcollection structure with no data loss.
 */
export async function migrateProductPricingToSubcollections(): Promise<{ migratedCount: number; errors: string[] }> {
  let migratedCount = 0;
  const errors: string[] = [];

  if (isConfigured && db) {
    try {
      const snap = await getDocs(collection(db, 'products'));
      for (const d of snap.docs) {
        const data = d.data() as any;
        const hasVariants = data.variantQuantityTiers && typeof data.variantQuantityTiers === 'object' && Object.keys(data.variantQuantityTiers).length > 0;
        const hasMatrix = Boolean(data.priceMatrix);

        if ((hasVariants || hasMatrix) && !data.pricingDataExternal) {
          try {
            await saveProductPricingData(d.id, {
              variantQuantityTiers: data.variantQuantityTiers,
              priceMatrix: data.priceMatrix,
            });
            await updateDoc(doc(db, 'products', d.id), {
              pricingDataExternal: true,
              variantQuantityTiers: deleteField(),
              priceMatrix: deleteField(),
              updatedAt: Date.now(),
            });
            migratedCount++;
          } catch (err: any) {
            errors.push(`Failed to migrate ${d.id}: ${err.message}`);
          }
        }
      }
    } catch (err: any) {
      errors.push(`Migration query failed: ${err.message}`);
    }
  }

  // Also migrate local storage products
  if (typeof window !== 'undefined') {
    const local = getLocalProducts();
    for (const p of local) {
      if ((p.variantQuantityTiers || p.priceMatrix) && !p.pricingDataExternal) {
        p.pricingDataExternal = true;
        saveProductPricingData(p.id || p.slug, {
          variantQuantityTiers: p.variantQuantityTiers,
          priceMatrix: p.priceMatrix,
        });
        delete p.variantQuantityTiers;
        delete p.priceMatrix;
        migratedCount++;
      }
    }
    saveLocalProducts(local);
  }

  return { migratedCount, errors };
}

/**
 * Permanently deletes all mock / seed dummy categories and products from live Firestore database
 * and clears local caches so only user-created content remains.
 */
export async function purgeDummyDataFromFirestore(): Promise<{ categoriesDeleted: number; productsDeleted: number }> {
  let categoriesDeleted = 0;
  let productsDeleted = 0;

  if (isConfigured && db) {
    try {
      // 1. Delete all dummy categories from Firestore
      const catSnap = await getDocs(collection(db, 'categories'));
      for (const d of catSnap.docs) {
        const data = d.data() as any;
        const name = (data.name || '').toLowerCase().trim();
        const id = d.id.toLowerCase().trim();
        const isDummy =
          DUMMY_CATEGORY_NAMES.includes(name) ||
          DUMMY_CATEGORY_NAMES.some((dn) => id === dn.replace(/[^a-z0-9]+/g, '-'));

        if (isDummy) {
          await deleteDoc(doc(db, 'categories', d.id));
          categoriesDeleted++;
        }
      }

      // 2. Delete all dummy products from Firestore
      const prodSnap = await getDocs(collection(db, 'products'));
      for (const d of prodSnap.docs) {
        const data = d.data() as any;
        const id = d.id;
        const title = (data.title || '').toLowerCase().trim();
        const isDummy =
          DUMMY_PRODUCT_IDS.includes(id) ||
          id.startsWith('gift-') ||
          title.includes('ceramic photo mug') ||
          title.includes('magic mug') ||
          title.includes('engraved metal ballpoint pen') ||
          title.includes('soft-touch stylus click pens') ||
          title.includes('stainless steel water bottle');

        if (isDummy) {
          await deleteDoc(doc(db, 'products', d.id));
          productsDeleted++;
        }
      }
    } catch (error) {
      console.error('Firestore purge dummy data failed:', error);
      throw error;
    }
  }

  // 3. Clear all local storage caches
  if (typeof window !== 'undefined') {
    try {
      localStorage.removeItem('sign_today_categories');
      localStorage.removeItem('sign_today_products');
      localStorage.removeItem('sign_today_deleted_categories');
      localStorage.removeItem('sign_today_categories_initialized');
      window.dispatchEvent(new CustomEvent('sign_today_categories_updated', { detail: [] }));
    } catch {}
  }

  return { categoriesDeleted, productsDeleted };
}

/**
 * Permanently deletes ALL categories from Firestore (for users wanting a 100% fresh slate).
 */
export async function purgeAllCategoriesFromFirestore(): Promise<{ count: number }> {
  let count = 0;
  if (isConfigured && db) {
    try {
      const snap = await getDocs(collection(db, 'categories'));
      for (const d of snap.docs) {
        await deleteDoc(doc(db, 'categories', d.id));
        count++;
      }
    } catch (error) {
      console.error('Firestore purgeAllCategories error:', error);
      throw error;
    }
  }

  if (typeof window !== 'undefined') {
    try {
      localStorage.removeItem('sign_today_categories');
      localStorage.removeItem('sign_today_deleted_categories');
      localStorage.removeItem('sign_today_categories_initialized');
      window.dispatchEvent(new CustomEvent('sign_today_categories_updated', { detail: [] }));
    } catch {}
  }

  return { count };
}

// ---------------- CATEGORIES CRUD ----------------

export async function getCategories(): Promise<CategoryConfig[]> {
  const local = getLocalCategories();
  const deletedSet = getDeletedCategories();

  if (isConfigured && db) {
    try {
      const snap = await getDocs(collection(db, 'categories'));
      const firestoreCats: CategoryConfig[] = [];

      for (const d of snap.docs) {
        const data = d.data() as any;
        const name = (data.name || '').trim();
        if (
          !name ||
          name.toLowerCase() === 'printing' ||
          name.toLowerCase() === 'clothing' ||
          deletedSet.has(name.toLowerCase())
        ) {
          continue;
        }

        firestoreCats.push({
          id: d.id,
          name,
          slug: data.slug || slugify(name),
          kind: data.kind === 'material' ? 'material' : 'product',
          parentId: data.parentId || '',
          breadcrumbLabel: data.breadcrumbLabel || '',
          introHtml: data.introHtml || '',
          order: typeof data.order === 'number' ? data.order : 99,
          description: data.description || '',
          imageUrl: data.imageUrl || '',
          metaTitle: data.metaTitle || '',
          metaDescription: data.metaDescription || '',
          subcategories: Array.isArray(data.subcategories) ? data.subcategories : [],
          subcategoryColumns:
            data.subcategoryColumns && typeof data.subcategoryColumns === 'object'
              ? data.subcategoryColumns
              : {},
          subcategoryImages:
            data.subcategoryImages && typeof data.subcategoryImages === 'object'
              ? data.subcategoryImages
              : {},
          isBestSeller: Boolean(data.isBestSeller),
          navOrder: typeof data.navOrder === 'number' ? data.navOrder : 99,
          showInNav: data.showInNav !== undefined ? Boolean(data.showInNav) : true,
          navSide: data.navSide === 'right' ? 'right' : 'left',
          menuGroups: Array.isArray(data.menuGroups) ? data.menuGroups : [],
        });
      }

      // Sync Firestore result to local cache
      saveLocalCategories(firestoreCats);
      return firestoreCats;
    } catch (error) {
      console.warn('Firestore fetch categories error, using local fallback:', error);
    }
  }

  return local.filter((c) => c && c.name && !deletedSet.has(c.name.toLowerCase().trim()));
}

export async function createCategory(cat: CategoryConfig): Promise<CategoryConfig> {
  const normName = cat.name.toLowerCase().trim();
  const slug = cat.slug?.trim() || slugify(cat.name);
  const newCat: CategoryConfig = {
    name: cat.name.trim(),
    slug,
    kind: cat.kind === 'material' ? 'material' : 'product',
    parentId: cat.parentId || undefined,
    breadcrumbLabel: cat.breadcrumbLabel || undefined,
    introHtml: cat.introHtml || undefined,
    order: typeof cat.order === 'number' ? cat.order : 99,
    description: cat.description?.trim() || '',
    imageUrl: cat.imageUrl || '',
    metaTitle: cat.metaTitle?.trim() || '',
    metaDescription: cat.metaDescription?.trim() || '',
    subcategories: Array.isArray(cat.subcategories) ? cat.subcategories : [],
    subcategoryColumns:
      cat.subcategoryColumns && typeof cat.subcategoryColumns === 'object'
        ? cat.subcategoryColumns
        : {},
    isBestSeller: Boolean(cat.isBestSeller),
    navOrder: typeof cat.navOrder === 'number' ? cat.navOrder : 99,
    showInNav: cat.showInNav !== undefined ? Boolean(cat.showInNav) : true,
    navSide: cat.navSide === 'right' ? 'right' : 'left',
    menuGroups: Array.isArray(cat.menuGroups) ? cat.menuGroups : [],
  };

  const docId = normName.replace(/[^a-z0-9]+/g, '-');

  if (isConfigured && db) {
    try {
      const cleanData = cleanFirestoreData(newCat);
      await setDoc(doc(db, 'categories', docId), cleanData);
      newCat.id = docId;
    } catch (error) {
      console.error('Firestore createCategory failed:', error);
      throw error;
    }
  }

  const deletedSet = getDeletedCategories();
  if (deletedSet.has(normName)) {
    deletedSet.delete(normName);
    saveDeletedCategories(deletedSet);
  }

  const local = getLocalCategories();
  const existingIdx = local.findIndex((c) => c.name.toLowerCase().trim() === normName);
  if (existingIdx !== -1) {
    local[existingIdx] = newCat;
  } else {
    local.push(newCat);
  }
  saveLocalCategories(local);
  return newCat;
}

export async function deleteCategory(categoryName: string, categoryId?: string): Promise<boolean> {
  const normName = categoryName.toLowerCase().trim();
  const docId = normName.replace(/[^a-z0-9]+/g, '-');
  const rawId = normName;

  if (isConfigured && db) {
    try {
      const deletePromises: Promise<any>[] = [
        deleteDoc(doc(db, 'categories', docId)),
        deleteDoc(doc(db, 'categories', rawId)),
      ];
      if (categoryId) {
        deletePromises.push(deleteDoc(doc(db, 'categories', categoryId)));
      }
      await Promise.all(deletePromises);
    } catch (error) {
      console.error('Firestore deleteCategory failed:', error);
      throw error;
    }
  }

  const deletedSet = getDeletedCategories();
  deletedSet.add(normName);
  saveDeletedCategories(deletedSet);

  const local = getLocalCategories();
  const filtered = local.filter((c) => c.name.toLowerCase().trim() !== normName);
  saveLocalCategories(filtered);
  return true;
}

export async function updateCategory(
  categoryName: string,
  updates: Partial<CategoryConfig>
): Promise<CategoryConfig> {
  const docId = categoryName.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-');

  if (isConfigured && db) {
    try {
      const docRef = doc(db, 'categories', docId);
      const cleanData = cleanFirestoreData({ name: categoryName, ...updates });
      await setDoc(docRef, cleanData, { merge: true });
    } catch (error) {
      console.error('Firestore updateCategory failed:', error);
      throw error;
    }
  }

  const local = getLocalCategories();
  const index = local.findIndex((c) => c.name.toLowerCase() === categoryName.toLowerCase());
  if (index !== -1) {
    local[index] = { ...local[index], ...updates };
    saveLocalCategories(local);
    return local[index];
  } else {
    const created: CategoryConfig = {
      name: categoryName,
      ...updates,
    };
    local.push(created);
    saveLocalCategories(local);
    return created;
  }
}

export async function updateSubcategoryImage(
  categoryName: string,
  subcategory: string,
  imageUrl: string
): Promise<CategoryConfig> {
  const local = getLocalCategories();
  const cat = local.find((c) => c.name.toLowerCase() === categoryName.toLowerCase()) || {
    name: categoryName,
    subcategories: [subcategory],
    subcategoryImages: {},
  };

  const subcategoryImages = { ...(cat.subcategoryImages || {}), [subcategory]: imageUrl };
  return updateCategory(categoryName, { subcategoryImages });
}

export async function updateCategoryImage(
  categoryName: string,
  imageUrl: string
): Promise<CategoryConfig> {
  return updateCategory(categoryName, { imageUrl });
}

// ---------------- INQUIRIES CRUD ----------------

export async function getInquiries(): Promise<Inquiry[]> {
  if (isConfigured && db) {
    try {
      const snap = await getDocs(collection(db, 'inquiries'));
      if (!snap.empty) {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...d.data(),
        })) as Inquiry[];
        return list.sort((a, b) => b.createdAt - a.createdAt);
      }
    } catch (error) {
      console.warn('Firestore fetch inquiries failed:', error);
    }
  }

  return getLocalInquiries();
}

export async function submitInquiry(
  inquiry: Omit<Inquiry, 'id' | 'createdAt'>
): Promise<{ success: boolean; id?: string }> {
  const payload: Inquiry = {
    ...inquiry,
    status: 'pending',
    createdAt: Date.now(),
  };

  if (isConfigured && db) {
    try {
      const docRef = await addDoc(collection(db, 'inquiries'), payload);
      return { success: true, id: docRef.id };
    } catch (error) {
      console.error('Firestore inquiry submission failed:', error);
      throw error;
    }
  }

  const local = getLocalInquiries();
  const newInquiry = { id: `inq-${Date.now()}`, ...payload };
  local.unshift(newInquiry);
  saveLocalInquiries(local);

  return { success: true, id: newInquiry.id };
}

export async function updateInquiryStatus(
  id: string,
  status: 'pending' | 'contacted' | 'resolved'
): Promise<boolean> {
  if (isConfigured && db) {
    try {
      const docRef = doc(db, 'inquiries', id);
      await updateDoc(docRef, { status });
    } catch (error) {
      console.error('Firestore updateInquiryStatus error:', error);
      throw error;
    }
  }

  const local = getLocalInquiries();
  const target = local.find((i) => i.id === id);
  if (target) {
    target.status = status;
    saveLocalInquiries(local);
  }
  return true;
}

export async function deleteInquiry(id: string): Promise<boolean> {
  if (isConfigured && db) {
    try {
      const docRef = doc(db, 'inquiries', id);
      await deleteDoc(docRef);
    } catch (error) {
      console.error('Firestore deleteInquiry error:', error);
      throw error;
    }
  }

  const local = getLocalInquiries();
  const filtered = local.filter((i) => i.id !== id);
  saveLocalInquiries(filtered);
  return true;
}

// ---------------- HERO BANNER SLIDES CRUD ----------------

export function getLocalHeroSlides(): HeroSlide[] {
  if (typeof window === 'undefined') return DEFAULT_HERO_SLIDES;
  try {
    const data = localStorage.getItem('sign_today_hero_slides');
    if (data) {
      const parsed = JSON.parse(data);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {}
  return DEFAULT_HERO_SLIDES;
}

export function saveLocalHeroSlides(slides: HeroSlide[]) {
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem('sign_today_hero_slides', JSON.stringify(slides));
      window.dispatchEvent(new CustomEvent('sign_today_hero_slides_updated', { detail: slides }));
    } catch {}
  }
}

export async function getHeroSlides(): Promise<HeroSlide[]> {
  if (isConfigured && db) {
    try {
      const snap = await getDocs(collection(db, 'hero_slides'));
      if (!snap.empty) {
        const slides = snap.docs.map((d) => ({ id: d.id, ...d.data() })) as HeroSlide[];
        slides.sort((a, b) => (a.order || 0) - (b.order || 0));
        saveLocalHeroSlides(slides);
        return slides;
      }
    } catch (error) {
      console.warn('Firestore getHeroSlides error, using fallback:', error);
    }
  }
  return getLocalHeroSlides();
}

export async function saveHeroSlides(slides: HeroSlide[]): Promise<HeroSlide[]> {
  if (isConfigured && db) {
    try {
      // 1. Delete removed slides from Firestore so they don't persist after deletion
      const snap = await getDocs(collection(db, 'hero_slides'));
      const activeIds = new Set(slides.map((s) => s.id));
      for (const d of snap.docs) {
        if (!activeIds.has(d.id)) {
          await deleteDoc(doc(db, 'hero_slides', d.id));
        }
      }

      // 2. Save active slides
      for (const slide of slides) {
        const docRef = doc(db, 'hero_slides', slide.id);
        const cleanData = cleanFirestoreData(slide);
        await setDoc(docRef, cleanData);
      }
    } catch (error) {
      console.error('Firestore saveHeroSlides failed:', error);
      throw error;
    }
  }
  saveLocalHeroSlides(slides);
  return slides;
}

export async function deleteHeroSlide(slideId: string): Promise<boolean> {
  if (isConfigured && db) {
    try {
      await deleteDoc(doc(db, 'hero_slides', slideId));
    } catch (error) {
      console.error('Firestore deleteHeroSlide failed:', error);
      throw error;
    }
  }
  const local = getLocalHeroSlides().filter((s) => s.id !== slideId);
  saveLocalHeroSlides(local);
  return true;
}

// ---------------- DYNAMIC LANDING SECTIONS CRUD ----------------

let memoryLandingSections: { data: DynamicSection[]; timestamp: number } | null = null;

export function invalidateLandingSectionsCache() {
  memoryLandingSections = null;
}

export function getLocalLandingSections(): DynamicSection[] {
  if (typeof window === 'undefined') return [];
  try {
    const data = localStorage.getItem('sign_today_landing_sections');
    if (data) {
      const parsed = JSON.parse(data);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {}
  return [];
}

export function saveLocalLandingSections(sections: DynamicSection[]) {
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem('sign_today_landing_sections', JSON.stringify(sections));
      window.dispatchEvent(new CustomEvent('sign_today_sections_updated', { detail: sections }));
    } catch {}
  }
}

export async function getLandingSections(): Promise<DynamicSection[]> {
  const now = Date.now();
  if (memoryLandingSections && now - memoryLandingSections.timestamp < MEMORY_CACHE_TTL_MS) {
    return memoryLandingSections.data;
  }

  const local = getLocalLandingSections();
  if (isConfigured && db) {
    try {
      const snap = await getDocs(collection(db, 'landing_sections'));
      if (!snap.empty) {
        const sections = snap.docs.map((d) => ({
          id: d.id,
          ...d.data(),
        })) as DynamicSection[];
        sections.sort((a, b) => (a.order || 0) - (b.order || 0));
        memoryLandingSections = { data: sections, timestamp: now };
        saveLocalLandingSections(sections);
        return sections;
      }
    } catch (error) {
      console.warn('Firestore getLandingSections failed, using fallback:', error);
    }
  }
  return local.sort((a, b) => (a.order || 0) - (b.order || 0));
}

export async function createLandingSection(input: DynamicSectionInput): Promise<DynamicSection> {
  invalidateLandingSectionsCache();
  const newSection: DynamicSection = {
    ...input,
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };

  if (isConfigured && db) {
    try {
      const cleanData = cleanFirestoreData(newSection);
      const docRef = await addDoc(collection(db, 'landing_sections'), cleanData);
      newSection.id = docRef.id;
      const local = getLocalLandingSections();
      local.push(newSection);
      saveLocalLandingSections(local);
      return newSection;
    } catch (error) {
      console.error('Firestore createLandingSection failed:', error);
      throw error;
    }
  }

  newSection.id = `sec-${Date.now()}`;
  const local = getLocalLandingSections();
  local.push(newSection);
  saveLocalLandingSections(local);
  return newSection;
}

export async function updateLandingSection(
  id: string,
  updates: Partial<DynamicSection>
): Promise<DynamicSection | null> {
  invalidateLandingSectionsCache();
  const payload = {
    ...updates,
    updatedAt: Date.now(),
  };

  if (isConfigured && db) {
    try {
      const cleanData = cleanFirestoreData(payload);
      const docRef = doc(db, 'landing_sections', id);
      await updateDoc(docRef, cleanData);
    } catch (error) {
      console.error('Firestore updateLandingSection failed:', error);
      throw error;
    }
  }

  const local = getLocalLandingSections();
  const idx = local.findIndex((s) => s.id === id);
  if (idx !== -1) {
    local[idx] = { ...local[idx], ...payload };
    saveLocalLandingSections(local);
    return local[idx];
  }
  return { id, ...payload } as DynamicSection;
}

export async function deleteLandingSection(id: string): Promise<boolean> {
  invalidateLandingSectionsCache();
  if (isConfigured && db) {
    try {
      const docRef = doc(db, 'landing_sections', id);
      await deleteDoc(docRef);
    } catch (error) {
      console.error('Firestore deleteLandingSection error:', error);
      throw error;
    }
  }

  const local = getLocalLandingSections().filter((s) => s.id !== id);
  saveLocalLandingSections(local);
  return true;
}

// ----------------------------------------------------
// Reviews & Testimonials (Google, Trustpilot, Direct)
// ----------------------------------------------------

// Reviews are managed via CMS & Firestore; no fabricated location-specific defaults
export const DEFAULT_REVIEWS: ReviewItem[] = [];

const REVIEWS_STORAGE_KEY = 'sign_today_reviews_data';
const DELETED_REVIEWS_KEY = 'sign_today_deleted_review_ids';

const serverDeletedReviews = new Set<string>();
let serverInMemoryReviews: ReviewItem[] | null = null;

export function getDeletedReviewIds(): Set<string> {
  const result = new Set<string>(serverDeletedReviews);
  if (typeof window !== 'undefined') {
    try {
      const raw = localStorage.getItem(DELETED_REVIEWS_KEY);
      if (raw) {
        const arr = JSON.parse(raw);
        if (Array.isArray(arr)) {
          arr.forEach((id) => result.add(String(id)));
        }
      }
    } catch {}
  }
  return result;
}

export function saveDeletedReviewId(id: string) {
  serverDeletedReviews.add(id);
  if (typeof window !== 'undefined') {
    try {
      const all = Array.from(getDeletedReviewIds());
      localStorage.setItem(DELETED_REVIEWS_KEY, JSON.stringify(all));
    } catch {}
  }
}

export function getLocalReviews(): ReviewItem[] {
  const deletedIds = getDeletedReviewIds();

  if (typeof window === 'undefined') {
    const base = serverInMemoryReviews || DEFAULT_REVIEWS;
    return base.filter((r) => !deletedIds.has(r.id));
  }

  try {
    const raw = localStorage.getItem(REVIEWS_STORAGE_KEY);
    if (!raw) {
      const initial = DEFAULT_REVIEWS.filter((r) => !deletedIds.has(r.id));
      localStorage.setItem(REVIEWS_STORAGE_KEY, JSON.stringify(initial));
      return initial;
    }
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.filter((r) => r && r.id && !deletedIds.has(r.id));
    }
    return DEFAULT_REVIEWS.filter((r) => !deletedIds.has(r.id));
  } catch {
    return DEFAULT_REVIEWS.filter((r) => !deletedIds.has(r.id));
  }
}

export function saveLocalReviews(reviews: ReviewItem[]) {
  if (typeof window === 'undefined') {
    serverInMemoryReviews = reviews;
    return;
  }
  try {
    localStorage.setItem(REVIEWS_STORAGE_KEY, JSON.stringify(reviews));
  } catch (e) {
    console.error('Failed to save local reviews:', e);
  }
}

let cachedReviews: ReviewItem[] | null = null;
let lastReviewsFetch = 0;
const REVIEWS_CACHE_TTL = 60 * 1000;

export function invalidateReviewsCache() {
  cachedReviews = null;
  lastReviewsFetch = 0;
}

export async function getReviews(): Promise<ReviewItem[]> {
  const now = Date.now();
  const deletedIds = getDeletedReviewIds();

  if (cachedReviews && now - lastReviewsFetch < REVIEWS_CACHE_TTL) {
    return cachedReviews.filter((r) => !deletedIds.has(r.id));
  }

  if (isConfigured && db) {
    try {
      const snap = await getDocs(collection(db, 'reviews'));
      if (!snap.empty) {
        const firestoreReviews: ReviewItem[] = [];
        snap.forEach((d) => {
          const data = d.data() as any;
          const docId = d.id;
          const innerId = data?.id;

          // Check if either the Firestore document ID or the legacy inner ID was deleted
          const isDeleted = deletedIds.has(docId) || (innerId && deletedIds.has(innerId));
          if (!isDeleted) {
            // Firestore doc ID is authoritative and must override any internal data.id
            firestoreReviews.push({
              ...data,
              id: docId,
            });
          }
        });
        firestoreReviews.sort((a, b) => (a.order ?? 999) - (b.order ?? 999) || (b.createdAt || 0) - (a.createdAt || 0));
        cachedReviews = firestoreReviews;
        lastReviewsFetch = now;
        return firestoreReviews;
      }
    } catch (error) {
      console.warn('Firestore getReviews failed, using local fallback:', error);
    }
  }

  cachedReviews = getLocalReviews();
  lastReviewsFetch = now;
  return cachedReviews.filter((r) => !deletedIds.has(r.id));
}

export async function createReview(input: ReviewInput): Promise<ReviewItem> {
  invalidateReviewsCache();

  if (isConfigured && db) {
    try {
      const payload: any = {
        ...input,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      // Never store a redundant custom 'id' as a field inside Firestore document
      delete payload.id;
      const cleanData = cleanFirestoreData(payload);
      const docRef = await addDoc(collection(db, 'reviews'), cleanData);

      const newReview: ReviewItem = {
        id: docRef.id,
        ...payload,
      };

      if (!serverInMemoryReviews) {
        serverInMemoryReviews = [newReview, ...getLocalReviews()];
      } else {
        serverInMemoryReviews = [newReview, ...serverInMemoryReviews];
      }

      const local = [newReview, ...getLocalReviews().filter((r) => r.id !== newReview.id)];
      saveLocalReviews(local);
      return newReview;
    } catch (error) {
      console.error('Firestore createReview failed:', error);
      throw error;
    }
  }

  const generatedId = `rev-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const fallbackReview: ReviewItem = {
    id: generatedId,
    ...input,
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };

  if (!serverInMemoryReviews) {
    serverInMemoryReviews = [fallbackReview, ...getLocalReviews()];
  } else {
    serverInMemoryReviews = [fallbackReview, ...serverInMemoryReviews];
  }

  const local = [fallbackReview, ...getLocalReviews().filter((r) => r.id !== fallbackReview.id)];
  saveLocalReviews(local);
  return fallbackReview;
}

export async function updateReview(
  id: string,
  updates: Partial<ReviewItem>
): Promise<ReviewItem | null> {
  invalidateReviewsCache();
  const payload: any = {
    ...updates,
    updatedAt: Date.now(),
  };
  delete payload.id;

  if (isConfigured && db) {
    try {
      const cleanData = cleanFirestoreData(payload);
      // 1. Try updating by direct Firestore doc ID
      const docRef = doc(db, 'reviews', id);
      const docSnap = await getDoc(docRef);
      if (docSnap.exists()) {
        await updateDoc(docRef, cleanData);
      } else {
        // 2. Query fallback for legacy documents with inner 'id'
        const q = query(collection(db, 'reviews'), where('id', '==', id));
        const snap = await getDocs(q);
        for (const d of snap.docs) {
          await updateDoc(doc(db, 'reviews', d.id), cleanData);
        }
      }
    } catch (error) {
      console.error('Firestore updateReview failed:', error);
      throw error;
    }
  }

  if (serverInMemoryReviews) {
    serverInMemoryReviews = serverInMemoryReviews.map((r) => (r.id === id ? { ...r, ...payload } : r));
  }

  const local = getLocalReviews();
  const idx = local.findIndex((r) => r.id === id);
  if (idx !== -1) {
    local[idx] = { ...local[idx], ...payload };
    saveLocalReviews(local);
    return local[idx];
  }
  return { id, ...payload } as ReviewItem;
}

export async function deleteReview(id: string): Promise<boolean> {
  invalidateReviewsCache();

  if (isConfigured && db) {
    try {
      // 1. Delete document directly by Firestore Doc ID
      const docRef = doc(db, 'reviews', id);
      const docSnap = await getDoc(docRef);
      if (docSnap.exists()) {
        const data = docSnap.data();
        if (data?.id) {
          saveDeletedReviewId(data.id);
        }
        await deleteDoc(docRef);
      } else {
        await deleteDoc(docRef);
      }

      // 2. Also search and delete any document where legacy inner data.id matches
      const q = query(collection(db, 'reviews'), where('id', '==', id));
      const snap = await getDocs(q);
      for (const d of snap.docs) {
        saveDeletedReviewId(d.id);
        await deleteDoc(doc(db, 'reviews', d.id));
      }
    } catch (error) {
      console.error('Firestore deleteReview failed:', error);
      throw error;
    }
  }

  saveDeletedReviewId(id);

  if (serverInMemoryReviews) {
    serverInMemoryReviews = serverInMemoryReviews.filter((r) => r.id !== id && (r as any).innerId !== id);
  }

  const local = getLocalReviews().filter((r) => r.id !== id && (r as any).innerId !== id);
  saveLocalReviews(local);
  return true;
}

// ====================================================
// ARTWORK GUIDES CRUD (STOREFRONT & CMS)
// ====================================================

let serverInMemoryGuides: ArtworkGuide[] | null = null;

export function getLocalArtworkGuides(): ArtworkGuide[] {
  if (typeof window === 'undefined') return [];
  try {
    const data = localStorage.getItem('sign_today_artwork_guides');
    if (data) {
      const parsed = JSON.parse(data);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {}
  return [];
}

export function saveLocalArtworkGuides(guides: ArtworkGuide[]) {
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem('sign_today_artwork_guides', JSON.stringify(guides));
      window.dispatchEvent(new CustomEvent('sign_today_artwork_guides_updated', { detail: guides }));
    } catch {}
  }
}

export async function getArtworkGuides(includeUnpublished: boolean = false): Promise<ArtworkGuide[]> {
  let guides: ArtworkGuide[] = [];

  if (isConfigured && db) {
    try {
      const colRef = collection(db, 'artwork_guides');
      const snap = await getDocs(colRef);
      if (!snap.empty) {
        snap.forEach((d) => {
          const item = { id: d.id, ...d.data() } as ArtworkGuide;
          guides.push(item);
        });
      }
    } catch (err) {
      console.warn('Firestore getArtworkGuides warning:', err);
    }
  }

  // Fallback to local storage or defaults
  if (guides.length === 0) {
    const local = getLocalArtworkGuides();
    if (local.length > 0) {
      guides = local;
    } else {
      guides = [...DEFAULT_ARTWORK_GUIDES];
      saveLocalArtworkGuides(guides);
    }
  } else {
    saveLocalArtworkGuides(guides);
  }

  serverInMemoryGuides = guides;

  // Filter unpublished if not in CMS
  if (!includeUnpublished) {
    guides = guides.filter((g) => g.isPublished !== false);
  }

  // Sort by order ascending, then by createdAt descending
  guides.sort((a, b) => (a.order || 99) - (b.order || 99) || (b.createdAt || 0) - (a.createdAt || 0));
  return guides;
}

export async function getArtworkGuideBySlug(slug: string): Promise<ArtworkGuide | null> {
  const allGuides = await getArtworkGuides(true);
  const cleanSlug = slug.toLowerCase().trim();
  const found = allGuides.find((g) => g.slug.toLowerCase().trim() === cleanSlug || g.id === cleanSlug);
  return found || null;
}

export async function createArtworkGuide(input: ArtworkGuideInput): Promise<ArtworkGuide> {
  const newGuide: ArtworkGuide = {
    id: `guide-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    ...input,
    slug: slugify(input.slug || input.title),
    createdAt: Date.now(),
    updatedAt: Date.now(),
    isPublished: input.isPublished !== false,
  };

  const cleanData = cleanFirestoreData(newGuide);

  if (isConfigured && db) {
    try {
      const docRef = doc(db, 'artwork_guides', newGuide.id);
      await setDoc(docRef, cleanData);
    } catch (err) {
      console.error('Firestore createArtworkGuide failed:', err);
      throw err;
    }
  }

  const local = [newGuide, ...getLocalArtworkGuides().filter((g) => g.id !== newGuide.id)];
  saveLocalArtworkGuides(local);
  if (serverInMemoryGuides) {
    serverInMemoryGuides = [newGuide, ...serverInMemoryGuides.filter((g) => g.id !== newGuide.id)];
  }

  return newGuide;
}

export async function updateArtworkGuide(
  id: string,
  updates: Partial<ArtworkGuide>
): Promise<ArtworkGuide | null> {
  const current = (await getArtworkGuides(true)).find((g) => g.id === id);
  if (!current) return null;

  const updated: ArtworkGuide = {
    ...current,
    ...updates,
    slug: updates.slug ? slugify(updates.slug) : updates.title ? slugify(updates.title) : current.slug,
    updatedAt: Date.now(),
  };

  const cleanData = cleanFirestoreData(updated);

  if (isConfigured && db) {
    try {
      const docRef = doc(db, 'artwork_guides', id);
      await setDoc(docRef, cleanData, { merge: true });
    } catch (err) {
      console.error('Firestore updateArtworkGuide failed:', err);
      throw err;
    }
  }

  const local = getLocalArtworkGuides().map((g) => (g.id === id ? updated : g));
  saveLocalArtworkGuides(local);
  if (serverInMemoryGuides) {
    serverInMemoryGuides = serverInMemoryGuides.map((g) => (g.id === id ? updated : g));
  }

  return updated;
}

export async function deleteArtworkGuide(id: string): Promise<boolean> {
  if (isConfigured && db) {
    try {
      const docRef = doc(db, 'artwork_guides', id);
      await deleteDoc(docRef);
    } catch (err) {
      console.error('Firestore deleteArtworkGuide failed:', err);
      throw err;
    }
  }

  const local = getLocalArtworkGuides().filter((g) => g.id !== id);
  saveLocalArtworkGuides(local);
  if (serverInMemoryGuides) {
    serverInMemoryGuides = serverInMemoryGuides.filter((g) => g.id !== id);
  }

  return true;
}

// ====================================================
// Site Settings (site_settings/main) & Nav Seeding
// ====================================================

const SITE_SETTINGS_STORAGE_KEY = 'sign_today_site_settings';
let memorySiteSettings: { data: SiteSettings; timestamp: number } | null = null;
const SITE_SETTINGS_TTL_MS = 300 * 1000; // 300s ISR-aligned cache

export function invalidateSiteSettingsCache() {
  memorySiteSettings = null;
}

export function getLocalSiteSettings(): SiteSettings {
  if (typeof window === 'undefined') return DEFAULT_SITE_SETTINGS;
  try {
    const raw = localStorage.getItem(SITE_SETTINGS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SiteSettings>;
      return {
        ...DEFAULT_SITE_SETTINGS,
        ...parsed,
        emails: { ...DEFAULT_SITE_SETTINGS.emails, ...(parsed.emails || {}) },
        socialLinks: { ...DEFAULT_SITE_SETTINGS.socialLinks, ...(parsed.socialLinks || {}) },
        footerLinks: { ...DEFAULT_SITE_SETTINGS.footerLinks, ...(parsed.footerLinks || {}) },
        seo: { ...DEFAULT_SITE_SETTINGS.seo, ...(parsed.seo || {}) },
        tradePromo: {
          ...DEFAULT_SITE_SETTINGS.tradePromo,
          ...(parsed.tradePromo || {}),
          enabled: parsed.tradePromo?.enabled ?? DEFAULT_SITE_SETTINGS.tradePromo?.enabled ?? false,
        },
        pageContents: {
          ...DEFAULT_SITE_SETTINGS.pageContents,
          ...(parsed.pageContents || {}),
        },
      };
    }
  } catch {}
  return DEFAULT_SITE_SETTINGS;
}

export function saveLocalSiteSettings(settings: SiteSettings) {
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(SITE_SETTINGS_STORAGE_KEY, JSON.stringify(settings));
      window.dispatchEvent(new CustomEvent('sign_today_site_settings_updated', { detail: settings }));
    } catch {}
  }
}

export async function getSiteSettings(): Promise<SiteSettings> {
  const now = Date.now();
  if (memorySiteSettings && now - memorySiteSettings.timestamp < SITE_SETTINGS_TTL_MS) {
    return memorySiteSettings.data;
  }

  if (isConfigured && db) {
    try {
      const snap = await getDoc(doc(db, 'site_settings', 'main'));
      if (snap.exists()) {
        const data = snap.data() as Partial<SiteSettings>;
        const merged: SiteSettings = {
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
        memorySiteSettings = { data: merged, timestamp: now };
        saveLocalSiteSettings(merged);
        return merged;
      }
    } catch (err) {
      console.warn('Firestore getSiteSettings fallback to defaults:', err);
    }
  }

  return getLocalSiteSettings();
}

export async function saveSiteSettings(updates: Partial<SiteSettings>): Promise<SiteSettings> {
  invalidateSiteSettingsCache();
  const current = await getSiteSettings();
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

  if (isConfigured && db) {
    const cleanData = cleanFirestoreData(merged);
    await setDoc(doc(db, 'site_settings', 'main'), cleanData, { merge: true });
  }

  memorySiteSettings = { data: merged, timestamp: Date.now() };
  saveLocalSiteSettings(merged);
  return merged;
}


