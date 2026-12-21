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
  COUPON_RULES,
  COURSE_CATALOG,
  INITIAL_TESTIMONIALS,
} from '../data/catalog';
import type {
  CouponRule,
  CourseItem,
  SiteSettings,
  Testimonial,
} from '../types';

export const ADMIN_EMAIL = 'myselfdiyan1@gmail.com';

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
  siteName: 'Friendly Learning',
  logoUrl: '',
  aboutText:
    "India's premier student-focused learning space established with the sole aim to initiate, enable, and empower learners from Class 8 to 12 to master English grammar, writing skills, and exam confidence with clarity and consistency.",
  whatsappGroupUrl:
    'https://wa.me/916295716501?text=Hello%20Friendly%20Learning%2C%20please%20add%20me%20to%20the%20official%20WhatsApp%20group.',
  helplinePrimary: '6295716501',
  helplineSecondary: '9547448203',
  helplineTertiary: '8918351626',
};

function sanitizeCoursePayload(course: CourseItem) {
  const payload: Record<string, unknown> = {
    title: course.title.trim().slice(0, 140),
    shortDesc: course.shortDesc.trim().slice(0, 280),
    fullDescription: (course.fullDescription || []).slice(0, 25).map((line) => String(line)),
    category: course.category,
    categoryLabel: course.categoryLabel.trim().slice(0, 60),
    priceINR: Math.max(0, Math.min(100000, Number(course.priceINR) || 0)),
    isNew: Boolean(course.isNew),
    featured: Boolean(course.featured),
    teacher: (course.teacher || '').trim().slice(0, 80),
    validity: (course.validity || '').trim().slice(0, 80),
    mode: (course.mode || '').trim().slice(0, 80),
    thumbnailType: course.thumbnailType || 'class10-full',
    thumbnailUrl: (course.thumbnailUrl || '').trim().slice(0, 500),
    thumbnailEyebrow: (course.thumbnailEyebrow || '').trim().slice(0, 80),
    thumbnailBadge: (course.thumbnailBadge || '').trim().slice(0, 80),
    actionLabel: (course.actionLabel || '').trim().slice(0, 40),
    whatsappUrl: (course.whatsappUrl || '').trim().slice(0, 500),
    modules: (course.modules || []).slice(0, 40),
  };
  return payload;
}

export async function fetchCourses(): Promise<CourseItem[] | null> {
  const path = 'courses';
  try {
    const q = query(collection(db, path), where('title', '>=', ''), limit(50));
    const snap = await getDocs(q);
    if (snap.empty) return null;
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        title: String(data.title || ''),
        shortDesc: String(data.shortDesc || ''),
        fullDescription: Array.isArray(data.fullDescription) ? data.fullDescription : [],
        category: data.category,
        categoryLabel: String(data.categoryLabel || ''),
        priceINR: Number(data.priceINR || 0),
        isNew: Boolean(data.isNew),
        featured: Boolean(data.featured),
        teacher: data.teacher ? String(data.teacher) : undefined,
        validity: data.validity ? String(data.validity) : undefined,
        mode: data.mode ? String(data.mode) : undefined,
        thumbnailType: data.thumbnailType || 'class10-full',
        thumbnailUrl: data.thumbnailUrl ? String(data.thumbnailUrl) : undefined,
        thumbnailEyebrow: data.thumbnailEyebrow ? String(data.thumbnailEyebrow) : undefined,
        thumbnailBadge: data.thumbnailBadge ? String(data.thumbnailBadge) : undefined,
        actionLabel: data.actionLabel ? String(data.actionLabel) : undefined,
        whatsappUrl: data.whatsappUrl ? String(data.whatsappUrl) : undefined,
        modules: Array.isArray(data.modules) ? data.modules : [],
      } as CourseItem;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchTestimonials(): Promise<Testimonial[] | null> {
  const path = 'testimonials';
  try {
    const q = query(collection(db, path), where('comment', '>=', ''), limit(30));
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

export async function fetchSiteSettings(): Promise<SiteSettings | null> {
  const path = 'settings/site';
  try {
    const snap = await getDoc(doc(db, 'settings', 'site'));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      siteName: String(data.siteName || DEFAULT_SITE_SETTINGS.siteName),
      logoUrl: String(data.logoUrl || ''),
      aboutText: String(data.aboutText || DEFAULT_SITE_SETTINGS.aboutText),
      whatsappGroupUrl: String(
        data.whatsappGroupUrl || DEFAULT_SITE_SETTINGS.whatsappGroupUrl
      ),
      helplinePrimary: String(
        data.helplinePrimary || DEFAULT_SITE_SETTINGS.helplinePrimary
      ),
      helplineSecondary: String(
        data.helplineSecondary || DEFAULT_SITE_SETTINGS.helplineSecondary
      ),
      helplineTertiary: String(
        data.helplineTertiary || DEFAULT_SITE_SETTINGS.helplineTertiary
      ),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function lookupCouponByCode(code: string): Promise<CouponRule | null> {
  const cleanCode = code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  if (!cleanCode || cleanCode.length < 2) return null;
  const path = `coupons/${cleanCode}`;
  try {
    const snap = await getDoc(doc(db, 'coupons', cleanCode));
    if (!snap.exists()) return null;
    const data = snap.data();
    if (!data.active) return null;
    return {
      code: String(data.code),
      type: data.type === 'flat' ? 'flat' : 'percent',
      value: Number(data.value),
      label: String(data.label),
      active: Boolean(data.active),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function fetchAllCouponsAdmin(): Promise<CouponRule[]> {
  const path = 'coupons';
  try {
    const snap = await getDocs(query(collection(db, path), limit(50)));
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        code: String(data.code || d.id),
        type: data.type === 'flat' ? 'flat' : 'percent',
        value: Number(data.value || 10),
        label: String(data.label || ''),
        active: Boolean(data.active),
      };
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
      await updateDoc(ref, {
        ...payload,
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

export async function deleteCourseAdmin(courseId: string): Promise<void> {
  const path = `courses/${courseId}`;
  try {
    await deleteDoc(doc(db, 'courses', courseId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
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
    if (isCreate) {
      await setDoc(ref, {
        code,
        type: coupon.type,
        value: Math.max(1, Math.min(10000, Number(coupon.value) || 1)),
        label: coupon.label.trim().slice(0, 80),
        active: coupon.active !== false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        type: coupon.type,
        value: Math.max(1, Math.min(10000, Number(coupon.value) || 1)),
        label: coupon.label.trim().slice(0, 80),
        active: coupon.active !== false,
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

export async function saveSiteSettingsAdmin(settings: SiteSettings): Promise<void> {
  const path = 'settings/site';
  try {
    await setDoc(doc(db, 'settings', 'site'), {
      siteName: (settings.siteName || DEFAULT_SITE_SETTINGS.siteName).trim().slice(0, 60),
      logoUrl: (settings.logoUrl || '').trim().slice(0, 500),
      aboutText: settings.aboutText.trim().slice(0, 600),
      whatsappGroupUrl: settings.whatsappGroupUrl.trim().slice(0, 500),
      helplinePrimary: settings.helplinePrimary.trim().slice(0, 20),
      helplineSecondary: settings.helplineSecondary.trim().slice(0, 20),
      helplineTertiary: settings.helplineTertiary.trim().slice(0, 20),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function seedStarterCatalogAdmin(uid: string): Promise<number> {
  const existingCoursesSnap = await getDocs(
    query(collection(db, 'courses'), where('title', '>=', ''), limit(50))
  );
  const existingCourseIds = new Set(existingCoursesSnap.docs.map((d) => d.id));

  const batch = writeBatch(db);
  let count = 0;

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

  const existingCouponsSnap = await getDocs(query(collection(db, 'coupons'), limit(50)));
  const existingCouponIds = new Set(existingCouponsSnap.docs.map((d) => d.id));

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

  const existingReviewsSnap = await getDocs(
    query(collection(db, 'testimonials'), where('comment', '>=', ''), limit(30))
  );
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

  try {
    await batch.commit();
    return count;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'batch-seed');
  }
}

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
