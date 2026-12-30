import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  sendEmailVerification,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  BROWSE_CATEGORIES,
  COUPON_RULES,
  COURSE_CATALOG,
  INITIAL_TESTIMONIALS,
} from '../data/catalog';
import type {
  AdminPaymentSecrets,
  BrowseCategory,
  CategoryIconName,
  CouponRule,
  CourseItem,
  FlashSaleSettings,
  HelplineCard,
  HelplineCardIcon,
  OrderBumpSettings,
  OrderStatus,
  PaymentOrder,
  PaymentSettings,
  QrStyle,
  QrTheme,
  SiteSettings,
  TabSubSection,
  Testimonial,
  UserProfile,
} from '../types';

export const ADMIN_EMAIL = 'myselfdiyan1@gmail.com';

const VALID_ICONS: CategoryIconName[] = [
  'book',
  'message',
  'file',
  'graduation',
  'mic',
  'brain',
  'video',
  'clipboard',
  'headphones',
];

const VALID_QR_THEMES: QrTheme[] = [
  'amber',
  'obsidian',
  'emerald',
  'indigo',
  'crimson',
  'sunset',
];

const VALID_QR_STYLES: QrStyle[] = ['squares', 'rounded', 'dots'];

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export function formatReadableError(err: unknown, fallback = 'Something went wrong.'): string {
  const raw = err instanceof Error ? err.message : String(err);
  try {
    const parsed = JSON.parse(raw) as { error?: string; path?: string; operationType?: string };
    if (parsed && typeof parsed.error === 'string') {
      const target = parsed.path ? ` (${parsed.operationType || 'op'} ${parsed.path})` : '';
      return `${parsed.error}${target}`;
    }
  } catch {
    // not JSON
  }
  return raw || fallback;
}

export async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

export function isAdminEmailMatch(user: User | null): boolean {
  if (!user || !user.email) return false;
  return user.email.trim().toLowerCase() === ADMIN_EMAIL.toLowerCase();
}

export function isAdminUser(user: User | null): boolean {
  return isAdminEmailMatch(user) && Boolean(user?.emailVerified);
}

export async function signInWithGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function sendAdminVerificationEmail(user: User): Promise<void> {
  await sendEmailVerification(user);
}

export async function signOutFirebase(): Promise<void> {
  await signOut(auth);
}

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  siteName: '',
  logoUrl: '',
  aboutImageUrl: '',
  aboutText: '',
  whatsappGroupUrl: '',
  helplinePrimary: '6295716501',
  helplineSecondary: '',
  helplineTertiary: '',
  contactWhatsapp: '',
  contactEmail: '',
  contactTelegramUrl: '',
  helplineCards: [],
};

export const DEFAULT_PAYMENT_SETTINGS: PaymentSettings = {
  upiId: '',
  payeeName: 'Friendly Learning',
  supportMobile: '6295716501',
  qrTheme: 'amber',
  qrStyle: 'rounded',
  qrLogoUrl: '',
  autoVerifyEnabled: true,
  verifyEndpointUrl: '',
  successTickColor: '#10b981',
  adminDemoMode: false,
};

function sanitizeHexColor(value: string | undefined, fallback = '#10b981'): string {
  const trimmed = (value || '').trim();
  if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) return trimmed.toLowerCase();
  return fallback;
}

function nowLabel(): string {
  return new Date().toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function sanitizeSlug(input: string, fallbackPrefix: string): string {
  const cleaned = input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return cleaned || `${fallbackPrefix}-${Date.now()}`;
}

function sanitizeImageUrl(url: string | undefined, maxLen: number): string {
  const trimmed = (url || '').trim();
  if (!trimmed) return '';
  if (trimmed.length > maxLen) {
    throw new Error('Image is too large to save. Please upload a smaller image.');
  }
  if (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('/src/assets/') ||
    /^data:image\/(jpeg|jpg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(trimmed)
  ) {
    return trimmed;
  }
  throw new Error('Invalid image URL. Please upload a photo or paste a valid https:// link.');
}

function sanitizeHttpUrl(url: string | undefined, maxLen: number): string {
  const trimmed = (url || '').trim();
  if (!trimmed) return '';
  if (trimmed.length > maxLen) {
    throw new Error('URL is too long.');
  }
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }
  throw new Error('Link must start with https:// or http://');
}

const VALID_HELPLINE_ICONS: HelplineCardIcon[] = [
  'whatsapp',
  'telegram',
  'email',
  'phone',
  'support',
  'globe',
];

function sanitizeHelplineLink(raw: string | undefined): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '';
  if (/^(https?:\/\/|mailto:|tel:)/i.test(trimmed)) {
    return trimmed.slice(0, 320);
  }
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
    return `mailto:${trimmed}`.slice(0, 320);
  }
  const digits = trimmed.replace(/[^0-9]/g, '');
  if (digits.length >= 10 && digits.length <= 15 && /^[+\d\s\-()]+$/.test(trimmed)) {
    const waDigits = digits.length === 10 ? `91${digits}` : digits;
    return `https://wa.me/${waDigits}`;
  }
  return `https://${trimmed}`.slice(0, 320);
}

function sanitizeHelplineCards(cards: HelplineCard[] | undefined): HelplineCard[] {
  if (!Array.isArray(cards)) return [];
  const result: HelplineCard[] = [];
  for (const card of cards.slice(0, 12)) {
    const label = String(card?.label || '').trim().slice(0, 40);
    const url = sanitizeHelplineLink(card?.url);
    if (!label || !url) continue;
    const icon: HelplineCardIcon =
      card.icon && VALID_HELPLINE_ICONS.includes(card.icon) ? card.icon : 'support';
    result.push({
      id: String(card.id || `hc-${Date.now()}-${result.length}`)
        .replace(/[^a-zA-Z0-9_-]/g, '')
        .slice(0, 60),
      label,
      subtitle: String(card.subtitle || '').trim().slice(0, 50),
      url,
      logoUrl: sanitizeImageUrl(card.logoUrl, 60000),
      icon,
    });
  }
  return result;
}

function sanitizeSubSections(sections: TabSubSection[] | undefined): TabSubSection[] {
  if (!Array.isArray(sections)) return [];
  const result: TabSubSection[] = [];
  for (const s of sections.slice(0, 24)) {
    const label = String(s?.label || '').trim().slice(0, 40);
    if (!label) continue;
    const id = sanitizeSlug(String(s?.id || label), `sub-${result.length}`);
    const icon: CategoryIconName =
      s?.icon && VALID_ICONS.includes(s.icon) ? s.icon : 'book';
    const item: TabSubSection = {
      id,
      label,
      badgeTop: String(s?.badgeTop || '').trim().slice(0, 12),
      badgeBottom: String(s?.badgeBottom || '').trim().slice(0, 16),
      icon,
      imageUrl: s?.imageUrl ? sanitizeImageUrl(s.imageUrl, 60000) : '',
    };
    result.push(item);
  }
  return result;
}

function sanitizeFlashSale(fs: FlashSaleSettings | undefined): FlashSaleSettings {
  return {
    enabled: Boolean(fs?.enabled),
    title: String(fs?.title || '').trim().slice(0, 100),
    subtitle: String(fs?.subtitle || '').trim().slice(0, 180),
    badgeText: String(fs?.badgeText || '').trim().slice(0, 32),
    couponCode: String(fs?.couponCode || '')
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9_-]/g, '')
      .slice(0, 24),
    targetTabId: String(fs?.targetTabId || '')
      .trim()
      .replace(/[^a-zA-Z0-9_-]/g, '')
      .slice(0, 60),
    examName: String(fs?.examName || '').trim().slice(0, 60),
    examDateIso: String(fs?.examDateIso || '').trim().slice(0, 40),
    saleEndsAtIso: String(fs?.saleEndsAtIso || '').trim().slice(0, 40),
    ctaLabel: String(fs?.ctaLabel || '').trim().slice(0, 40),
  };
}

function sanitizeOrderBump(ob: OrderBumpSettings | undefined): OrderBumpSettings {
  const rawPrice = Number(ob?.bumpPriceINR);
  const bumpPriceINR = Number.isFinite(rawPrice)
    ? Math.max(0, Math.min(100000, rawPrice))
    : 0;
  return {
    enabled: Boolean(ob?.enabled),
    courseId: String(ob?.courseId || '').trim().slice(0, 128),
    headline: String(ob?.headline || '').trim().slice(0, 140),
    bumpPriceINR,
  };
}

function sanitizeBundleCourseIds(ids: string[] | undefined, selfId?: string): string[] {
  if (!Array.isArray(ids)) return [];
  return Array.from(
    new Set(
      ids
        .map((id) => String(id || '').trim().slice(0, 128))
        .filter((id) => id.length > 0 && id !== selfId)
    )
  ).slice(0, 40);
}

function sanitizeTabPayload(tab: BrowseCategory, fallbackOrder = 0) {
  const label = (tab.label || '').trim().slice(0, 60);
  const drawerLabel = (tab.drawerLabel || label).trim().slice(0, 60);
  if (!label) {
    throw new Error('Tab name is required.');
  }
  const icon: CategoryIconName = VALID_ICONS.includes(tab.icon) ? tab.icon : 'book';
  return {
    label,
    drawerLabel,
    icon,
    imageUrl: sanitizeImageUrl(tab.imageUrl, 140000),
    description: (tab.description || '').trim().slice(0, 240),
    order: Math.max(-100, Math.min(1000, Number(tab.order ?? fallbackOrder) || 0)),
    subSections: sanitizeSubSections(tab.subSections),
  };
}

function sanitizeCoursePayload(course: CourseItem) {
  const categorySlug = sanitizeSlug(course.category || 'paid-courses', 'tab');
  const rawOriginal = Number(course.originalPriceINR);
  const originalPriceINR =
    Number.isFinite(rawOriginal) && rawOriginal > 0
      ? Math.max(0, Math.min(100000, rawOriginal))
      : 0;
  const subSectionId = (course.subSectionId || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, 60);
  const isBundle = Boolean(course.isBundle);
  const bundleCourseIds = isBundle
    ? sanitizeBundleCourseIds(course.bundleCourseIds, course.id)
    : [];
  return {
    title: (course.title || '').trim().slice(0, 140) || 'Untitled Course',
    shortDesc: (course.shortDesc || '').trim().slice(0, 280),
    fullDescription: (course.fullDescription || []).slice(0, 25).map((line) => String(line)),
    category: categorySlug,
    categoryLabel: (course.categoryLabel || 'Course').trim().slice(0, 60) || 'Course',
    subSectionId,
    priceINR: Math.max(0, Math.min(100000, Number(course.priceINR) || 0)),
    originalPriceINR,
    isNew: Boolean(course.isNew),
    featured: Boolean(course.featured),
    isBundle,
    bundleCourseIds,
    teacher: (course.teacher || '').trim().slice(0, 80),
    validity: (course.validity || '').trim().slice(0, 80),
    mode: (course.mode || '').trim().slice(0, 80),
    thumbnailType: course.thumbnailType || 'class10-full',
    thumbnailUrl: sanitizeImageUrl(course.thumbnailUrl, 220000),
    thumbnailEyebrow: (course.thumbnailEyebrow || '').trim().slice(0, 80),
    thumbnailBadge: (course.thumbnailBadge || '').trim().slice(0, 80),
    actionLabel: (course.actionLabel || '').trim().slice(0, 40),
    whatsappUrl: sanitizeHttpUrl(course.whatsappUrl, 500),
    pdfUrl: sanitizeHttpUrl(course.pdfUrl, 500),
    previewPdfUrl: sanitizeHttpUrl(course.previewPdfUrl, 500),
    orderBumpText: (course.orderBumpText || '').trim().slice(0, 160),
    modules: (course.modules || []).slice(0, 40),
  };
}

/* ================= HOME TABS (BROWSE CATEGORIES) ================= */

export async function fetchTabs(): Promise<BrowseCategory[] | null> {
  const path = 'tabs';
  try {
    const q = query(collection(db, path), limit(50));
    const snap = await getDocs(q);
    if (snap.empty) return null;
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          label: String(data.label || d.id),
          drawerLabel: String(data.drawerLabel || data.label || d.id),
          icon: (VALID_ICONS.includes(data.icon) ? data.icon : 'book') as CategoryIconName,
          imageUrl: data.imageUrl ? String(data.imageUrl) : '',
          description: String(data.description || ''),
          order: typeof data.order === 'number' ? data.order : 0,
          subSections: Array.isArray(data.subSections)
            ? (data.subSections as TabSubSection[])
                .map((s, idx) => ({
                  id: String(s?.id || `sub-${idx}`).trim(),
                  label: String(s?.label || '').trim(),
                  badgeTop: s?.badgeTop ? String(s.badgeTop) : '',
                  badgeBottom: s?.badgeBottom ? String(s.badgeBottom) : '',
                  icon: (VALID_ICONS.includes(s?.icon as CategoryIconName)
                    ? s.icon
                    : 'book') as CategoryIconName,
                  imageUrl: s?.imageUrl ? String(s.imageUrl) : '',
                }))
                .filter((s) => s.id && s.label)
            : [],
        };
      })
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveTabAdmin(tab: BrowseCategory, isCreate: boolean): Promise<string> {
  const safeId = sanitizeSlug(tab.id || tab.label, 'tab');
  const path = `tabs/${safeId}`;
  try {
    const payload = sanitizeTabPayload(tab);
    const ref = doc(db, 'tabs', safeId);
    if (isCreate) {
      await setDoc(ref, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const existing = await getDoc(ref);
      if (!existing.exists()) {
        await setDoc(ref, {
          ...payload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        await updateDoc(ref, {
          ...payload,
          updatedAt: serverTimestamp(),
        });
      }
    }
    return safeId;
  } catch (error) {
    handleFirestoreError(
      error,
      isCreate ? OperationType.CREATE : OperationType.UPDATE,
      path
    );
  }
}

export async function deleteTabAdmin(tabId: string): Promise<void> {
  const path = `tabs/${tabId}`;
  try {
    await deleteDoc(doc(db, 'tabs', tabId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function seedDefaultTabsAdmin(): Promise<number> {
  const path = 'tabs';
  try {
    const existingSnap = await getDocs(query(collection(db, path), limit(50)));
    const existingIds = new Set(existingSnap.docs.map((d) => d.id));
    const batch = writeBatch(db);
    let count = 0;

    BROWSE_CATEGORIES.forEach((cat, idx) => {
      if (existingIds.has(cat.id)) return;
      const ref = doc(db, 'tabs', cat.id);
      batch.set(ref, {
        ...sanitizeTabPayload({ ...cat, order: idx }, idx),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      count += 1;
    });

    if (count > 0) {
      await batch.commit();
    }
    return count;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/* ================= COURSES & PDFs ================= */

export async function fetchCourses(): Promise<CourseItem[] | null> {
  const path = 'courses';
  try {
    const q = query(collection(db, path), limit(50));
    const snap = await getDocs(q);
    if (snap.empty) return null;
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        title: String(data.title || ''),
        shortDesc: String(data.shortDesc || ''),
        fullDescription: Array.isArray(data.fullDescription) ? data.fullDescription : [],
        category: String(data.category || 'paid-courses'),
        categoryLabel: String(data.categoryLabel || ''),
        subSectionId: data.subSectionId ? String(data.subSectionId) : undefined,
        priceINR: Number(data.priceINR || 0),
        originalPriceINR:
          typeof data.originalPriceINR === 'number' && data.originalPriceINR > 0
            ? data.originalPriceINR
            : undefined,
        isNew: Boolean(data.isNew),
        featured: Boolean(data.featured),
        isBundle: Boolean(data.isBundle),
        bundleCourseIds: Array.isArray(data.bundleCourseIds)
          ? data.bundleCourseIds.map((x) => String(x)).filter(Boolean)
          : undefined,
        teacher: data.teacher ? String(data.teacher) : undefined,
        validity: data.validity ? String(data.validity) : undefined,
        mode: data.mode ? String(data.mode) : undefined,
        thumbnailType: data.thumbnailType || 'class10-full',
        thumbnailUrl: data.thumbnailUrl ? String(data.thumbnailUrl) : undefined,
        thumbnailEyebrow: data.thumbnailEyebrow ? String(data.thumbnailEyebrow) : undefined,
        thumbnailBadge: data.thumbnailBadge ? String(data.thumbnailBadge) : undefined,
        actionLabel: data.actionLabel ? String(data.actionLabel) : undefined,
        whatsappUrl: data.whatsappUrl ? String(data.whatsappUrl) : undefined,
        pdfUrl: data.pdfUrl ? String(data.pdfUrl) : undefined,
        previewPdfUrl: data.previewPdfUrl ? String(data.previewPdfUrl) : undefined,
        orderBumpText: data.orderBumpText ? String(data.orderBumpText) : undefined,
        modules: Array.isArray(data.modules) ? data.modules : [],
      } as CourseItem;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveCourseAdmin(course: CourseItem, isCreate: boolean): Promise<void> {
  const safeId = course.id.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 120);
  const path = `courses/${safeId}`;
  try {
    const payload = sanitizeCoursePayload(course);
    const ref = doc(db, 'courses', safeId);
    if (isCreate) {
      await setDoc(ref, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const existing = await getDoc(ref);
      if (!existing.exists()) {
        await setDoc(ref, {
          ...payload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        await updateDoc(ref, {
          ...payload,
          updatedAt: serverTimestamp(),
        });
      }
    }
  } catch (error) {
    handleFirestoreError(
      error,
      isCreate ? OperationType.CREATE : OperationType.UPDATE,
      path
    );
  }
}

export async function deleteCourseAdmin(courseId: string): Promise<void> {
  const path = `courses/${courseId}`;
  try {
    await deleteDoc(doc(db, 'courses', courseId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

/* ================= TESTIMONIALS ================= */

export async function fetchTestimonials(): Promise<Testimonial[] | null> {
  const path = 'testimonials';
  try {
    const q = query(collection(db, path), limit(30));
    const snap = await getDocs(q);
    if (snap.empty) return null;
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        name: String(data.name || 'Student'),
        role: String(data.role || 'Learner'),
        rating: Number(data.rating || 5),
        comment: String(data.comment || ''),
        createdAt: String(data.createdAtLabel || 'Recently'),
        authorId: data.authorId ? String(data.authorId) : undefined,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function addTestimonialCloud(
  review: Omit<Testimonial, 'id' | 'authorId'>,
  uid: string
): Promise<string> {
  const safeId = `rev-${Date.now()}`;
  const path = `testimonials/${safeId}`;
  try {
    await setDoc(doc(db, 'testimonials', safeId), {
      name: review.name.trim().slice(0, 60),
      role: review.role.trim().slice(0, 60),
      rating: Math.max(1, Math.min(5, Math.round(review.rating))),
      comment: review.comment.trim().slice(0, 400),
      createdAtLabel: review.createdAt || 'Just now',
      authorId: uid,
      createdAt: serverTimestamp(),
    });
    return safeId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteTestimonialAdmin(id: string): Promise<void> {
  const path = `testimonials/${id}`;
  try {
    await deleteDoc(doc(db, 'testimonials', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

/* ================= COUPONS ================= */

function mapCouponDoc(id: string, data: Record<string, unknown>): CouponRule {
  return {
    code: String(data.code || id),
    type: data.type === 'flat' ? 'flat' : 'percent',
    value: Number(data.value || 10),
    label: String(data.label || ''),
    active: Boolean(data.active),
    targetCategory: typeof data.targetCategory === 'string' ? data.targetCategory : 'all',
    minItems: Math.max(1, Math.min(100, Math.floor(Number(data.minItems) || 1))),
    maxUsesPerUser: Math.max(0, Math.min(1000, Math.floor(Number(data.maxUsesPerUser) || 0))),
    maxTotalUses: Math.max(0, Math.min(100000, Math.floor(Number(data.maxTotalUses) || 0))),
    usedCount: Math.max(0, Math.min(100000, Math.floor(Number(data.usedCount) || 0))),
  };
}

export async function lookupCouponByCode(code: string): Promise<CouponRule | null> {
  const cleanCode = code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  if (!cleanCode || cleanCode.length < 2) return null;
  const path = `coupons/${cleanCode}`;
  try {
    const snap = await getDoc(doc(db, 'coupons', cleanCode));
    if (!snap.exists()) return null;
    const data = snap.data() as Record<string, unknown>;
    if (!data.active) return null;
    return mapCouponDoc(snap.id, data);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function fetchAllCouponsAdmin(): Promise<CouponRule[]> {
  const path = 'coupons';
  try {
    const snap = await getDocs(query(collection(db, path), limit(50)));
    return snap.docs.map((d) => mapCouponDoc(d.id, d.data() as Record<string, unknown>));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveCouponAdmin(
  coupon: CouponRule,
  isCreate: boolean
): Promise<void> {
  const code = coupon.code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 24);
  const path = `coupons/${code}`;
  try {
    const ref = doc(db, 'coupons', code);
    const sanitizedTarget = (coupon.targetCategory || 'all')
      .trim()
      .replace(/[^a-zA-Z0-9_-]/g, '')
      .slice(0, 60) || 'all';
    const minItems = Math.max(1, Math.min(100, Math.floor(Number(coupon.minItems) || 1)));
    const maxUsesPerUser = Math.max(0, Math.min(1000, Math.floor(Number(coupon.maxUsesPerUser) || 0)));
    const maxTotalUses = Math.max(0, Math.min(100000, Math.floor(Number(coupon.maxTotalUses) || 0)));

    const sharedFields = {
      type: coupon.type,
      value: Math.max(1, Math.min(10000, Number(coupon.value) || 1)),
      label: coupon.label.trim().slice(0, 80),
      active: coupon.active !== false,
      targetCategory: sanitizedTarget,
      minItems,
      maxUsesPerUser,
      maxTotalUses,
    };

    if (isCreate) {
      await setDoc(ref, {
        code,
        ...sharedFields,
        usedCount: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        ...sharedFields,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(
      error,
      isCreate ? OperationType.CREATE : OperationType.UPDATE,
      path
    );
  }
}

export async function deleteCouponAdmin(code: string): Promise<void> {
  const path = `coupons/${code}`;
  try {
    await deleteDoc(doc(db, 'coupons', code));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchUserCouponUsage(uid: string, code: string): Promise<number> {
  const cleanCode = code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 24);
  if (!uid || cleanCode.length < 2) return 0;
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'couponUsages', cleanCode));
    if (!snap.exists()) return 0;
    return Math.max(0, Math.floor(Number(snap.data().count) || 0));
  } catch {
    return 0;
  }
}

export async function recordCouponRedemption(uid: string, code: string): Promise<void> {
  const cleanCode = code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 24);
  if (!uid || cleanCode.length < 2) return;

  // 1. Increment per-user usage counter
  try {
    const usageRef = doc(db, 'users', uid, 'couponUsages', cleanCode);
    const usageSnap = await getDoc(usageRef);
    if (!usageSnap.exists()) {
      await setDoc(usageRef, {
        code: cleanCode,
        userId: uid,
        count: 1,
        updatedAt: serverTimestamp(),
      });
    } else {
      const current = Math.max(0, Math.floor(Number(usageSnap.data().count) || 0));
      await updateDoc(usageRef, {
        count: Math.min(1000, current + 1),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    console.warn('Could not record per-user coupon usage:', formatReadableError(err));
  }

  // 2. Increment global coupon usedCount (best effort; skipped for static fallback codes)
  try {
    const couponRef = doc(db, 'coupons', cleanCode);
    const couponSnap = await getDoc(couponRef);
    if (couponSnap.exists()) {
      const currentUsed = Math.max(0, Math.floor(Number(couponSnap.data().usedCount) || 0));
      await updateDoc(couponRef, {
        usedCount: Math.min(100000, currentUsed + 1),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    console.warn('Could not increment global coupon usedCount:', formatReadableError(err));
  }
}

/* ================= SITE SETTINGS ================= */

export async function fetchSiteSettings(): Promise<SiteSettings | null> {
  const path = 'settings/site';
  try {
    const snap = await getDoc(doc(db, 'settings', 'site'));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      siteName: String(data.siteName || ''),
      logoUrl: String(data.logoUrl || ''),
      aboutImageUrl: String(data.aboutImageUrl || ''),
      aboutText: typeof data.aboutText === 'string' ? data.aboutText : '',
      whatsappGroupUrl: String(data.whatsappGroupUrl || ''),
      helplinePrimary: String(data.helplinePrimary || DEFAULT_SITE_SETTINGS.helplinePrimary),
      helplineSecondary: String(data.helplineSecondary || ''),
      helplineTertiary: String(data.helplineTertiary || ''),
      contactWhatsapp: String(data.contactWhatsapp || ''),
      contactEmail: String(data.contactEmail || ''),
      contactTelegramUrl: String(data.contactTelegramUrl || ''),
      helplineCards: Array.isArray(data.helplineCards)
        ? (data.helplineCards as HelplineCard[]).map((c, idx) => ({
            id: String(c?.id || `hc-${idx}`),
            label: String(c?.label || '').trim(),
            subtitle: c?.subtitle ? String(c.subtitle) : '',
            url: String(c?.url || ''),
            logoUrl: c?.logoUrl ? String(c.logoUrl) : '',
              icon: VALID_HELPLINE_ICONS.includes(c?.icon as HelplineCardIcon)
                ? (c.icon as HelplineCardIcon)
                : 'support',
            })).filter((c) => c.label && c.url)
        : [],
      flashSale:
        data.flashSale && typeof data.flashSale === 'object'
          ? {
              enabled: Boolean((data.flashSale as FlashSaleSettings).enabled),
              title: String((data.flashSale as FlashSaleSettings).title || ''),
              subtitle: String((data.flashSale as FlashSaleSettings).subtitle || ''),
              badgeText: String((data.flashSale as FlashSaleSettings).badgeText || ''),
              couponCode: String((data.flashSale as FlashSaleSettings).couponCode || ''),
              targetTabId: String((data.flashSale as FlashSaleSettings).targetTabId || ''),
              examName: String((data.flashSale as FlashSaleSettings).examName || ''),
              examDateIso: String((data.flashSale as FlashSaleSettings).examDateIso || ''),
              saleEndsAtIso: String((data.flashSale as FlashSaleSettings).saleEndsAtIso || ''),
              ctaLabel: String((data.flashSale as FlashSaleSettings).ctaLabel || ''),
            }
          : undefined,
      orderBump:
        data.orderBump && typeof data.orderBump === 'object'
          ? {
              enabled: Boolean((data.orderBump as OrderBumpSettings).enabled),
              courseId: String((data.orderBump as OrderBumpSettings).courseId || ''),
              headline: String((data.orderBump as OrderBumpSettings).headline || ''),
              bumpPriceINR:
                typeof (data.orderBump as OrderBumpSettings).bumpPriceINR === 'number'
                  ? (data.orderBump as OrderBumpSettings).bumpPriceINR
                  : undefined,
            }
          : undefined,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveSiteSettingsAdmin(settings: SiteSettings): Promise<void> {
  const path = 'settings/site';
  try {
    const cleanPrimary =
      (settings.helplinePrimary || '').trim().slice(0, 20) ||
      DEFAULT_SITE_SETTINGS.helplinePrimary;
    const cleanAbout = (settings.aboutText || '').trim().slice(0, 600);
    const cleanContactEmail = (settings.contactEmail || '').trim().slice(0, 120);
    if (cleanContactEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanContactEmail)) {
      throw new Error('Support email address looks invalid.');
    }
    await setDoc(doc(db, 'settings', 'site'), {
      siteName: (settings.siteName || 'Website').trim().slice(0, 60),
      logoUrl: sanitizeImageUrl(settings.logoUrl, 140000),
      aboutImageUrl: sanitizeImageUrl(settings.aboutImageUrl, 220000),
      aboutText: cleanAbout,
      whatsappGroupUrl: sanitizeHttpUrl(settings.whatsappGroupUrl, 500),
      helplinePrimary: cleanPrimary,
      helplineSecondary: (settings.helplineSecondary || '').trim().slice(0, 20),
      helplineTertiary: (settings.helplineTertiary || '').trim().slice(0, 20),
      contactWhatsapp: (settings.contactWhatsapp || '').trim().slice(0, 20),
      contactEmail: cleanContactEmail,
      contactTelegramUrl: sanitizeHttpUrl(settings.contactTelegramUrl, 300),
      helplineCards: sanitizeHelplineCards(settings.helplineCards),
      flashSale: sanitizeFlashSale(settings.flashSale),
      orderBump: sanitizeOrderBump(settings.orderBump),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/* ================= PAYMENT SETTINGS & ADMIN SECRETS ================= */

export async function fetchPaymentSettings(): Promise<PaymentSettings | null> {
  const path = 'settings/payment';
  try {
    const snap = await getDoc(doc(db, 'settings', 'payment'));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      upiId: String(data.upiId || ''),
      payeeName: String(data.payeeName || DEFAULT_PAYMENT_SETTINGS.payeeName),
      supportMobile: String(data.supportMobile || DEFAULT_PAYMENT_SETTINGS.supportMobile),
      qrTheme: VALID_QR_THEMES.includes(data.qrTheme) ? data.qrTheme : 'amber',
      qrStyle: VALID_QR_STYLES.includes(data.qrStyle) ? data.qrStyle : 'rounded',
      qrLogoUrl: String(data.qrLogoUrl || ''),
      autoVerifyEnabled: data.autoVerifyEnabled !== false,
      verifyEndpointUrl: String(data.verifyEndpointUrl || ''),
      successTickColor: sanitizeHexColor(
        typeof data.successTickColor === 'string' ? data.successTickColor : undefined,
        '#10b981'
      ),
      adminDemoMode: Boolean(data.adminDemoMode),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function savePaymentSettingsAdmin(settings: PaymentSettings): Promise<void> {
  const path = 'settings/payment';
  try {
    await setDoc(doc(db, 'settings', 'payment'), {
      upiId: (settings.upiId || '').trim().slice(0, 120),
      payeeName: (settings.payeeName || DEFAULT_PAYMENT_SETTINGS.payeeName).trim().slice(0, 80),
      supportMobile: (settings.supportMobile || '').trim().slice(0, 20),
      qrTheme: VALID_QR_THEMES.includes(settings.qrTheme) ? settings.qrTheme : 'amber',
      qrStyle: VALID_QR_STYLES.includes(settings.qrStyle) ? settings.qrStyle : 'rounded',
      qrLogoUrl: sanitizeImageUrl(settings.qrLogoUrl, 140000),
      autoVerifyEnabled: Boolean(settings.autoVerifyEnabled),
      verifyEndpointUrl: sanitizeHttpUrl(settings.verifyEndpointUrl, 300),
      successTickColor: sanitizeHexColor(settings.successTickColor, '#10b981'),
      adminDemoMode: Boolean(settings.adminDemoMode),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchAdminPaymentSecrets(): Promise<AdminPaymentSecrets | null> {
  const path = 'adminSecrets/payment';
  try {
    const snap = await getDoc(doc(db, 'adminSecrets', 'payment'));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      gmailUser: String(data.gmailUser || ''),
      gmailAppPassword: String(data.gmailAppPassword || ''),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveAdminPaymentSecrets(secrets: AdminPaymentSecrets): Promise<void> {
  const path = 'adminSecrets/payment';
  try {
    await setDoc(doc(db, 'adminSecrets', 'payment'), {
      gmailUser: (secrets.gmailUser || '').trim().slice(0, 120),
      gmailAppPassword: (secrets.gmailAppPassword || '').replace(/\s+/g, '').slice(0, 64),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/* ================= PAYMENT ORDERS ================= */

function mapOrderDoc(id: string, data: Record<string, unknown>): PaymentOrder {
  const status: OrderStatus =
    data.status === 'approved' || data.status === 'rejected' ? data.status : 'pending';
  let createdAtMs: number | undefined;
  const rawCreated = data.createdAt as { toMillis?: () => number; seconds?: number } | undefined;
  if (rawCreated && typeof rawCreated.toMillis === 'function') {
    createdAtMs = rawCreated.toMillis();
  } else if (rawCreated && typeof rawCreated.seconds === 'number') {
    createdAtMs = rawCreated.seconds * 1000;
  } else {
    const idMatch = /^ord-(\d{12,14})/.exec(id);
    if (idMatch) {
      createdAtMs = Number(idMatch[1]);
    }
  }
  return {
    id,
    orderRef: data.orderRef ? String(data.orderRef) : undefined,
    userId: String(data.userId || ''),
    userName: String(data.userName || 'Student'),
    userEmail: String(data.userEmail || ''),
    courseId: String(data.courseId || ''),
    courseTitle: String(data.courseTitle || 'Course'),
    courseIds: Array.isArray(data.courseIds)
      ? data.courseIds.map((x) => String(x)).filter(Boolean)
      : undefined,
    courseTitles: Array.isArray(data.courseTitles)
      ? data.courseTitles.map((x) => String(x)).filter(Boolean)
      : undefined,
    amountINR: Number(data.amountINR || 0),
    currency: data.currency === 'BDT' || data.currency === 'USD' ? data.currency : 'INR',
    couponCode: data.couponCode ? String(data.couponCode) : undefined,
    utr: String(data.utr || ''),
    payerNote: data.payerNote ? String(data.payerNote) : undefined,
    screenshotUrl: data.screenshotUrl ? String(data.screenshotUrl) : undefined,
    status,
    verifyMessage: data.verifyMessage ? String(data.verifyMessage) : undefined,
    createdAtLabel: String(data.createdAtLabel || 'Recently'),
    updatedAtLabel: data.updatedAtLabel ? String(data.updatedAtLabel) : undefined,
    createdAtMs,
  };
}

export async function createPaymentOrder(
  order: Omit<PaymentOrder, 'id' | 'status' | 'createdAtLabel' | 'updatedAtLabel'> & {
    status?: OrderStatus;
  }
): Promise<string> {
  const safeId = `ord-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
  const path = `orders/${safeId}`;
  try {
    const cleanUtr = order.utr.trim().replace(/[^a-zA-Z0-9]/g, '').slice(0, 32);
    if (cleanUtr.length < 6) {
      throw new Error('Please enter a valid UTR / transaction reference (at least 6 characters).');
    }
    const label = nowLabel();
    const safeCourseIds = Array.isArray(order.courseIds)
      ? order.courseIds.slice(0, 50).map((id) => String(id).slice(0, 128)).filter(Boolean)
      : [];
    const safeCourseTitles = Array.isArray(order.courseTitles)
      ? order.courseTitles.slice(0, 50).map((t) => String(t).trim().slice(0, 140)).filter(Boolean)
      : [];

    const payload: Record<string, unknown> = {
      orderRef: (order.orderRef || '').trim().toUpperCase().slice(0, 24),
      userId: order.userId,
      userName: (order.userName || 'Student').trim().slice(0, 80),
      userEmail: (order.userEmail || '').trim().slice(0, 120),
      courseId: order.courseId.slice(0, 128),
      courseTitle: order.courseTitle.trim().slice(0, 140),
      amountINR: Math.max(0, Math.min(100000, Number(order.amountINR) || 0)),
      currency: order.currency,
      couponCode: (order.couponCode || '').trim().slice(0, 30),
      utr: cleanUtr,
      payerNote: (order.payerNote || '').trim().slice(0, 200),
      screenshotUrl: sanitizeImageUrl(order.screenshotUrl, 220000),
      status: order.status === 'approved' ? 'approved' : 'pending',
      verifyMessage: (order.verifyMessage || 'Waiting for verification').trim().slice(0, 240),
      createdAtLabel: label,
      updatedAtLabel: label,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (safeCourseIds.length > 0) {
      payload.courseIds = safeCourseIds;
    }
    if (safeCourseTitles.length > 0) {
      payload.courseTitles = safeCourseTitles;
    }
    await setDoc(doc(db, 'orders', safeId), payload);
    return safeId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function claimUsedUtr(input: {
  utr: string;
  userId: string;
  courseId: string;
  orderRef?: string;
}): Promise<'claimed' | 'duplicate'> {
  const cleanUtr = input.utr.trim().replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 32);
  if (cleanUtr.length < 6) {
    throw new Error('Invalid UTR format.');
  }
  const path = `usedUtrs/${cleanUtr}`;
  try {
    await setDoc(doc(db, 'usedUtrs', cleanUtr), {
      utr: cleanUtr,
      userId: input.userId,
      courseId: input.courseId.slice(0, 128),
      orderRef: (input.orderRef || '').trim().toUpperCase().slice(0, 24),
      claimedAt: serverTimestamp(),
    });
    return 'claimed';
  } catch (error) {
    const code = (error as { code?: string } | null)?.code || '';
    if (code === 'permission-denied' || code === 'already-exists') {
      return 'duplicate';
    }
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchAllOrdersAdmin(): Promise<PaymentOrder[]> {
  const path = 'orders';
  try {
    const snap = await getDocs(query(collection(db, path), limit(250)));
    return snap.docs
      .map((d) => mapOrderDoc(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => b.id.localeCompare(a.id));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchUserOrders(uid: string): Promise<PaymentOrder[]> {
  const path = 'orders';
  try {
    const q = query(collection(db, path), where('userId', '==', uid), limit(50));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapOrderDoc(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => b.id.localeCompare(a.id));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function approveOrderAdmin(order: PaymentOrder, message?: string): Promise<void> {
  const path = `orders/${order.id}`;
  try {
    const label = nowLabel();
    await updateDoc(doc(db, 'orders', order.id), {
      status: 'approved',
      verifyMessage: (message || 'Approved by admin — course unlocked').slice(0, 240),
      updatedAtLabel: label,
      updatedAt: serverTimestamp(),
    });

    const unlockSet = new Set<string>(
      [
        ...(Array.isArray(order.courseIds) ? order.courseIds : []),
        ...(order.courseId ? [order.courseId] : []),
      ].filter(Boolean)
    );

    // Also expand any bundle courses stored in Firestore so buying a bundle unlocks all included items
    for (const cid of Array.from(unlockSet)) {
      try {
        const courseSnap = await getDoc(doc(db, 'courses', cid));
        if (courseSnap.exists()) {
          const cData = courseSnap.data();
          if (cData?.isBundle && Array.isArray(cData.bundleCourseIds)) {
            for (const subId of cData.bundleCourseIds) {
              if (typeof subId === 'string' && subId.trim()) {
                unlockSet.add(subId.trim());
              }
            }
          }
        }
      } catch {
        // Ignore expansion errors if course doc is missing
      }
    }

    const unlockIds = Array.from(unlockSet);

    if (order.userId && unlockIds.length > 0) {
      for (const cid of unlockIds) {
        try {
          await setDoc(doc(db, 'users', order.userId, 'enrollments', cid), {
            courseId: cid,
            userId: order.userId,
            enrolledAt: serverTimestamp(),
          });
        } catch {
          // Ignore if course doc was deleted; order still marked approved
        }
      }
      try {
        const enrollSnap = await getDocs(
          query(collection(db, 'users', order.userId, 'enrollments'), limit(100))
        );
        const userRef = doc(db, 'users', order.userId);
        const userDoc = await getDoc(userRef);
        if (userDoc.exists()) {
          await updateDoc(userRef, {
            enrolledCount: enrollSnap.size,
            updatedAt: serverTimestamp(),
          });
        }
      } catch {
        // Ignore count sync failure
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function rejectOrderAdmin(orderId: string, reason?: string): Promise<void> {
  const path = `orders/${orderId}`;
  try {
    await updateDoc(doc(db, 'orders', orderId), {
      status: 'rejected',
      verifyMessage: (reason || 'Payment not found — please contact support').slice(0, 240),
      updatedAtLabel: nowLabel(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteOrderAdmin(orderId: string): Promise<void> {
  const path = `orders/${orderId}`;
  try {
    await deleteDoc(doc(db, 'orders', orderId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

/* ================= USER PROFILES ================= */

export async function upsertUserProfile(user: User, enrolledCount = 0): Promise<void> {
  const path = `users/${user.uid}`;
  try {
    const ref = doc(db, 'users', user.uid);
    const snap = await getDoc(ref);
    const label = nowLabel();
    const safePhoto =
      user.photoURL && /^https?:\/\//i.test(user.photoURL)
        ? user.photoURL.slice(0, 500)
        : '';
    const safeName = (user.displayName || user.email?.split('@')[0] || 'Student').slice(0, 80);
    const safeEmail = (user.email || '').slice(0, 120);

    if (!snap.exists()) {
      await setDoc(ref, {
        uid: user.uid,
        name: safeName,
        email: safeEmail,
        photoUrl: safePhoto,
        role: isAdminUser(user) ? 'admin' : 'student',
        enrolledCount: Math.max(0, Math.min(1000, enrolledCount)),
        joinedAtLabel: label,
        lastLoginLabel: label,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        name: safeName,
        email: safeEmail,
        photoUrl: safePhoto,
        enrolledCount: Math.max(0, Math.min(1000, enrolledCount)),
        lastLoginLabel: label,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    // Non-blocking profile sync — log quietly
    console.warn('User profile sync skipped:', formatReadableError(error));
  }
}

export async function fetchAllUsersAdmin(): Promise<UserProfile[]> {
  const path = 'users';
  try {
    const snap = await getDocs(query(collection(db, path), limit(200)));
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        uid: String(data.uid || d.id),
        name: String(data.name || 'Student'),
        email: String(data.email || ''),
        photoUrl: data.photoUrl ? String(data.photoUrl) : undefined,
        role: data.role === 'admin' ? 'admin' : 'student',
        enrolledCount: Number(data.enrolledCount || 0),
        joinedAtLabel: String(data.joinedAtLabel || 'Recently'),
        lastLoginLabel: String(data.lastLoginLabel || 'Recently'),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateOwnUserName(uid: string, name: string): Promise<void> {
  const path = `users/${uid}`;
  try {
    const cleanName = name.trim().slice(0, 80);
    if (!cleanName) throw new Error('Name cannot be empty.');
    await updateDoc(doc(db, 'users', uid), {
      name: cleanName,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateUserAdmin(
  uid: string,
  updates: { name: string; role: 'student' | 'admin'; enrolledCount?: number }
): Promise<void> {
  const path = `users/${uid}`;
  try {
    const cleanName = updates.name.trim().slice(0, 80) || 'Student';
    const payload: Record<string, unknown> = {
      name: cleanName,
      role: updates.role === 'admin' ? 'admin' : 'student',
      updatedAt: serverTimestamp(),
    };
    if (typeof updates.enrolledCount === 'number') {
      payload.enrolledCount = Math.max(0, Math.min(1000, Math.round(updates.enrolledCount)));
    }
    await updateDoc(doc(db, 'users', uid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteUserProfileAdmin(uid: string): Promise<void> {
  const path = `users/${uid}`;
  try {
    await deleteDoc(doc(db, 'users', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchUserEnrollmentsAdmin(uid: string): Promise<string[]> {
  const path = `users/${uid}/enrollments`;
  try {
    const snap = await getDocs(
      query(collection(db, path), where('userId', '==', uid), limit(100))
    );
    return snap.docs.map((d) => d.id);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function removeUserEnrollmentAdmin(uid: string, courseId: string): Promise<void> {
  const path = `users/${uid}/enrollments/${courseId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'enrollments', courseId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

/* ================= ONE-CLICK SEED ================= */

export async function seedStarterCatalogAdmin(uid: string): Promise<number> {
  try {
    const [existingCoursesSnap, existingTabsSnap, existingCouponsSnap, existingReviewsSnap] =
      await Promise.all([
        getDocs(query(collection(db, 'courses'), limit(50))),
        getDocs(query(collection(db, 'tabs'), limit(50))),
        getDocs(query(collection(db, 'coupons'), limit(50))),
        getDocs(query(collection(db, 'testimonials'), limit(30))),
      ]);

    const existingCourseIds = new Set(existingCoursesSnap.docs.map((d) => d.id));
    const existingTabIds = new Set(existingTabsSnap.docs.map((d) => d.id));
    const existingCouponIds = new Set(existingCouponsSnap.docs.map((d) => d.id));

    const batch = writeBatch(db);
    let count = 0;

    BROWSE_CATEGORIES.forEach((cat, idx) => {
      if (existingTabIds.has(cat.id)) return;
      const ref = doc(db, 'tabs', cat.id);
      batch.set(ref, {
        ...sanitizeTabPayload({ ...cat, order: idx }, idx),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      count += 1;
    });

    COURSE_CATALOG.forEach((course) => {
      if (existingCourseIds.has(course.id)) return;
      const ref = doc(db, 'courses', course.id);
      batch.set(ref, {
        ...sanitizeCoursePayload(course),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      count += 1;
    });

    COUPON_RULES.forEach((coupon) => {
      if (existingCouponIds.has(coupon.code)) return;
      const ref = doc(db, 'coupons', coupon.code);
      batch.set(ref, {
        code: coupon.code,
        type: coupon.type,
        value: coupon.value,
        label: coupon.label,
        active: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      count += 1;
    });

    if (existingReviewsSnap.empty) {
      INITIAL_TESTIMONIALS.forEach((t) => {
        const ref = doc(db, 'testimonials', t.id);
        batch.set(ref, {
          name: t.name,
          role: t.role,
          rating: t.rating,
          comment: t.comment,
          createdAtLabel: t.createdAt,
          authorId: uid,
          createdAt: serverTimestamp(),
        });
        count += 1;
      });
    }

    batch.set(doc(db, 'settings', 'site'), {
      ...DEFAULT_SITE_SETTINGS,
      updatedAt: serverTimestamp(),
    });
    count += 1;

    await batch.commit();
    return count;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'batch-seed');
  }
}

/* ================= ENROLLMENTS ================= */

export async function saveUserEnrollment(uid: string, courseId: string): Promise<void> {
  const path = `users/${uid}/enrollments/${courseId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'enrollments', courseId), {
      courseId,
      userId: uid,
      enrolledAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchUserEnrollments(uid: string): Promise<string[]> {
  const path = `users/${uid}/enrollments`;
  try {
    const q = query(collection(db, path), where('userId', '==', uid), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.id);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
