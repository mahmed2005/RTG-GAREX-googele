import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import { Product, PubgAccount, UcPackage, CartItem, Order, StoreSettings, LibyanCity, PubgSellSubmission, DeliveryCityRate, CategoryItem, CategoryStatus, SimilarCategoryGroup, HomepageConfig, AdminAuthStatus } from '../types';
import { GoogleSheetsService } from '../services/googleSheets';
import { AppsScriptService } from '../services/appsScript';
import { ALL_DELIVERY_RATES } from '../data/deliveryData';
import { safeStorage } from '../utils/safeStorage';
import {
  getAdminAuthHeaders,
  getAdminToken,
  setAdminSession,
  clearAdminSession,
  purgeLegacyAdminStorage,
  generateIdempotencyKey,
} from '../utils/adminAuth';
import { 
  INITIAL_PRODUCTS, 
  INITIAL_PUBG_ACCOUNTS, 
  INITIAL_UC_PACKAGES, 
  LIBYAN_CITIES, 
  INITIAL_STORE_SETTINGS,
  DEFAULT_HOMEPAGE_CONFIG
} from '../data/initialData';

export type PageType = 'home' | 'products' | 'product_detail' | 'pubg_accounts' | 'pubg_uc' | 'delivery_rates' | 'contact' | 'admin';

interface StoreContextType {
  // Navigation
  currentPage: PageType;
  setCurrentPage: (page: PageType) => void;
  selectedCategory: string;
  setSelectedCategory: (category: string) => void;
  selectedProduct: Product | null;
  setSelectedProduct: (product: Product | null) => void;
  openProductDetails: (product: Product) => void;
  
  // Data
  products: Product[];
  pubgAccounts: PubgAccount[];
  ucPackages: UcPackage[];
  cities: LibyanCity[];
  deliveryRates: DeliveryCityRate[];
  settings: StoreSettings;
  orders: Order[];
  
  // Cart
  cart: CartItem[];
  isCartOpen: boolean;
  setIsCartOpen: (open: boolean) => void;
  addToCart: (product: Product, quantity?: number) => void;
  removeFromCart: (productId: string) => void;
  updateCartQuantity: (productId: string, quantity: number) => void;
  clearCart: () => void;
  cartTotal: number;
  cartItemsCount: number;

  // Modals
  isCheckoutOpen: boolean;
  setIsCheckoutOpen: (open: boolean) => void;
  selectedUcPackage: UcPackage | null;
  setSelectedUcPackage: (pkg: UcPackage | null) => void;
  selectedAccountForBuy: PubgAccount | null;
  setSelectedAccountForBuy: (acc: PubgAccount | null) => void;
  isSellAccountOpen: boolean;
  setIsSellAccountOpen: (open: boolean) => void;
  previewVideoUrl: string | null;
  setPreviewVideoUrl: (url: string | null) => void;

  // Order Submissions
  submitGearOrder: (customerData: {
    name: string;
    phone: string;
    altPhone?: string;
    city: string;
    region?: string;
    deliveryFee?: string | number;
    notes?: string;
    paymentMethod: string;
  }) => void;

  submitUcOrder: (orderData: {
    name: string;
    phone: string;
    pubgId: string;
    pkg: UcPackage;
  }) => void;

  submitAccountOrder: (account: PubgAccount, customerData: {
    name: string;
    phone: string;
  }) => void;

  submitSellAccount: (data: Omit<PubgSellSubmission, 'id' | 'date' | 'status'>) => void;

  // PUBG Submissions Management & Display toggle
  pubgSubmissions: PubgSellSubmission[];
  allPubgAccounts: PubgAccount[];
  togglePubgDisplay: (id: string, newDisplay: 'نعم' | 'لا' | 'كلا') => Promise<void>;
  togglePubgSold: (id: string, isSold: boolean) => Promise<void>;
  toggleUcPackageStock: (id: string, isAvailable: boolean) => Promise<void>;
  toggleProductStock: (id: string, inStock: boolean) => Promise<void>;
  toggleProductVisibility: (id: string, isVisible: boolean) => Promise<void>;
  buyNowDirect: (product: Product, quantity?: number) => void;
  approvePubgSubmission: (id: string) => void;
  rejectPubgSubmission: (id: string) => void;
  deletePubgSubmission: (id: string) => void;

  // Apps Script live sync
  refreshFromAppsScript: () => Promise<void>;
  isAppsScriptSyncing: boolean;

  // Admin Actions
  addProduct: (product: Omit<Product, 'id'>) => void;
  updateProduct: (id: string, product: Partial<Product>) => void;
  deleteProduct: (id: string) => void;

  addPubgAccount: (account: Omit<PubgAccount, 'id'>) => void;
  updatePubgAccount: (id: string, account: Partial<PubgAccount>) => void;
  deletePubgAccount: (id: string) => void;

  addUcPackage: (pkg: Omit<UcPackage, 'id'>) => void;
  updateUcPackage: (id: string, pkg: Partial<UcPackage>) => void;
  deleteUcPackage: (id: string) => void;

  // Delivery Rates Admin Actions
  addDeliveryRate: (rate: Omit<DeliveryCityRate, 'id'>) => Promise<void>;
  updateDeliveryRate: (id: string, rate: Partial<DeliveryCityRate>) => Promise<void>;
  deleteDeliveryRate: (id: string) => Promise<void>;
  resetDeliveryRates: () => Promise<void>;
  syncDeliveryRatesToSheets: () => Promise<boolean>;

  updateSettings: (newSettings: Partial<StoreSettings>) => void;
  updateHomepageConfig: (homepage: HomepageConfig) => Promise<void>;
  fetchOrdersFromSheets: () => Promise<Order[]>;
  updateOrderStatus: (orderId: string, status: Order['status']) => Promise<void>;
  deleteOrder: (orderId: string) => void;
  resetToDefaults: () => void;

  // Data Loading Notification
  isDataLoading: boolean;
  dataLoadedMessage: string | null;
  dismissDataLoadedMessage: () => void;

  // Dynamic Categories Management
  categories: string[];
  categoryItems: CategoryItem[];
  similarCategoryGroups: SimilarCategoryGroup[];
  isCategoriesLoading: boolean;
  categoriesError: string | null;
  fetchCategoriesFromSheets: () => Promise<{ success: boolean; error?: string }>;
  syncCategoriesWithProductsFromSheets: () => Promise<{ success: boolean; message?: string; addedFromProducts?: string[]; error?: string }>;
  mergeCategoryItems: (sourceId: string, targetId: string) => Promise<{ success: boolean; message: string; movedProductsCount?: number }>;
  addCategoryItem: (data: { name: string; slug?: string; status?: CategoryStatus; sortOrder?: number }) => Promise<{ success: boolean; message: string }>;
  updateCategoryItem: (id: string, data: Partial<CategoryItem>) => Promise<{ success: boolean; message: string }>;
  deleteCategoryItem: (id: string) => Promise<{ success: boolean; message: string }>;
  toggleCategoryItemStatus: (id: string, status?: CategoryStatus) => Promise<{ success: boolean; message: string }>;
  reorderCategoryItems: (items: { id: string; sortOrder: number }[]) => Promise<{ success: boolean; message: string }>;
  addCategory: (name: string) => Promise<boolean>;
  deleteCategory: (name: string) => Promise<boolean>;
  saveCategoriesToSheets: (cats: string[]) => Promise<boolean>;

  // Server & Apps Script Verified Admin Auth Session
  adminAuthStatus: AdminAuthStatus | null;
  isAdminAuthenticated: boolean;
  adminUsername: string;
  refreshAdminAuthStatus: () => Promise<AdminAuthStatus | null>;
  submitAdminAuth: (
    mode: 'claim' | 'login',
    username: string,
    password: string
  ) => Promise<{ success: boolean; message?: string; username?: string }>;
  completeAdminLogin: (token: string, username: string) => Promise<void>;
  logoutAdmin: () => Promise<void>;
  changeAdminCredentials: (currentPassword: string, newUsername: string, newPassword: string) => Promise<{ success: boolean; message: string }>;
}

const StoreContext = createContext<StoreContextType | undefined>(undefined);

export const DEFAULT_CATEGORIES: string[] = [
  'الكل',
  'كاميرات المراقبة',
  'سماعات',
  'مبردات',
  'كروت شاشة',
  'مايكروفونات',
  'كيبوردات',
  'ماوسات',
  'إكسسوارات',
];

const STORAGE_KEYS = {
  PRODUCTS: 'rtg_products_v4_unified',
  PUBG_ACCOUNTS: 'rtg_pubg_accounts_v4_unified',
  UC_PACKAGES: 'rtg_uc_packages_v4_unified',
  DELIVERY_RATES: 'rtg_delivery_rates_v4_unified',
  SETTINGS: 'rtg_settings_v4_unified',
  ORDERS: 'rtg_orders_v4_unified',
  CART: 'rtg_cart_v4_unified',
  PUBG_SUBMISSIONS: 'rtg_pubg_submissions_v4_unified',
  CATEGORIES: 'rtg_categories_v4_unified',
};

export const StoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentPage, setCurrentPage] = useState<PageType>('home');
  const [selectedCategory, setSelectedCategory] = useState<string>('الكل');

  // Persistence State
  const [products, setProducts] = useState<Product[]>(() => 
    safeStorage.getItem<Product[]>(STORAGE_KEYS.PRODUCTS, [])
  );

  const [pubgAccounts, setPubgAccounts] = useState<PubgAccount[]>(() => 
    safeStorage.getItem<PubgAccount[]>(STORAGE_KEYS.PUBG_ACCOUNTS, [])
  );

  const [allPubgAccounts, setAllPubgAccounts] = useState<PubgAccount[]>(() => 
    safeStorage.getItem<PubgAccount[]>('rtg_all_pubg_accounts_v2', [])
  );

  const [ucPackages, setUcPackages] = useState<UcPackage[]>(() => 
    safeStorage.getItem<UcPackage[]>(STORAGE_KEYS.UC_PACKAGES, INITIAL_UC_PACKAGES)
  );

  const [deliveryRates, setDeliveryRates] = useState<DeliveryCityRate[]>(() => 
    safeStorage.getItem<DeliveryCityRate[]>(STORAGE_KEYS.DELIVERY_RATES, ALL_DELIVERY_RATES)
  );

  const [settings, setSettings] = useState<StoreSettings>(() => 
    safeStorage.getItem<StoreSettings>(STORAGE_KEYS.SETTINGS, INITIAL_STORE_SETTINGS)
  );

  const [orders, setOrders] = useState<Order[]>(() => 
    safeStorage.getItem<Order[]>(STORAGE_KEYS.ORDERS, [])
  );

  const [pubgSubmissions, setPubgSubmissions] = useState<PubgSellSubmission[]>(() => 
    safeStorage.getItem<PubgSellSubmission[]>(STORAGE_KEYS.PUBG_SUBMISSIONS, [])
  );

  const [cart, setCart] = useState<CartItem[]>(() => 
    safeStorage.getItem<CartItem[]>(STORAGE_KEYS.CART, [])
  );

  const [cities] = useState<LibyanCity[]>(LIBYAN_CITIES);

  const [selectedProduct, setSelectedProduct] = useState<Product | null>(() =>
    safeStorage.getItem<Product | null>('rtg_selected_product_v1', null)
  );

  const openProductDetails = (product: Product) => {
    setSelectedProduct(product);
    safeStorage.setItem('rtg_selected_product_v1', product);
    setCurrentPage('product_detail');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Modals state
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [selectedUcPackage, setSelectedUcPackage] = useState<UcPackage | null>(null);
  const [selectedAccountForBuy, setSelectedAccountForBuy] = useState<PubgAccount | null>(null);
  const [isSellAccountOpen, setIsSellAccountOpen] = useState(false);
  const [previewVideoUrl, setPreviewVideoUrl] = useState<string | null>(null);

  const [isAppsScriptSyncing, setIsAppsScriptSyncing] = useState(false);
  const [isDataLoading, setIsDataLoading] = useState<boolean>(true);
  const [dataLoadedMessage, setDataLoadedMessage] = useState<string | null>(null);
  const [hasShownLoadedToast, setHasShownLoadedToast] = useState(false);

  const [categories, setCategories] = useState<string[]>(() =>
    safeStorage.getItem<string[]>(STORAGE_KEYS.CATEGORIES, DEFAULT_CATEGORIES)
  );
  const [categoryItems, setCategoryItems] = useState<CategoryItem[]>([]);
  const [similarCategoryGroups, setSimilarCategoryGroups] = useState<SimilarCategoryGroup[]>([]);
  const [isCategoriesLoading, setIsCategoriesLoading] = useState<boolean>(false);
  const [categoriesError, setCategoriesError] = useState<string | null>(null);

  const [adminAuthStatus, setAdminAuthStatus] = useState<AdminAuthStatus | null>(null);
  const [isAdminAuthenticated, setIsAdminAuthenticated] = useState<boolean>(false);
  const [adminUsername, setAdminUsername] = useState<string>('admin');
  const orderSubmissionGuardRef = useRef<number>(0);

  const isExpressJsonResponse = (res: Response): boolean => {
    if (res.status === 404 || res.status === 405) return false;
    const ct = (res.headers.get('content-type') || '').toLowerCase();
    return Boolean(ct && ct.includes('application/json'));
  };

  const refreshAdminAuthStatus = async (): Promise<AdminAuthStatus | null> => {
    const cfg = AppsScriptService.getConfig();
    let expressReachable = false;
    let expressStatus: AdminAuthStatus | null = null;

    try {
      const res = await fetch('/api/admin/auth/status');
      if (isExpressJsonResponse(res) && res.ok) {
        expressReachable = true;
        const data = await res.json();
        expressStatus = {
          configured: Boolean(data.configured),
          hasEnvPasscode: Boolean(data.hasEnvPasscode),
          usernameHint: data.usernameHint || 'admin',
        };
      }
    } catch {
      // ignore offline / static host error
    }

    if (expressReachable && expressStatus) {
      // If Express is not configured yet, check whether Google Sheets already has configured admin auth
      if (!expressStatus.configured && cfg.webAppUrl) {
        const gasStatus = await AppsScriptService.getAdminAuthStatus(cfg.webAppUrl).catch(() => null);
        if (gasStatus && !gasStatus.legacyUnsupported && gasStatus.configured) {
          expressStatus = {
            configured: true,
            hasEnvPasscode: false,
            usernameHint: gasStatus.usernameHint || expressStatus.usernameHint || 'admin',
          };
        }
      }
      setAdminAuthStatus(expressStatus);
      if (!getAdminToken() && expressStatus.usernameHint) {
        setAdminUsername(expressStatus.usernameHint);
      }
      return expressStatus;
    }

    // Static host fallback (GitHub Pages): check Google Apps Script directly
    const gasStatus = await AppsScriptService.getAdminAuthStatus(cfg.webAppUrl).catch(() => null);
    const fallbackStatus: AdminAuthStatus = gasStatus
      ? {
          configured: Boolean(gasStatus.configured),
          hasEnvPasscode: false,
          usernameHint: gasStatus.usernameHint || settings.adminUsername || 'admin',
        }
      : {
          configured: false,
          hasEnvPasscode: false,
          usernameHint: settings.adminUsername || 'admin',
        };
    setAdminAuthStatus(fallbackStatus);
    if (!getAdminToken() && fallbackStatus.usernameHint) {
      setAdminUsername(fallbackStatus.usernameHint);
    }
    return fallbackStatus;
  };

  // Trigger notification when data is loaded for the first time
  useEffect(() => {
    if (!isDataLoading && !hasShownLoadedToast) {
      setHasShownLoadedToast(true);
      setDataLoadedMessage('تم عرض المنتجات، يمكنك الشراء الآن!');
      const timer = setTimeout(() => {
        setDataLoadedMessage(null);
      }, 5000);
      return () => clearTimeout(timer);
    }
  }, [isDataLoading, hasShownLoadedToast]);

  const dismissDataLoadedMessage = () => {
    setDataLoadedMessage(null);
  };

  const applyCategoryItems = (
    items: CategoryItem[],
    syncServer: boolean = false,
    simGroups?: SimilarCategoryGroup[]
  ) => {
    const sorted = [...items].sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));
    setCategoryItems(sorted);
    if (Array.isArray(simGroups)) {
      setSimilarCategoryGroups(simGroups);
    }

    const activeNames = ['الكل'];
    for (const item of sorted) {
      if (item.status === 'نشط' && item.name && !activeNames.includes(item.name)) {
        activeNames.push(item.name);
      }
    }
    setCategories(activeNames);
    safeStorage.setItem(STORAGE_KEYS.CATEGORIES, activeNames);

    if (selectedCategory !== 'الكل' && !activeNames.includes(selectedCategory)) {
      setSelectedCategory('الكل');
    }

    if (syncServer && getAdminToken()) {
      fetch('/api/store/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getAdminAuthHeaders() },
        body: JSON.stringify({
          categories: activeNames,
          categoryItems: sorted,
          ...(Array.isArray(simGroups) ? { similarCategoryGroups: simGroups } : {}),
        }),
      }).catch(() => {});
    }
  };

  const fetchCategoriesFromSheets = async (): Promise<{ success: boolean; error?: string }> => {
    const cfg = AppsScriptService.getConfig();
    if (!cfg.webAppUrl) {
      const msg = 'لم يتم ضبط رابط Google Apps Script. يرجى إعداده في تبويب ربط الشيت.';
      setCategoriesError(msg);
      setCategoryItems([]);
      setSimilarCategoryGroups([]);
      return { success: false, error: msg };
    }

    setIsCategoriesLoading(true);
    setCategoriesError(null);
    try {
      const res = await AppsScriptService.fetchCategoriesWithMeta(cfg.webAppUrl, false);
      applyCategoryItems(res.categories, true, res.similarGroups);
      return { success: true };
    } catch (err: any) {
      const errMsg = err?.message || 'فشل الاتصال بـ Google Sheets لجلب التصنيفات';
      setCategoriesError(errMsg);
      setCategoryItems([]);
      setSimilarCategoryGroups([]);
      return { success: false, error: errMsg };
    } finally {
      setIsCategoriesLoading(false);
    }
  };

  const syncCategoriesWithProductsFromSheets = async (): Promise<{
    success: boolean;
    message?: string;
    addedFromProducts?: string[];
    error?: string;
  }> => {
    const cfg = AppsScriptService.getConfig();
    if (!cfg.webAppUrl) {
      const msg = 'لم يتم ضبط رابط Google Apps Script. يرجى إعداده في تبويب ربط الشيت.';
      setCategoriesError(msg);
      return { success: false, error: msg };
    }

    setIsCategoriesLoading(true);
    setCategoriesError(null);
    try {
      const res = await AppsScriptService.syncCategoriesWithProducts(cfg.webAppUrl);
      applyCategoryItems(res.categories, true, res.similarGroups);
      return {
        success: true,
        message: res.message,
        addedFromProducts: res.addedFromProducts,
      };
    } catch (err: any) {
      const errMsg = err?.message || 'فشل مزامنة التصنيفات مع المنتجات في Google Sheets';
      setCategoriesError(errMsg);
      return { success: false, error: errMsg };
    } finally {
      setIsCategoriesLoading(false);
    }
  };

  const mergeCategoryItems = async (
    sourceId: string,
    targetId: string
  ): Promise<{ success: boolean; message: string; movedProductsCount?: number }> => {
    const sourceCat = categoryItems.find((c) => c.id === sourceId);
    const targetCat = categoryItems.find((c) => c.id === targetId);
    if (!sourceCat || !targetCat) {
      return { success: false, message: 'لم يتم العثور على التصنيفات المحددة للدمج' };
    }

    const cfg = AppsScriptService.getConfig();
    if (!cfg.webAppUrl) {
      return { success: false, message: 'لم يتم ربط Google Apps Script' };
    }

    try {
      const res = await AppsScriptService.mergeCategories(cfg.webAppUrl, sourceId, targetId);
      const srcNorm = sourceCat.name.trim().toLowerCase();
      const updatedProducts = products.map((p) =>
        (p.category || '').trim().toLowerCase() === srcNorm
          ? { ...p, category: targetCat.name }
          : p
      );
      setProducts(updatedProducts);
      applyCategoryItems(res.categories, true, res.similarGroups);
      if (getAdminToken()) {
        fetch('/api/store/sync', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...getAdminAuthHeaders() },
          body: JSON.stringify({ products: updatedProducts }),
        }).catch(() => {});
      }

      return {
        success: true,
        message: res.message,
        movedProductsCount: res.movedProductsCount,
      };
    } catch (err: any) {
      return { success: false, message: err?.message || 'تعذر دمج التصنيفين في Google Sheets' };
    }
  };

  const addCategoryItem = async (data: {
    name: string;
    slug?: string;
    status?: CategoryStatus;
    sortOrder?: number;
  }): Promise<{ success: boolean; message: string }> => {
    const trimmed = data.name.trim();
    if (!trimmed) {
      return { success: false, message: 'يرجى كتابة اسم التصنيف' };
    }
    if (trimmed === 'الكل') {
      return { success: false, message: 'لا يمكن إضافة تصنيف باسم "الكل"' };
    }
    if (categoryItems.some((c) => c.name.trim().toLowerCase() === trimmed.toLowerCase())) {
      return { success: false, message: `التصنيف "${trimmed}" موجود بالفعل ولا يمكن تكراره` };
    }

    const cfg = AppsScriptService.getConfig();
    if (!cfg.webAppUrl) {
      return { success: false, message: 'لم يتم ربط Google Apps Script' };
    }

    try {
      const res = await AppsScriptService.addCategoryItem(cfg.webAppUrl, { ...data, name: trimmed });
      applyCategoryItems(res.categories, true, res.similarGroups);
      setCategoriesError(null);
      return { success: true, message: res.message };
    } catch (err: any) {
      return { success: false, message: err?.message || 'فشل إضافة التصنيف في Google Sheets' };
    }
  };

  const updateCategoryItem = async (
    id: string,
    data: Partial<CategoryItem>
  ): Promise<{ success: boolean; message: string }> => {
    const existingItem = categoryItems.find((c) => c.id === id);
    if (data.name !== undefined) {
      const trimmed = data.name.trim();
      if (!trimmed) {
        return { success: false, message: 'اسم التصنيف لا يمكن أن يكون فارغاً' };
      }
      if (trimmed === 'الكل') {
        return { success: false, message: 'لا يمكن استخدام الاسم المحجوز "الكل"' };
      }
      if (categoryItems.some((c) => c.id !== id && c.name.trim().toLowerCase() === trimmed.toLowerCase())) {
        return { success: false, message: `يوجد تصنيف آخر بنفس الاسم "${trimmed}"` };
      }
    }

    const cfg = AppsScriptService.getConfig();
    if (!cfg.webAppUrl) {
      return { success: false, message: 'لم يتم ربط Google Apps Script' };
    }

    try {
      const res = await AppsScriptService.updateCategoryItem(cfg.webAppUrl, id, data);
      if (existingItem && data.name && existingItem.name.trim() !== data.name.trim()) {
        const oldNorm = existingItem.name.trim().toLowerCase();
        const newNameClean = data.name.trim();
        const updatedProducts = products.map((p) =>
          (p.category || '').trim().toLowerCase() === oldNorm
            ? { ...p, category: newNameClean }
            : p
        );
        setProducts(updatedProducts);
      }
      applyCategoryItems(res.categories, true, res.similarGroups);
      return { success: true, message: res.message };
    } catch (err: any) {
      return { success: false, message: err?.message || 'فشل تعديل التصنيف في Google Sheets' };
    }
  };

  const deleteCategoryItem = async (id: string): Promise<{ success: boolean; message: string }> => {
    const target = categoryItems.find((c) => c.id === id);
    if (!target) {
      return { success: false, message: 'لم يتم العثور على التصنيف' };
    }
    if (target.name === 'الكل') {
      return { success: false, message: 'لا يمكن حذف قسم "الكل" الأساسي' };
    }

    const linkedProds = products.filter(
      (p) => (p.category || '').trim().toLowerCase() === target.name.trim().toLowerCase()
    );
    const countCheck = Math.max(linkedProds.length, target.productCount || 0);
    if (countCheck > 0) {
      return {
        success: false,
        message: `لا يمكن حذف تصنيف "${target.name}" لأنه مرتبط بعدد (${countCheck}) منتج في المتجر. يرجى تعديل تصنيف تلك المنتجات أولاً قبل الحذف.`,
      };
    }

    const cfg = AppsScriptService.getConfig();
    if (!cfg.webAppUrl) {
      return { success: false, message: 'لم يتم ربط Google Apps Script' };
    }

    try {
      const res = await AppsScriptService.deleteCategoryItem(cfg.webAppUrl, id);
      applyCategoryItems(res.categories, true, res.similarGroups);
      return { success: true, message: res.message };
    } catch (err: any) {
      return { success: false, message: err?.message || 'تعذر حذف التصنيف من Google Sheets' };
    }
  };

  const toggleCategoryItemStatus = async (
    id: string,
    status?: CategoryStatus
  ): Promise<{ success: boolean; message: string }> => {
    const cfg = AppsScriptService.getConfig();
    if (!cfg.webAppUrl) {
      return { success: false, message: 'لم يتم ربط Google Apps Script' };
    }

    try {
      const res = await AppsScriptService.toggleCategoryItemStatus(cfg.webAppUrl, id, status);
      applyCategoryItems(res.categories, true, res.similarGroups);
      return { success: true, message: res.message };
    } catch (err: any) {
      return { success: false, message: err?.message || 'تعذر تغيير حالة التصنيف في Google Sheets' };
    }
  };

  const reorderCategoryItems = async (
    items: { id: string; sortOrder: number }[]
  ): Promise<{ success: boolean; message: string }> => {
    const cfg = AppsScriptService.getConfig();
    if (!cfg.webAppUrl) {
      return { success: false, message: 'لم يتم ربط Google Apps Script' };
    }

    try {
      const res = await AppsScriptService.reorderCategoryItems(cfg.webAppUrl, items);
      applyCategoryItems(res.categories, true, res.similarGroups);
      return { success: true, message: res.message };
    } catch (err: any) {
      return { success: false, message: err?.message || 'تعذر حفظ ترتيب التصنيفات في Google Sheets' };
    }
  };

  const addCategory = async (name: string): Promise<boolean> => {
    const res = await addCategoryItem({ name });
    if (res.success) return true;
    const trimmed = name.trim();
    if (!trimmed) return false;
    if (categories.includes(trimmed)) return false;

    const newCats = [...categories, trimmed];
    setCategories(newCats);
    safeStorage.setItem(STORAGE_KEYS.CATEGORIES, newCats);

    const cfg = AppsScriptService.getConfig();
    if (cfg.webAppUrl) {
      try {
        await AppsScriptService.saveCategories(cfg.webAppUrl, newCats);
      } catch (e) {
        console.warn('Failed saving categories to Sheets:', e);
      }
    }
    return true;
  };

  const deleteCategory = async (name: string): Promise<boolean> => {
    if (name === 'الكل') return false;
    const matchItem = categoryItems.find((c) => c.name === name);
    if (matchItem) {
      const res = await deleteCategoryItem(matchItem.id);
      return res.success;
    }

    const newCats = categories.filter((c) => c !== name);
    setCategories(newCats);
    safeStorage.setItem(STORAGE_KEYS.CATEGORIES, newCats);
    if (selectedCategory === name) {
      setSelectedCategory('الكل');
    }

    const cfg = AppsScriptService.getConfig();
    if (cfg.webAppUrl) {
      try {
        await AppsScriptService.saveCategories(cfg.webAppUrl, newCats);
      } catch (e) {
        console.warn('Failed saving categories to Sheets:', e);
      }
    }
    return true;
  };

  const saveCategoriesToSheets = async (cats: string[]): Promise<boolean> => {
    const cfg = AppsScriptService.getConfig();
    if (!cfg.webAppUrl) return false;
    try {
      await AppsScriptService.saveCategories(cfg.webAppUrl, cats);
      setCategories(cats);
      safeStorage.setItem(STORAGE_KEYS.CATEGORIES, cats);
      return true;
    } catch (e) {
      console.warn('Error saving categories to Sheets:', e);
      return false;
    }
  };

  const fetchAdminStoreData = async () => {
    const token = getAdminToken();
    if (!token) return;
    if (token.startsWith('gas.')) {
      // Static GitHub Pages session verified via Apps Script: fetch live orders directly
      const cfg = AppsScriptService.getConfig();
      if (cfg.webAppUrl) {
        const gasOrders = await AppsScriptService.fetchOrders(cfg.webAppUrl).catch(() => []);
        if (gasOrders.length > 0) {
          setOrders((prev) => {
            const byId = new Map<string, Order>();
            for (const o of gasOrders) {
              if (o?.id) byId.set(o.id, o);
            }
            for (const o of prev) {
              if (o?.id && !byId.has(o.id)) byId.set(o.id, o);
            }
            return Array.from(byId.values());
          });
        }
      }
      return;
    }

    try {
      const res = await fetch('/api/admin/store', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        if (res.status === 401) {
          clearAdminSession();
          setIsAdminAuthenticated(false);
        }
        return;
      }
      const data = await res.json();
      if (data && data.status === 'success') {
        if (Array.isArray(data.orders)) {
          setOrders((prev) => {
            const byId = new Map<string, Order>();
            for (const o of data.orders as Order[]) {
              if (o?.id) byId.set(o.id, o);
            }
            for (const o of prev) {
              if (o?.id && !byId.has(o.id)) byId.set(o.id, o);
            }
            return Array.from(byId.values());
          });
        }
        if (Array.isArray(data.pubgSubmissions)) {
          setPubgSubmissions(data.pubgSubmissions);
        }
        if (Array.isArray(data.allPubgAccounts)) {
          setAllPubgAccounts(data.allPubgAccounts);
        }
      }
    } catch (err) {
      console.warn('Admin store fetch error:', err);
    }
  };

  const completeAdminLogin = async (token: string, username: string) => {
    setAdminSession(token, username);
    setAdminUsername(username || 'admin');
    setIsAdminAuthenticated(true);
    await fetchAdminStoreData();
    refreshFromAppsScript();
  };

  const submitAdminAuth = async (
    mode: 'claim' | 'login',
    username: string,
    password: string
  ): Promise<{ success: boolean; message?: string; username?: string }> => {
    const cleanUser = username.trim() || 'admin';
    const cfg = AppsScriptService.getConfig();

    // 1. Try Express backend first when available
    try {
      const endpoint = mode === 'claim' ? '/api/admin/auth/claim' : '/api/admin/auth/login';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: cleanUser, password }),
      });

      if (isExpressJsonResponse(res)) {
        const data = await res.json().catch(() => ({}));
        if (res.ok && data?.token) {
          const finalUser = data.username || cleanUser;
          await completeAdminLogin(data.token, finalUser);

          // Sync password hash to Google Sheets cleanly so static GitHub Pages login matches
          if (cfg.webAppUrl) {
            if (mode === 'claim') {
              AppsScriptService.claimAdminCredentials(cfg.webAppUrl, finalUser, password).catch(() => {});
            } else {
              AppsScriptService.getAdminAuthStatus(cfg.webAppUrl)
                .then((gasSt) => {
                  if (gasSt && !gasSt.legacyUnsupported && !gasSt.configured) {
                    AppsScriptService.claimAdminCredentials(cfg.webAppUrl, finalUser, password).catch(() => {});
                  }
                })
                .catch(() => {});
            }
          }

          return { success: true, username: finalUser };
        }

        // If Express DB isn't claimed yet (409) while Google Sheets IS configured, verify via Sheets and sync Express
        if (mode === 'login' && res.status === 409 && cfg.webAppUrl) {
          const gasLogin = await AppsScriptService.verifyAdminLogin(cfg.webAppUrl, cleanUser, password);
          if (gasLogin.success) {
            const claimSync = await fetch('/api/admin/auth/claim', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ username: gasLogin.username || cleanUser, password }),
            });
            const claimData = await claimSync.json().catch(() => ({}));
            if (claimSync.ok && claimData?.token) {
              await completeAdminLogin(claimData.token, claimData.username || cleanUser);
              return { success: true, username: claimData.username || cleanUser };
            }
          }
          return { success: false, message: gasLogin.message || data?.message || 'اسم المستخدم أو كلمة المرور غير صحيحة!' };
        }

        return { success: false, message: data?.message || 'اسم المستخدم أو كلمة المرور غير صحيحة!' };
      }
    } catch {
      // Network error or static host: continue to Google Apps Script fallback
    }

    // 2. Direct Google Apps Script Auth (Static GitHub Pages deployment)
    if (mode === 'claim') {
      const claimRes = await AppsScriptService.claimAdminCredentials(cfg.webAppUrl, cleanUser, password);
      if (claimRes.success && claimRes.token) {
        await completeAdminLogin(claimRes.token, claimRes.username || cleanUser);
        return { success: true, username: claimRes.username || cleanUser, message: claimRes.message };
      }
      return { success: false, message: claimRes.message || 'تعذر تفعيل بيانات الأدمن في Google Sheets' };
    }

    const gasVerify = await AppsScriptService.verifyAdminLogin(cfg.webAppUrl, cleanUser, password);
    if (gasVerify.success && gasVerify.token) {
      await completeAdminLogin(gasVerify.token, gasVerify.username || cleanUser);
      return { success: true, username: gasVerify.username || cleanUser };
    }
    if (gasVerify.needsSetup) {
      await refreshAdminAuthStatus();
    }
    return { success: false, message: gasVerify.message || 'اسم المستخدم أو كلمة المرور غير صحيحة!' };
  };

  const logoutAdmin = async () => {
    const token = getAdminToken();
    if (token && !token.startsWith('gas.')) {
      fetch('/api/admin/auth/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      }).catch(() => {});
    }
    clearAdminSession();
    setIsAdminAuthenticated(false);
    await refreshAdminAuthStatus();
  };

  const changeAdminCredentials = async (
    currentPassword: string,
    newUsername: string,
    newPassword: string
  ): Promise<{ success: boolean; message: string }> => {
    if (!newUsername.trim() || !newPassword.trim()) {
      return { success: false, message: 'يرجى إدخال اسم المستخدم الجديد وكلمة المرور الجديدة' };
    }

    const cleanNewUser = newUsername.trim();
    const cleanNewPass = newPassword.trim();
    const cfg = AppsScriptService.getConfig();
    const activeToken = getAdminToken() || '';
    const useExpress = Boolean(activeToken && !activeToken.startsWith('gas.'));

    if (useExpress) {
      try {
        const res = await fetch('/api/admin/auth/change-password', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...getAdminAuthHeaders(),
          },
          body: JSON.stringify({
            currentPassword,
            newUsername: cleanNewUser,
            newPassword: cleanNewPass,
          }),
        });

        if (isExpressJsonResponse(res)) {
          const data = await res.json().catch(() => ({}));
          if (!res.ok || data?.status === 'error') {
            return { success: false, message: data?.message || 'تعذر تحديث بيانات دخول الأدمن' };
          }

          const finalUsername = data.username || cleanNewUser;
          if (data.token) {
            setAdminSession(data.token, finalUsername);
          }
          setAdminUsername(finalUsername);
          setSettings((prev) => ({
            ...prev,
            adminUsername: finalUsername,
          }));
          await refreshAdminAuthStatus();

          // Sync the updated password hash to Google Sheets as well!
          if (cfg.webAppUrl) {
            const gasSync = await AppsScriptService.saveAdminCredentials(cfg.webAppUrl, finalUsername, {
              currentPassword,
              newPassword: cleanNewPass,
            });
            if (!gasSync.success) {
              return {
                success: true,
                message: `تم تحديث كلمة المرور على الخادم بنجاح، لكن لم تصل لـ Google Sheets (${gasSync.message || 'تأكد من نشر أحدث كود Apps Script'}).`,
              };
            }
          }

          return {
            success: true,
            message: 'تم تشفير وتحديث بيانات دخول الأدمن في الخادم وGoogle Sheets معاً بنجاح!',
          };
        }
      } catch (err: any) {
        // Fall through to Google Apps Script below if static host
        console.warn('Express change-password unavailable, using Google Sheets directly:', err);
      }
    }

    // Static host (GitHub Pages) or GAS token session: update directly in Google Sheets
    const gasRes = await AppsScriptService.saveAdminCredentials(cfg.webAppUrl, cleanNewUser, {
      currentPassword,
      newPassword: cleanNewPass,
    });
    if (!gasRes.success) {
      return { success: false, message: gasRes.message || 'تعذر تحديث بيانات الدخول في Google Sheets' };
    }

    const finalUsername = gasRes.username || cleanNewUser;
    if (gasRes.token) {
      setAdminSession(gasRes.token, finalUsername);
    }
    setAdminUsername(finalUsername);
    setSettings((prev) => ({
      ...prev,
      adminUsername: finalUsername,
    }));
    await refreshAdminAuthStatus();

    return {
      success: true,
      message: gasRes.message || 'تم تحديث وحفظ كلمة المرور الجديدة في Google Sheets بنجاح!',
    };
  };

  // Fetch live store data from backend API (/api/store) and optionally Google Apps Script
  const fetchServerData = async (): Promise<boolean> => {
    try {
      const res = await fetch('/api/store');
      if (res.ok) {
        const data = await res.json();
        if (data && data.status === 'success') {
          let hasContent = false;
          if (Array.isArray(data.products) && data.products.length > 0) {
            setProducts(data.products);
            hasContent = true;
          }
          if (Array.isArray(data.pubgAccounts)) {
            setPubgAccounts(data.pubgAccounts);
          }
          if (Array.isArray(data.allPubgAccounts)) {
            setAllPubgAccounts(data.allPubgAccounts);
          }
          if (Array.isArray(data.ucPackages)) {
            setUcPackages(data.ucPackages);
          }
          if (Array.isArray(data.deliveryRates) && data.deliveryRates.length > 0) {
            setDeliveryRates(data.deliveryRates);
          }
          if (Array.isArray(data.categoryItems) && data.categoryItems.length > 0) {
            applyCategoryItems(data.categoryItems, false, data.similarCategoryGroups);
          } else if (Array.isArray(data.categories) && data.categories.length > 0) {
            setCategories(data.categories);
            safeStorage.setItem(STORAGE_KEYS.CATEGORIES, data.categories);
          }
          if (data.settings && typeof data.settings === 'object') {
            setSettings((prev) => ({
              ...prev,
              ...data.settings,
              homepage: data.settings.homepage || prev.homepage || DEFAULT_HOMEPAGE_CONFIG,
            }));
          }

          // Unblock loading state immediately so products display in less than 1 second!
          if (hasContent || Array.isArray(data.products)) {
            setIsDataLoading(false);
          }
          return true;
        }
      }
    } catch (err) {
      console.warn('Local API fetch error:', err);
    }
    return false;
  };

  // Fetch live store data from Google Apps Script Web App
  const refreshFromAppsScript = async () => {
    // Always fetch unified server data first (instant response)
    await fetchServerData();

    const config = AppsScriptService.getConfig();
    if (!config.webAppUrl) {
      setIsDataLoading(false);
      return;
    }

    // Helper to normalize PUBG accounts and ensure videoUrl is detected from any field (including storeReceivePhone if entered as Drive link)
    const normalizeAccounts = (accounts: PubgAccount[]): PubgAccount[] => {
      return accounts.map((acc) => {
        let finalVideo = acc.videoUrl || '';
        // If videoUrl is empty or not a link, check if storeReceivePhone or transferPhone has a video link
        if (!finalVideo || !finalVideo.startsWith('http')) {
          if (acc.storeReceivePhone && (acc.storeReceivePhone.includes('drive.google.com') || acc.storeReceivePhone.includes('youtu') || acc.storeReceivePhone.includes('.mp4'))) {
            finalVideo = acc.storeReceivePhone;
          } else if (acc.transferPhone && (acc.transferPhone.includes('drive.google.com') || acc.transferPhone.includes('youtu') || acc.transferPhone.includes('.mp4'))) {
            finalVideo = acc.transferPhone;
          }
        }
        return {
          ...acc,
          videoUrl: finalVideo,
        };
      });
    };

    try {
      setIsAppsScriptSyncing(true);
      const data = await AppsScriptService.fetchStoreData(config.webAppUrl);

      if (data.products && Array.isArray(data.products)) {
        setProducts(data.products);
      }
      if (data.pubgAccounts && Array.isArray(data.pubgAccounts)) {
        const normAccounts = normalizeAccounts(data.pubgAccounts);
        setPubgAccounts(normAccounts);
      }
      if (data.allPubgAccounts && Array.isArray(data.allPubgAccounts)) {
        const normAll = normalizeAccounts(data.allPubgAccounts);
        setAllPubgAccounts(normAll);
      } else if (data.pubgAccounts && Array.isArray(data.pubgAccounts)) {
        const normAccounts = normalizeAccounts(data.pubgAccounts);
        setAllPubgAccounts(normAccounts);
      }
      if (data.pubgSubmissions && Array.isArray(data.pubgSubmissions)) {
        setPubgSubmissions(data.pubgSubmissions);
      }
      if (data.ucPackages && Array.isArray(data.ucPackages)) {
        setUcPackages(data.ucPackages);
      }
      if (data.deliveryRates && Array.isArray(data.deliveryRates)) {
        setDeliveryRates(data.deliveryRates);
      }
      if (data.categoryItems && Array.isArray(data.categoryItems)) {
        applyCategoryItems(data.categoryItems, false, data.similarCategoryGroups);
        setCategoriesError(null);
      } else if (data.categories && Array.isArray(data.categories) && data.categories.length > 0) {
        setCategories(data.categories);
        safeStorage.setItem(STORAGE_KEYS.CATEGORIES, data.categories);
      }
      if (data.orders && Array.isArray(data.orders)) {
        setOrders((prev) => {
          const byId = new Map<string, Order>();
          for (const o of data.orders as Order[]) {
            if (o?.id) byId.set(o.id, o);
          }
          for (const o of prev) {
            if (o?.id && !byId.has(o.id)) byId.set(o.id, o);
          }
          return Array.from(byId.values());
        });
      }
      if (data.settings && typeof data.settings === 'object') {
        setSettings((prev) => ({
          ...prev,
          ...data.settings,
          homepage: data.settings?.homepage || prev.homepage || DEFAULT_HOMEPAGE_CONFIG,
        }));
      }

      // Sync fetched Apps Script data to backend server only when admin session is active
      if (getAdminToken()) {
        const normalizedAccountsForSync = data.pubgAccounts ? normalizeAccounts(data.pubgAccounts) : [];
        const normalizedAllForSync = data.allPubgAccounts ? normalizeAccounts(data.allPubgAccounts) : normalizedAccountsForSync;

        fetch('/api/store/sync', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...getAdminAuthHeaders() },
          body: JSON.stringify({
            products: data.products || [],
            pubgAccounts: normalizedAccountsForSync,
            allPubgAccounts: normalizedAllForSync,
            ucPackages: data.ucPackages || [],
            deliveryRates: data.deliveryRates || deliveryRates,
            categories: data.categories,
            categoryItems: data.categoryItems,
            similarCategoryGroups: data.similarCategoryGroups,
            settings: data.settings,
            pubgSubmissions: data.pubgSubmissions || [],
            ...(Array.isArray(data.orders) ? { orders: data.orders } : {}),
          }),
        }).catch(() => {});
      }
    } catch (e) {
      console.warn('Could not auto-fetch from Google Apps Script:', e);
    } finally {
      setIsAppsScriptSyncing(false);
      setIsDataLoading(false);
    }
  };

  // Auto-fetch on mount, purge legacy plaintext storage, interval polling, and window/tab focus
  useEffect(() => {
    purgeLegacyAdminStorage();
    refreshAdminAuthStatus();
    // Immediate initial sync (instant server response first, background Apps Script sync second)
    fetchServerData();
    refreshFromAppsScript();

    // Fast local server poll every 25 seconds (zero lag, compressed, lightweight)
    const serverInterval = setInterval(() => {
      fetchServerData();
    }, 25000);

    // Periodic Apps Script sync every 60 seconds
    const appsScriptInterval = setInterval(() => {
      refreshFromAppsScript();
    }, 60000);

    // Refresh immediately when user returns to tab or focuses window
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        fetchServerData();
        refreshFromAppsScript();
      }
    };

    window.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('focus', handleVisibilityChange);

    return () => {
      clearInterval(serverInterval);
      clearInterval(appsScriptInterval);
      window.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('focus', handleVisibilityChange);
    };
  }, []);

  // Sync to local storage safely
  useEffect(() => {
    safeStorage.setItem(STORAGE_KEYS.PRODUCTS, products);
  }, [products]);

  useEffect(() => {
    safeStorage.setItem(STORAGE_KEYS.PUBG_ACCOUNTS, pubgAccounts);
  }, [pubgAccounts]);

  useEffect(() => {
    safeStorage.setItem('rtg_all_pubg_accounts_v2', allPubgAccounts);
  }, [allPubgAccounts]);

  useEffect(() => {
    safeStorage.setItem(STORAGE_KEYS.UC_PACKAGES, ucPackages);
  }, [ucPackages]);

  useEffect(() => {
    safeStorage.setItem(STORAGE_KEYS.SETTINGS, settings);
  }, [settings]);

  useEffect(() => {
    safeStorage.setItem(STORAGE_KEYS.ORDERS, orders);
  }, [orders]);

  useEffect(() => {
    safeStorage.setItem(STORAGE_KEYS.PUBG_SUBMISSIONS, pubgSubmissions);
  }, [pubgSubmissions]);

  useEffect(() => {
    safeStorage.setItem(STORAGE_KEYS.DELIVERY_RATES, deliveryRates);
  }, [deliveryRates]);

  useEffect(() => {
    safeStorage.setItem(STORAGE_KEYS.CART, cart);
  }, [cart]);

  // Cart operations
  const addToCart = (product: Product, quantity: number = 1) => {
    setCart((prev) => {
      const existing = prev.find((item) => item.product.id === product.id);
      if (existing) {
        return prev.map((item) =>
          item.product.id === product.id
            ? { ...item, quantity: item.quantity + quantity }
            : item
        );
      }
      return [...prev, { product, quantity }];
    });
  };

  const removeFromCart = (productId: string) => {
    setCart((prev) => prev.filter((item) => item.product.id !== productId));
  };

  const updateCartQuantity = (productId: string, quantity: number) => {
    if (quantity <= 0) {
      removeFromCart(productId);
      return;
    }
    setCart((prev) =>
      prev.map((item) =>
        item.product.id === productId ? { ...item, quantity } : item
      )
    );
  };

  const clearCart = () => {
    setCart([]);
  };

  const cartTotal = cart.reduce(
    (sum, item) => sum + item.product.price * item.quantity,
    0
  );

  const cartItemsCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  // Open WhatsApp Helper
  const openWhatsApp = (phoneDigits: string, text: string) => {
    const encoded = encodeURIComponent(text);
    const cleanNumber = phoneDigits.replace(/[^0-9]/g, '');
    const url = `https://wa.me/${cleanNumber}?text=${encoded}`;
    window.open(url, '_blank');
  };

  // Helper to record order into local server + connected Google Sheet / Apps Script with Idempotency
  const syncOrderToGoogleSheets = (order: Order, idempotencyKey: string) => {
    // 1. Persist order to local server database with idempotency protection
    fetch('/api/store/order', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...order, idempotencyKey }),
    }).catch(() => {});

    // 2. OAuth Sheets API if configured
    const config = GoogleSheetsService.getConfig();
    const token = GoogleSheetsService.getStoredToken();
    if (config.spreadsheetId && token) {
      GoogleSheetsService.appendOrderToSheet(token, config.spreadsheetId, order).catch(() => {});
    }

    // 3. Apps Script Web App backend if configured (with idempotencyKey)
    const appsScriptConfig = AppsScriptService.getConfig();
    if (appsScriptConfig.webAppUrl) {
      AppsScriptService.submitOrder(appsScriptConfig.webAppUrl, order, idempotencyKey).catch(() => {});
    }
  };

  // Submit Gear Order
  const submitGearOrder = (customerData: {
    name: string;
    phone: string;
    altPhone?: string;
    city: string;
    region?: string;
    deliveryFee?: string | number;
    notes?: string;
    paymentMethod: string;
  }) => {
    if (cart.length === 0) return;
    const nowMs = Date.now();
    if (nowMs - orderSubmissionGuardRef.current < 1500) return;
    orderSubmissionGuardRef.current = nowMs;

    const idempotencyKey = generateIdempotencyKey('gear_order');
    const newOrder: Order = {
      id: `ORD-${nowMs}`,
      type: 'gear',
      customerName: customerData.name,
      phone: customerData.phone,
      altPhone: customerData.altPhone,
      city: customerData.city,
      region: customerData.region || customerData.city,
      deliveryFee: customerData.deliveryFee !== undefined ? String(customerData.deliveryFee) : undefined,
      notes: customerData.notes,
      paymentMethod: customerData.paymentMethod,
      items: cart.map((c) => ({
        productId: c.product.id,
        productName: c.product.name,
        price: c.product.price,
        quantity: c.quantity,
      })),
      total: cartTotal,
      date: new Date().toLocaleString('ar-LY'),
      status: 'pending',
    };

    setOrders((prev) => [newOrder, ...prev]);
    syncOrderToGoogleSheets(newOrder, idempotencyKey);

    // Build WhatsApp message format matching video exactly:
    let message = `*طلب جديد من RTG Gear X* 🎮\n\n`;
    message += `*معلومات العميل والتوصيل:*\n`;
    message += `الاسم: ${customerData.name}\n`;
    message += `الهاتف: ${customerData.phone}\n`;
    if (customerData.altPhone) {
      message += `رقم احتياطي: ${customerData.altPhone}\n`;
    }
    message += `المدينة / المنطقة: ${customerData.city}\n`;
    if (customerData.region && customerData.region !== customerData.city) {
      message += `العنوان التفصيلي: ${customerData.region}\n`;
    }
    if (customerData.deliveryFee) {
      message += `سعر التوصيل: ${customerData.deliveryFee} د.ل\n`;
    }
    if (customerData.notes) {
      message += `ملاحظات العميل: ${customerData.notes}\n`;
    }
    message += `طريقة الدفع: ${customerData.paymentMethod === 'تحويل مصرفي' ? '💳 تحويل مصرفي' : '💵 كاش'}\n\n`;
    message += `*تفاصيل الطلب:*\n`;

    cart.forEach((item, index) => {
      message += `${index + 1}. ${item.product.name}\n`;
      message += `الكمية: ${item.quantity} | السعر: ${item.product.price * item.quantity} د.ل\n`;
    });

    message += `\n*إجمالي المنتجات: ${cartTotal} د.ل*`;
    if (customerData.deliveryFee && typeof customerData.deliveryFee === 'number') {
      message += `\n*الإجمالي الكلي مع التوصيل: ${cartTotal + customerData.deliveryFee} د.ل*`;
    } else if (customerData.deliveryFee) {
      message += `\n*التوصيل التقديري: ${customerData.deliveryFee} د.ل*`;
    }

    openWhatsApp(settings.whatsappNumber, message);
    clearCart();
    setIsCheckoutOpen(false);
    setIsCartOpen(false);
  };

  // Submit UC Order
  const submitUcOrder = (orderData: {
    name: string;
    phone: string;
    pubgId: string;
    pkg: UcPackage;
  }) => {
    const totalUc = orderData.pkg.ucAmount + orderData.pkg.bonusUc;
    const pkgName = `${orderData.pkg.ucAmount} UC ${orderData.pkg.bonusUc > 0 ? `(+${orderData.pkg.bonusUc} مجاناً)` : ''}`;

    const nowMs = Date.now();
    if (nowMs - orderSubmissionGuardRef.current < 1500) return;
    orderSubmissionGuardRef.current = nowMs;

    const idempotencyKey = generateIdempotencyKey('uc_order');
    const newOrder: Order = {
      id: `UC-${nowMs}`,
      type: 'pubg_uc',
      customerName: orderData.name,
      phone: orderData.phone,
      pubgId: orderData.pubgId,
      packageName: pkgName,
      total: orderData.pkg.price,
      date: new Date().toLocaleString('ar-LY'),
      status: 'pending',
    };

    setOrders((prev) => [newOrder, ...prev]);
    syncOrderToGoogleSheets(newOrder, idempotencyKey);

    // Build UC WhatsApp message matching video:
    const now = new Date();
    const formattedDate = `${now.getFullYear()}/${now.getMonth() + 1}/${now.getDate()} ${now.toLocaleTimeString('ar-LY')}`;

    let message = `*طلب شدات جديد – RTG Gear X* ⚡\n\n`;
    message += `👤 *الاسم:* ${orderData.name}\n`;
    message += `📱 *الهاتف:* ${orderData.phone}\n`;
    message += `🆔 *PUBG ID:* ${orderData.pubgId}\n`;
    message += `📦 *الباقة:* ${orderData.pkg.ucAmount} UC\n`;
    message += `💰 *السعر:* ${orderData.pkg.price} د.ل\n`;
    message += `⏰ *الوقت:* ${formattedDate}\n\n`;
    message += `يرجى تأكيد الطلب وإرسال تفاصيل الدفع`;

    openWhatsApp(settings.whatsappNumber, message);
    setSelectedUcPackage(null);
  };

  // Submit PUBG Account Buy
  const submitAccountOrder = (account: PubgAccount, customerData: {
    name: string;
    phone: string;
  }) => {
    const nowMs = Date.now();
    if (nowMs - orderSubmissionGuardRef.current < 1500) return;
    orderSubmissionGuardRef.current = nowMs;

    const idempotencyKey = generateIdempotencyKey('acc_order');
    const newOrder: Order = {
      id: `ACC-${nowMs}`,
      type: 'pubg_account',
      customerName: customerData.name,
      phone: customerData.phone,
      packageName: account.title,
      total: account.price,
      date: new Date().toLocaleString('ar-LY'),
      status: 'pending',
    };

    setOrders((prev) => [newOrder, ...prev]);
    syncOrderToGoogleSheets(newOrder, idempotencyKey);

    let message = `*طلب شراء حساب PUBG – RTG Gear X* 👑\n\n`;
    message += `👤 *الاسم:* ${customerData.name}\n`;
    message += `📱 *الهاتف:* ${customerData.phone}\n`;
    message += `🎯 *الحساب المطلوب:* ${account.title}\n`;
    message += `🏷️ *المستوى والبادج:* ${account.level} (${account.badge})\n`;
    message += `💰 *السعر:* ${account.price} د.ل\n\n`;
    message += `يرجى تزويدي بطريقة الدفع وتفاصيل التسليم الآمن للحساب`;

    openWhatsApp(settings.whatsappNumber, message);
    setSelectedAccountForBuy(null);
  };

  // Submit Sell Account
  const submitSellAccount = (data: Omit<PubgSellSubmission, 'id' | 'date' | 'status'>) => {
    const newSubmission: PubgSellSubmission = {
      ...data,
      id: `sub-${Date.now()}`,
      date: new Date().toLocaleString('ar-LY'),
      status: 'pending',
    };

    // Save locally
    setPubgSubmissions((prev) => [newSubmission, ...prev]);

    // If Google Sheets is connected, append to Google Sheet in real-time
    const sheetsConfig = GoogleSheetsService.getConfig();
    const token = GoogleSheetsService.getStoredToken();
    if (token && sheetsConfig.spreadsheetId) {
      GoogleSheetsService.appendPubgSubmissionToSheet(token, sheetsConfig.spreadsheetId, newSubmission).catch(console.error);
    }

    // If Google Apps Script Web App is connected, post directly to Google Sheet
    const appsScriptConfig = AppsScriptService.getConfig();
    if (appsScriptConfig.webAppUrl) {
      AppsScriptService.submitPubgSellAccount(appsScriptConfig.webAppUrl, newSubmission).catch(console.error);
    }

    let message = `*طلب عرض حساب PUBG للبيع – RTG Gear X* 👑\n\n`;
    message += `👤 *الاسم الثلاثي:* ${data.fullName}\n`;
    message += `🎮 *اسم الحساب:* ${data.accountName}\n`;
    message += `⭐ *مستوى الحساب (Level):* ${data.accountLevel}\n`;
    message += `⚡ *مستوى القوة:* ${data.powerLevel || 'غير محدد'}\n`;
    message += `👔 *عدد الميثيك العادي:* ${data.mythicsCount || '0'}\n`;
    message += `✨ *عدد الميثيك الذهبي:* ${data.goldenMythicsCount || '0'}\n`;
    message += `🔫 *الأسلحة القابلة للتطوير:* ${data.upgradableWeapons || 'لا يوجد'}\n`;
    message += `🏎️ *سكنات السيارات:* ${data.carsCount || '0'}\n`;
    message += `🏷️ *الهاشتاجات والألقاب:* ${data.hashtagsCount || '0'}\n`;
    message += `🔗 *روابط ربط الحساب:* ${data.linkedAccounts}\n`;
    message += `💰 *سعر البيع المطلوب:* ${data.salePrice} د.ل\n`;
    message += `📱 *رقم هاتف البائع:* ${data.phone}\n`;
    message += `💸 *الرقم المحول منه 5 ليرات:* ${data.transferPhone}\n`;
    if (data.videoUrl) {
      message += `🎥 *رابط فيديو الحساب (أقل من 40 ثانية):* ${data.videoUrl}\n`;
    }
    message += `\n✅ *تم التعهد بملكية الحساب وتحويل رسوم الـ 5 ليرات إلى 0943981577*`;

    openWhatsApp(settings.whatsappNumber, message);
    setIsSellAccountOpen(false);
  };

  // Approve PUBG Submission (Add to live store PUBG accounts list)
  const approvePubgSubmission = (id: string) => {
    const submission = pubgSubmissions.find((s) => s.id === id);
    if (!submission) return;

    // Create features list for account card
    const feats: string[] = [];
    if (submission.mythicsCount) feats.push(`${submission.mythicsCount} ميثيك`);
    if (submission.upgradableWeapons) feats.push(submission.upgradableWeapons);
    if (submission.powerLevel) feats.push(`قوة ${submission.powerLevel}`);
    if (submission.linkedAccounts) feats.push(submission.linkedAccounts);

    const newAccount: PubgAccount = {
      id: submission.id || `acc-${Date.now()}`,
      title: submission.accountName || `حساب PUBG لفل ${submission.accountLevel}`,
      badge: 'حساب موثق',
      level: `LVL ${submission.accountLevel}`,
      price: parseFloat(submission.salePrice) || 0,
      oldPrice: (parseFloat(submission.salePrice) || 0) * 1.15,
      features: feats.length > 0 ? feats : ['حساب مميز', 'تسليم آمن', 'موثق من الإدارة'],
      image: 'https://images.unsplash.com/photo-1542751371-adc38448a05e?auto=format&fit=crop&w=800&q=80',
      videoUrl: submission.videoUrl || '',
      isAvailable: true,
      approved: true,
      status: 'approved',
      powerLevel: submission.powerLevel,
      mythicsCount: submission.mythicsCount,
      goldenMythicsCount: submission.goldenMythicsCount,
      upgradableWeaponsCount: submission.upgradableWeapons,
      carsCount: submission.carsCount,
      hashtagsCount: submission.hashtagsCount,
      linkedAccounts: submission.linkedAccounts,
      sellerName: submission.fullName,
      sellerPhone: submission.phone,
    };

    setPubgAccounts((prev) => {
      const exists = prev.some((a) => a.id === newAccount.id);
      if (exists) {
        return prev.map((a) => (a.id === newAccount.id ? newAccount : a));
      }
      return [newAccount, ...prev];
    });

    setPubgSubmissions((prev) =>
      prev.map((s) => (s.id === id ? { ...s, status: 'approved' } : s))
    );

    // Call Apps Script to set 'نعم' and publish in Google Sheets
    const appsScriptConfig = AppsScriptService.getConfig();
    if (appsScriptConfig.webAppUrl) {
      AppsScriptService.approvePubgSubmission(appsScriptConfig.webAppUrl, id).catch(console.error);
    }
  };

  // Reject PUBG Submission
  const rejectPubgSubmission = (id: string) => {
    setPubgSubmissions((prev) =>
      prev.map((s) => (s.id === id ? { ...s, status: 'rejected' } : s))
    );
    setPubgAccounts((prev) => prev.filter((a) => a.id !== id));

    const appsScriptConfig = AppsScriptService.getConfig();
    if (appsScriptConfig.webAppUrl) {
      AppsScriptService.rejectPubgSubmission(appsScriptConfig.webAppUrl, id).catch(console.error);
    }
  };

  // Delete PUBG Submission
  const deletePubgSubmission = (id: string) => {
    setPubgSubmissions((prev) => prev.filter((s) => s.id !== id));
    setPubgAccounts((prev) => prev.filter((a) => a.id !== id));

    const appsScriptConfig = AppsScriptService.getConfig();
    if (appsScriptConfig.webAppUrl) {
      AppsScriptService.deletePubgAccount(appsScriptConfig.webAppUrl, id).catch(console.error);
    }
  };

  // Admin CRUD for Products
  const syncLocalCategoryCounts = (nextProducts: Product[]) => {
    setCategoryItems((prev) => {
      if (!prev || prev.length === 0) return prev;
      return prev.map((cat) => {
        const cNorm = cat.name.trim().toLowerCase();
        const count = nextProducts.filter((p) => (p.category || '').trim().toLowerCase() === cNorm).length;
        return { ...cat, productCount: count };
      });
    });
  };

  const addProduct = (product: Omit<Product, 'id'>) => {
    const newProduct: Product = {
      ...product,
      isVisible: product.isVisible !== false,
      id: `prod-${Date.now()}`,
    };
    const nextList = [newProduct, ...products];
    setProducts(nextList);
    syncLocalCategoryCounts(nextList);

    // Save to local server (authenticated admin)
    fetch('/api/store/product', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAdminAuthHeaders() },
      body: JSON.stringify(newProduct),
    }).catch(() => {});

    // Send to Google Sheets Apps Script
    const appsScriptConfig = AppsScriptService.getConfig();
    if (appsScriptConfig.webAppUrl) {
      AppsScriptService.addProduct(appsScriptConfig.webAppUrl, newProduct).catch(console.error);
    }
  };

  const updateProduct = (id: string, updated: Partial<Product>) => {
    const updatedList = products.map((item) => (item.id === id ? { ...item, ...updated } : item));
    setProducts(updatedList);
    syncLocalCategoryCounts(updatedList);

    // Sync state to server immediately (authenticated admin)
    fetch(`/api/store/product/${encodeURIComponent(id)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', ...getAdminAuthHeaders() },
      body: JSON.stringify(updated),
    }).catch(() => {});
    fetch('/api/store/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAdminAuthHeaders() },
      body: JSON.stringify({ products: updatedList }),
    }).catch(() => {});

    const appsScriptConfig = AppsScriptService.getConfig();
    if (appsScriptConfig.webAppUrl) {
      AppsScriptService.updateProduct(appsScriptConfig.webAppUrl, id, updated).catch(console.error);
    }
  };

  const deleteProduct = (id: string) => {
    const updatedList = products.filter((item) => item.id !== id);
    setProducts(updatedList);
    syncLocalCategoryCounts(updatedList);

    // Delete on server and sync (authenticated admin)
    fetch(`/api/store/product/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: { ...getAdminAuthHeaders() },
    }).catch(() => {});
    fetch('/api/store/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAdminAuthHeaders() },
      body: JSON.stringify({ products: updatedList }),
    }).catch(() => {});

    // Delete from Google Sheets Apps Script
    const appsScriptConfig = AppsScriptService.getConfig();
    if (appsScriptConfig.webAppUrl) {
      AppsScriptService.deleteProduct(appsScriptConfig.webAppUrl, id).catch(console.error);
    }
  };

  // Admin CRUD for PUBG Accounts
  const addPubgAccount = (account: Omit<PubgAccount, 'id'>) => {
    const newAccount: PubgAccount = {
      ...account,
      id: `acc-${Date.now()}`,
      approved: true,
      status: 'approved',
      displayOnSite: 'نعم',
      isAvailable: true,
    };
    const updatedPubg = [newAccount, ...pubgAccounts];
    const updatedAll = [newAccount, ...allPubgAccounts];
    setPubgAccounts(updatedPubg);
    setAllPubgAccounts(updatedAll);

    // Save to server (authenticated admin)
    fetch('/api/store/pubg-account', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAdminAuthHeaders() },
      body: JSON.stringify(newAccount),
    }).catch(() => {});
    fetch('/api/store/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAdminAuthHeaders() },
      body: JSON.stringify({ pubgAccounts: updatedPubg, allPubgAccounts: updatedAll }),
    }).catch(() => {});

    const appsScriptConfig = AppsScriptService.getConfig();
    if (appsScriptConfig.webAppUrl) {
      AppsScriptService.submitPubgSellAccount(appsScriptConfig.webAppUrl, {
        ...newAccount,
        displayOnSite: 'نعم',
      }).catch(console.error);
    }
  };

  const updatePubgAccount = (id: string, updated: Partial<PubgAccount>) => {
    const updatedAll = allPubgAccounts.map((item) => (item.id === id ? { ...item, ...updated } : item));
    const updatedPubg = pubgAccounts.map((item) => (item.id === id ? { ...item, ...updated } : item));
    setAllPubgAccounts(updatedAll);
    setPubgAccounts(updatedPubg);

    // Sync to server (authenticated admin)
    fetch('/api/store/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAdminAuthHeaders() },
      body: JSON.stringify({ pubgAccounts: updatedPubg, allPubgAccounts: updatedAll }),
    }).catch(() => {});

    const appsScriptConfig = AppsScriptService.getConfig();
    if (appsScriptConfig.webAppUrl) {
      AppsScriptService.updatePubgAccount(appsScriptConfig.webAppUrl, id, updated).catch(console.error);
    }
  };

  // Toggle PUBG Account Display on website ("نعم" / "لا")
  const togglePubgDisplay = async (id: string, newDisplay: 'نعم' | 'لا' | 'كلا') => {
    const isApproved = newDisplay === 'نعم';
    const displayValue: 'نعم' | 'لا' = isApproved ? 'نعم' : 'لا';
    const target = allPubgAccounts.find((a) => a.id === id);

    // 1. Update allPubgAccounts
    setAllPubgAccounts((prev) =>
      prev.map((acc) =>
        acc.id === id
          ? {
              ...acc,
              displayOnSite: displayValue,
              approved: isApproved,
              status: isApproved ? 'approved' : 'pending',
              isAvailable: isApproved && !acc.isSold,
            }
          : acc
      )
    );

    // 2. Update pubgAccounts (Visible on public site)
    setPubgAccounts((prev) => {
      if (isApproved) {
        if (target) {
          const approvedAcc: PubgAccount = {
            ...target,
            displayOnSite: 'نعم',
            approved: true,
            status: 'approved',
            isAvailable: !target.isSold,
          };
          const exists = prev.some((a) => a.id === id);
          return exists
            ? prev.map((a) => (a.id === id ? approvedAcc : a))
            : [approvedAcc, ...prev];
        }
        return prev;
      } else {
        return prev.filter((a) => a.id !== id);
      }
    });

    // 3. Send update to Google Apps Script Web App
    const appsScriptConfig = AppsScriptService.getConfig();
    if (appsScriptConfig.webAppUrl) {
      try {
        await AppsScriptService.setPubgDisplay(appsScriptConfig.webAppUrl, id, displayValue, {
          rowIndex: target?.rowIndex,
          rowNumber: target?.rowNumber,
          accountName: target?.accountName || target?.title,
          phone: target?.sellerPhone || target?.phone,
        });
      } catch (err) {
        console.error('Error toggling PUBG account display in Google Sheets:', err);
      }
    }
  };

  // Toggle PUBG Account Sold Status ("متوفر" / "تم البيع")
  const togglePubgSold = async (id: string, isSold: boolean) => {
    const saleStatus = isSold ? 'تم البيع' : 'متوفر';
    const target = allPubgAccounts.find((a) => a.id === id);

    // 1. Update allPubgAccounts
    setAllPubgAccounts((prev) =>
      prev.map((acc) =>
        acc.id === id
          ? {
              ...acc,
              isSold,
              sold: isSold,
              saleStatus,
              isAvailable: !isSold,
              badge: isSold ? 'تم البيع' : 'حساب موثق',
            }
          : acc
      )
    );

    // 2. Update pubgAccounts
    setPubgAccounts((prev) =>
      prev.map((acc) =>
        acc.id === id
          ? {
              ...acc,
              isSold,
              sold: isSold,
              saleStatus,
              isAvailable: !isSold,
              badge: isSold ? 'تم البيع' : 'حساب موثق',
            }
          : acc
      )
    );

    // 3. Send update to Google Apps Script
    const appsScriptConfig = AppsScriptService.getConfig();
    if (appsScriptConfig.webAppUrl) {
      try {
        await AppsScriptService.setPubgSold(appsScriptConfig.webAppUrl, id, isSold, {
          rowIndex: target?.rowIndex,
          rowNumber: target?.rowNumber,
          accountName: target?.accountName || target?.title,
          phone: target?.sellerPhone || target?.phone,
        });
      } catch (err) {
        console.error('Error toggling PUBG sold status in Google Sheets:', err);
      }
    }
  };

  // Toggle UC Package Stock (In-Stock / Out-of-Stock)
  const toggleUcPackageStock = async (id: string, isAvailable: boolean) => {
    setUcPackages((prev) =>
      prev.map((pkg) => (pkg.id === id ? { ...pkg, isAvailable } : pkg))
    );

    const appsScriptConfig = AppsScriptService.getConfig();
    if (appsScriptConfig.webAppUrl) {
      try {
        await AppsScriptService.setUcPackageStock(appsScriptConfig.webAppUrl, id, isAvailable);
      } catch (err) {
        console.error('Error toggling UC package stock in Google Sheets:', err);
      }
    }
  };

  // Toggle Product Stock (In-Stock / Out-of-Stock) - Column I (keeps product visible on storefront with "نفذت الكمية")
  const toggleProductStock = async (id: string, inStock: boolean) => {
    setProducts((prev) =>
      prev.map((prod) => (prod.id === id ? { ...prod, inStock } : prod))
    );

    fetch(`/api/store/product/${encodeURIComponent(id)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', ...getAdminAuthHeaders() },
      body: JSON.stringify({ inStock }),
    }).catch(() => {});

    const appsScriptConfig = AppsScriptService.getConfig();
    if (appsScriptConfig.webAppUrl) {
      try {
        await AppsScriptService.setProductStock(appsScriptConfig.webAppUrl, id, inStock);
      } catch (err) {
        console.error('Error toggling Product stock in Google Sheets:', err);
      }
    }
  };

  // Toggle Product Storefront Visibility (إظهار/إخفاء عن الزوار مع بقائه في لوحة الأدمن)
  const toggleProductVisibility = async (id: string, isVisible: boolean) => {
    setProducts((prev) =>
      prev.map((prod) => (prod.id === id ? { ...prod, isVisible } : prod))
    );

    fetch(`/api/store/product/${encodeURIComponent(id)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', ...getAdminAuthHeaders() },
      body: JSON.stringify({ isVisible }),
    }).catch(() => {});

    const appsScriptConfig = AppsScriptService.getConfig();
    if (appsScriptConfig.webAppUrl) {
      try {
        await AppsScriptService.setProductVisibility(appsScriptConfig.webAppUrl, id, isVisible);
      } catch (err) {
        console.error('Error toggling Product visibility in Google Sheets:', err);
      }
    }
  };

  // Direct Buy Now Single Session (Without aggregating)
  const buyNowDirect = (product: Product, quantity: number = 1) => {
    setCart([{ product, quantity }]);
    setIsCheckoutOpen(true);
  };

  const deletePubgAccount = (id: string) => {
    const updatedPubg = pubgAccounts.filter((item) => item.id !== id);
    const updatedAll = allPubgAccounts.filter((item) => item.id !== id);
    setPubgAccounts(updatedPubg);
    setAllPubgAccounts(updatedAll);
    setPubgSubmissions((prev) => prev.filter((s) => s.id !== id));

    // Delete on server
    fetch(`/api/store/pubg-account/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: { ...getAdminAuthHeaders() },
    }).catch(() => {});
    fetch('/api/store/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAdminAuthHeaders() },
      body: JSON.stringify({ pubgAccounts: updatedPubg, allPubgAccounts: updatedAll }),
    }).catch(() => {});

    // Delete from Google Sheets Apps Script
    const appsScriptConfig = AppsScriptService.getConfig();
    if (appsScriptConfig.webAppUrl) {
      AppsScriptService.deletePubgAccount(appsScriptConfig.webAppUrl, id).catch(console.error);
    }
  };

  // Admin CRUD for UC Packages
  const addUcPackage = (pkg: Omit<UcPackage, 'id'>) => {
    const newPkg: UcPackage = {
      ...pkg,
      id: `uc-${Date.now()}`,
    };
    setUcPackages((prev) => [...prev, newPkg]);

    // Save on server
    fetch('/api/store/uc-package', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAdminAuthHeaders() },
      body: JSON.stringify(newPkg),
    }).catch(() => {});

    const appsScriptConfig = AppsScriptService.getConfig();
    if (appsScriptConfig.webAppUrl) {
      AppsScriptService.addUcPackage(appsScriptConfig.webAppUrl, newPkg).catch(console.error);
    }
  };

  const updateUcPackage = (id: string, updated: Partial<UcPackage>) => {
    const updatedList = ucPackages.map((item) => (item.id === id ? { ...item, ...updated } : item));
    setUcPackages(updatedList);

    // Sync to server
    fetch('/api/store/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAdminAuthHeaders() },
      body: JSON.stringify({ ucPackages: updatedList }),
    }).catch(() => {});

    const appsScriptConfig = AppsScriptService.getConfig();
    if (appsScriptConfig.webAppUrl) {
      AppsScriptService.updateUcPackage(appsScriptConfig.webAppUrl, id, updated).catch(console.error);
    }
  };

  const deleteUcPackage = (id: string) => {
    const updatedList = ucPackages.filter((item) => item.id !== id);
    setUcPackages(updatedList);

    // Delete on server
    fetch(`/api/store/uc-package/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: { ...getAdminAuthHeaders() },
    }).catch(() => {});
    fetch('/api/store/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAdminAuthHeaders() },
      body: JSON.stringify({ ucPackages: updatedList }),
    }).catch(() => {});

    const appsScriptConfig = AppsScriptService.getConfig();
    if (appsScriptConfig.webAppUrl) {
      AppsScriptService.deleteUcPackage(appsScriptConfig.webAppUrl, id).catch(console.error);
    }
  };

  // Delivery Rates Admin CRUD
  const addDeliveryRate = async (rate: Omit<DeliveryCityRate, 'id'>) => {
    const newRate: DeliveryCityRate = {
      ...rate,
      id: `rate-${Date.now()}`,
      priceDisplay: rate.priceDisplay || (rate.price ? `${rate.price} د.ل` : '25 د.ل'),
    };
    setDeliveryRates((prev) => [newRate, ...prev]);

    // Save on local server
    fetch('/api/store/delivery-rate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAdminAuthHeaders() },
      body: JSON.stringify(newRate),
    }).catch(() => {});

    // Save to Google Sheets if connected
    const appsScriptConfig = AppsScriptService.getConfig();
    if (appsScriptConfig.webAppUrl) {
      AppsScriptService.addDeliveryRate(appsScriptConfig.webAppUrl, newRate).catch(console.error);
    }
  };

  const updateDeliveryRate = async (id: string, updated: Partial<DeliveryCityRate>) => {
    setDeliveryRates((prev) =>
      prev.map((r) =>
        r.id === id
          ? {
              ...r,
              ...updated,
              priceDisplay:
                updated.priceDisplay !== undefined
                  ? updated.priceDisplay
                  : updated.price !== undefined
                  ? `${updated.price} د.ل`
                  : r.priceDisplay,
            }
          : r
      )
    );

    // Update on local server
    fetch(`/api/store/delivery-rate/${encodeURIComponent(id)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', ...getAdminAuthHeaders() },
      body: JSON.stringify(updated),
    }).catch(() => {});

    // Update in Google Sheets
    const appsScriptConfig = AppsScriptService.getConfig();
    if (appsScriptConfig.webAppUrl) {
      AppsScriptService.updateDeliveryRate(appsScriptConfig.webAppUrl, id, updated).catch(console.error);
    }
  };

  const deleteDeliveryRate = async (id: string) => {
    setDeliveryRates((prev) => prev.filter((r) => r.id !== id));

    // Delete on local server
    fetch(`/api/store/delivery-rate/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: { ...getAdminAuthHeaders() },
    }).catch(() => {});

    // Delete in Google Sheets
    const appsScriptConfig = AppsScriptService.getConfig();
    if (appsScriptConfig.webAppUrl) {
      AppsScriptService.deleteDeliveryRate(appsScriptConfig.webAppUrl, id).catch(console.error);
    }
  };

  const resetDeliveryRates = async () => {
    setDeliveryRates(ALL_DELIVERY_RATES);
    localStorage.removeItem(STORAGE_KEYS.DELIVERY_RATES);

    fetch('/api/store/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAdminAuthHeaders() },
      body: JSON.stringify({ deliveryRates: ALL_DELIVERY_RATES }),
    }).catch(() => {});

    const appsScriptConfig = AppsScriptService.getConfig();
    if (appsScriptConfig.webAppUrl) {
      AppsScriptService.saveDeliveryRates(appsScriptConfig.webAppUrl, ALL_DELIVERY_RATES).catch(console.error);
    }
  };

  const syncDeliveryRatesToSheets = async (): Promise<boolean> => {
    const appsScriptConfig = AppsScriptService.getConfig();
    if (!appsScriptConfig.webAppUrl) return false;
    return AppsScriptService.saveDeliveryRates(appsScriptConfig.webAppUrl, deliveryRates);
  };

  // Admin Settings
  const updateSettings = (newSettings: Partial<StoreSettings>) => {
    setSettings((prev) => {
      const merged = { ...prev, ...newSettings };

      // Update on server (authenticated admin)
      fetch('/api/store/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getAdminAuthHeaders() },
        body: JSON.stringify(newSettings),
      }).catch(() => {});

      const appsScriptConfig = AppsScriptService.getConfig();
      if (appsScriptConfig.webAppUrl) {
        AppsScriptService.saveSettings(appsScriptConfig.webAppUrl, merged).catch(console.error);
      }
      return merged;
    });
  };

  // Homepage CMS Settings
  const updateHomepageConfig = async (homepage: HomepageConfig) => {
    setSettings((prev) => ({ ...prev, homepage }));

    await fetch('/api/store/settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAdminAuthHeaders() },
      body: JSON.stringify({ homepage }),
    }).catch(() => {});

    const appsScriptConfig = AppsScriptService.getConfig();
    if (appsScriptConfig.webAppUrl) {
      await AppsScriptService.saveHomepageSettings(appsScriptConfig.webAppUrl, homepage).catch(console.error);
    }
  };

  // Fetch Unified Incoming Orders from Google Sheets + Local Server
  const fetchOrdersFromSheets = async (): Promise<Order[]> => {
    await fetchAdminStoreData();
    const appsScriptConfig = AppsScriptService.getConfig();
    if (!appsScriptConfig.webAppUrl) return orders;

    const sheetOrders = await AppsScriptService.fetchOrders(appsScriptConfig.webAppUrl);
    if (sheetOrders.length > 0) {
      let mergedResult: Order[] = [];
      setOrders((prev) => {
        const byId = new Map<string, Order>();
        for (const o of sheetOrders) {
          if (o?.id) byId.set(o.id, o);
        }
        for (const o of prev) {
          if (o?.id && !byId.has(o.id)) byId.set(o.id, o);
        }
        mergedResult = Array.from(byId.values());
        return mergedResult;
      });
      if (getAdminToken() && mergedResult.length > 0) {
        fetch('/api/store/sync', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...getAdminAuthHeaders() },
          body: JSON.stringify({ orders: mergedResult }),
        }).catch(() => {});
      }
      return mergedResult;
    }
    return orders;
  };

  const updateOrderStatus = async (orderId: string, status: Order['status']) => {
    setOrders((prev) =>
      prev.map((o) => (o.id === orderId ? { ...o, status } : o))
    );

    await fetch(`/api/store/order/${encodeURIComponent(orderId)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', ...getAdminAuthHeaders() },
      body: JSON.stringify({ status }),
    }).catch(() => {});

    const appsScriptConfig = AppsScriptService.getConfig();
    if (appsScriptConfig.webAppUrl) {
      await AppsScriptService.updateOrderStatus(appsScriptConfig.webAppUrl, orderId, status).catch(console.error);
    }
  };

  const deleteOrder = (orderId: string) => {
    setOrders((prev) => prev.filter((o) => o.id !== orderId));
  };

  const resetToDefaults = () => {
    setProducts(INITIAL_PRODUCTS);
    setPubgAccounts(INITIAL_PUBG_ACCOUNTS);
    setUcPackages(INITIAL_UC_PACKAGES);
    setDeliveryRates(ALL_DELIVERY_RATES);
    setSettings(INITIAL_STORE_SETTINGS);
    localStorage.removeItem(STORAGE_KEYS.PRODUCTS);
    localStorage.removeItem(STORAGE_KEYS.PUBG_ACCOUNTS);
    localStorage.removeItem(STORAGE_KEYS.UC_PACKAGES);
    localStorage.removeItem(STORAGE_KEYS.DELIVERY_RATES);
    localStorage.removeItem(STORAGE_KEYS.SETTINGS);
  };

  return (
    <StoreContext.Provider
      value={{
        currentPage,
        setCurrentPage,
        selectedCategory,
        setSelectedCategory,
        selectedProduct,
        setSelectedProduct,
        openProductDetails,
        products,
        pubgAccounts,
        ucPackages,
        cities,
        deliveryRates,
        settings,
        orders,
        cart,
        isCartOpen,
        setIsCartOpen,
        addToCart,
        removeFromCart,
        updateCartQuantity,
        clearCart,
        cartTotal,
        cartItemsCount,
        isCheckoutOpen,
        setIsCheckoutOpen,
        selectedUcPackage,
        setSelectedUcPackage,
        selectedAccountForBuy,
        setSelectedAccountForBuy,
        isSellAccountOpen,
        setIsSellAccountOpen,
        previewVideoUrl,
        setPreviewVideoUrl,
        submitGearOrder,
        submitUcOrder,
        submitAccountOrder,
        submitSellAccount,
        pubgSubmissions,
        allPubgAccounts,
        togglePubgDisplay,
        togglePubgSold,
        toggleUcPackageStock,
        toggleProductStock,
        toggleProductVisibility,
        buyNowDirect,
        approvePubgSubmission,
        rejectPubgSubmission,
        deletePubgSubmission,
        refreshFromAppsScript,
        isAppsScriptSyncing,
        addProduct,
        updateProduct,
        deleteProduct,
        addPubgAccount,
        updatePubgAccount,
        deletePubgAccount,
        addUcPackage,
        updateUcPackage,
        deleteUcPackage,
        addDeliveryRate,
        updateDeliveryRate,
        deleteDeliveryRate,
        resetDeliveryRates,
        syncDeliveryRatesToSheets,
        updateSettings,
        updateHomepageConfig,
        fetchOrdersFromSheets,
        updateOrderStatus,
        deleteOrder,
        resetToDefaults,
        isDataLoading,
        dataLoadedMessage,
        dismissDataLoadedMessage,
        categories,
        categoryItems,
        similarCategoryGroups,
        isCategoriesLoading,
        categoriesError,
        fetchCategoriesFromSheets,
        syncCategoriesWithProductsFromSheets,
        mergeCategoryItems,
        addCategoryItem,
        updateCategoryItem,
        deleteCategoryItem,
        toggleCategoryItemStatus,
        reorderCategoryItems,
        addCategory,
        deleteCategory,
        saveCategoriesToSheets,
        adminAuthStatus,
        isAdminAuthenticated,
        adminUsername,
        refreshAdminAuthStatus,
        submitAdminAuth,
        completeAdminLogin,
        logoutAdmin,
        changeAdminCredentials,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
};

export const useStore = () => {
  const context = useContext(StoreContext);
  if (!context) {
    throw new Error('useStore must be used within a StoreProvider');
  }
  return context;
};
