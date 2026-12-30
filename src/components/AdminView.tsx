import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  BookOpen,
  Brain,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Database,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  Flame,
  Globe,
  GraduationCap,
  Headphones,
  Layers,
  Link2,
  LogOut,
  Mail,
  MessageCircle,
  Mic,
  Phone,
  Play,
  Plus,
  QrCode,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Star,
  Timer,
  Trash2,
  Users,
  Video,
  X,
  XCircle,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { BROWSE_CATEGORIES } from '../data/catalog';
import {
  ADMIN_EMAIL,
  approveOrderAdmin,
  DEFAULT_PAYMENT_SETTINGS,
  deleteCouponAdmin,
  deleteCourseAdmin,
  deleteOrderAdmin,
  deleteTabAdmin,
  deleteTestimonialAdmin,
  deleteUserProfileAdmin,
  fetchAdminPaymentSecrets,
  fetchAllCouponsAdmin,
  fetchAllOrdersAdmin,
  fetchAllUsersAdmin,
  fetchCourses,
  fetchPaymentSettings,
  fetchSiteSettings,
  fetchTabs,
  fetchTestimonials,
  fetchUserEnrollmentsAdmin,
  formatReadableError,
  isAdminEmailMatch,
  isAdminUser,
  rejectOrderAdmin,
  removeUserEnrollmentAdmin,
  saveAdminPaymentSecrets,
  saveCouponAdmin,
  saveCourseAdmin,
  savePaymentSettingsAdmin,
  saveSiteSettingsAdmin,
  saveTabAdmin,
  saveUserEnrollment,
  seedDefaultTabsAdmin,
  seedStarterCatalogAdmin,
  sendAdminVerificationEmail,
  signInWithGoogle,
  signOutFirebase,
  updateUserAdmin,
} from '../lib/firebase';
import type {
  AdminPaymentSecrets,
  BrowseCategory,
  CategoryIconName,
  CouponRule,
  CourseItem,
  HelplineCard,
  HelplineCardIcon,
  OrderStatus,
  PaymentOrder,
  PaymentSettings,
  QrStyle,
  QrTheme,
  SiteSettings,
  TabSubSection,
  Testimonial,
  ThumbnailVariant,
  UserProfile,
} from '../types';
import { AdminReportsTab } from './AdminReportsTab';
import { BrandLogo } from './BrandLogo';
import { ImageUploadField } from './ImageUploadField';
import { PaymentDemoModal } from './PaymentDemoModal';
import {
  buildUpiPaymentUri,
  QR_STYLE_OPTIONS,
  QR_THEMES,
  StyledQrCode,
} from './StyledQrCode';
import { isPdfProduct } from '../utils/courseType';
import { formatPrice } from '../utils/format';
import { parseGoogleDriveLinks } from '../utils/googleDrive';

interface AdminViewProps {
  firebaseUser: User | null;
  authReady: boolean;
  defaultSettings: SiteSettings;
  onExitAdmin: () => void;
  onDataUpdated: () => Promise<void>;
  onNotify: (message: string) => void;
}

function isoToDatetimeLocal(iso?: string): string {
  if (!iso || !iso.trim()) return '';
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return '';
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function datetimeLocalToIso(localVal: string): string {
  const trimmed = localVal.trim();
  if (!trimmed) return '';
  const ms = Date.parse(trimmed);
  if (Number.isNaN(ms)) return '';
  return new Date(ms).toISOString();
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

type AdminTab =
  | 'courses'
  | 'tabs'
  | 'payments'
  | 'orders'
  | 'reports'
  | 'users'
  | 'coupons'
  | 'reviews'
  | 'demo'
  | 'settings';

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
  const [orders, setOrders] = useState<PaymentOrder[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [settings, setSettings] = useState<SiteSettings>(defaultSettings);
  const [paymentSettings, setPaymentSettings] =
    useState<PaymentSettings>(DEFAULT_PAYMENT_SETTINGS);
  const [paymentSecrets, setPaymentSecrets] = useState<AdminPaymentSecrets>({
    gmailUser: '',
    gmailAppPassword: '',
  });
  const [showAppPassword, setShowAppPassword] = useState(false);
  const [savingPayment, setSavingPayment] = useState(false);

  // Orders & Users filter state
  const [orderFilter, setOrderFilter] = useState<'all' | OrderStatus>('all');
  const [orderBusyId, setOrderBusyId] = useState<string | null>(null);
  const [previewScreenshot, setPreviewScreenshot] = useState<string | null>(null);
  const [userSearch, setUserSearch] = useState('');
  const [editingUser, setEditingUser] = useState<UserProfile | null>(null);
  const [userNameDraft, setUserNameDraft] = useState('');
  const [userRoleDraft, setUserRoleDraft] = useState<'student' | 'admin'>('student');
  const [userEnrolledIds, setUserEnrolledIds] = useState<string[]>([]);
  const [loadingUserEnrollments, setLoadingUserEnrollments] = useState(false);
  const [grantCourseId, setGrantCourseId] = useState('');
  const [userActionMsg, setUserActionMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [savingUser, setSavingUser] = useState(false);
  const [userBusy, setUserBusy] = useState(false);
  const [confirmDeleteUser, setConfirmDeleteUser] = useState(false);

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
  const [editingCouponCode, setEditingCouponCode] = useState<string | null>(null);
  const [newCouponCode, setNewCouponCode] = useState('');
  const [newCouponType, setNewCouponType] = useState<'percent' | 'flat'>('percent');
  const [newCouponValue, setNewCouponValue] = useState('10');
  const [newCouponLabel, setNewCouponLabel] = useState('');
  const [newCouponTarget, setNewCouponTarget] = useState('all');
  const [newCouponMinItems, setNewCouponMinItems] = useState('1');
  const [newCouponMaxPerUser, setNewCouponMaxPerUser] = useState('0');
  const [newCouponMaxTotal, setNewCouponMaxTotal] = useState('0');

  // Settings saving
  const [savingSettings, setSavingSettings] = useState(false);

  // Compact Helpline Box modal editor index
  const [editingHelplineIdx, setEditingHelplineIdx] = useState<number | null>(null);

  // Payment Demo Studio state (for YouTube screen recording — zero real payments)
  const [demoCourseId, setDemoCourseId] = useState('');
  const [demoVerifyDelaySec, setDemoVerifyDelaySec] = useState<number>(5);
  const [demoOverrideAmount, setDemoOverrideAmount] = useState('');
  const [demoCouponCode, setDemoCouponCode] = useState('');
  const [demoDiscountINR, setDemoDiscountINR] = useState('');
  const [demoShowEmailLine, setDemoShowEmailLine] = useState(true);
  const [demoEmail, setDemoEmail] = useState('student@gmail.com');
  const [demoActiveCourse, setDemoActiveCourse] = useState<CourseItem | null>(null);
  const [togglingAdminDemo, setTogglingAdminDemo] = useState(false);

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

  const pendingOrdersCount = useMemo(
    () => orders.filter((o) => o.status === 'pending').length,
    [orders]
  );

  const filteredOrders = useMemo(
    () => (orderFilter === 'all' ? orders : orders.filter((o) => o.status === orderFilter)),
    [orders, orderFilter]
  );

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.uid.toLowerCase().includes(q)
    );
  }, [users, userSearch]);

  const previewUpiUri = useMemo(() => {
    const id = paymentSettings.upiId.trim() || 'yourname@fam';
    const pn = paymentSettings.payeeName.trim() || settings.siteName || 'Friendly Learning';
    return buildUpiPaymentUri({
      upiId: id,
      payeeName: pn,
      amountINR: 99,
      note: 'Sample Preview',
    });
  }, [paymentSettings.upiId, paymentSettings.payeeName, settings.siteName]);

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
      fetchPaymentSettings(),
      fetchAdminPaymentSecrets(),
      fetchAllOrdersAdmin(),
      fetchAllUsersAdmin(),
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

    if (results[5].status === 'fulfilled' && results[5].value) {
      setPaymentSettings(results[5].value);
    }

    if (results[6].status === 'fulfilled' && results[6].value) {
      setPaymentSecrets(results[6].value);
    }

    if (results[7].status === 'fulfilled') {
      setOrders(results[7].value || []);
    } else if (results[7].status === 'rejected') {
      errors.push(formatReadableError(results[7].reason));
    }

    if (results[8].status === 'fulfilled') {
      setUsers(results[8].value || []);
    } else if (results[8].status === 'rejected') {
      errors.push(formatReadableError(results[8].reason));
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
      pdfUrl: '',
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

  const resetCouponForm = () => {
    setEditingCouponCode(null);
    setNewCouponCode('');
    setNewCouponType('percent');
    setNewCouponValue('10');
    setNewCouponLabel('');
    setNewCouponTarget('all');
    setNewCouponMinItems('1');
    setNewCouponMaxPerUser('0');
    setNewCouponMaxTotal('0');
  };

  const handleEditCoupon = (coupon: CouponRule) => {
    setEditingCouponCode(coupon.code);
    setNewCouponCode(coupon.code);
    setNewCouponType(coupon.type);
    setNewCouponValue(String(coupon.value));
    setNewCouponLabel(coupon.label);
    setNewCouponTarget(coupon.targetCategory || 'all');
    setNewCouponMinItems(String(coupon.minItems ?? 1));
    setNewCouponMaxPerUser(String(coupon.maxUsesPerUser ?? 0));
    setNewCouponMaxTotal(String(coupon.maxTotalUses ?? 0));
  };

  const handleSaveCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = (editingCouponCode || newCouponCode)
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9_-]/g, '');
    if (code.length < 2 || !newCouponLabel.trim()) return;
    setErrorMsg(null);
    try {
      const existingCoupon = coupons.find((c) => c.code === code);
      await saveCouponAdmin(
        {
          code,
          type: newCouponType,
          value: Number(newCouponValue) || 10,
          label: newCouponLabel.trim(),
          active: editingCouponCode ? existingCoupon?.active !== false : true,
          targetCategory: newCouponTarget || 'all',
          minItems: Math.max(1, Math.min(100, Math.floor(Number(newCouponMinItems) || 1))),
          maxUsesPerUser: Math.max(0, Math.min(1000, Math.floor(Number(newCouponMaxPerUser) || 0))),
          maxTotalUses: Math.max(0, Math.min(100000, Math.floor(Number(newCouponMaxTotal) || 0))),
        },
        !editingCouponCode
      );
      resetCouponForm();
      await loadAdminData();
      onNotify(editingCouponCode ? `Coupon ${code} updated!` : `Coupon ${code} created!`);
    } catch (err) {
      setErrorMsg(
        formatReadableError(err, editingCouponCode ? 'Failed to update coupon.' : 'Failed to create coupon.')
      );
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
      if (editingCouponCode === code) resetCouponForm();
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

  /* ---------- PAYMENTS, QR & ORDERS ---------- */

  const handleSavePaymentSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPayment(true);
    setErrorMsg(null);
    try {
      await Promise.all([
        savePaymentSettingsAdmin(paymentSettings),
        saveAdminPaymentSecrets(paymentSecrets),
      ]);
      await onDataUpdated();
      onNotify('Payment & QR settings saved live!');
    } catch (err) {
      setErrorMsg(formatReadableError(err, 'Failed to save payment settings.'));
    } finally {
      setSavingPayment(false);
    }
  };

  const handleApproveOrder = async (order: PaymentOrder) => {
    setOrderBusyId(order.id);
    setErrorMsg(null);
    try {
      await approveOrderAdmin(order);
      await loadAdminData();
      onNotify(`Approved order for ${order.userName} & unlocked!`);
    } catch (err) {
      setErrorMsg(formatReadableError(err, 'Failed to approve order.'));
    } finally {
      setOrderBusyId(null);
    }
  };

  const handleRejectOrder = async (order: PaymentOrder) => {
    if (!confirm(`Reject payment order from ${order.userName} (UTR: ${order.utr})?`)) return;
    setOrderBusyId(order.id);
    setErrorMsg(null);
    try {
      await rejectOrderAdmin(order.id);
      await loadAdminData();
      onNotify('Order marked rejected');
    } catch (err) {
      setErrorMsg(formatReadableError(err, 'Failed to reject order.'));
    } finally {
      setOrderBusyId(null);
    }
  };

  const handleDeleteOrder = async (orderId: string) => {
    if (!confirm('Delete this order record permanently?')) return;
    setOrderBusyId(orderId);
    setErrorMsg(null);
    try {
      await deleteOrderAdmin(orderId);
      await loadAdminData();
      onNotify('Order deleted');
    } catch (err) {
      setErrorMsg(formatReadableError(err, 'Failed to delete order.'));
    } finally {
      setOrderBusyId(null);
    }
  };

  /* ---------- USER MANAGEMENT ---------- */

  const openEditUserModal = async (u: UserProfile) => {
    setEditingUser(u);
    setUserNameDraft(u.name);
    setUserRoleDraft(u.role);
    setGrantCourseId('');
    setUserActionMsg(null);
    setConfirmDeleteUser(false);
    setUserEnrolledIds([]);
    setLoadingUserEnrollments(true);
    try {
      const ids = await fetchUserEnrollmentsAdmin(u.uid);
      setUserEnrolledIds(ids);
    } catch (err) {
      setUserEnrolledIds([]);
      setUserActionMsg({
        type: 'err',
        text: formatReadableError(err, 'Could not load unlocked items.'),
      });
    } finally {
      setLoadingUserEnrollments(false);
    }
  };

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    setSavingUser(true);
    setErrorMsg(null);
    setUserActionMsg(null);
    try {
      await updateUserAdmin(editingUser.uid, {
        name: userNameDraft.trim() || editingUser.name,
        role: userRoleDraft,
        enrolledCount: userEnrolledIds.length,
      });
      await loadAdminData();
      const msg = `Updated user ${userNameDraft.trim() || editingUser.name}`;
      onNotify(msg);
      setUserActionMsg({ type: 'ok', text: msg });
      setEditingUser((prev) =>
        prev
          ? {
              ...prev,
              name: userNameDraft.trim() || prev.name,
              role: userRoleDraft,
              enrolledCount: userEnrolledIds.length,
            }
          : null
      );
    } catch (err) {
      const readable = formatReadableError(err, 'Failed to update user.');
      setErrorMsg(readable);
      setUserActionMsg({ type: 'err', text: readable });
    } finally {
      setSavingUser(false);
    }
  };

  const handleGrantCourse = async () => {
    if (!editingUser || !grantCourseId) return;
    setUserBusy(true);
    setErrorMsg(null);
    setUserActionMsg(null);
    try {
      await saveUserEnrollment(editingUser.uid, grantCourseId);
      const next = Array.from(new Set([...userEnrolledIds, grantCourseId]));
      setUserEnrolledIds(next);
      await updateUserAdmin(editingUser.uid, {
        name: userNameDraft.trim() || editingUser.name,
        role: userRoleDraft,
        enrolledCount: next.length,
      });
      const grantedTitle = courses.find((c) => c.id === grantCourseId)?.title || 'item';
      setGrantCourseId('');
      await loadAdminData();
      const msg = `Granted access to "${grantedTitle}"!`;
      onNotify(msg);
      setUserActionMsg({ type: 'ok', text: msg });
    } catch (err) {
      const readable = formatReadableError(err, 'Failed to grant access.');
      setErrorMsg(readable);
      setUserActionMsg({ type: 'err', text: readable });
    } finally {
      setUserBusy(false);
    }
  };

  const handleRevokeCourse = async (courseId: string) => {
    if (!editingUser) return;
    setUserBusy(true);
    setErrorMsg(null);
    setUserActionMsg(null);
    try {
      await removeUserEnrollmentAdmin(editingUser.uid, courseId);
      const next = userEnrolledIds.filter((id) => id !== courseId);
      setUserEnrolledIds(next);
      await updateUserAdmin(editingUser.uid, {
        name: userNameDraft.trim() || editingUser.name,
        role: userRoleDraft,
        enrolledCount: next.length,
      });
      const removedTitle = courses.find((c) => c.id === courseId)?.title || 'item';
      await loadAdminData();
      const msg = `Removed access to "${removedTitle}".`;
      onNotify(msg);
      setUserActionMsg({ type: 'ok', text: msg });
    } catch (err) {
      const readable = formatReadableError(err, 'Failed to remove access.');
      setErrorMsg(readable);
      setUserActionMsg({ type: 'err', text: readable });
    } finally {
      setUserBusy(false);
    }
  };

  const handleDeleteUserProfile = async () => {
    if (!editingUser) return;
    setUserBusy(true);
    setErrorMsg(null);
    try {
      await deleteUserProfileAdmin(editingUser.uid);
      setEditingUser(null);
      setConfirmDeleteUser(false);
      await loadAdminData();
      onNotify('User profile deleted');
    } catch (err) {
      setErrorMsg(formatReadableError(err, 'Failed to delete user profile.'));
    } finally {
      setUserBusy(false);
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
            { label: 'Orders', value: orders.length, badge: pendingOrdersCount > 0 ? `${pendingOrdersCount} pending` : undefined },
            { label: 'Users', value: users.length },
            { label: 'Home Tabs', value: homeTabs.length },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-2xl border border-gray-200/80 bg-white p-4 dark:border-[#272A33] dark:bg-[#181A20]"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-medium text-gray-500 dark:text-gray-400">{stat.label}</p>
                {stat.badge && (
                  <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800 dark:bg-amber-500/20 dark:text-amber-300">
                    {stat.badge}
                  </span>
                )}
              </div>
              <p className="mt-1 text-2xl font-extrabold tabular-nums text-[#111827] dark:text-white">
                {stat.value}
              </p>
            </div>
          ))}
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="no-scrollbar flex gap-1 overflow-x-auto rounded-xl bg-gray-200/70 p-1 dark:bg-[#181A20]">
            {(
              [
                { id: 'courses', label: 'Courses & PDFs' },
                { id: 'tabs', label: 'Home Tabs' },
                { id: 'payments', label: 'Payments & QR' },
                { id: 'orders', label: pendingOrdersCount > 0 ? `Orders (${pendingOrdersCount})` : 'Orders' },
                { id: 'reports', label: 'Reports' },
                { id: 'users', label: 'Users' },
                { id: 'coupons', label: 'Coupons' },
                { id: 'reviews', label: 'Reviews' },
                { id: 'demo', label: 'Payment Demo' },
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
                            className={`shrink-0 rounded-lg border border-amber-200/60 object-cover dark:border-[#2C2A22] ${
                              course.category === 'suggestion-pdf' ? 'h-16 w-12' : 'h-12 w-20'
                            }`}
                          />
                        ) : (
                          <div
                            className={`flex shrink-0 items-center justify-center rounded-lg bg-amber-100/70 text-[10px] font-bold text-amber-800 dark:bg-amber-500/15 dark:text-amber-300 ${
                              course.category === 'suggestion-pdf' ? 'h-16 w-12' : 'h-12 w-20'
                            }`}
                          >
                            {course.category === 'suggestion-pdf' ? 'PDF' : 'NO IMG'}
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-x-2 text-xs text-gray-500 dark:text-gray-400">
                            <span className="font-bold text-amber-600 dark:text-amber-400">
                              {course.categoryLabel}
                            </span>
                            {course.featured && <span>· Featured</span>}
                            {course.isNew && <span>· New</span>}
                            {course.pdfUrl && (
                              <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                                · PDF Linked
                              </span>
                            )}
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

        {/* PAYMENTS & QR TAB */}
        {tab === 'payments' && (
          <form onSubmit={handleSavePaymentSettings} className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="space-y-5 lg:col-span-7">
              <div className="space-y-4 rounded-2xl border border-amber-200/70 bg-white p-5 dark:border-[#2C2A22] dark:bg-[#17181D]">
                <h2 className="flex items-center gap-2 text-base font-extrabold text-[#111827] dark:text-white">
                  <QrCode className="h-5 w-5 text-amber-500" />
                  FamPay / UPI Gateway Settings
                </h2>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-gray-600 dark:text-gray-300">
                      FamPay / UPI ID
                    </label>
                    <input
                      type="text"
                      value={paymentSettings.upiId}
                      onChange={(e) =>
                        setPaymentSettings({ ...paymentSettings, upiId: e.target.value })
                      }
                      placeholder="e.g. yourname@fam"
                      className="w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 font-mono text-sm text-[#111827] dark:border-[#343846] dark:bg-[#12141A] dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-gray-600 dark:text-gray-300">
                      Payee Display Name
                    </label>
                    <input
                      type="text"
                      value={paymentSettings.payeeName}
                      onChange={(e) =>
                        setPaymentSettings({ ...paymentSettings, payeeName: e.target.value })
                      }
                      placeholder="e.g. Friendly Learning"
                      className="w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-[#111827] dark:border-[#343846] dark:bg-[#12141A] dark:text-white"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-gray-600 dark:text-gray-300">
                      Payment Support Mobile (WhatsApp)
                    </label>
                    <input
                      type="text"
                      value={paymentSettings.supportMobile}
                      onChange={(e) =>
                        setPaymentSettings({ ...paymentSettings, supportMobile: e.target.value })
                      }
                      placeholder="10-digit mobile number"
                      className="w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-[#111827] dark:border-[#343846] dark:bg-[#12141A] dark:text-white"
                    />
                  </div>
                  <div className="flex items-end pb-1">
                    <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-amber-200/80 bg-amber-50/50 px-3.5 py-2.5 text-xs font-semibold text-[#111827] dark:border-[#2C2A22] dark:bg-[#12141A] dark:text-gray-200">
                      <input
                        type="checkbox"
                        checked={paymentSettings.autoVerifyEnabled}
                        onChange={(e) =>
                          setPaymentSettings({
                            ...paymentSettings,
                            autoVerifyEnabled: e.target.checked,
                          })
                        }
                        className="h-4 w-4 accent-amber-500"
                      />
                      Enable Auto UTR Verify
                    </label>
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-gray-600 dark:text-gray-300">
                    Netlify Auto-Verify Endpoint URL
                  </label>
                  <input
                    type="url"
                    value={paymentSettings.verifyEndpointUrl}
                    onChange={(e) =>
                      setPaymentSettings({ ...paymentSettings, verifyEndpointUrl: e.target.value })
                    }
                    placeholder="https://your-site.netlify.app/.netlify/functions/verify-payment"
                    className="w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-xs text-[#111827] dark:border-[#343846] dark:bg-[#12141A] dark:text-white"
                  />
                  <p className="mt-1 text-[11px] text-gray-500 dark:text-gray-400">
                    Leave blank if you want to approve orders manually with 1 click in the Orders tab.
                  </p>
                </div>
              </div>

              {/* Admin-only Gmail credentials */}
              <div className="space-y-4 rounded-2xl border border-amber-200/70 bg-white p-5 dark:border-[#2C2A22] dark:bg-[#17181D]">
                <div>
                  <h3 className="text-sm font-extrabold text-[#111827] dark:text-white">
                    Gmail Auto-Verify Reference (Admin-Only Private)
                  </h3>
                  <p className="mt-1 text-[11px] leading-relaxed text-gray-500 dark:text-gray-400">
                    Strictly locked so only your admin account can read/edit. For maximum safety, also add these exact keys as{' '}
                    <code className="rounded bg-amber-100 px-1 font-mono text-amber-900 dark:bg-amber-500/20 dark:text-amber-200">
                      GMAIL_USER
                    </code>{' '}
                    and{' '}
                    <code className="rounded bg-amber-100 px-1 font-mono text-amber-900 dark:bg-amber-500/20 dark:text-amber-200">
                      GMAIL_APP_PASSWORD
                    </code>{' '}
                    in Netlify Environment Variables (the backend never receives passwords from student browsers).
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-gray-600 dark:text-gray-300">
                      FamPay Alert Gmail ID
                    </label>
                    <input
                      type="email"
                      value={paymentSecrets.gmailUser}
                      onChange={(e) =>
                        setPaymentSecrets({ ...paymentSecrets, gmailUser: e.target.value })
                      }
                      placeholder="yourname@gmail.com"
                      className="w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-[#111827] dark:border-[#343846] dark:bg-[#12141A] dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-gray-600 dark:text-gray-300">
                      16-Char Gmail App Password
                    </label>
                    <div className="relative">
                      <input
                        type={showAppPassword ? 'text' : 'password'}
                        value={paymentSecrets.gmailAppPassword}
                        onChange={(e) =>
                          setPaymentSecrets({
                            ...paymentSecrets,
                            gmailAppPassword: e.target.value,
                          })
                        }
                        placeholder="abcd efgh ijkl mnop"
                        className="w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 pr-10 font-mono text-sm text-[#111827] dark:border-[#343846] dark:bg-[#12141A] dark:text-white"
                      />
                      <button
                        type="button"
                        onClick={() => setShowAppPassword((s) => !s)}
                        aria-label={showAppPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer text-gray-400 hover:text-gray-600"
                      >
                        {showAppPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* QR Customization */}
              <div className="space-y-4 rounded-2xl border border-amber-200/70 bg-white p-5 dark:border-[#2C2A22] dark:bg-[#17181D]">
                <h3 className="text-sm font-extrabold text-[#111827] dark:text-white">
                  QR Code Theme, Style &amp; Center Logo
                </h3>

                <div>
                  <p className="mb-2 text-xs font-semibold text-gray-600 dark:text-gray-300">
                    Choose QR Theme
                  </p>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {(Object.keys(QR_THEMES) as QrTheme[]).map((key) => {
                      const theme = QR_THEMES[key];
                      const active = paymentSettings.qrTheme === key;
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => setPaymentSettings({ ...paymentSettings, qrTheme: key })}
                          className={`flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition-all ${
                            active
                              ? 'border-amber-500 bg-amber-50 text-amber-900 ring-2 ring-amber-400/40 dark:bg-amber-500/15 dark:text-amber-200'
                              : 'border-gray-200 text-gray-700 hover:border-amber-300 dark:border-[#2C2A22] dark:text-gray-300'
                          }`}
                        >
                          <span
                            style={{ background: theme.swatch }}
                            className="h-5 w-5 shrink-0 rounded-full shadow-inner"
                          />
                          <span className="truncate">{theme.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <p className="mb-2 text-xs font-semibold text-gray-600 dark:text-gray-300">
                    Dot Shape Style
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {QR_STYLE_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() =>
                          setPaymentSettings({ ...paymentSettings, qrStyle: opt.id as QrStyle })
                        }
                        className={`cursor-pointer rounded-xl border px-4 py-2 text-xs font-semibold ${
                          paymentSettings.qrStyle === opt.id
                            ? 'border-amber-500 bg-gradient-to-r from-amber-400 to-yellow-500 text-[#111827]'
                            : 'border-gray-200 text-gray-600 hover:border-amber-300 dark:border-[#2C2A22] dark:text-gray-300'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <ImageUploadField
                  label="QR Center Logo (optional)"
                  value={paymentSettings.qrLogoUrl}
                  onChange={(qrLogoUrl) => setPaymentSettings({ ...paymentSettings, qrLogoUrl })}
                  aspect="square"
                  maxWidth={220}
                  maxHeight={220}
                  maxBytes={70_000}
                  helperText="Square logo shown cleanly inside the middle of the QR code"
                />

                {/* Payment Success Tick Mark Color */}
                <div className="space-y-2.5 border-t border-amber-100 pt-4 dark:border-[#2C2A22]">
                  <div>
                    <p className="text-xs font-semibold text-gray-700 dark:text-gray-200">
                      Success Screen Tick Mark Color
                    </p>
                    <p className="text-[11px] text-gray-500 dark:text-gray-400">
                      Shown inside the white Payment Successful screen after auto-verification
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {[
                      { hex: '#10b981', name: 'Emerald' },
                      { hex: '#22c55e', name: 'Green' },
                      { hex: '#2563eb', name: 'Blue' },
                      { hex: '#0d9488', name: 'Teal' },
                      { hex: '#7c3aed', name: 'Violet' },
                      { hex: '#f59e0b', name: 'Amber' },
                      { hex: '#e11d48', name: 'Rose' },
                    ].map((preset) => {
                      const currentHex = (paymentSettings.successTickColor || '#10b981').toLowerCase();
                      const active = currentHex === preset.hex;
                      return (
                        <button
                          key={preset.hex}
                          type="button"
                          onClick={() =>
                            setPaymentSettings({ ...paymentSettings, successTickColor: preset.hex })
                          }
                          title={preset.name}
                          className={`flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border px-2.5 text-[11px] font-semibold transition-all ${
                            active
                              ? 'border-[#111827] bg-gray-100 ring-2 ring-amber-400/50 dark:border-white dark:bg-[#232630]'
                              : 'border-gray-200 hover:border-gray-300 dark:border-[#2C2F3A]'
                          }`}
                        >
                          <span
                            style={{ backgroundColor: preset.hex }}
                            className="h-4 w-4 rounded-full"
                          />
                          <span className="text-[#111827] dark:text-gray-200">{preset.name}</span>
                        </button>
                      );
                    })}
                  </div>
                  <div className="flex items-center gap-2.5 pt-1">
                    <input
                      type="color"
                      aria-label="Pick custom tick mark color"
                      value={
                        /^#[0-9a-fA-F]{6}$/.test((paymentSettings.successTickColor || '').trim())
                          ? paymentSettings.successTickColor
                          : '#10b981'
                      }
                      onChange={(e) =>
                        setPaymentSettings({
                          ...paymentSettings,
                          successTickColor: e.target.value.toLowerCase(),
                        })
                      }
                      className="h-10 w-12 cursor-pointer rounded-lg border border-gray-300 bg-white p-0.5 dark:border-[#343846] dark:bg-[#12141A]"
                    />
                    <input
                      type="text"
                      maxLength={7}
                      value={paymentSettings.successTickColor || '#10b981'}
                      onChange={(e) =>
                        setPaymentSettings({ ...paymentSettings, successTickColor: e.target.value })
                      }
                      placeholder="#10b981"
                      className="w-32 rounded-xl border border-gray-300 bg-white px-3 py-2 font-mono text-xs font-semibold text-[#111827] dark:border-[#343846] dark:bg-[#12141A] dark:text-white"
                    />
                    <span className="text-[11px] text-gray-500 dark:text-gray-400">
                      Custom HEX color
                    </span>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={savingPayment}
                  className="btn-yellow flex h-11 cursor-pointer items-center gap-2 rounded-xl px-6 text-sm font-bold disabled:opacity-60"
                >
                  <Check className="h-4 w-4" />
                  {savingPayment ? 'Saving…' : 'Save Payment & QR Settings'}
                </button>
              </div>
            </div>

            {/* Live Branded QR & Success Screen Preview */}
            <div className="space-y-4 lg:col-span-5">
              <div className="sticky top-24 space-y-4">
                <div className="rounded-2xl border border-amber-200/80 bg-white p-6 text-center dark:border-[#2C2A22] dark:bg-[#17181D]">
                  <p className="text-xs font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                    Live Checkout QR Preview
                  </p>
                  <h3 className="mt-1 text-base font-extrabold text-[#111827] dark:text-white">
                    {paymentSettings.payeeName || settings.siteName}
                  </h3>
                  <p className="mb-4 font-mono text-xs text-gray-500 dark:text-gray-400">
                    {paymentSettings.upiId || 'yourname@fam'}
                  </p>

                  <StyledQrCode
                    value={previewUpiUri}
                    theme={paymentSettings.qrTheme}
                    style={paymentSettings.qrStyle}
                    logoUrl={paymentSettings.qrLogoUrl}
                    size={220}
                    showDownload
                    downloadFileName="branded-upi-qr-preview.png"
                    caption="Scannable NPCI UPI QR · Sample ₹99"
                  />
                </div>

                {/* Live Mini Preview of Pure-White Success Screen */}
                {(() => {
                  const previewTick = /^#[0-9a-fA-F]{6}$/.test(
                    (paymentSettings.successTickColor || '').trim()
                  )
                    ? (paymentSettings.successTickColor || '#10b981').trim()
                    : '#10b981';
                  return (
                    <div className="rounded-2xl border border-gray-200 bg-white p-5 text-center shadow-sm">
                      <p className="mb-3 text-[10px] font-bold uppercase tracking-wider text-gray-400">
                        Success Screen Preview
                      </p>
                      <div
                        style={{
                          backgroundColor: previewTick,
                          boxShadow: `0 10px 22px -6px ${previewTick}88`,
                        }}
                        className="mx-auto flex h-14 w-14 items-center justify-center rounded-full text-white"
                      >
                        <Check className="h-8 w-8" strokeWidth={3.2} />
                      </div>
                      <p className="mt-3 text-base font-extrabold text-[#111827]">
                        Payment Successful!
                      </p>
                      <p className="mt-0.5 text-xs text-gray-500">Thank you for your payment</p>
                      <span
                        style={{
                          color: previewTick,
                          backgroundColor: `${previewTick}1A`,
                        }}
                        className="mt-2.5 inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold"
                      >
                        <Check className="h-3 w-3" strokeWidth={3} />
                        Payment received
                      </span>
                    </div>
                  );
                })()}
              </div>
            </div>
          </form>
        )}

        {/* ORDERS TAB */}
        {tab === 'orders' && (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              {(['all', 'pending', 'approved', 'rejected'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setOrderFilter(st)}
                  className={`cursor-pointer rounded-xl px-3.5 py-2 text-xs font-bold capitalize ${
                    orderFilter === st
                      ? 'bg-gradient-to-r from-amber-400 to-yellow-500 text-[#111827]'
                      : 'border border-gray-200 bg-white text-gray-600 dark:border-[#2C2A22] dark:bg-[#17181D] dark:text-gray-300'
                  }`}
                >
                  {st}
                  {st === 'pending' && pendingOrdersCount > 0 ? ` (${pendingOrdersCount})` : ''}
                </button>
              ))}
            </div>

            <div className="overflow-hidden rounded-2xl border border-gray-200/80 bg-white dark:border-[#272A33] dark:bg-[#181A20]">
              {loading ? (
                <p className="p-8 text-center text-sm text-gray-500">Loading orders…</p>
              ) : filteredOrders.length === 0 ? (
                <p className="p-8 text-center text-sm text-gray-500">
                  No payment orders yet in this view.
                </p>
              ) : (
                <div className="divide-y divide-gray-100 dark:divide-[#272A33]">
                  {filteredOrders.map((order) => (
                    <div
                      key={order.id}
                      className="flex flex-col justify-between gap-4 p-4 lg:flex-row lg:items-center"
                    >
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                              order.status === 'approved'
                                ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300'
                                : order.status === 'rejected'
                                ? 'bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-300'
                                : 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300'
                            }`}
                          >
                            {order.status}
                          </span>
                          <span className="text-sm font-extrabold tabular-nums text-[#111827] dark:text-white">
                            ₹{order.amountINR}
                          </span>
                          {order.orderRef && (
                            <span className="rounded-md bg-amber-50 px-2 py-0.5 font-mono text-[11px] font-bold text-amber-800 dark:bg-amber-500/15 dark:text-amber-300">
                              ID: {order.orderRef}
                            </span>
                          )}
                          <span className="rounded-md bg-gray-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-gray-700 dark:bg-[#242731] dark:text-gray-200">
                            UTR: {order.utr}
                          </span>
                        </div>
                        <p className="truncate text-sm font-bold text-[#111827] dark:text-white">
                          {order.courseTitle}
                        </p>
                        <p className="text-xs text-gray-600 dark:text-gray-400">
                          {order.userName} · {order.userEmail || order.userId} · {order.createdAtLabel}
                        </p>
                        {order.verifyMessage && (
                          <p
                            className={`text-[11px] font-medium ${
                              /fraud alert|amount mismatch|duplicate utr/i.test(order.verifyMessage)
                                ? 'rounded-md border border-red-200 bg-red-50 px-2 py-1 font-bold text-red-700 dark:border-red-500/40 dark:bg-red-500/15 dark:text-red-300'
                                : 'text-amber-700 dark:text-amber-300'
                            }`}
                          >
                            {order.verifyMessage}
                          </p>
                        )}
                        {order.payerNote && (
                          <p className="text-[11px] text-gray-500">Note: {order.payerNote}</p>
                        )}
                      </div>

                      <div className="flex flex-wrap shrink-0 items-center gap-2">
                        {order.screenshotUrl && (
                          <button
                            type="button"
                            onClick={() => setPreviewScreenshot(order.screenshotUrl || null)}
                            className="inline-flex h-9 cursor-pointer items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-3 text-xs font-semibold text-blue-700 hover:bg-blue-100 dark:border-blue-500/30 dark:bg-blue-500/10 dark:text-blue-300"
                          >
                            <Eye className="h-3.5 w-3.5" /> Screenshot
                          </button>
                        )}
                        {order.status !== 'approved' && (
                          <button
                            type="button"
                            disabled={orderBusyId === order.id}
                            onClick={() => handleApproveOrder(order)}
                            className="inline-flex h-9 cursor-pointer items-center gap-1 rounded-lg bg-emerald-600 px-3 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" /> Approve &amp; Unlock
                          </button>
                        )}
                        {order.status === 'pending' && (
                          <button
                            type="button"
                            disabled={orderBusyId === order.id}
                            onClick={() => handleRejectOrder(order)}
                            className="inline-flex h-9 cursor-pointer items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-3 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300"
                          >
                            <XCircle className="h-3.5 w-3.5" /> Reject
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={orderBusyId === order.id}
                          onClick={() => handleDeleteOrder(order.id)}
                          aria-label="Delete order"
                          className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-red-200 text-red-600 hover:bg-red-50 disabled:opacity-50 dark:border-red-500/30 dark:text-red-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* USERS TAB */}
        {tab === 'users' && (
          <div className="space-y-4">
            <div className="relative max-w-md">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Search students by name or email…"
                className="w-full rounded-xl border border-gray-300 bg-white py-2.5 pl-10 pr-4 text-sm text-[#111827] dark:border-[#343846] dark:bg-[#17181D] dark:text-white"
              />
            </div>

            <div className="overflow-hidden rounded-2xl border border-gray-200/80 bg-white dark:border-[#272A33] dark:bg-[#181A20]">
              {loading ? (
                <p className="p-8 text-center text-sm text-gray-500">Loading users…</p>
              ) : filteredUsers.length === 0 ? (
                <div className="p-8 text-center">
                  <Users className="mx-auto h-9 w-9 text-gray-300 dark:text-gray-600" />
                  <p className="mt-2 text-sm text-gray-500">
                    No registered users found yet. Users appear here automatically once they sign in with Google.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-gray-100 dark:divide-[#272A33]">
                  {filteredUsers.map((u) => (
                    <div
                      key={u.uid}
                      className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        {u.photoUrl ? (
                          <img
                            src={u.photoUrl}
                            alt={u.name}
                            referrerPolicy="no-referrer"
                            className="h-10 w-10 shrink-0 rounded-full border border-amber-200 object-cover"
                          />
                        ) : (
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-amber-100 text-sm font-extrabold text-amber-800 dark:bg-amber-500/20 dark:text-amber-300">
                            {(u.name || 'S')[0].toUpperCase()}
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <p className="truncate text-sm font-bold text-[#111827] dark:text-white">
                              {u.name}
                            </p>
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                                u.role === 'admin'
                                  ? 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300'
                                  : 'bg-gray-100 text-gray-600 dark:bg-[#242731] dark:text-gray-300'
                              }`}
                            >
                              {u.role}
                            </span>
                          </div>
                          <p className="truncate text-xs text-gray-500 dark:text-gray-400">
                            {u.email}
                          </p>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-gray-500 dark:text-gray-400">
                        <span className="font-bold text-emerald-600 dark:text-emerald-400">
                          {u.enrolledCount} unlocked
                        </span>
                        <span>Joined: {u.joinedAtLabel}</span>
                        <span>Last login: {u.lastLoginLabel}</span>
                        <button
                          type="button"
                          onClick={() => openEditUserModal(u)}
                          className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-800 hover:bg-emerald-100 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          Grant / Remove
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* COUPONS TAB */}
        {tab === 'coupons' && (
          <div className="space-y-5">
            <form
              onSubmit={handleSaveCoupon}
              className="space-y-4 rounded-2xl border border-amber-200/80 bg-white p-5 dark:border-[#2C2A22] dark:bg-[#181A20]"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-extrabold text-[#111827] dark:text-white">
                    {editingCouponCode ? `Edit Coupon: ${editingCouponCode}` : 'Create Coupon / Bundle Offer'}
                  </h3>
                  <p className="text-xs text-gray-500 dark:text-gray-400">
                    Example: Section = Sample Papers, Min Items = 6, Discount = 40% Off, Max Uses/User = 1.
                  </p>
                </div>
                {editingCouponCode && (
                  <button
                    type="button"
                    onClick={resetCouponForm}
                    className="cursor-pointer rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-semibold text-gray-600 hover:bg-gray-50 dark:border-[#343846] dark:text-gray-300"
                  >
                    Cancel Edit
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                <div className="sm:col-span-3">
                  <label className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-gray-500 dark:text-gray-400">
                    Code
                  </label>
                  <input
                    type="text"
                    required
                    disabled={Boolean(editingCouponCode)}
                    value={newCouponCode}
                    onChange={(e) => setNewCouponCode(e.target.value.toUpperCase())}
                    placeholder="BUNDLE40"
                    className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2.5 text-sm font-semibold uppercase text-[#111827] disabled:bg-gray-100 disabled:text-gray-500 dark:border-[#343846] dark:bg-[#12141A] dark:text-white dark:disabled:bg-[#22252E]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-gray-500 dark:text-gray-400">
                    Type
                  </label>
                  <select
                    value={newCouponType}
                    onChange={(e) => setNewCouponType(e.target.value as 'percent' | 'flat')}
                    className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2.5 text-sm text-[#111827] dark:border-[#343846] dark:bg-[#12141A] dark:text-white"
                  >
                    <option value="percent">% Off</option>
                    <option value="flat">Flat ₹ Off</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-gray-500 dark:text-gray-400">
                    Value
                  </label>
                  <input
                    type="number"
                    required
                    min="1"
                    max={newCouponType === 'percent' ? 100 : 10000}
                    value={newCouponValue}
                    onChange={(e) => setNewCouponValue(e.target.value)}
                    placeholder="40"
                    className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2.5 text-sm text-[#111827] dark:border-[#343846] dark:bg-[#12141A] dark:text-white"
                  />
                </div>
                <div className="sm:col-span-5">
                  <label className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-gray-500 dark:text-gray-400">
                    Short Description Label
                  </label>
                  <input
                    type="text"
                    required
                    value={newCouponLabel}
                    onChange={(e) => setNewCouponLabel(e.target.value)}
                    placeholder="Buy 6 PDFs & get 40% off"
                    className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2.5 text-sm text-[#111827] dark:border-[#343846] dark:bg-[#12141A] dark:text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 border-t border-gray-100 pt-3 dark:border-[#262933] sm:grid-cols-12">
                <div className="sm:col-span-4">
                  <label className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-gray-500 dark:text-gray-400">
                    Apply To Section
                  </label>
                  <select
                    value={newCouponTarget}
                    onChange={(e) => setNewCouponTarget(e.target.value)}
                    className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2.5 text-sm text-[#111827] dark:border-[#343846] dark:bg-[#12141A] dark:text-white"
                  >
                    <option value="all">All Sections</option>
                    <option value="__all_pdfs__">All PDFs &amp; Sample Papers</option>
                    {categoryChoices.map((ch) => (
                      <option key={ch.value} value={ch.value}>
                        {ch.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-gray-500 dark:text-gray-400">
                    Min Items
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="100"
                    value={newCouponMinItems}
                    onChange={(e) => setNewCouponMinItems(e.target.value)}
                    className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2.5 text-sm text-[#111827] dark:border-[#343846] dark:bg-[#12141A] dark:text-white"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-gray-500 dark:text-gray-400">
                    Max / User
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="1000"
                    value={newCouponMaxPerUser}
                    onChange={(e) => setNewCouponMaxPerUser(e.target.value)}
                    title="0 = unlimited per user"
                    className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2.5 text-sm text-[#111827] dark:border-[#343846] dark:bg-[#12141A] dark:text-white"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-gray-500 dark:text-gray-400">
                    Total Limit
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="100000"
                    value={newCouponMaxTotal}
                    onChange={(e) => setNewCouponMaxTotal(e.target.value)}
                    title="0 = unlimited total redemptions"
                    className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2.5 text-sm text-[#111827] dark:border-[#343846] dark:bg-[#12141A] dark:text-white"
                  />
                </div>
                <div className="flex items-end sm:col-span-2">
                  <button
                    type="submit"
                    className="btn-yellow h-[42px] w-full cursor-pointer rounded-xl px-4 text-xs font-extrabold"
                  >
                    {editingCouponCode ? 'Save Changes' : 'Add Coupon'}
                  </button>
                </div>
              </div>
              <p className="text-[11px] text-gray-500 dark:text-gray-400">
                Tip: Set <strong>Max / User</strong> or <strong>Total Limit</strong> to <strong>0</strong> for unlimited uses.
              </p>
            </form>

            <div className="divide-y divide-gray-100 rounded-2xl border border-amber-200/70 bg-white dark:divide-[#2C2A22] dark:border-[#2C2A22] dark:bg-[#17181D]">
              {coupons.length === 0 ? (
                <p className="p-8 text-center text-sm text-gray-500">No coupons yet.</p>
              ) : (
                coupons.map((c) => {
                  const targetName =
                    !c.targetCategory || c.targetCategory === 'all'
                      ? 'All Sections'
                      : c.targetCategory === '__all_pdfs__'
                      ? 'All PDFs & Sample Papers'
                      : categoryChoices.find((ch) => ch.value === c.targetCategory)?.label ||
                        c.targetCategory;
                  const minItemsVal = Math.max(1, c.minItems ?? 1);
                  const maxPerUserVal = c.maxUsesPerUser ?? 0;
                  const maxTotalVal = c.maxTotalUses ?? 0;
                  const usedVal = c.usedCount ?? 0;

                  return (
                    <div
                      key={c.code}
                      className="flex flex-wrap items-center justify-between gap-3 p-4"
                    >
                      <div className="min-w-0 space-y-1">
                        <p className="text-sm font-extrabold tracking-wide text-[#111827] dark:text-white">
                          {c.code}{' '}
                          <span className="ml-1 text-xs font-bold text-amber-600 dark:text-amber-400">
                            {c.type === 'percent' ? `${c.value}% off` : `₹${c.value} off`}
                          </span>
                        </p>
                        <p className="text-xs text-gray-500 dark:text-gray-400">{c.label}</p>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 pt-0.5 text-[11px] font-semibold">
                          <span className="rounded-md bg-amber-50 px-2 py-0.5 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300">
                            {targetName}
                          </span>
                          <span className="rounded-md bg-blue-50 px-2 py-0.5 text-blue-800 dark:bg-blue-500/15 dark:text-blue-300">
                            Min {minItemsVal} item{minItemsVal === 1 ? '' : 's'}
                          </span>
                          <span className="rounded-md bg-gray-100 px-2 py-0.5 text-gray-700 dark:bg-[#242731] dark:text-gray-300">
                            Per user: {maxPerUserVal > 0 ? `${maxPerUserVal}x` : '∞'}
                          </span>
                          <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300">
                            Used: {usedVal}
                            {maxTotalVal > 0 ? ` / ${maxTotalVal}` : ''}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleEditCoupon(c)}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          Edit
                        </button>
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
                  );
                })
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
                About Us Description (optional)
              </label>
              <textarea
                rows={4}
                maxLength={600}
                value={settings.aboutText}
                onChange={(e) => setSettings({ ...settings, aboutText: e.target.value })}
                placeholder="Write about your institute/website here — leave blank to hide the About Us section on the homepage."
                className="w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-[#111827] dark:border-[#343846] dark:bg-[#12141A] dark:text-white"
              />
              <p className="mt-1 text-[11px] text-gray-500 dark:text-gray-400">
                Optional — if left empty (and no About cover photo is uploaded), the About Us box stays hidden on the homepage.
              </p>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-gray-600 dark:text-gray-300">
                Official WhatsApp Group URL (for students to join group)
              </label>
              <input
                type="url"
                placeholder="https://chat.whatsapp.com/..."
                value={settings.whatsappGroupUrl}
                onChange={(e) => setSettings({ ...settings, whatsappGroupUrl: e.target.value })}
                className="w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-[#111827] dark:border-[#343846] dark:bg-[#12141A] dark:text-white"
              />
            </div>

            {/* Helpline Square Boxes Editor (Compact Grid — Click Edit to modify logo & link) */}
            <div className="space-y-3 rounded-2xl border border-amber-200/80 bg-amber-50/35 p-4 dark:border-amber-500/25 dark:bg-amber-500/5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-extrabold text-[#111827] dark:text-white">
                    Helpline Square Boxes
                  </h3>
                  <p className="mt-0.5 text-[11px] text-gray-600 dark:text-gray-400">
                    Tap a box to edit its logo, name, and WhatsApp/Telegram/Email link.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={(settings.helplineCards?.length || 0) >= 12}
                  onClick={() => {
                    const existing = settings.helplineCards || [];
                    const nextCard: HelplineCard = {
                      id: `hl-${Date.now()}`,
                      label: 'WhatsApp',
                      subtitle: '',
                      url: '',
                      icon: 'whatsapp',
                      logoUrl: '',
                    };
                    setSettings({
                      ...settings,
                      helplineCards: [...existing, nextCard],
                    });
                    setEditingHelplineIdx(existing.length);
                  }}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-amber-500 px-3 py-2 text-xs font-bold text-white shadow-xs transition-colors hover:bg-amber-600 disabled:opacity-50"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Box
                </button>
              </div>

              {(settings.helplineCards || []).length === 0 ? (
                <div className="rounded-xl border border-dashed border-amber-300/80 bg-white/70 px-4 py-5 text-center text-xs text-gray-500 dark:border-amber-500/25 dark:bg-[#12141A]/70 dark:text-gray-400">
                  No boxes added yet. Click <strong>Add Box</strong> to add WhatsApp, Telegram, Email, etc.
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
                  {(settings.helplineCards || []).map((card, idx) => {
                    const moveCard = (dir: -1 | 1) => {
                      const next = [...(settings.helplineCards || [])];
                      const target = idx + dir;
                      if (target < 0 || target >= next.length) return;
                      [next[idx], next[target]] = [next[target], next[idx]];
                      setSettings({ ...settings, helplineCards: next });
                      if (editingHelplineIdx === idx) setEditingHelplineIdx(target);
                      else if (editingHelplineIdx === target) setEditingHelplineIdx(idx);
                    };
                    const removeCard = () => {
                      const next = (settings.helplineCards || []).filter((_, i) => i !== idx);
                      setSettings({ ...settings, helplineCards: next });
                      setEditingHelplineIdx(null);
                    };
                    const FallbackIcon =
                      card.icon === 'telegram'
                        ? Send
                        : card.icon === 'email'
                        ? Mail
                        : card.icon === 'phone'
                        ? Phone
                        : card.icon === 'support'
                        ? Headphones
                        : card.icon === 'globe'
                        ? Globe
                        : MessageCircle;

                    return (
                      <div
                        key={card.id || idx}
                        className="flex flex-col justify-between rounded-2xl border border-gray-200 bg-white p-2.5 text-center shadow-xs dark:border-[#2C2F3A] dark:bg-[#12141A]"
                      >
                        <button
                          type="button"
                          onClick={() => setEditingHelplineIdx(idx)}
                          className="flex flex-1 cursor-pointer flex-col items-center justify-center py-2 transition-opacity hover:opacity-80"
                        >
                          <span className="flex h-11 w-11 items-center justify-center overflow-hidden rounded-xl border border-gray-200 bg-gray-50 text-amber-600 dark:border-[#343846] dark:bg-[#1B1E27]">
                            {card.logoUrl ? (
                              <img
                                src={card.logoUrl}
                                alt={card.label || 'Logo'}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <FallbackIcon className="h-5 w-5" />
                            )}
                          </span>
                          <span className="mt-2 line-clamp-1 text-xs font-extrabold text-[#111827] dark:text-white">
                            {card.label || 'Untitled'}
                          </span>
                          <span className="mt-0.5 line-clamp-1 text-[10px] text-gray-400">
                            {card.subtitle || card.url || 'Tap to edit'}
                          </span>
                        </button>

                        <div className="mt-2 flex items-center justify-between gap-1 border-t border-gray-100 pt-2 dark:border-[#252834]">
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => moveCard(-1)}
                              disabled={idx === 0}
                              title="Move earlier"
                              className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-md border border-gray-200 text-gray-500 hover:bg-gray-100 disabled:opacity-30 dark:border-[#343846] dark:text-gray-300"
                            >
                              <ArrowUp className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => moveCard(1)}
                              disabled={idx === (settings.helplineCards?.length || 0) - 1}
                              title="Move later"
                              className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-md border border-gray-200 text-gray-500 hover:bg-gray-100 disabled:opacity-30 dark:border-[#343846] dark:text-gray-300"
                            >
                              <ArrowDown className="h-3 w-3" />
                            </button>
                          </div>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => setEditingHelplineIdx(idx)}
                              title="Edit box"
                              className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-md border border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300"
                            >
                              <Edit3 className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              onClick={removeCard}
                              title="Delete box"
                              className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-md border border-red-200 bg-red-50 text-red-600 hover:bg-red-100 dark:border-red-500/30 dark:bg-red-500/15 dark:text-red-400"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Exam Countdown & Flash Sale Banner Settings */}
            <div className="space-y-4 rounded-2xl border border-amber-300/80 bg-gradient-to-br from-[#1C212B]/5 via-amber-50/50 to-white p-4 dark:border-amber-500/30 dark:from-[#1C212B]/70 dark:via-[#181A20] dark:to-[#151821]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-amber-400 to-yellow-500 text-[#111827]">
                    <Timer className="h-4 w-4" />
                  </span>
                  <div>
                    <h3 className="text-sm font-extrabold text-[#111827] dark:text-white">
                      Exam Countdown &amp; Flash Sale Banner
                    </h3>
                    <p className="text-[11px] text-gray-600 dark:text-gray-400">
                      Live timer banner on Homepage. Stays hidden until enabled.
                    </p>
                  </div>
                </div>
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-amber-300 bg-white px-3 py-1.5 text-xs font-bold text-[#111827] dark:border-amber-500/40 dark:bg-[#12141A] dark:text-amber-200">
                  <input
                    type="checkbox"
                    checked={Boolean(settings.flashSale?.enabled)}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        flashSale: {
                          title: '',
                          ...(settings.flashSale || {}),
                          enabled: e.target.checked,
                        },
                      })
                    }
                    className="h-4 w-4 accent-amber-500"
                  />
                  {settings.flashSale?.enabled ? 'ON' : 'OFF'}
                </label>
              </div>

              {settings.flashSale?.enabled && (
                <div className="space-y-3 pt-1">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 flex items-center gap-1 text-[11px] font-semibold text-gray-600 dark:text-gray-300">
                        <Flame className="h-3 w-3 text-amber-500" />
                        Top Badge (optional)
                      </label>
                      <input
                        type="text"
                        maxLength={32}
                        value={settings.flashSale?.badgeText || ''}
                        onChange={(e) =>
                          setSettings({
                            ...settings,
                            flashSale: { ...settings.flashSale!, badgeText: e.target.value },
                          })
                        }
                        placeholder="e.g. FLASH SALE"
                        className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs text-[#111827] dark:border-[#343846] dark:bg-[#12141A] dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-gray-600 dark:text-gray-300">
                        Exam Name (optional)
                      </label>
                      <input
                        type="text"
                        maxLength={60}
                        value={settings.flashSale?.examName || ''}
                        onChange={(e) =>
                          setSettings({
                            ...settings,
                            flashSale: { ...settings.flashSale!, examName: e.target.value },
                          })
                        }
                        placeholder="e.g. HS 2027 Sem 4"
                        className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs text-[#111827] dark:border-[#343846] dark:bg-[#12141A] dark:text-white"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-gray-600 dark:text-gray-300">
                      Banner Headline
                    </label>
                    <input
                      type="text"
                      maxLength={100}
                      value={settings.flashSale?.title || ''}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          flashSale: { ...settings.flashSale!, title: e.target.value },
                        })
                      }
                      placeholder="e.g. HS 2027 Sample Papers — Flat ₹15 Special!"
                      className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs text-[#111827] dark:border-[#343846] dark:bg-[#12141A] dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-gray-600 dark:text-gray-300">
                      Subtitle (optional)
                    </label>
                    <input
                      type="text"
                      maxLength={180}
                      value={settings.flashSale?.subtitle || ''}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          flashSale: { ...settings.flashSale!, subtitle: e.target.value },
                        })
                      }
                      placeholder="e.g. Download chapter-wise solved sets before offer ends."
                      className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs text-[#111827] dark:border-[#343846] dark:bg-[#12141A] dark:text-white"
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-gray-600 dark:text-gray-300">
                        Exam Date &amp; Time (countdown)
                      </label>
                      <input
                        type="datetime-local"
                        value={isoToDatetimeLocal(settings.flashSale?.examDateIso)}
                        onChange={(e) =>
                          setSettings({
                            ...settings,
                            flashSale: {
                              ...settings.flashSale!,
                              examDateIso: datetimeLocalToIso(e.target.value),
                            },
                          })
                        }
                        className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs text-[#111827] dark:border-[#343846] dark:bg-[#12141A] dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-gray-600 dark:text-gray-300">
                        Offer Ends Date &amp; Time (optional)
                      </label>
                      <input
                        type="datetime-local"
                        value={isoToDatetimeLocal(settings.flashSale?.saleEndsAtIso)}
                        onChange={(e) =>
                          setSettings({
                            ...settings,
                            flashSale: {
                              ...settings.flashSale!,
                              saleEndsAtIso: datetimeLocalToIso(e.target.value),
                            },
                          })
                        }
                        className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs text-[#111827] dark:border-[#343846] dark:bg-[#12141A] dark:text-white"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-gray-600 dark:text-gray-300">
                        Coupon Code (optional)
                      </label>
                      <input
                        type="text"
                        maxLength={24}
                        value={settings.flashSale?.couponCode || ''}
                        onChange={(e) =>
                          setSettings({
                            ...settings,
                            flashSale: {
                              ...settings.flashSale!,
                              couponCode: e.target.value.toUpperCase(),
                            },
                          })
                        }
                        placeholder="e.g. EXAM20"
                        className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs uppercase text-[#111827] dark:border-[#343846] dark:bg-[#12141A] dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-gray-600 dark:text-gray-300">
                        Open Tab on Click
                      </label>
                      <select
                        value={settings.flashSale?.targetTabId || ''}
                        onChange={(e) =>
                          setSettings({
                            ...settings,
                            flashSale: { ...settings.flashSale!, targetTabId: e.target.value },
                          })
                        }
                        className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs text-[#111827] dark:border-[#343846] dark:bg-[#12141A] dark:text-white"
                      >
                        <option value="">None (no button)</option>
                        {categoryChoices.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-gray-600 dark:text-gray-300">
                        Button Label
                      </label>
                      <input
                        type="text"
                        maxLength={40}
                        value={settings.flashSale?.ctaLabel || ''}
                        onChange={(e) =>
                          setSettings({
                            ...settings,
                            flashSale: { ...settings.flashSale!, ctaLabel: e.target.value },
                          })
                        }
                        placeholder="e.g. View Papers"
                        className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs text-[#111827] dark:border-[#343846] dark:bg-[#12141A] dark:text-white"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Order Bump (1-Tap Checkout Add-On) Settings */}
            <div className="space-y-4 rounded-2xl border border-dashed border-amber-400/80 bg-amber-50/40 p-4 dark:border-amber-500/40 dark:bg-[#1B1914]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#111827] text-amber-400 dark:bg-amber-400 dark:text-[#111827]">
                    <Sparkles className="h-4 w-4" />
                  </span>
                  <div>
                    <h3 className="text-sm font-extrabold text-[#111827] dark:text-white">
                      Order Bump (1-Tap Checkout Add-On)
                    </h3>
                    <p className="text-[11px] text-gray-600 dark:text-gray-400">
                      Special add-on checkbox inside Cart &amp; Course checkout. Hidden until enabled.
                    </p>
                  </div>
                </div>
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-amber-300 bg-white px-3 py-1.5 text-xs font-bold text-[#111827] dark:border-amber-500/40 dark:bg-[#12141A] dark:text-amber-200">
                  <input
                    type="checkbox"
                    checked={Boolean(settings.orderBump?.enabled)}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        orderBump: {
                          courseId: '',
                          headline: '',
                          ...(settings.orderBump || {}),
                          enabled: e.target.checked,
                        },
                      })
                    }
                    className="h-4 w-4 accent-amber-500"
                  />
                  {settings.orderBump?.enabled ? 'ON' : 'OFF'}
                </label>
              </div>

              {settings.orderBump?.enabled && (
                <div className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-3">
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-[11px] font-semibold text-gray-600 dark:text-gray-300">
                      Add-On Product (PDF / Course)
                    </label>
                    <select
                      value={settings.orderBump?.courseId || ''}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          orderBump: { ...settings.orderBump!, courseId: e.target.value },
                        })
                      }
                      className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs text-[#111827] dark:border-[#343846] dark:bg-[#12141A] dark:text-white"
                    >
                      <option value="">Select product…</option>
                      {courses.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.title} (₹{c.priceINR})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-gray-600 dark:text-gray-300">
                      Special Bump Price (INR)
                    </label>
                    <input
                      type="number"
                      min="0"
                      max="100000"
                      value={settings.orderBump?.bumpPriceINR ?? 0}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          orderBump: {
                            ...settings.orderBump!,
                            bumpPriceINR: Number(e.target.value),
                          },
                        })
                      }
                      className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs text-[#111827] dark:border-[#343846] dark:bg-[#12141A] dark:text-white"
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <label className="mb-1 block text-[11px] font-semibold text-gray-600 dark:text-gray-300">
                      Offer Headline
                    </label>
                    <input
                      type="text"
                      maxLength={140}
                      value={settings.orderBump?.headline || ''}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          orderBump: { ...settings.orderBump!, headline: e.target.value },
                        })
                      }
                      placeholder="e.g. Add Bengali Last-Minute Suggestion PDF for just ₹9!"
                      className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs text-[#111827] dark:border-[#343846] dark:bg-[#12141A] dark:text-white"
                    />
                  </div>
                </div>
              )}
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
        {/* REPORTS TAB */}
        {tab === 'reports' && (
          <AdminReportsTab
            orders={orders}
            siteName={settings.siteName || 'GYAN BINDU'}
            loading={loading}
            onNotify={onNotify}
          />
        )}
        {/* PAYMENT DEMO STUDIO TAB (For YouTube Tutorial Screen Recording) */}
        {tab === 'demo' && (
          <div className="space-y-5 rounded-2xl border border-gray-200/80 bg-white p-5 sm:p-6 dark:border-[#272A33] dark:bg-[#181A20]">
            {/* ON/OFF Toggle for Admin Account Storefront Demo Checkout */}
            <div
              className={`flex flex-col gap-3 rounded-2xl border p-4 sm:flex-row sm:items-center sm:justify-between ${
                paymentSettings.adminDemoMode
                  ? 'border-emerald-300 bg-emerald-50/70 dark:border-emerald-500/40 dark:bg-emerald-500/10'
                  : 'border-gray-200 bg-gray-50/70 dark:border-[#2C2F3A] dark:bg-[#12141A]'
              }`}
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-sm font-extrabold text-[#111827] dark:text-white">
                    Admin Account Demo Checkout
                  </h3>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                      paymentSettings.adminDemoMode
                        ? 'bg-emerald-600 text-white'
                        : 'bg-gray-200 text-gray-700 dark:bg-[#2A2D39] dark:text-gray-300'
                    }`}
                  >
                    {paymentSettings.adminDemoMode ? 'ON — Demo Mode' : 'OFF — Live Payment'}
                  </span>
                </div>
                <p className="mt-1 text-[11px] leading-relaxed text-gray-600 dark:text-gray-400">
                  When <strong>ON</strong>, your admin account can add multiple items to cart and tap <strong>Buy Now</strong> on the real website to record a full demo payment (no real money, no orders, no emails). When <strong>OFF</strong>, even your admin account pays normally.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={Boolean(paymentSettings.adminDemoMode)}
                disabled={togglingAdminDemo}
                onClick={async () => {
                  setTogglingAdminDemo(true);
                  setErrorMsg(null);
                  const nextVal = !paymentSettings.adminDemoMode;
                  const updated: PaymentSettings = {
                    ...paymentSettings,
                    adminDemoMode: nextVal,
                  };
                  try {
                    await savePaymentSettingsAdmin(updated);
                    setPaymentSettings(updated);
                    await onDataUpdated();
                    onNotify(
                      nextVal
                        ? 'Admin Demo Mode ON — Buy Now uses demo payment for admin!'
                        : 'Admin Demo Mode OFF — Live payment restored for admin.'
                    );
                  } catch (err) {
                    setErrorMsg(
                      formatReadableError(err, 'Could not update Admin Demo Mode setting.')
                    );
                  } finally {
                    setTogglingAdminDemo(false);
                  }
                }}
                className={`relative inline-flex h-8 w-14 shrink-0 cursor-pointer items-center rounded-full p-1 transition-colors disabled:opacity-60 ${
                  paymentSettings.adminDemoMode ? 'bg-emerald-600' : 'bg-gray-300 dark:bg-[#343846]'
                }`}
              >
                <span
                  className={`inline-block h-6 w-6 transform rounded-full bg-white shadow-sm transition-transform ${
                    paymentSettings.adminDemoMode ? 'translate-x-6' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-extrabold text-[#111827] dark:text-white">
                  Quick Single-Product Demo Preview
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-gray-500 dark:text-gray-400">
                  Or pick any PDF or course below to launch a standalone preview right inside Admin Panel. <strong>No real money, no orders, no emails, and no database changes</strong> are made.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-xs font-semibold text-gray-600 dark:text-gray-300">
                  Select Product to Record
                </label>
                <select
                  value={demoCourseId}
                  onChange={(e) => setDemoCourseId(e.target.value)}
                  className="w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm font-medium text-[#111827] dark:border-[#343846] dark:bg-[#12141A] dark:text-white"
                >
                  <option value="">
                    {courses.length === 0
                      ? 'No products yet (add a course/PDF first)'
                      : 'Choose a PDF or Course…'}
                  </option>
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      [{isPdfProduct(c) ? 'PDF' : 'Course'}] {c.title} — ₹{c.priceINR}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-gray-600 dark:text-gray-300">
                  Auto-Verify Delay
                </label>
                <select
                  value={demoVerifyDelaySec}
                  onChange={(e) => setDemoVerifyDelaySec(Number(e.target.value))}
                  className="w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-[#111827] dark:border-[#343846] dark:bg-[#12141A] dark:text-white"
                >
                  <option value={3}>Auto-verify after 3 seconds</option>
                  <option value={5}>Auto-verify after 5 seconds (Recommended)</option>
                  <option value={8}>Auto-verify after 8 seconds</option>
                  <option value={12}>Auto-verify after 12 seconds</option>
                  <option value={0}>Manual only (enter UTR &amp; click &ldquo;Verify&rdquo;)</option>
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-gray-600 dark:text-gray-300">
                  Custom Demo Amount ₹ (optional)
                </label>
                <input
                  type="number"
                  min={1}
                  max={100000}
                  placeholder="Leave blank to use product's real price"
                  value={demoOverrideAmount}
                  onChange={(e) => setDemoOverrideAmount(e.target.value)}
                  className="w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-[#111827] dark:border-[#343846] dark:bg-[#12141A] dark:text-white"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-gray-600 dark:text-gray-300">
                  Preview Coupon Code (optional)
                </label>
                <input
                  type="text"
                  maxLength={24}
                  placeholder="e.g. SAVE20"
                  value={demoCouponCode}
                  onChange={(e) => setDemoCouponCode(e.target.value.toUpperCase())}
                  className="w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm uppercase text-[#111827] dark:border-[#343846] dark:bg-[#12141A] dark:text-white"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-gray-600 dark:text-gray-300">
                  Preview Discount ₹ (optional)
                </label>
                <input
                  type="number"
                  min={0}
                  max={100000}
                  placeholder="e.g. 20"
                  value={demoDiscountINR}
                  onChange={(e) => setDemoDiscountINR(e.target.value)}
                  className="w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-[#111827] dark:border-[#343846] dark:bg-[#12141A] dark:text-white"
                />
              </div>
            </div>

            <div className="flex flex-col gap-3 rounded-xl border border-gray-200/80 bg-gray-50/70 p-3.5 sm:flex-row sm:items-center sm:justify-between dark:border-[#2C2F3A] dark:bg-[#12141A]">
              <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-gray-700 dark:text-gray-200">
                <input
                  type="checkbox"
                  checked={demoShowEmailLine}
                  onChange={(e) => setDemoShowEmailLine(e.target.checked)}
                  className="h-4 w-4 rounded accent-amber-500"
                />
                Show &ldquo;Invoice sent to email&rdquo; badge on success screen
              </label>
              {demoShowEmailLine && (
                <input
                  type="email"
                  maxLength={120}
                  value={demoEmail}
                  onChange={(e) => setDemoEmail(e.target.value)}
                  placeholder="student@gmail.com"
                  className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs text-[#111827] sm:w-56 dark:border-[#343846] dark:bg-[#181B24] dark:text-white"
                />
              )}
            </div>

            {/* Quick Product Pick Cards (optional fast tap on mobile) */}
            {courses.length > 0 && (
              <div className="space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-gray-400">
                  Quick Select
                </p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {courses.slice(0, 6).map((c) => {
                    const active = demoCourseId === c.id;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setDemoCourseId(c.id)}
                        className={`flex cursor-pointer items-center justify-between gap-2 rounded-xl border p-2.5 text-left transition-colors ${
                          active
                            ? 'border-amber-500 bg-amber-50 dark:border-amber-400/70 dark:bg-amber-500/15'
                            : 'border-gray-200 bg-white hover:bg-gray-50 dark:border-[#2C2F3A] dark:bg-[#12141A] dark:hover:bg-[#1C1F2A]'
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="truncate text-xs font-bold text-[#111827] dark:text-white">
                            {c.title}
                          </p>
                          <p className="text-[10px] text-gray-500 dark:text-gray-400">
                            {isPdfProduct(c) ? 'PDF' : 'Course'} · ₹{c.priceINR}
                          </p>
                        </div>
                        {active && (
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <button
              type="button"
              disabled={courses.length === 0}
              onClick={() => {
                const chosen =
                  courses.find((c) => c.id === demoCourseId) || courses[0] || null;
                if (!chosen) return;
                setDemoCourseId(chosen.id);
                setDemoActiveCourse(chosen);
              }}
              className="btn-yellow flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl px-6 text-sm font-bold disabled:opacity-50 sm:w-auto"
            >
              <Play className="h-4 w-4 fill-current" />
              Start Payment Demo
            </button>

            <p className="text-[11px] text-gray-400 dark:text-gray-500">
              Tip: Uses a non-payable sample QR code so viewers cannot accidentally send money from your video frame. Your configured tick color and brand logo match the real checkout page.
            </p>
          </div>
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
                label={
                  editingCourse.category === 'suggestion-pdf'
                    ? 'PDF Cover Page (Vertical / Portrait 3:4)'
                    : 'Cover Page / Thumbnail Image'
                }
                value={editingCourse.thumbnailUrl || ''}
                onChange={(thumbnailUrl) =>
                  setEditingCourse({
                    ...editingCourse,
                    thumbnailUrl,
                    thumbnailType: thumbnailUrl ? 'photo' : 'class10-full',
                  })
                }
                aspect={editingCourse.category === 'suggestion-pdf' ? 'portrait' : 'video'}
                maxWidth={editingCourse.category === 'suggestion-pdf' ? 540 : 760}
                maxHeight={editingCourse.category === 'suggestion-pdf' ? 720 : 460}
                maxBytes={115_000}
                helperText={
                  editingCourse.category === 'suggestion-pdf'
                    ? 'Portrait top-to-bottom cover looks best for PDFs (auto-compressed)'
                    : 'Upload course cover photo directly from gallery'
                }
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
                {(() => {
                  const selectedTab = homeTabs.find((t) => t.id === editingCourse.category);
                  const tabSubSections = (selectedTab?.subSections || []).filter(
                    (s) => s.id && s.label
                  );
                  if (tabSubSections.length === 0) return null;
                  return (
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-amber-700 dark:text-amber-300">
                        Sub-Section / Folder Tile
                      </label>
                      <select
                        value={editingCourse.subSectionId || ''}
                        onChange={(e) =>
                          setEditingCourse({
                            ...editingCourse,
                            subSectionId: e.target.value,
                          })
                        }
                        className="w-full rounded-xl border border-amber-300 bg-amber-50/40 px-3 py-2.5 text-sm text-[#111827] dark:border-amber-500/40 dark:bg-[#1B1914] dark:text-white"
                      >
                        <option value="">None (show in All only)</option>
                        {tabSubSections.map((sub) => (
                          <option key={sub.id} value={sub.id}>
                            {sub.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  );
                })()}

                <div>
                  <label className="mb-1 block text-xs font-semibold text-gray-600 dark:text-gray-300">
                    Original Price / MRP (optional, shows strikethrough)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={editingCourse.originalPriceINR ?? ''}
                    onChange={(e) =>
                      setEditingCourse({
                        ...editingCourse,
                        originalPriceINR:
                          e.target.value === '' ? undefined : Math.max(0, Number(e.target.value)),
                      })
                    }
                    placeholder="e.g. 90"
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
                <label className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-gray-600 dark:text-gray-300">
                  <Link2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                  PDF / Google Drive Download Link (shown after payment)
                </label>
                <input
                  type="url"
                  value={editingCourse.pdfUrl || ''}
                  onChange={(e) =>
                    setEditingCourse({ ...editingCourse, pdfUrl: e.target.value })
                  }
                  placeholder="https://drive.google.com/file/d/YOUR_FILE_ID/view?usp=sharing"
                  className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2.5 text-xs text-[#111827] dark:border-[#343846] dark:bg-[#12141A] dark:text-white"
                />
                {(() => {
                  const parsed = parseGoogleDriveLinks(editingCourse.pdfUrl);
                  if (!parsed) {
                    return (
                      <p className="mt-1 text-[11px] text-gray-500 dark:text-gray-400">
                        Paste a Google Drive share link (set Drive access to &ldquo;Anyone with the link&rdquo;). Students get a direct Download PDF button after unlocking.
                      </p>
                    );
                  }
                  return (
                    <p className="mt-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                      {parsed.isDrive && parsed.fileId
                        ? `Google Drive link detected! Direct download ready (File ID: ${parsed.fileId.slice(0, 12)}…)`
                        : 'Direct PDF download link ready.'}
                    </p>
                  );
                })()}
              </div>

              <div>
                <label className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-gray-600 dark:text-gray-300">
                  <Eye className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                  Free Sample Preview PDF Link (optional)
                </label>
                <input
                  type="url"
                  value={editingCourse.previewPdfUrl || ''}
                  onChange={(e) =>
                    setEditingCourse({ ...editingCourse, previewPdfUrl: e.target.value })
                  }
                  placeholder="https://drive.google.com/file/d/SAMPLE_PREVIEW_ID/view"
                  className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2.5 text-xs text-[#111827] dark:border-[#343846] dark:bg-[#12141A] dark:text-white"
                />
                <p className="mt-1 text-[11px] text-gray-500 dark:text-gray-400">
                  Optional — if added, students see a &ldquo;Free Preview&rdquo; button to read sample pages before buying.
                </p>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-gray-600 dark:text-gray-300">
                  Order Bump Short Pitch (optional, used if selected as Order Bump)
                </label>
                <input
                  type="text"
                  maxLength={160}
                  value={editingCourse.orderBumpText || ''}
                  onChange={(e) =>
                    setEditingCourse({ ...editingCourse, orderBumpText: e.target.value })
                  }
                  placeholder="e.g. Includes 100% common last-minute questions with answers."
                  className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs text-[#111827] dark:border-[#343846] dark:bg-[#12141A] dark:text-white"
                />
              </div>

              {/* Bundle Pack Configuration */}
              <div className="space-y-3 rounded-2xl border border-amber-200/80 bg-amber-50/40 p-3.5 dark:border-amber-500/30 dark:bg-[#1B1914]">
                <label className="flex cursor-pointer items-center gap-2 text-xs font-extrabold text-[#111827] dark:text-amber-200">
                  <input
                    type="checkbox"
                    checked={Boolean(editingCourse.isBundle)}
                    onChange={(e) =>
                      setEditingCourse({
                        ...editingCourse,
                        isBundle: e.target.checked,
                        bundleCourseIds: e.target.checked ? editingCourse.bundleCourseIds || [] : [],
                      })
                    }
                    className="h-4 w-4 accent-amber-500"
                  />
                  <Layers className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                  This is a Bundle Pack (auto-unlocks multiple items)
                </label>

                {editingCourse.isBundle && (
                  <div className="space-y-2">
                    <p className="text-[11px] font-medium text-gray-600 dark:text-gray-300">
                      Select the PDFs / courses included in this bundle:
                    </p>
                    <div className="max-h-40 space-y-1.5 overflow-y-auto rounded-xl border border-amber-200/70 bg-white p-2 dark:border-[#2C2A22] dark:bg-[#12141A]">
                      {courses.filter((c) => c.id !== editingCourse.id).length === 0 ? (
                        <p className="py-2 text-center text-[11px] text-gray-400">
                          No other courses/PDFs yet.
                        </p>
                      ) : (
                        courses
                          .filter((c) => c.id !== editingCourse.id)
                          .map((item) => {
                            const checked = (editingCourse.bundleCourseIds || []).includes(item.id);
                            return (
                              <label
                                key={item.id}
                                className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-xs hover:bg-amber-50 dark:hover:bg-[#1E1A12]"
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={(e) => {
                                    const current = editingCourse.bundleCourseIds || [];
                                    const next = e.target.checked
                                      ? Array.from(new Set([...current, item.id]))
                                      : current.filter((id) => id !== item.id);
                                    setEditingCourse({
                                      ...editingCourse,
                                      bundleCourseIds: next,
                                    });
                                  }}
                                  className="h-3.5 w-3.5 accent-amber-500"
                                />
                                <span className="min-w-0 flex-1 truncate font-semibold text-[#111827] dark:text-gray-100">
                                  {item.title}
                                </span>
                                <span className="shrink-0 text-[11px] text-gray-500 dark:text-gray-400">
                                  ₹{item.priceINR}
                                </span>
                              </label>
                            );
                          })
                      )}
                    </div>
                  </div>
                )}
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

              {/* Sub-Sections (4-column Square Class/Folder Tiles) */}
              <div className="space-y-3 rounded-2xl border border-amber-200/80 bg-amber-50/40 p-3.5 dark:border-amber-500/30 dark:bg-[#1B1914]">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-extrabold text-[#111827] dark:text-white">
                      Sub-Sections (Square Tiles)
                    </h3>
                    <p className="text-[10.5px] text-gray-500 dark:text-gray-400">
                      Hidden unless you add tiles here (e.g. Class 11, Class 12 Sem 4).
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={(editingTab.subSections?.length || 0) >= 24}
                    onClick={() => {
                      const list = editingTab.subSections || [];
                      const nextItem: TabSubSection = {
                        id: `sub-${Date.now()}`,
                        label: '',
                        badgeTop: '',
                        badgeBottom: '',
                        icon: 'book',
                        imageUrl: '',
                      };
                      setEditingTab({
                        ...editingTab,
                        subSections: [...list, nextItem],
                      });
                    }}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-amber-500 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-amber-600 disabled:opacity-50"
                  >
                    <Plus className="h-3 w-3" />
                    Add Tile
                  </button>
                </div>

                {(editingTab.subSections || []).length === 0 ? (
                  <p className="rounded-xl border border-dashed border-amber-300/70 bg-white/70 px-3 py-3 text-center text-[11px] text-gray-500 dark:border-amber-500/25 dark:bg-[#12141A]/70 dark:text-gray-400">
                    No square tiles added — this tab will show all items directly.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {(editingTab.subSections || []).map((sub, sIdx) => {
                      const updateSub = (patch: Partial<TabSubSection>) => {
                        const next = [...(editingTab.subSections || [])];
                        next[sIdx] = { ...next[sIdx], ...patch };
                        setEditingTab({ ...editingTab, subSections: next });
                      };
                      const moveSub = (dir: -1 | 1) => {
                        const next = [...(editingTab.subSections || [])];
                        const target = sIdx + dir;
                        if (target < 0 || target >= next.length) return;
                        [next[sIdx], next[target]] = [next[target], next[sIdx]];
                        setEditingTab({ ...editingTab, subSections: next });
                      };
                      const removeSub = () => {
                        setEditingTab({
                          ...editingTab,
                          subSections: (editingTab.subSections || []).filter((_, i) => i !== sIdx),
                        });
                      };
                      return (
                        <div
                          key={sub.id || sIdx}
                          className="space-y-2 rounded-xl border border-amber-200/70 bg-white p-2.5 dark:border-[#2C2A22] dark:bg-[#12141A]"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[10.5px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                              Tile #{sIdx + 1}
                            </span>
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => moveSub(-1)}
                                disabled={sIdx === 0}
                                className="flex h-6 w-6 cursor-pointer items-center justify-center rounded border border-gray-200 text-gray-500 disabled:opacity-30 dark:border-[#343846] dark:text-gray-300"
                              >
                                <ArrowUp className="h-3 w-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => moveSub(1)}
                                disabled={sIdx === (editingTab.subSections?.length || 0) - 1}
                                className="flex h-6 w-6 cursor-pointer items-center justify-center rounded border border-gray-200 text-gray-500 disabled:opacity-30 dark:border-[#343846] dark:text-gray-300"
                              >
                                <ArrowDown className="h-3 w-3" />
                              </button>
                              <button
                                type="button"
                                onClick={removeSub}
                                className="flex h-6 w-6 cursor-pointer items-center justify-center rounded border border-red-200 bg-red-50 text-red-600 dark:border-red-500/30 dark:bg-red-500/15 dark:text-red-400"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            </div>
                          </div>

                          <input
                            type="text"
                            maxLength={40}
                            value={sub.label}
                            onChange={(e) => updateSub({ label: e.target.value })}
                            placeholder="Label below tile (e.g. Class 12 Sem4)"
                            className="w-full rounded-lg border border-gray-300 bg-white px-2.5 py-1.5 text-xs text-[#111827] dark:border-[#343846] dark:bg-[#181A20] dark:text-white"
                          />

                          <div className="grid grid-cols-2 gap-2">
                            <input
                              type="text"
                              maxLength={12}
                              value={sub.badgeTop || ''}
                              onChange={(e) => updateSub({ badgeTop: e.target.value })}
                              placeholder="Top text (e.g. HS / 11)"
                              className="w-full rounded-lg border border-gray-300 bg-white px-2.5 py-1.5 text-xs text-[#111827] dark:border-[#343846] dark:bg-[#181A20] dark:text-white"
                            />
                            <input
                              type="text"
                              maxLength={16}
                              value={sub.badgeBottom || ''}
                              onChange={(e) => updateSub({ badgeBottom: e.target.value })}
                              placeholder="Bottom (e.g. Sem 4)"
                              className="w-full rounded-lg border border-gray-300 bg-white px-2.5 py-1.5 text-xs text-[#111827] dark:border-[#343846] dark:bg-[#181A20] dark:text-white"
                            />
                          </div>

                          <div className="grid grid-cols-2 gap-2">
                            <select
                              value={sub.icon || 'book'}
                              onChange={(e) =>
                                updateSub({ icon: e.target.value as CategoryIconName })
                              }
                              className="w-full rounded-lg border border-gray-300 bg-white px-2 py-1.5 text-xs text-[#111827] dark:border-[#343846] dark:bg-[#181A20] dark:text-white"
                            >
                              {ICON_OPTIONS.map((opt) => (
                                <option key={opt.value} value={opt.value}>
                                  Icon: {opt.label}
                                </option>
                              ))}
                            </select>
                            <input
                              type="url"
                              value={sub.imageUrl || ''}
                              onChange={(e) => updateSub({ imageUrl: e.target.value })}
                              placeholder="Image URL (optional)"
                              className="w-full rounded-lg border border-gray-300 bg-white px-2.5 py-1.5 text-xs text-[#111827] dark:border-[#343846] dark:bg-[#181A20] dark:text-white"
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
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
      {/* Payment Screenshot Viewer Modal */}
      {previewScreenshot && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Payment Screenshot"
        >
          <button
            type="button"
            onClick={() => setPreviewScreenshot(null)}
            className="fixed inset-0 bg-black/75 backdrop-blur-sm"
            aria-label="Close screenshot"
          />
          <div className="relative z-10 max-h-[90vh] max-w-lg overflow-hidden rounded-3xl bg-white p-3 shadow-2xl dark:bg-[#181A20]">
            <button
              type="button"
              onClick={() => setPreviewScreenshot(null)}
              aria-label="Close"
              className="absolute right-4 top-4 z-20 flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/80"
            >
              <X className="h-4 w-4" />
            </button>
            <img
              src={previewScreenshot}
              alt="Payment screenshot"
              className="max-h-[82vh] w-auto rounded-2xl object-contain"
            />
          </div>
        </div>
      )}
      {/* User View / Edit & Access Management Modal */}
      {editingUser && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-label="Edit user"
        >
          <button
            type="button"
            onClick={() => setEditingUser(null)}
            className="fixed inset-0 bg-black/55 backdrop-blur-[2px]"
            aria-label="Close"
          />
          <div className="animate-sheet-up relative z-10 max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-t-3xl bg-white p-6 shadow-2xl dark:bg-[#181A20] sm:rounded-3xl">
            <div className="flex items-center justify-between border-b border-gray-100 pb-3 dark:border-[#272A33]">
              <h2 className="text-lg font-extrabold text-[#111827] dark:text-white">
                User Details &amp; Access
              </h2>
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                aria-label="Close"
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-gray-100 text-gray-600 dark:bg-[#242731] dark:text-gray-300"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-5">
              {/* Profile Metadata */}
              <div className="flex items-center gap-3.5 rounded-2xl border border-amber-200/70 bg-amber-50/40 p-3.5 dark:border-[#2C2A22] dark:bg-[#141518]">
                {editingUser.photoUrl ? (
                  <img
                    src={editingUser.photoUrl}
                    alt={editingUser.name}
                    referrerPolicy="no-referrer"
                    className="h-12 w-12 shrink-0 rounded-full border border-amber-200 object-cover"
                  />
                ) : (
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-amber-200 text-base font-extrabold text-amber-900 dark:bg-amber-500/20 dark:text-amber-300">
                    {(editingUser.name || 'S')[0].toUpperCase()}
                  </div>
                )}
                <div className="min-w-0 flex-1 text-xs">
                  <p className="truncate font-bold text-[#111827] dark:text-white">
                    {editingUser.email || 'No email'}
                  </p>
                  <p className="mt-0.5 truncate font-mono text-[11px] text-gray-500 dark:text-gray-400">
                    UID: {editingUser.uid}
                  </p>
                  <p className="mt-0.5 text-[11px] text-gray-500 dark:text-gray-400">
                    Joined: {editingUser.joinedAtLabel} · Last login: {editingUser.lastLoginLabel}
                  </p>
                </div>
              </div>

              {/* Inline Action Feedback Banner */}
              {userActionMsg && (
                <div
                  className={`rounded-xl px-3.5 py-2.5 text-xs font-semibold ${
                    userActionMsg.type === 'ok'
                      ? 'border border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-200'
                      : 'border border-red-200 bg-red-50 text-red-700 dark:border-red-500/30 dark:bg-red-500/15 dark:text-red-300'
                  }`}
                >
                  {userActionMsg.text}
                </div>
              )}

              {/* Grant / Remove Unlocked Courses & PDFs (front and center!) */}
              <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/40 p-4 dark:border-emerald-500/25 dark:bg-emerald-500/5">
                <h3 className="text-sm font-extrabold text-[#111827] dark:text-white">
                  Grant / Remove PDFs &amp; Courses ({userEnrolledIds.length} unlocked)
                </h3>
                <p className="mt-0.5 text-[11px] text-gray-600 dark:text-gray-400">
                  Instantly unlock any item for free or remove access from this student.
                </p>

                <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                  <select
                    value={grantCourseId}
                    onChange={(e) => setGrantCourseId(e.target.value)}
                    className="min-w-0 flex-1 rounded-xl border border-gray-300 bg-white px-3 py-2.5 text-xs text-[#111827] dark:border-[#343846] dark:bg-[#12141A] dark:text-white"
                  >
                    <option value="">Select PDF or course to grant…</option>
                    {courses
                      .filter((c) => !userEnrolledIds.includes(c.id))
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          {isPdfProduct(c) ? '[PDF] ' : '[Course] '}
                          {c.title}
                        </option>
                      ))}
                  </select>
                  <button
                    type="button"
                    disabled={!grantCourseId || userBusy}
                    onClick={handleGrantCourse}
                    className="inline-flex h-10 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    {userBusy ? 'Working…' : 'Grant Access'}
                  </button>
                </div>

                <div className="mt-3 space-y-2">
                  {loadingUserEnrollments ? (
                    <p className="text-xs text-gray-500">Loading unlocked items…</p>
                  ) : userEnrolledIds.length === 0 ? (
                    <p className="rounded-xl bg-white/80 px-3 py-3 text-center text-xs text-gray-500 dark:bg-[#141518] dark:text-gray-400">
                      No unlocked PDFs or courses yet.
                    </p>
                  ) : (
                    userEnrolledIds.map((cid) => {
                      const matched = courses.find((c) => c.id === cid);
                      const isPdf = matched ? isPdfProduct(matched) : false;
                      return (
                        <div
                          key={cid}
                          className="flex items-center justify-between gap-2 rounded-xl border border-gray-200/80 bg-white px-3 py-2.5 text-xs dark:border-[#272A33] dark:bg-[#141518]"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-[#111827] dark:text-white">
                              {matched ? matched.title : cid}
                            </p>
                            <p className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                              {isPdf ? 'Unlocked PDF' : 'Enrolled Course'}
                            </p>
                          </div>
                          <button
                            type="button"
                            disabled={userBusy}
                            onClick={() => handleRevokeCourse(cid)}
                            className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-[11px] font-bold text-red-600 hover:bg-red-100 disabled:opacity-50 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-400"
                          >
                            <Trash2 className="h-3 w-3" />
                            Remove
                          </button>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Edit Name & Role */}
              <form onSubmit={handleSaveUser} className="space-y-3 border-t border-gray-100 pt-4 dark:border-[#272A33]">
                <h3 className="text-sm font-bold text-[#111827] dark:text-white">
                  Profile Details
                </h3>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs font-semibold text-gray-600 dark:text-gray-300">
                      Display Name
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={80}
                      value={userNameDraft}
                      onChange={(e) => setUserNameDraft(e.target.value)}
                      className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-sm text-[#111827] dark:border-[#343846] dark:bg-[#12141A] dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-gray-600 dark:text-gray-300">
                      Role
                    </label>
                    <select
                      value={userRoleDraft}
                      onChange={(e) => setUserRoleDraft(e.target.value as 'student' | 'admin')}
                      className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-sm text-[#111827] dark:border-[#343846] dark:bg-[#12141A] dark:text-white"
                    >
                      <option value="student">Student</option>
                      <option value="admin">Admin</option>
                    </select>
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={savingUser}
                  className="btn-yellow inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl px-5 text-xs font-bold disabled:opacity-60"
                >
                  <Check className="h-3.5 w-3.5" />
                  {savingUser ? 'Saving…' : 'Save User Changes'}
                </button>
              </form>

              {/* Matching Orders */}
              {(() => {
                const userOrders = orders.filter((o) => o.userId === editingUser.uid);
                return (
                  <div className="border-t border-gray-100 pt-4 dark:border-[#272A33]">
                    <h3 className="text-sm font-bold text-[#111827] dark:text-white">
                      Payment Orders ({userOrders.length})
                    </h3>
                    {userOrders.length === 0 ? (
                      <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
                        No payment orders from this user yet.
                      </p>
                    ) : (
                      <div className="mt-2 space-y-2">
                        {userOrders.map((ord) => (
                          <div
                            key={ord.id}
                            className="rounded-xl border border-gray-200/80 bg-white px-3 py-2 text-xs dark:border-[#272A33] dark:bg-[#141518]"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="truncate font-semibold text-[#111827] dark:text-white">
                                {ord.courseTitle}
                              </span>
                              <span
                                className={`shrink-0 rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ${
                                  ord.status === 'approved'
                                    ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300'
                                    : ord.status === 'rejected'
                                    ? 'bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-300'
                                    : 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300'
                                }`}
                              >
                                {ord.status}
                              </span>
                            </div>
                            <p className="mt-0.5 text-[11px] text-gray-500 dark:text-gray-400">
                              ₹{ord.amountINR} · UTR: {ord.utr} · {ord.createdAtLabel}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* Delete User Profile */}
              <div className="border-t border-gray-100 pt-4 dark:border-[#272A33]">
                {confirmDeleteUser ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-200 bg-red-50 p-3 dark:border-red-500/30 dark:bg-red-500/10">
                    <p className="text-xs font-semibold text-red-700 dark:text-red-300">
                      Remove this user profile permanently?
                    </p>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteUser(false)}
                        className="cursor-pointer rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs font-semibold text-gray-700 dark:border-[#343846] dark:bg-[#1E2028] dark:text-gray-200"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={userBusy}
                        onClick={handleDeleteUserProfile}
                        className="cursor-pointer rounded-lg bg-red-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-red-700 disabled:opacity-50"
                      >
                        {userBusy ? 'Deleting…' : 'Confirm Delete'}
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteUser(true)}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-red-200 px-4 py-2 text-xs font-bold text-red-600 hover:bg-red-50 dark:border-red-500/30 dark:text-red-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete User Profile
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Compact Helpline Box Editor Modal */}
      {editingHelplineIdx !== null &&
        settings.helplineCards &&
        settings.helplineCards[editingHelplineIdx] && (() => {
          const card = settings.helplineCards[editingHelplineIdx];
          const updateCard = (patch: Partial<HelplineCard>) => {
            const next = [...(settings.helplineCards || [])];
            next[editingHelplineIdx] = { ...next[editingHelplineIdx], ...patch };
            setSettings({ ...settings, helplineCards: next });
          };
          const removeCard = () => {
            const next = (settings.helplineCards || []).filter(
              (_, i) => i !== editingHelplineIdx
            );
            setSettings({ ...settings, helplineCards: next });
            setEditingHelplineIdx(null);
          };
          return (
            <div
              className="fixed inset-0 z-50 flex items-end justify-center sm:items-center"
              role="dialog"
              aria-modal="true"
            >
              <button
                type="button"
                onClick={() => setEditingHelplineIdx(null)}
                className="fixed inset-0 bg-black/55 backdrop-blur-[2px]"
                aria-label="Close"
              />
              <div className="animate-sheet-up relative z-10 max-h-[90vh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl dark:bg-[#181A20] sm:rounded-3xl">
                <div className="flex items-center justify-between border-b border-gray-100 pb-3 dark:border-[#272A33]">
                  <h3 className="text-base font-extrabold text-[#111827] dark:text-white">
                    Edit Helpline Box #{editingHelplineIdx + 1}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setEditingHelplineIdx(null)}
                    className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-gray-100 text-gray-600 dark:bg-[#242731] dark:text-gray-300"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="mt-4 space-y-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-gray-600 dark:text-gray-300">
                      Title / Label
                    </label>
                    <input
                      type="text"
                      maxLength={40}
                      placeholder="e.g. WhatsApp"
                      value={card.label}
                      onChange={(e) => updateCard({ label: e.target.value })}
                      className="w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-[#111827] dark:border-[#343846] dark:bg-[#12141A] dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-gray-600 dark:text-gray-300">
                      Subtitle (optional)
                    </label>
                    <input
                      type="text"
                      maxLength={48}
                      placeholder="e.g. Fast reply"
                      value={card.subtitle || ''}
                      onChange={(e) => updateCard({ subtitle: e.target.value })}
                      className="w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-[#111827] dark:border-[#343846] dark:bg-[#12141A] dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-gray-600 dark:text-gray-300">
                      Link / Number / Email
                    </label>
                    <input
                      type="text"
                      maxLength={320}
                      placeholder="e.g. 9775233336, https://t.me/..., or mail@site.com"
                      value={card.url}
                      onChange={(e) => updateCard({ url: e.target.value })}
                      className="w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-[#111827] dark:border-[#343846] dark:bg-[#12141A] dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-gray-600 dark:text-gray-300">
                      Fallback Icon
                    </label>
                    <select
                      value={card.icon || 'whatsapp'}
                      onChange={(e) =>
                        updateCard({ icon: e.target.value as HelplineCardIcon })
                      }
                      className="w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-[#111827] dark:border-[#343846] dark:bg-[#12141A] dark:text-white"
                    >
                      <option value="whatsapp">WhatsApp</option>
                      <option value="telegram">Telegram</option>
                      <option value="email">Email</option>
                      <option value="phone">Phone / Call</option>
                      <option value="support">Support Headset</option>
                      <option value="globe">Website / Other</option>
                    </select>
                  </div>
                  <ImageUploadField
                    label="Box Logo Image (optional square icon)"
                    value={card.logoUrl || ''}
                    onChange={(logoUrl) => updateCard({ logoUrl })}
                    aspect="square"
                    maxWidth={160}
                    maxHeight={160}
                    maxBytes={35_000}
                    helperText="Square PNG/JPG/WebP logo shown inside this box."
                  />
                </div>

                <div className="mt-5 flex items-center justify-between gap-2 border-t border-gray-100 pt-3 dark:border-[#272A33]">
                  <button
                    type="button"
                    onClick={removeCard}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-red-200 px-3.5 py-2 text-xs font-bold text-red-600 hover:bg-red-50 dark:border-red-500/30 dark:text-red-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingHelplineIdx(null)}
                    className="btn-yellow inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-5 py-2 text-xs font-bold"
                  >
                    <Check className="h-3.5 w-3.5" />
                    Done (Save Settings Next)
                  </button>
                </div>
              </div>
            </div>
          );
        })()}

      {/* Payment Demo Modal for YouTube Screen Recording */}
      <PaymentDemoModal
        course={demoActiveCourse}
        siteSettings={settings}
        paymentSettings={paymentSettings}
        verifyDelaySec={demoVerifyDelaySec}
        overrideAmountINR={
          demoOverrideAmount.trim() !== '' && Number(demoOverrideAmount) > 0
            ? Number(demoOverrideAmount)
            : null
        }
        demoCouponCode={demoCouponCode}
        demoDiscountINR={Number(demoDiscountINR) || 0}
        showEmailReceiptLine={demoShowEmailLine}
        demoEmail={demoEmail}
        onClose={() => setDemoActiveCourse(null)}
        onNotify={onNotify}
      />
    </div>
  );
}
