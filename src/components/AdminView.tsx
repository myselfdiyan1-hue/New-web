import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  BookOpen,
  Brain,
  Check,
  ClipboardCheck,
  Database,
  Edit3,
  ExternalLink,
  FileText,
  GraduationCap,
  Headphones,
  LogOut,
  MessageCircle,
  Mic,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Star,
  Trash2,
  Video,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { BROWSE_CATEGORIES } from '../data/catalog';
import {
  ADMIN_EMAIL,
  deleteCouponAdmin,
  deleteCourseAdmin,
  deleteTabAdmin,
  deleteTestimonialAdmin,
  fetchAllCouponsAdmin,
  fetchCourses,
  fetchSiteSettings,
  fetchTabs,
  fetchTestimonials,
  formatReadableError,
  isAdminEmailMatch,
  isAdminUser,
  saveCouponAdmin,
  saveCourseAdmin,
  saveSiteSettingsAdmin,
  saveTabAdmin,
  seedDefaultTabsAdmin,
  seedStarterCatalogAdmin,
  sendAdminVerificationEmail,
  signInWithGoogle,
  signOutFirebase,
} from '../lib/firebase';
import type {
  BrowseCategory,
  CategoryIconName,
  CouponRule,
  CourseItem,
  SiteSettings,
  Testimonial,
  ThumbnailVariant,
} from '../types';
import { BrandLogo } from './BrandLogo';
import { ImageUploadField } from './ImageUploadField';
import { formatPrice } from '../utils/format';

interface AdminViewProps {
  firebaseUser: User | null;
  authReady: boolean;
  defaultSettings: SiteSettings;
  onExitAdmin: () => void;
  onDataUpdated: () => Promise<void>;
  onNotify: (message: string) => void;
}

const ICON_OPTIONS: Array<{ value: CategoryIconName; label: string; Icon: typeof BookOpen }> = [
  { value: 'book', label: 'Book', Icon: BookOpen },
  { value: 'message', label: 'WhatsApp / Chat', Icon: MessageCircle },
  { value: 'file', label: 'PDF / Notes', Icon: FileText },
  { value: 'graduation', label: 'Graduation / Course', Icon: GraduationCap },
  { value: 'mic', label: 'Spoken / Mic', Icon: Mic },
  { value: 'brain', label: 'Study Habit / Brain', Icon: Brain },
  { value: 'video', label: 'Video / Class', Icon: Video },
  { value: 'clipboard', label: 'Mock Test', Icon: ClipboardCheck },
  { value: 'headphones', label: 'Helpline', Icon: Headphones },
];

const THUMBNAIL_VARIANTS: Array<{ value: ThumbnailVariant; label: string }> = [
  { value: 'class8', label: 'Blue Slate Card' },
  { value: 'class9', label: 'Indigo Card' },
  { value: 'class10-full', label: 'Ocean Card' },
  { value: 'whatsapp', label: 'Emerald WhatsApp Card' },
  { value: 'spoken', label: 'Royal Blue Card' },
  { value: 'free-classes', label: 'Cobalt Video Card' },
  { value: 'study-materials', label: 'Amber PDF Card' },
  { value: 'question-paper', label: 'Violet Archive Card' },
  { value: 'photo', label: 'Uploaded Cover Photo' },
];

type AdminTab = 'courses' | 'tabs' | 'coupons' | 'reviews' | 'settings';

export function AdminView({
  firebaseUser,
  authReady,
  defaultSettings,
  onExitAdmin,
  onDataUpdated,
  onNotify,
}: AdminViewProps) {
  const [tab, setTab] = useState<AdminTab>('courses');
  const [loading, setLoading] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [courses, setCourses] = useState<CourseItem[]>([]);
  const [homeTabs, setHomeTabs] = useState<BrowseCategory[]>([]);
  const [coupons, setCoupons] = useState<CouponRule[]>([]);
  const [reviews, setReviews] = useState<Testimonial[]>([]);
  const [settings, setSettings] = useState<SiteSettings>(defaultSettings);

  // Course / PDF editor modal state
  const [editingCourse, setEditingCourse] = useState<CourseItem | null>(null);
  const [isNewCourse, setIsNewCourse] = useState(false);
  const [savingCourse, setSavingCourse] = useState(false);
  const [descText, setDescText] = useState('');

  // Homepage Tab editor modal state
  const [editingTab, setEditingTab] = useState<BrowseCategory | null>(null);
  const [isNewTab, setIsNewTab] = useState(false);
  const [savingTab, setSavingTab] = useState(false);

  // Coupon form state
  const [newCouponCode, setNewCouponCode] = useState('');
  const [newCouponType, setNewCouponType] = useState<'percent' | 'flat'>('percent');
  const [newCouponValue, setNewCouponValue] = useState('10');
  const [newCouponLabel, setNewCouponLabel] = useState('');

  // Settings saving
  const [savingSettings, setSavingSettings] = useState(false);

  // Email verification refresh state
  const [verifying, setVerifying] = useState(false);
  const [verifyNotice, setVerifyNotice] = useState<string | null>(null);
  const [, setAuthTick] = useState(0);

  const isMatchingAdminEmail = isAdminEmailMatch(firebaseUser);
  const adminAllowed = isAdminUser(firebaseUser);

  const categoryChoices = useMemo(() => {
    const source = homeTabs.length > 0 ? homeTabs : BROWSE_CATEGORIES;
    return source
      .filter((t) => t.id !== 'mock-test' && t.id !== 'helpline')
      .map((t) => ({ value: t.id, label: t.label }));
  }, [homeTabs]);

  const loadAdminData = useCallback(async () => {
    if (!adminAllowed) return;
    setLoading(true);
    setErrorMsg(null);
    const results = await Promise.allSettled([
      fetchCourses(),
      fetchTabs(),
      fetchAllCouponsAdmin(),
      fetchTestimonials(),
      fetchSiteSettings(),
    ]);

    const errors: string[] = [];
    if (results[0].status === 'fulfilled') setCourses(results[0].value || []);
    else errors.push(formatReadableError(results[0].reason));

    if (results[1].status === 'fulfilled') setHomeTabs(results[1].value || []);
    else errors.push(formatReadableError(results[1].reason));

    if (results[2].status === 'fulfilled') setCoupons(results[2].value || []);
    else errors.push(formatReadableError(results[2].reason));

    if (results[3].status === 'fulfilled') setReviews(results[3].value || []);
    else errors.push(formatReadableError(results[3].reason));

    if (results[4].status === 'fulfilled' && results[4].value) {
      setSettings(results[4].value);
    } else if (results[4].status === 'rejected') {
      errors.push(formatReadableError(results[4].reason));
    }

    if (errors.length > 0) {
      setErrorMsg(errors[0]);
    }
    setLoading(false);
  }, [adminAllowed]);

  useEffect(() => {
    if (authReady && adminAllowed) {
      loadAdminData();
    }
  }, [authReady, adminAllowed, loadAdminData]);

  const handleGoogleSignIn = async () => {
    setSigningIn(true);
    setErrorMsg(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      setErrorMsg(formatReadableError(err, 'Google Sign-In was cancelled or failed.'));
    } finally {
      setSigningIn(false);
    }
  };

  const handleSendVerification = async () => {
    if (!firebaseUser) return;
    setVerifying(true);
    setVerifyNotice(null);
    setErrorMsg(null);
    try {
      await sendAdminVerificationEmail(firebaseUser);
      setVerifyNotice('Verification email sent! Open the link in your inbox, then tap "Check Again".');
    } catch (err) {
      setErrorMsg(formatReadableError(err, 'Could not send verification email.'));
    } finally {
      setVerifying(false);
    }
  };

  const handleReloadVerification = async () => {
    if (!firebaseUser) return;
    setVerifying(true);
    setVerifyNotice(null);
    setErrorMsg(null);
    try {
      await firebaseUser.reload();
      await firebaseUser.getIdToken(true);
      setAuthTick((n) => n + 1);
      if (!firebaseUser.emailVerified) {
        setVerifyNotice('Email is still unverified. Click the link in your email or sign in with Google.');
      }
    } catch (err) {
      setErrorMsg(formatReadableError(err, 'Could not refresh sign-in status.'));
    } finally {
      setVerifying(false);
    }
  };

  const handleSeedCatalog = async () => {
    if (!firebaseUser) return;
    setSeeding(true);
    setErrorMsg(null);
    try {
      const added = await seedStarterCatalogAdmin(firebaseUser.uid);
      await loadAdminData();
      await onDataUpdated();
      onNotify(`Imported ${added} starter item(s) to database`);
    } catch (err) {
      setErrorMsg(formatReadableError(err, 'Failed to import starter catalog.'));
    } finally {
      setSeeding(false);
    }
  };

  /* ---------- COURSES & PDFs ---------- */

  const openNewCourseModal = () => {
    const defaultCat = categoryChoices[0]?.value || 'paid-courses';
    const defaultCatLabel = categoryChoices[0]?.label || 'Paid Courses';
    const draft: CourseItem = {
      id: `course-${Date.now()}`,
      title: '',
      shortDesc: '',
      fullDescription: [],
      category: defaultCat,
      categoryLabel: defaultCatLabel,
      priceINR: 499,
      isNew: true,
      featured: false,
      teacher: 'Mithun Majumder',
      validity: '6 Months',
      mode: 'Live + Recorded',
      thumbnailType: 'class10-full',
      thumbnailUrl: '',
      thumbnailBadge: '',
      thumbnailEyebrow: '',
      modules: [],
    };
    setDescText('');
    setIsNewCourse(true);
    setEditingCourse(draft);
  };

  const openEditCourseModal = (course: CourseItem) => {
    setDescText((course.fullDescription || []).join('\n'));
    setIsNewCourse(false);
    setEditingCourse({ ...course });
  };

  const handleSaveCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCourse || !editingCourse.title.trim()) return;
    setSavingCourse(true);
    setErrorMsg(null);
    try {
      const catOption = categoryChoices.find((c) => c.value === editingCourse.category);
      const hasCoverPhoto = Boolean(editingCourse.thumbnailUrl && editingCourse.thumbnailUrl.trim());
      const prepared: CourseItem = {
        ...editingCourse,
        thumbnailType: hasCoverPhoto ? 'photo' : editingCourse.thumbnailType === 'photo' ? 'class10-full' : editingCourse.thumbnailType,
        categoryLabel: catOption?.label || editingCourse.categoryLabel || 'Course',
        fullDescription: descText
          .split('\n')
          .map((line) => line.trim())
          .filter(Boolean),
      };
      await saveCourseAdmin(prepared, isNewCourse);
      setEditingCourse(null);
      await loadAdminData();
      await onDataUpdated();
      onNotify(isNewCourse ? 'Course / PDF added!' : 'Course / PDF updated!');
    } catch (err) {
      setErrorMsg(formatReadableError(err, 'Failed to save course.'));
    } finally {
      setSavingCourse(false);
    }
  };

  const handleDeleteCourse = async (courseId: string, title: string) => {
    if (!confirm(`Delete "${title}"?`)) return;
    try {
      await deleteCourseAdmin(courseId);
      await loadAdminData();
      await onDataUpdated();
      onNotify('Item deleted');
    } catch (err) {
      setErrorMsg(formatReadableError(err, 'Failed to delete item.'));
    }
  };

  /* ---------- HOMEPAGE TABS ---------- */

  const handleSeedDefaultTabs = async () => {
    setSeeding(true);
    setErrorMsg(null);
    try {
      const count = await seedDefaultTabsAdmin();
      await loadAdminData();
      await onDataUpdated();
      onNotify(count > 0 ? `Imported ${count} homepage tab(s)` : 'All default tabs already exist');
    } catch (err) {
      setErrorMsg(formatReadableError(err, 'Failed to import default tabs.'));
    } finally {
      setSeeding(false);
    }
  };

  const openNewTabModal = () => {
    setIsNewTab(true);
    setEditingTab({
      id: `tab-${Date.now()}`,
      label: '',
      drawerLabel: '',
      icon: 'book',
      imageUrl: '',
      description: '',
      order: homeTabs.length,
    });
  };

  const openEditTabModal = (t: BrowseCategory) => {
    setIsNewTab(false);
    setEditingTab({ ...t });
  };

  const handleSaveTab = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTab || !editingTab.label.trim()) return;
    setSavingTab(true);
    setErrorMsg(null);
    try {
      const cleanId = isNewTab
        ? editingTab.label
            .toLowerCase()
            .trim()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-+|-+$/g, '') || `tab-${Date.now()}`
        : editingTab.id;
      await saveTabAdmin(
        {
          ...editingTab,
          id: cleanId,
          drawerLabel: editingTab.drawerLabel.trim() || editingTab.label.trim(),
        },
        isNewTab
      );
      setEditingTab(null);
      await loadAdminData();
      await onDataUpdated();
      onNotify(isNewTab ? 'Homepage tab added!' : 'Homepage tab updated!');
    } catch (err) {
      setErrorMsg(formatReadableError(err, 'Failed to save tab.'));
    } finally {
      setSavingTab(false);
    }
  };

  const handleMoveTab = async (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= homeTabs.length) return;
    const reordered = [...homeTabs];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(target, 0, moved);
    setHomeTabs(reordered);
    try {
      await Promise.all(
        reordered.map((item, idx) => saveTabAdmin({ ...item, order: idx }, false))
      );
      await onDataUpdated();
      onNotify('Tab order saved');
    } catch (err) {
      setErrorMsg(formatReadableError(err, 'Failed to reorder tabs.'));
      await loadAdminData();
    }
  };

  const handleDeleteTab = async (tabId: string, label: string) => {
    if (!confirm(`Delete homepage tab "${label}"?`)) return;
    try {
      await deleteTabAdmin(tabId);
      await loadAdminData();
      await onDataUpdated();
      onNotify('Homepage tab deleted');
    } catch (err) {
      setErrorMsg(formatReadableError(err, 'Failed to delete tab.'));
    }
  };

  /* ---------- COUPONS, REVIEWS, SETTINGS ---------- */

  const handleAddCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = newCouponCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    if (code.length < 2 || !newCouponLabel.trim()) return;
    setErrorMsg(null);
    try {
      await saveCouponAdmin(
        {
          code,
          type: newCouponType,
          value: Number(newCouponValue) || 10,
          label: newCouponLabel.trim(),
          active: true,
        },
        true
      );
      setNewCouponCode('');
      setNewCouponValue('10');
      setNewCouponLabel('');
      await loadAdminData();
      onNotify(`Coupon ${code} created!`);
    } catch (err) {
      setErrorMsg(formatReadableError(err, 'Failed to create coupon.'));
    }
  };

  const handleToggleCoupon = async (coupon: CouponRule) => {
    setErrorMsg(null);
    try {
      await saveCouponAdmin({ ...coupon, active: !coupon.active }, false);
      await loadAdminData();
      onNotify(`Coupon ${coupon.code} ${coupon.active ? 'paused' : 'activated'}`);
    } catch (err) {
      setErrorMsg(formatReadableError(err, 'Failed to update coupon.'));
    }
  };

  const handleDeleteCoupon = async (code: string) => {
    setErrorMsg(null);
    try {
      await deleteCouponAdmin(code);
      await loadAdminData();
      onNotify(`Coupon ${code} deleted`);
    } catch (err) {
      setErrorMsg(formatReadableError(err, 'Failed to delete coupon.'));
    }
  };

  const handleDeleteReview = async (id: string) => {
    setErrorMsg(null);
    try {
      await deleteTestimonialAdmin(id);
      await loadAdminData();
      await onDataUpdated();
      onNotify('Review removed');
    } catch (err) {
      setErrorMsg(formatReadableError(err, 'Failed to remove review.'));
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    setErrorMsg(null);
    try {
      await saveSiteSettingsAdmin(settings);
      await onDataUpdated();
      onNotify('Site settings saved live!');
    } catch (err) {
      setErrorMsg(formatReadableError(err, 'Failed to save settings.'));
    } finally {
      setSavingSettings(false);
    }
  };

  if (!authReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FFFDF5] dark:bg-[#0E0F12]">
        <p className="text-sm font-medium text-gray-500 dark:text-gray-400">
          Checking admin access…
        </p>
      </div>
    );
  }

  // Gate 1: Not signed in
  if (!firebaseUser) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FFFDF5] px-4 py-12 dark:bg-[#0E0F12]">
        <div className="w-full max-w-md rounded-3xl border border-amber-200/80 bg-white p-7 shadow-sm dark:border-[#2C2A22] dark:bg-[#17181D]">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-400">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-2xl font-extrabold tracking-tight text-[#111827] dark:text-white">
            Admin Panel
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-gray-600 dark:text-gray-400">
            Sign in with your verified Google admin account (<span className="font-semibold text-[#111827] dark:text-gray-200">{ADMIN_EMAIL}</span>) to manage courses, cover photos, homepage tabs, PDFs, coupons, reviews, and site settings.
          </p>

          {errorMsg && (
            <p className="mt-4 rounded-xl bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700 dark:bg-red-500/15 dark:text-red-300">
              {errorMsg}
            </p>
          )}

          <button
            type="button"
            disabled={signingIn}
            onClick={handleGoogleSignIn}
            className="btn-yellow mt-6 flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl text-sm font-bold disabled:opacity-60"
          >
            {signingIn ? 'Signing in…' : 'Sign in with Google'}
          </button>

          <button
            type="button"
            onClick={onExitAdmin}
            className="mt-3 flex h-11 w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-gray-200 text-sm font-semibold text-gray-700 transition-colors hover:bg-gray-50 dark:border-[#343846] dark:text-gray-200 dark:hover:bg-[#22252E]"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Website
          </button>
        </div>
      </div>
    );
  }

  // Gate 2: Signed in but not admin (either unverified email or wrong account)
  if (!adminAllowed) {
    const needsVerification = isMatchingAdminEmail && !firebaseUser.emailVerified;
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FFFDF5] px-4 py-12 dark:bg-[#0E0F12]">
        <div className="w-full max-w-md rounded-3xl border border-amber-200/80 bg-white p-7 shadow-sm dark:border-[#2C2A22] dark:bg-[#17181D]">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-red-50 text-red-600 dark:bg-red-500/15 dark:text-red-400">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-2xl font-extrabold text-[#111827] dark:text-white">
            {needsVerification ? 'Email Verification Needed' : 'Admin Access Required'}
          </h1>
          <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">
            {needsVerification ? (
              <>
                You are signed in as{' '}
                <span className="font-semibold text-[#111827] dark:text-gray-100">
                  {firebaseUser.email}
                </span>
                , which matches the admin email — but Firebase shows this email as not verified yet. Verify your inbox or sign in directly with Google.
              </>
            ) : (
              <>
                You are signed in as{' '}
                <span className="font-semibold text-[#111827] dark:text-gray-100">
                  {firebaseUser.email}
                </span>
                . Only <span className="font-semibold text-[#111827] dark:text-gray-100">{ADMIN_EMAIL}</span> can edit live content.
              </>
            )}
          </p>

          {verifyNotice && (
            <p className="mt-4 rounded-xl bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-800 dark:bg-amber-500/15 dark:text-amber-300">
              {verifyNotice}
            </p>
          )}
          {errorMsg && (
            <p className="mt-4 rounded-xl bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700 dark:bg-red-500/15 dark:text-red-300">
              {errorMsg}
            </p>
          )}

          <div className="mt-6 flex flex-col gap-2.5">
            {needsVerification && (
              <>
                <button
                  type="button"
                  disabled={verifying}
                  onClick={handleSendVerification}
                  className="btn-yellow h-11 w-full cursor-pointer rounded-xl text-sm font-bold disabled:opacity-60"
                >
                  {verifying ? 'Sending…' : 'Send Verification Email'}
                </button>
                <button
                  type="button"
                  disabled={verifying}
                  onClick={handleReloadVerification}
                  className="h-11 w-full cursor-pointer rounded-xl border border-amber-300 bg-amber-50 text-sm font-semibold text-amber-900 hover:bg-amber-100 disabled:opacity-60 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200"
                >
                  {verifying ? 'Checking…' : 'I Verified — Check Again'}
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => signOutFirebase().then(handleGoogleSignIn)}
              className={
                needsVerification
                  ? 'h-11 w-full cursor-pointer rounded-xl border border-gray-200 text-sm font-semibold text-gray-700 hover:bg-gray-50 dark:border-[#343846] dark:text-gray-200 dark:hover:bg-[#22252E]'
                  : 'btn-yellow h-11 w-full cursor-pointer rounded-xl text-sm font-bold'
              }
            >
              Switch Google Account
            </button>
            <button
              type="button"
              onClick={() => signOutFirebase()}
              className="h-11 w-full cursor-pointer rounded-xl border border-gray-200 text-sm font-semibold text-gray-700 hover:bg-gray-50 dark:border-[#343846] dark:text-gray-200 dark:hover:bg-[#22252E]"
            >
              Sign out
            </button>
            <button
              type="button"
              onClick={onExitAdmin}
              className="h-11 w-full cursor-pointer rounded-xl text-sm font-semibold text-gray-500 hover:text-gray-800 dark:text-gray-400 dark:hover:text-gray-200"
            >
              Back to Website
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FFFDF5] text-[#111827] dark:bg-[#0E0F12] dark:text-[#F3F4F6]">
      {/* Admin Header */}
      <header className="sticky top-0 z-30 border-b border-gray-200 bg-white/95 backdrop-blur-md dark:border-[#272A33] dark:bg-[#14161B]/95">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={onExitAdmin}
              aria-label="Back to website"
              className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-gray-200 text-gray-700 hover:bg-gray-100 dark:border-[#343846] dark:text-gray-200 dark:hover:bg-[#22252E]"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <h1 className="truncate text-base font-extrabold tracking-tight sm:text-lg">
                {settings.siteName || 'Friendly Learning'} Admin
              </h1>
              <p className="hidden truncate text-xs text-gray-500 dark:text-gray-400 sm:block">
                {firebaseUser.email}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={onExitAdmin}
              className="hidden h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-gray-200 px-3 text-xs font-semibold text-gray-700 hover:bg-gray-100 dark:border-[#343846] dark:text-gray-200 dark:hover:bg-[#22252E] sm:flex"
            >
              View Site <ExternalLink className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => signOutFirebase()}
              className="flex h-9 cursor-pointer items-center gap-1.5 rounded-xl bg-gray-100 px-3 text-xs font-semibold text-gray-800 hover:bg-gray-200 dark:bg-[#22252E] dark:text-gray-100"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Sign out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
        {errorMsg && (
          <div className="flex items-start justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
            <span className="break-words">{errorMsg}</span>
            <button type="button" onClick={() => setErrorMsg(null)} className="shrink-0 cursor-pointer">
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Quick Seed Banner when empty */}
        {!loading && courses.length === 0 && (
          <div className="flex flex-col justify-between gap-4 rounded-2xl border border-amber-300/80 bg-amber-50 p-5 dark:border-amber-500/30 dark:bg-amber-500/10 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3">
              <Database className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
              <div>
                <h2 className="text-sm font-bold text-[#111827] dark:text-white">
                  Database is empty — import your starter catalog
                </h2>
                <p className="mt-0.5 text-xs text-gray-600 dark:text-gray-300">
                  One click copies all starter courses, PDFs, homepage tabs, coupons, reviews, and helpline numbers into your live Firebase database.
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={seeding}
              onClick={handleSeedCatalog}
              className="btn-yellow shrink-0 cursor-pointer rounded-xl px-4 py-2.5 text-xs font-bold disabled:opacity-60"
            >
              {seeding ? 'Importing…' : 'Import Starter Catalog'}
            </button>
          </div>
        )}

        {/* Overview KPI Row */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { label: 'Courses & PDFs', value: courses.length },
            { label: 'Home Tabs', value: homeTabs.length },
            { label: 'Coupons', value: coupons.length },
            { label: 'Reviews', value: reviews.length },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-2xl border border-gray-200/80 bg-white p-4 dark:border-[#272A33] dark:bg-[#181A20]"
            >
              <p className="text-xs font-medium text-gray-500 dark:text-gray-400">{stat.label}</p>
              <p className="mt-1 text-2xl font-extrabold tabular-nums text-[#111827] dark:text-white">
                {stat.value}
              </p>
            </div>
          ))}
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1 rounded-xl bg-gray-200/70 p-1 dark:bg-[#181A20]">
            {(
              [
                { id: 'courses', label: 'Courses & PDFs' },
                { id: 'tabs', label: 'Home Tabs' },
                { id: 'coupons', label: 'Coupons' },
                { id: 'reviews', label: 'Reviews' },
                { id: 'settings', label: 'Site Settings' },
              ] as Array<{ id: AdminTab; label: string }>
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`cursor-pointer rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  tab === t.id
                    ? 'bg-gradient-to-r from-amber-400 to-yellow-500 text-[#111827] shadow-sm'
                    : 'text-gray-600 hover:text-gray-900 dark:text-gray-300 dark:hover:text-amber-300'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {tab === 'courses' && (
            <button
              type="button"
              onClick={openNewCourseModal}
              className="btn-yellow flex cursor-pointer items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold"
            >
              <Plus className="h-4 w-4" />
              Add Course / PDF
            </button>
          )}

          {tab === 'tabs' && (
            <div className="flex flex-wrap items-center gap-2">
              {homeTabs.length === 0 && (
                <button
                  type="button"
                  disabled={seeding}
                  onClick={handleSeedDefaultTabs}
                  className="cursor-pointer rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs font-bold text-amber-900 hover:bg-amber-100 disabled:opacity-60 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200"
                >
                  {seeding ? 'Importing…' : 'Import Default 9 Tabs'}
                </button>
              )}
              <button
                type="button"
                onClick={openNewTabModal}
                className="btn-yellow flex cursor-pointer items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold"
              >
                <Plus className="h-4 w-4" />
                Add Home Tab
              </button>
            </div>
          )}
        </div>

        {/* COURSES TAB */}
        {tab === 'courses' && (
          <div className="overflow-hidden rounded-2xl border border-gray-200/80 bg-white dark:border-[#272A33] dark:bg-[#181A20]">
            {loading ? (
              <p className="p-8 text-center text-sm text-gray-500">Loading courses…</p>
            ) : courses.length === 0 ? (
              <p className="p-8 text-center text-sm text-gray-500">
                No courses saved in Firestore yet. Click &ldquo;Import Starter Catalog&rdquo; above or &ldquo;Add Course / PDF&rdquo;.
              </p>
            ) : (
              <div className="divide-y divide-gray-100 dark:divide-[#272A33]">
                {courses.map((course) => {
                  const thumb =
                    course.thumbnailUrl && course.thumbnailUrl.startsWith('/src/assets/')
                      ? `${import.meta.env.BASE_URL}${course.thumbnailUrl.slice(1)}`
                      : course.thumbnailUrl;
                  return (
                    <div
                      key={course.id}
                      className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center"
                    >
                      <div className="flex min-w-0 flex-1 items-center gap-3">
                        {thumb ? (
                          <img
                            src={thumb}
                            alt={course.title}
                            referrerPolicy="no-referrer"
                            className="h-12 w-20 shrink-0 rounded-lg border border-amber-200/60 object-cover dark:border-[#2C2A22]"
                          />
                        ) : (
                          <div className="flex h-12 w-20 shrink-0 items-center justify-center rounded-lg bg-amber-100/70 text-[10px] font-bold text-amber-800 dark:bg-amber-500/15 dark:text-amber-300">
                            NO IMG
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-x-2 text-xs text-gray-500 dark:text-gray-400">
                            <span className="font-bold text-amber-600 dark:text-amber-400">
                              {course.categoryLabel}
                            </span>
                            {course.featured && <span>· Featured</span>}
                            {course.isNew && <span>· New</span>}
                          </div>
                          <p className="mt-0.5 truncate text-sm font-bold text-[#111827] dark:text-white">
                            {course.title}
                          </p>
                          <p className="truncate text-xs text-gray-500 dark:text-gray-400">
                            {course.teacher ? `${course.teacher} · ` : ''}
                            {formatPrice(course.priceINR)}
                          </p>
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEditCourseModal(course)}
                          className="flex h-9 cursor-pointer items-center gap-1 rounded-lg border border-gray-200 px-3 text-xs font-semibold text-gray-700 hover:bg-gray-50 dark:border-[#343846] dark:text-gray-200 dark:hover:bg-[#22252E]"
                        >
                          <Edit3 className="h-3.5 w-3.5" /> Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteCourse(course.id, course.title)}
                          aria-label={`Delete ${course.title}`}
                          className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-red-200 text-red-600 hover:bg-red-50 dark:border-red-500/30 dark:text-red-400 dark:hover:bg-red-500/10"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* HOME TABS TAB */}
        {tab === 'tabs' && (
          <div className="overflow-hidden rounded-2xl border border-gray-200/80 bg-white dark:border-[#272A33] dark:bg-[#181A20]">
            {loading ? (
              <p className="p-8 text-center text-sm text-gray-500">Loading homepage tabs…</p>
            ) : homeTabs.length === 0 ? (
              <p className="p-8 text-center text-sm text-gray-500">
                Using default 9 built-in tabs right now. Click &ldquo;Import Default 9 Tabs&rdquo; to edit/reorder/delete them, or &ldquo;Add Home Tab&rdquo; to create a new section!
              </p>
            ) : (
              <div className="divide-y divide-gray-100 dark:divide-[#272A33]">
                {homeTabs.map((item, idx) => {
                  const iconMeta = ICON_OPTIONS.find((i) => i.value === item.icon) || ICON_OPTIONS[0];
                  const IconComp = iconMeta.Icon;
                  return (
                    <div
                      key={item.id}
                      className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center"
                    >
                      <div className="flex min-w-0 flex-1 items-center gap-3">
                        {item.imageUrl ? (
                          <img
                            src={item.imageUrl}
                            alt={item.label}
                            referrerPolicy="no-referrer"
                            className="h-11 w-11 shrink-0 rounded-xl border border-amber-200/70 object-cover dark:border-[#2C2A22]"
                          />
                        ) : (
                          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300">
                            <IconComp className="h-5 w-5" />
                          </span>
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-bold text-[#111827] dark:text-white">
                            {item.label}
                          </p>
                          <p className="truncate text-xs text-gray-500 dark:text-gray-400">
                            {item.description || `ID: ${item.id}`}
                          </p>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => handleMoveTab(idx, -1)}
                          aria-label="Move up"
                          className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50 disabled:opacity-35 dark:border-[#343846] dark:text-gray-300"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === homeTabs.length - 1}
                          onClick={() => handleMoveTab(idx, 1)}
                          aria-label="Move down"
                          className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50 disabled:opacity-35 dark:border-[#343846] dark:text-gray-300"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditTabModal(item)}
                          className="flex h-9 cursor-pointer items-center gap-1 rounded-lg border border-gray-200 px-3 text-xs font-semibold text-gray-700 hover:bg-gray-50 dark:border-[#343846] dark:text-gray-200 dark:hover:bg-[#22252E]"
                        >
                          <Edit3 className="h-3.5 w-3.5" /> Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteTab(item.id, item.label)}
                          aria-label={`Delete ${item.label}`}
                          className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-red-200 text-red-600 hover:bg-red-50 dark:border-red-500/30 dark:text-red-400 dark:hover:bg-red-500/10"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* COUPONS TAB */}
        {tab === 'coupons' && (
          <div className="space-y-5">
            <form
              onSubmit={handleAddCoupon}
              className="grid grid-cols-1 gap-3 rounded-2xl border border-gray-200/80 bg-white p-5 dark:border-[#272A33] dark:bg-[#181A20] sm:grid-cols-12"
            >
              <input
                type="text"
                required
                value={newCouponCode}
                onChange={(e) => setNewCouponCode(e.target.value.toUpperCase())}
                placeholder="CODE (e.g. SAVE25)"
                className="rounded-xl border border-gray-300 bg-white px-3 py-2.5 text-sm uppercase text-[#111827] dark:border-[#343846] dark:bg-[#12141A] dark:text-white sm:col-span-3"
              />
              <select
                value={newCouponType}
                onChange={(e) => setNewCouponType(e.target.value as 'percent' | 'flat')}
                className="rounded-xl border border-gray-300 bg-white px-3 py-2.5 text-sm text-[#111827] dark:border-[#343846] dark:bg-[#12141A] dark:text-white sm:col-span-2"
              >
                <option value="percent">% Off</option>
                <option value="flat">Flat ₹ Off</option>
              </select>
              <input
                type="number"
                required
                min="1"
                value={newCouponValue}
                onChange={(e) => setNewCouponValue(e.target.value)}
                placeholder="Value"
                className="rounded-xl border border-gray-300 bg-white px-3 py-2.5 text-sm text-[#111827] dark:border-[#343846] dark:bg-[#12141A] dark:text-white sm:col-span-2"
              />
              <input
                type="text"
                required
                value={newCouponLabel}
                onChange={(e) => setNewCouponLabel(e.target.value)}
                placeholder="Short label (e.g. 25% festival discount)"
                className="rounded-xl border border-gray-300 bg-white px-3 py-2.5 text-sm text-[#111827] dark:border-[#343846] dark:bg-[#12141A] dark:text-white sm:col-span-3"
              />
              <button
                type="submit"
                className="btn-yellow cursor-pointer rounded-xl px-4 py-2.5 text-xs font-bold sm:col-span-2"
              >
                Add Coupon
              </button>
            </form>

            <div className="divide-y divide-gray-100 rounded-2xl border border-amber-200/70 bg-white dark:divide-[#2C2A22] dark:border-[#2C2A22] dark:bg-[#17181D]">
              {coupons.length === 0 ? (
                <p className="p-8 text-center text-sm text-gray-500">No coupons yet.</p>
              ) : (
                coupons.map((c) => (
                  <div
                    key={c.code}
                    className="flex flex-wrap items-center justify-between gap-3 p-4"
                  >
                    <div>
                      <p className="text-sm font-extrabold tracking-wide text-[#111827] dark:text-white">
                        {c.code}{' '}
                        <span className="ml-1 text-xs font-bold text-amber-600 dark:text-amber-400">
                          {c.type === 'percent' ? `${c.value}% off` : `₹${c.value} off`}
                        </span>
                      </p>
                      <p className="text-xs text-gray-500 dark:text-gray-400">{c.label}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleToggleCoupon(c)}
                        className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold ${
                          c.active
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                            : 'bg-gray-100 text-gray-600 dark:bg-[#242731] dark:text-gray-400'
                        }`}
                      >
                        {c.active ? 'Active' : 'Paused'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteCoupon(c.code)}
                        aria-label={`Delete ${c.code}`}
                        className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-red-200 text-red-600 hover:bg-red-50 dark:border-red-500/30 dark:text-red-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* REVIEWS TAB */}
        {tab === 'reviews' && (
          <div className="divide-y divide-gray-100 rounded-2xl border border-gray-200/80 bg-white dark:divide-[#272A33] dark:border-[#272A33] dark:bg-[#181A20]">
            {reviews.length === 0 ? (
              <p className="p-8 text-center text-sm text-gray-500">No reviews in database yet.</p>
            ) : (
              reviews.map((rev) => (
                <div
                  key={rev.id}
                  className="flex items-start justify-between gap-4 p-4"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-bold text-[#111827] dark:text-white">{rev.name}</p>
                      <span className="inline-flex items-center gap-0.5 text-xs font-semibold text-amber-500">
                        <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                        {rev.rating}
                      </span>
                      <span className="text-xs text-gray-500">{rev.role}</span>
                    </div>
                    <p className="mt-1 text-sm text-gray-600 dark:text-gray-300">{rev.comment}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteReview(rev.id)}
                    aria-label="Delete review"
                    className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-red-200 text-red-600 hover:bg-red-50 dark:border-red-500/30 dark:text-red-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        )}

        {/* SETTINGS TAB */}
        {tab === 'settings' && (
          <form
            onSubmit={handleSaveSettings}
            className="space-y-5 rounded-2xl border border-amber-200/70 bg-white p-6 dark:border-[#2C2A22] dark:bg-[#17181D]"
          >
            <div className="rounded-2xl border border-amber-200/60 bg-amber-50/40 p-4 dark:border-[#2C2A22] dark:bg-[#141518]">
              <p className="mb-2 text-xs font-semibold text-gray-600 dark:text-gray-400">
                Live Brand Preview
              </p>
              <BrandLogo
                siteName={settings.siteName || 'Friendly Learning'}
                logoUrl={settings.logoUrl || ''}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-gray-600 dark:text-gray-300">
                Website Name
              </label>
              <input
                type="text"
                required
                maxLength={60}
                value={settings.siteName}
                onChange={(e) => setSettings({ ...settings, siteName: e.target.value })}
                placeholder="e.g. Ganit Bhaban"
                className="w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-[#111827] dark:border-[#343846] dark:bg-[#12141A] dark:text-white"
              />
            </div>

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <ImageUploadField
                label="Website Logo Image"
                value={settings.logoUrl || ''}
                onChange={(logoUrl) => setSettings({ ...settings, logoUrl })}
                aspect="square"
                maxWidth={280}
                maxHeight={280}
                maxBytes={85_000}
                helperText="Square logo looks best · auto-compressed"
              />
              <ImageUploadField
                label="About Us Cover Photo (optional)"
                value={settings.aboutImageUrl || ''}
                onChange={(aboutImageUrl) => setSettings({ ...settings, aboutImageUrl })}
                aspect="video"
                maxWidth={760}
                maxHeight={460}
                maxBytes={115_000}
                helperText="Shown beside About Us text on homepage"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-gray-600 dark:text-gray-300">
                About Us Description
              </label>
              <textarea
                rows={4}
                required
                maxLength={600}
                value={settings.aboutText}
                onChange={(e) => setSettings({ ...settings, aboutText: e.target.value })}
                className="w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-[#111827] dark:border-[#343846] dark:bg-[#12141A] dark:text-white"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-gray-600 dark:text-gray-300">
                Official WhatsApp Group URL
              </label>
              <input
                type="url"
                value={settings.whatsappGroupUrl}
                onChange={(e) => setSettings({ ...settings, whatsappGroupUrl: e.target.value })}
                className="w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-[#111827] dark:border-[#343846] dark:bg-[#12141A] dark:text-white"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-gray-600 dark:text-gray-300">
                  Helpline 1 (WhatsApp/Call)
                </label>
                <input
                  type="text"
                  required
                  minLength={6}
                  maxLength={20}
                  value={settings.helplinePrimary}
                  onChange={(e) => setSettings({ ...settings, helplinePrimary: e.target.value })}
                  className="w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-[#111827] dark:border-[#343846] dark:bg-[#12141A] dark:text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-gray-600 dark:text-gray-300">
                  Helpline 2 (WhatsApp/Call)
                </label>
                <input
                  type="text"
                  maxLength={20}
                  value={settings.helplineSecondary}
                  onChange={(e) => setSettings({ ...settings, helplineSecondary: e.target.value })}
                  className="w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-[#111827] dark:border-[#343846] dark:bg-[#12141A] dark:text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-gray-600 dark:text-gray-300">
                  Helpline 3 (Call Support)
                </label>
                <input
                  type="text"
                  maxLength={20}
                  value={settings.helplineTertiary}
                  onChange={(e) => setSettings({ ...settings, helplineTertiary: e.target.value })}
                  className="w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-[#111827] dark:border-[#343846] dark:bg-[#12141A] dark:text-white"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={savingSettings}
              className="btn-yellow flex h-11 cursor-pointer items-center gap-2 rounded-xl px-6 text-sm font-bold disabled:opacity-60"
            >
              <Check className="h-4 w-4" />
              {savingSettings ? 'Saving…' : 'Save Site Settings'}
            </button>
          </form>
        )}
      </main>

      {/* Course / PDF Editor Modal */}
      {editingCourse && (
        <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="dialog" aria-modal="true">
          <button
            type="button"
            onClick={() => setEditingCourse(null)}
            className="fixed inset-0 bg-black/55 backdrop-blur-[2px]"
            aria-label="Close"
          />
          <form
            onSubmit={handleSaveCourse}
            className="animate-sheet-up relative z-10 max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-t-3xl bg-white p-6 shadow-2xl dark:bg-[#181A20] sm:rounded-3xl"
          >
            <div className="flex items-center justify-between border-b border-gray-100 pb-3 dark:border-[#272A33]">
              <h2 className="text-lg font-extrabold text-[#111827] dark:text-white">
                {isNewCourse ? 'Add New Course / PDF' : 'Edit Course / PDF'}
              </h2>
              <button
                type="button"
                onClick={() => setEditingCourse(null)}
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-gray-100 text-gray-600 dark:bg-[#242731] dark:text-gray-300"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-4">
              <ImageUploadField
                label="Cover Page / Thumbnail Image"
                value={editingCourse.thumbnailUrl || ''}
                onChange={(thumbnailUrl) =>
                  setEditingCourse({
                    ...editingCourse,
                    thumbnailUrl,
                    thumbnailType: thumbnailUrl ? 'photo' : 'class10-full',
                  })
                }
                aspect="video"
                maxWidth={760}
                maxHeight={460}
                maxBytes={115_000}
                helperText="Upload course or PDF cover photo directly from gallery"
              />

              <div>
                <label className="mb-1 block text-xs font-semibold text-gray-600 dark:text-gray-300">
                  Title
                </label>
                <input
                  type="text"
                  required
                  value={editingCourse.title}
                  onChange={(e) =>
                    setEditingCourse({ ...editingCourse, title: e.target.value })
                  }
                  placeholder="e.g. Class 12 Final English Batch"
                  className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2.5 text-sm text-[#111827] dark:border-[#343846] dark:bg-[#12141A] dark:text-white"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-gray-600 dark:text-gray-300">
                    Section / Category
                  </label>
                  <select
                    value={editingCourse.category}
                    onChange={(e) =>
                      setEditingCourse({
                        ...editingCourse,
                        category: e.target.value,
                      })
                    }
                    className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2.5 text-sm text-[#111827] dark:border-[#343846] dark:bg-[#12141A] dark:text-white"
                  >
                    {categoryChoices.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-gray-600 dark:text-gray-300">
                    Price (INR, 0 = Free)
                  </label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={editingCourse.priceINR}
                    onChange={(e) =>
                      setEditingCourse({
                        ...editingCourse,
                        priceINR: Number(e.target.value),
                      })
                    }
                    className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2.5 text-sm text-[#111827] dark:border-[#343846] dark:bg-[#12141A] dark:text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-gray-600 dark:text-gray-300">
                    Teacher
                  </label>
                  <input
                    type="text"
                    value={editingCourse.teacher || ''}
                    onChange={(e) =>
                      setEditingCourse({ ...editingCourse, teacher: e.target.value })
                    }
                    className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2.5 text-sm text-[#111827] dark:border-[#343846] dark:bg-[#12141A] dark:text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-gray-600 dark:text-gray-300">
                    Validity
                  </label>
                  <input
                    type="text"
                    value={editingCourse.validity || ''}
                    onChange={(e) =>
                      setEditingCourse({ ...editingCourse, validity: e.target.value })
                    }
                    placeholder="e.g. 6 Months"
                    className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2.5 text-sm text-[#111827] dark:border-[#343846] dark:bg-[#12141A] dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-gray-600 dark:text-gray-300">
                  Short Summary
                </label>
                <input
                  type="text"
                  required
                  value={editingCourse.shortDesc}
                  onChange={(e) =>
                    setEditingCourse({ ...editingCourse, shortDesc: e.target.value })
                  }
                  className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2.5 text-sm text-[#111827] dark:border-[#343846] dark:bg-[#12141A] dark:text-white"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-gray-600 dark:text-gray-300">
                  Full Description (one line per paragraph)
                </label>
                <textarea
                  rows={3}
                  value={descText}
                  onChange={(e) => setDescText(e.target.value)}
                  className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2.5 text-sm text-[#111827] dark:border-[#343846] dark:bg-[#12141A] dark:text-white"
                />
              </div>

              {!editingCourse.thumbnailUrl && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-gray-600 dark:text-gray-300">
                      Fallback Card Style (if no photo)
                    </label>
                    <select
                      value={editingCourse.thumbnailType === 'photo' ? 'class10-full' : editingCourse.thumbnailType}
                      onChange={(e) =>
                        setEditingCourse({
                          ...editingCourse,
                          thumbnailType: e.target.value as ThumbnailVariant,
                        })
                      }
                      className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2.5 text-sm text-[#111827] dark:border-[#343846] dark:bg-[#12141A] dark:text-white"
                    >
                      {THUMBNAIL_VARIANTS.filter((v) => v.value !== 'photo').map((v) => (
                        <option key={v.value} value={v.value}>
                          {v.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-gray-600 dark:text-gray-300">
                      Card Badge Text
                    </label>
                    <input
                      type="text"
                      value={editingCourse.thumbnailBadge || ''}
                      onChange={(e) =>
                        setEditingCourse({
                          ...editingCourse,
                          thumbnailBadge: e.target.value,
                        })
                      }
                      placeholder="e.g. Class 12"
                      className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2.5 text-sm text-[#111827] dark:border-[#343846] dark:bg-[#12141A] dark:text-white"
                    />
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-6 pt-1">
                <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-gray-700 dark:text-gray-200">
                  <input
                    type="checkbox"
                    checked={Boolean(editingCourse.featured)}
                    onChange={(e) =>
                      setEditingCourse({ ...editingCourse, featured: e.target.checked })
                    }
                    className="h-4 w-4 rounded border-gray-300 text-amber-500 accent-amber-500"
                  />
                  Show in Featured carousel
                </label>
                <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-gray-700 dark:text-gray-200">
                  <input
                    type="checkbox"
                    checked={Boolean(editingCourse.isNew)}
                    onChange={(e) =>
                      setEditingCourse({ ...editingCourse, isNew: e.target.checked })
                    }
                    className="h-4 w-4 rounded border-gray-300 text-amber-500 accent-amber-500"
                  />
                  Mark as New
                </label>
              </div>
            </div>

            <div className="mt-6 flex gap-2.5">
              <button
                type="button"
                onClick={() => setEditingCourse(null)}
                className="h-11 flex-1 cursor-pointer rounded-xl border border-gray-200 text-sm font-semibold text-gray-700 hover:bg-gray-50 dark:border-[#343846] dark:text-gray-200"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingCourse}
                className="btn-yellow h-11 flex-[2] cursor-pointer rounded-xl text-sm font-bold disabled:opacity-60"
              >
                {savingCourse ? 'Saving…' : 'Save Course / PDF'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Home Tab Editor Modal */}
      {editingTab && (
        <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="dialog" aria-modal="true">
          <button
            type="button"
            onClick={() => setEditingTab(null)}
            className="fixed inset-0 bg-black/55 backdrop-blur-[2px]"
            aria-label="Close"
          />
          <form
            onSubmit={handleSaveTab}
            className="animate-sheet-up relative z-10 max-h-[90vh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-white p-6 shadow-2xl dark:bg-[#181A20] sm:rounded-3xl"
          >
            <div className="flex items-center justify-between border-b border-gray-100 pb-3 dark:border-[#272A33]">
              <h2 className="text-lg font-extrabold text-[#111827] dark:text-white">
                {isNewTab ? 'Add Homepage Tab' : 'Edit Homepage Tab'}
              </h2>
              <button
                type="button"
                onClick={() => setEditingTab(null)}
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-gray-100 text-gray-600 dark:bg-[#242731] dark:text-gray-300"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-4">
              <ImageUploadField
                label="Tab Icon / Cover Photo (optional)"
                value={editingTab.imageUrl || ''}
                onChange={(imageUrl) => setEditingTab({ ...editingTab, imageUrl })}
                aspect="square"
                maxWidth={280}
                maxHeight={280}
                maxBytes={85_000}
                helperText="Upload photo instead of default icon"
              />

              <div>
                <label className="mb-1 block text-xs font-semibold text-gray-600 dark:text-gray-300">
                  Tab Title (shown on Homepage)
                </label>
                <input
                  type="text"
                  required
                  maxLength={60}
                  value={editingTab.label}
                  onChange={(e) =>
                    setEditingTab({ ...editingTab, label: e.target.value })
                  }
                  placeholder="e.g. Physics Notes"
                  className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2.5 text-sm text-[#111827] dark:border-[#343846] dark:bg-[#12141A] dark:text-white"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-gray-600 dark:text-gray-300">
                  Menu Label (optional)
                </label>
                <input
                  type="text"
                  maxLength={60}
                  value={editingTab.drawerLabel}
                  onChange={(e) =>
                    setEditingTab({ ...editingTab, drawerLabel: e.target.value })
                  }
                  placeholder="Same as tab title if left blank"
                  className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2.5 text-sm text-[#111827] dark:border-[#343846] dark:bg-[#12141A] dark:text-white"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-gray-600 dark:text-gray-300">
                  Default Icon (if no photo uploaded)
                </label>
                <select
                  value={editingTab.icon}
                  onChange={(e) =>
                    setEditingTab({
                      ...editingTab,
                      icon: e.target.value as CategoryIconName,
                    })
                  }
                  className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2.5 text-sm text-[#111827] dark:border-[#343846] dark:bg-[#12141A] dark:text-white"
                >
                  {ICON_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-gray-600 dark:text-gray-300">
                  Short Description
                </label>
                <textarea
                  rows={2}
                  maxLength={240}
                  value={editingTab.description}
                  onChange={(e) =>
                    setEditingTab({ ...editingTab, description: e.target.value })
                  }
                  placeholder="Shown inside this section"
                  className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2.5 text-sm text-[#111827] dark:border-[#343846] dark:bg-[#12141A] dark:text-white"
                />
              </div>
            </div>

            <div className="mt-6 flex gap-2.5">
              <button
                type="button"
                onClick={() => setEditingTab(null)}
                className="h-11 flex-1 cursor-pointer rounded-xl border border-gray-200 text-sm font-semibold text-gray-700 hover:bg-gray-50 dark:border-[#343846] dark:text-gray-200"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingTab}
                className="btn-yellow h-11 flex-[2] cursor-pointer rounded-xl text-sm font-bold disabled:opacity-60"
              >
                {savingTab ? 'Saving…' : 'Save Tab'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
