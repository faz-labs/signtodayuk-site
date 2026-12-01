import { Product, CategoryConfig, HeroSlide, ArtworkGuide } from './types';

// Legacy mock identifiers kept solely for optional Firestore purge utility
export const DUMMY_CATEGORY_NAMES: string[] = [];
export const DUMMY_PRODUCT_IDS: string[] = [];

// No hardcoded mock data - all catalog, slides, and guides are managed via CMS & Firestore
export const INITIAL_CATEGORIES: CategoryConfig[] = [];
export const SEED_PRODUCTS: Product[] = [];
export const DEFAULT_HERO_SLIDES: HeroSlide[] = [];
export const DEFAULT_ARTWORK_GUIDES: ArtworkGuide[] = [];
