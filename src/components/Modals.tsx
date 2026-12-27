import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  Download,
  ExternalLink,
  Loader2,
  Lock,
  LogOut,
  Mail,
  MessageCircle,
  Package,
  Pencil,
  RefreshCw,
  ShieldCheck,
  Star,
  X,
} from 'lucide-react';
import { LEGAL_DOCS } from '../data/catalog';
import {
  claimUsedUtr,
  createPaymentOrder,
  DEFAULT_PAYMENT_SETTINGS,
  fetchUserOrders,
  formatReadableError,
  recordCouponRedemption,
  updateOwnUserName,
} from '../lib/firebase';
import type {
  CheckoutPayload,
  CourseItem,
  LegalDocKey,
  MockTestItem,
  PaymentOrder,
  PaymentSettings,
  SiteSettings,
  Testimonial,
  UserSession,
} from '../types';
import { isPdfProduct } from '../utils/courseType';
import { formatPrice } from '../utils/format';
import { parseGoogleDriveLinks } from '../utils/googleDrive';
import { ImageUploadField } from './ImageUploadField';
import { StyledQrCode } from './StyledQrCode';

/* ================= AUTH MODAL ================= */

interface AuthModalProps {
  open: boolean;
  user: UserSession | null;
  siteName?: string;
  courses?: CourseItem[];
  enrolledIds?: string[];
  onClose: () => void;
  onLogin: (session: UserSession) => void;
  onGoogleLogin?: () => Promise<void>;
  onLogout: () => void;
  onSelectCourse?: (course: CourseItem) => void;
  onOpenAdmin?: () => void;
  onProfileUpdated?: (name: string) => void;
}

export function AuthModal({
  open,
  user,
  siteName = '',
  courses = [],
  enrolledIds = [],
  onClose,
  onLogin,
  onGoogleLogin,
  onLogout,
  onSelectCourse,
  onOpenAdmin,
  onProfileUpdated,
}: AuthModalProps) {
  const [identifier, setIdentifier] = useState('');
  const [name, setName] = useState('');
  const [step, setStep] = useState<'identifier' | 'name'>('identifier');
  const [error, setError] = useState<string | null>(null);
  const [googleLoading, setGoogleLoading] = useState(false);

  // Signed-in profile state
  const [profileTab, setProfileTab] = useState<'library' | 'orders'>('library');
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState('');
  const [savingName, setSavingName] = useState(false);
  const [profileMsg, setProfileMsg] = useState<string | null>(null);
  const [myOrders, setMyOrders] = useState<PaymentOrder[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(false);

  useEffect(() => {
    if (!open || !user) return;
    setNameDraft(user.name || '');
    setEditingName(false);
    setProfileMsg(null);
    if (!user.uid) {
      setMyOrders([]);
      return;
    }
    let cancelled = false;
    setLoadingOrders(true);
    fetchUserOrders(user.uid)
      .then((list) => {
        if (!cancelled) setMyOrders(list);
      })
      .catch(() => {
        if (!cancelled) setMyOrders([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingOrders(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, user?.uid, user?.name]);

  const purchasedItems = useMemo(
    () => courses.filter((c) => enrolledIds.includes(c.id)),
    [courses, enrolledIds]
  );

  if (!open) return null;

  const resetAndClose = () => {
    setStep('identifier');
    setError(null);
    setEditingName(false);
    setProfileMsg(null);
    onClose();
  };

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = nameDraft.trim();
    if (!cleaned) {
      setProfileMsg('Name cannot be empty.');
      return;
    }
    setSavingName(true);
    setProfileMsg(null);
    try {
      if (user?.uid) {
        await updateOwnUserName(user.uid, cleaned);
      }
      onProfileUpdated?.(cleaned);
      setEditingName(false);
      setProfileMsg('Name saved!');
    } catch (err) {
      setProfileMsg(formatReadableError(err, 'Could not update name.'));
    } finally {
      setSavingName(false);
    }
  };

  const handleNext = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = identifier.trim();
    if (cleaned.length < 5) {
      setError('Please enter a valid email address or phone number.');
      return;
    }
    setError(null);
    setStep('name');
  };

  const handleGoogleClick = async () => {
    if (!onGoogleLogin) return;
    setGoogleLoading(true);
    setError(null);
    try {
      await onGoogleLogin();
      resetAndClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google Sign-In failed.');
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleComplete = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedName = name.trim() || identifier.trim().split('@')[0] || 'Student';
    onLogin({
      identifier: identifier.trim(),
      name: cleanedName,
      joinedAt: new Date().toLocaleDateString('en-IN'),
    });
    setIdentifier('');
    setName('');
    setStep('identifier');
    onClose();
  };

  const displayBrand = siteName.trim() || 'our learning portal';

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label="Account">
      <button
        type="button"
        onClick={resetAndClose}
        aria-label="Close account dialog"
        className="animate-fade-in fixed inset-0 bg-black/50 backdrop-blur-[2px]"
      />

      <div className="animate-sheet-up relative z-10 flex max-h-[90vh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl dark:bg-[#181A20] sm:rounded-3xl">
        <button
          type="button"
          onClick={resetAndClose}
          aria-label="Close"
          className="absolute right-4 top-4 z-20 flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-gray-100 text-gray-600 hover:bg-gray-200 dark:bg-[#242731] dark:text-gray-300"
        >
          <X className="h-4 w-4" />
        </button>

        {user ? (
          <div className="flex max-h-[90vh] flex-col overflow-y-auto p-6">
            <h2 className="pr-10 text-xl font-extrabold text-[#111827] dark:text-white">
              My Profile
            </h2>

            {/* User Header Card */}
            <div className="mt-4 rounded-2xl border border-amber-200/80 bg-amber-50/50 p-4 dark:border-[#2C2A22] dark:bg-[#141518]">
              <div className="flex items-start gap-3.5">
                {user.photoUrl ? (
                  <img
                    src={user.photoUrl}
                    alt={user.name}
                    referrerPolicy="no-referrer"
                    className="h-14 w-14 shrink-0 rounded-full border-2 border-amber-300 object-cover"
                  />
                ) : (
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-amber-400 to-yellow-500 text-xl font-extrabold text-[#111827]">
                    {(user.name || 'S').slice(0, 1).toUpperCase()}
                  </div>
                )}

                <div className="min-w-0 flex-1">
                  {editingName ? (
                    <form onSubmit={handleSaveName} className="space-y-2">
                      <input
                        type="text"
                        autoFocus
                        maxLength={80}
                        value={nameDraft}
                        onChange={(e) => setNameDraft(e.target.value)}
                        className="w-full rounded-lg border border-amber-300 bg-white px-2.5 py-1.5 text-sm font-semibold text-[#111827] focus:border-amber-500 focus:outline-none dark:border-[#3A3528] dark:bg-[#1E2028] dark:text-white"
                      />
                      <div className="flex gap-2">
                        <button
                          type="submit"
                          disabled={savingName}
                          className="btn-yellow cursor-pointer rounded-lg px-3 py-1 text-xs font-bold disabled:opacity-60"
                        >
                          {savingName ? 'Saving…' : 'Save'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingName(false);
                            setNameDraft(user.name);
                          }}
                          className="cursor-pointer rounded-lg border border-gray-200 px-3 py-1 text-xs font-semibold text-gray-600 dark:border-[#343846] dark:text-gray-300"
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  ) : (
                    <div className="flex items-center gap-2">
                      <p className="truncate text-base font-extrabold text-[#111827] dark:text-white">
                        {user.name}
                      </p>
                      <button
                        type="button"
                        onClick={() => setEditingName(true)}
                        aria-label="Edit display name"
                        className="flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-md text-amber-700 hover:bg-amber-100 dark:text-amber-300 dark:hover:bg-amber-500/20"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                  <p className="mt-0.5 truncate text-xs text-gray-600 dark:text-gray-400">
                    {user.email || user.identifier}
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px]">
                    <span
                      className={`rounded-md px-2 py-0.5 font-bold uppercase ${
                        user.role === 'admin'
                          ? 'bg-amber-200 text-amber-900 dark:bg-amber-500/25 dark:text-amber-200'
                          : 'bg-white text-gray-700 ring-1 ring-amber-200 dark:bg-[#23252E] dark:text-gray-300 dark:ring-[#343846]'
                      }`}
                    >
                      {user.role === 'admin' ? 'Admin' : 'Student'}
                    </span>
                    <span className="text-gray-500 dark:text-gray-400">
                      {user.joinedAt}
                    </span>
                  </div>
                </div>
              </div>
              {profileMsg && (
                <p className="mt-2.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                  {profileMsg}
                </p>
              )}
            </div>

            {/* Quick Summary Stats */}
            <div className="mt-3 grid grid-cols-2 gap-2.5">
              <div className="rounded-xl border border-gray-200/80 bg-gray-50/70 px-3 py-2.5 dark:border-[#272A33] dark:bg-[#141518]">
                <p className="text-[11px] font-medium text-gray-500 dark:text-gray-400">
                  Unlocked Items
                </p>
                <p className="text-lg font-extrabold tabular-nums text-[#111827] dark:text-white">
                  {purchasedItems.length}
                </p>
              </div>
              <div className="rounded-xl border border-gray-200/80 bg-gray-50/70 px-3 py-2.5 dark:border-[#272A33] dark:bg-[#141518]">
                <p className="text-[11px] font-medium text-gray-500 dark:text-gray-400">
                  Payment Orders
                </p>
                <p className="text-lg font-extrabold tabular-nums text-[#111827] dark:text-white">
                  {myOrders.length}
                </p>
              </div>
            </div>

            {/* Tabs */}
            <div className="mt-4 flex gap-1.5 rounded-xl bg-amber-100/70 p-1 dark:bg-[#121318]">
              <button
                type="button"
                onClick={() => setProfileTab('library')}
                className={`flex-1 cursor-pointer rounded-lg py-2 text-xs font-bold transition-colors ${
                  profileTab === 'library'
                    ? 'bg-white text-[#111827] shadow-sm dark:bg-[#23252E] dark:text-amber-300'
                    : 'text-gray-600 dark:text-gray-400'
                }`}
              >
                My PDFs &amp; Courses
              </button>
              <button
                type="button"
                onClick={() => setProfileTab('orders')}
                className={`flex-1 cursor-pointer rounded-lg py-2 text-xs font-bold transition-colors ${
                  profileTab === 'orders'
                    ? 'bg-white text-[#111827] shadow-sm dark:bg-[#23252E] dark:text-amber-300'
                    : 'text-gray-600 dark:text-gray-400'
                }`}
              >
                My Orders
              </button>
            </div>

            {/* Tab Content */}
            <div className="mt-3 space-y-2.5">
              {profileTab === 'library' ? (
                purchasedItems.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-gray-200 px-4 py-6 text-center dark:border-[#2C2F3A]">
                    <Package className="mx-auto h-7 w-7 text-gray-300 dark:text-gray-600" />
                    <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
                      No purchased PDFs or courses yet.
                    </p>
                  </div>
                ) : (
                  purchasedItems.map((item) => {
                    const isPdf = isPdfProduct(item);
                    const links = parseGoogleDriveLinks(item.pdfUrl);
                    return (
                      <div
                        key={item.id}
                        className="flex items-center justify-between gap-2 rounded-xl border border-amber-200/70 bg-white p-3 dark:border-[#2C2A22] dark:bg-[#141518]"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            if (onSelectCourse) {
                              onSelectCourse(item);
                            } else {
                              resetAndClose();
                            }
                          }}
                          className="min-w-0 flex-1 cursor-pointer text-left"
                        >
                          <p className="truncate text-xs font-bold text-[#111827] dark:text-white">
                            {item.title}
                          </p>
                          <p className="mt-0.5 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                            {isPdf ? 'Purchased PDF' : 'Enrolled Course'}
                          </p>
                        </button>
                        {links ? (
                          <a
                            href={links.downloadUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-700"
                          >
                            <Download className="h-3 w-3" />
                            PDF
                          </a>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              if (onSelectCourse) {
                                onSelectCourse(item);
                              } else {
                                resetAndClose();
                              }
                            }}
                            className="shrink-0 cursor-pointer rounded-lg bg-amber-100 px-2.5 py-1.5 text-[11px] font-bold text-amber-900 dark:bg-amber-500/20 dark:text-amber-300"
                          >
                            Open
                          </button>
                        )}
                      </div>
                    );
                  })
                )
              ) : loadingOrders ? (
                <p className="py-5 text-center text-xs text-gray-500">Loading your orders…</p>
              ) : myOrders.length === 0 ? (
                <p className="rounded-xl border border-dashed border-gray-200 px-4 py-6 text-center text-xs text-gray-500 dark:border-[#2C2F3A] dark:text-gray-400">
                  No payment orders found yet.
                </p>
              ) : (
                myOrders.map((ord) => (
                  <div
                    key={ord.id}
                    className="rounded-xl border border-gray-200/80 bg-white p-3 text-xs dark:border-[#272A33] dark:bg-[#141518]"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-bold text-[#111827] dark:text-white">{ord.courseTitle}</p>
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
                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-gray-500 dark:text-gray-400">
                      <span className="font-bold text-[#111827] dark:text-gray-200">
                        ₹{ord.amountINR}
                      </span>
                      {ord.orderRef && <span className="font-mono">{ord.orderRef}</span>}
                      {ord.utr && <span className="font-mono">UTR: {ord.utr}</span>}
                    </div>
                    <p className="mt-1 text-[10px] text-gray-400">{ord.createdAtLabel}</p>
                  </div>
                ))
              )}
            </div>

            <div className="mt-5 flex flex-col gap-2">
              {user.role === 'admin' && onOpenAdmin && (
                <button
                  type="button"
                  onClick={onOpenAdmin}
                  className="btn-yellow flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl text-sm font-bold"
                >
                  <ShieldCheck className="h-4 w-4" />
                  Open Admin Panel
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  onLogout();
                  resetAndClose();
                }}
                className="flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-red-600 text-sm font-bold text-white hover:bg-red-700"
              >
                <LogOut className="h-4 w-4" />
                Sign out
              </button>
            </div>
          </div>
        ) : step === 'identifier' ? (
          <form onSubmit={handleNext}>
            <h2 className="text-center text-2xl font-extrabold text-[#111827] dark:text-white">
              Welcome
            </h2>
            <p className="mt-1.5 text-center text-sm text-gray-600 dark:text-gray-400">
              Enter your email or phone number to get started.
            </p>

            {onGoogleLogin && (
              <>
                <button
                  type="button"
                  disabled={googleLoading}
                  onClick={handleGoogleClick}
                  className="mt-5 flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-gray-300 bg-white text-sm font-bold text-[#111827] transition-colors hover:bg-gray-50 disabled:opacity-60 dark:border-[#343846] dark:bg-[#12141A] dark:text-white dark:hover:bg-[#22252E]"
                >
                  {googleLoading ? 'Connecting…' : 'Continue with Google'}
                </button>
                <div className="my-4 flex items-center gap-3 text-xs text-gray-400">
                  <span className="h-px flex-1 bg-gray-200 dark:bg-[#272A33]" />
                  <span>or</span>
                  <span className="h-px flex-1 bg-gray-200 dark:bg-[#272A33]" />
                </div>
              </>
            )}

            <div className={onGoogleLogin ? '' : 'mt-6'}>
              <label
                htmlFor="auth-identifier"
                className="mb-1.5 block text-sm font-semibold text-[#111827] dark:text-gray-200"
              >
                Phone number / Email
              </label>
              <input
                id="auth-identifier"
                type="text"
                autoFocus
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="Enter your email or phone number"
                className="w-full rounded-xl border border-gray-300 bg-white px-4 py-3 text-sm text-[#111827] placeholder:text-gray-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-[#343846] dark:bg-[#12141A] dark:text-white"
              />
              <p className="mt-1.5 text-xs text-gray-500 dark:text-gray-400">
                Please add country code if you are a user outside of India
              </p>
              {error && <p className="mt-2 text-xs font-medium text-red-600">{error}</p>}
            </div>

            <button
              type="submit"
              className="btn-yellow mt-6 h-12 w-full cursor-pointer rounded-xl text-sm font-bold"
            >
              Next
            </button>
          </form>
        ) : (
          <form onSubmit={handleComplete}>
            <h2 className="text-center text-2xl font-extrabold text-[#111827] dark:text-white">
              Complete Profile
            </h2>
            <p className="mt-1.5 text-center text-sm text-gray-600 dark:text-gray-400">
              Hi! What should we call you on {displayBrand}?
            </p>

            <div className="mt-6">
              <label
                htmlFor="auth-name"
                className="mb-1.5 block text-sm font-semibold text-[#111827] dark:text-gray-200"
              >
                Full Name
              </label>
              <input
                id="auth-name"
                type="text"
                autoFocus
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Akash Roy"
                className="w-full rounded-xl border border-gray-300 bg-white px-4 py-3 text-sm text-[#111827] placeholder:text-gray-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-[#343846] dark:bg-[#12141A] dark:text-white"
              />
            </div>

            <div className="mt-6 flex gap-2.5">
              <button
                type="button"
                onClick={() => setStep('identifier')}
                className="h-12 flex-1 cursor-pointer rounded-xl border border-gray-200 text-sm font-semibold text-gray-700 hover:bg-gray-50 dark:border-[#343846] dark:text-gray-200 dark:hover:bg-[#22252E]"
              >
                Back
              </button>
              <button
                type="submit"
                className="btn-yellow h-12 flex-[2] cursor-pointer rounded-xl text-sm font-bold"
              >
                Continue
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

/* ================= REVIEW MODAL ================= */

interface ReviewModalProps {
  open: boolean;
  siteName?: string;
  defaultName?: string;
  onClose: () => void;
  onSubmit: (review: Testimonial) => void;
}

export function ReviewModal({
  open,
  siteName = '',
  defaultName = '',
  onClose,
  onSubmit,
}: ReviewModalProps) {
  const [name, setName] = useState(defaultName);
  const [role, setRole] = useState('Class 12 Student');
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!comment.trim()) return;
    onSubmit({
      id: `t-${Date.now()}`,
      name: name.trim() || 'Student',
      role: role.trim() || 'Learner',
      rating,
      comment: comment.trim(),
      createdAt: 'Just now',
    });
    setComment('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label="Add review">
      <button type="button" onClick={onClose} className="animate-fade-in fixed inset-0 bg-black/50 backdrop-blur-[2px]" aria-label="Close" />
      <form
        onSubmit={handleSubmit}
        className="animate-sheet-up relative z-10 w-full max-w-md rounded-t-3xl bg-white p-6 shadow-2xl dark:bg-[#181A20] sm:rounded-3xl"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-extrabold text-[#111827] dark:text-white">
            Add Testimonial
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-gray-100 text-gray-600 dark:bg-[#242731] dark:text-gray-300"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-4">
          <div>
            <span className="mb-1.5 block text-xs font-semibold text-gray-600 dark:text-gray-300">
              Rating
            </span>
            <div className="flex gap-1.5">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setRating(star)}
                  aria-label={`Rate ${star} stars`}
                  className="cursor-pointer p-1"
                >
                  <Star
                    className={`h-6 w-6 ${
                      star <= rating
                        ? 'fill-amber-400 text-amber-400'
                        : 'text-gray-300 dark:text-gray-600'
                    }`}
                  />
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-gray-600 dark:text-gray-300">
                Your Name
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your name"
                className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2.5 text-sm text-[#111827] focus:border-blue-600 focus:outline-none dark:border-[#343846] dark:bg-[#12141A] dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-gray-600 dark:text-gray-300">
                Batch / Class
              </label>
              <input
                type="text"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                placeholder="e.g., Class 12 Student"
                className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2.5 text-sm text-[#111827] focus:border-blue-600 focus:outline-none dark:border-[#343846] dark:bg-[#12141A] dark:text-white"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-gray-600 dark:text-gray-300">
              Your Review
            </label>
            <textarea
              required
              rows={3}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder={`Share how ${siteName.trim() || 'we'} helped you...`}
              className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2.5 text-sm text-[#111827] focus:border-blue-600 focus:outline-none dark:border-[#343846] dark:bg-[#12141A] dark:text-white"
            />
          </div>
        </div>

        <button
          type="submit"
          className="btn-yellow mt-5 h-11 w-full cursor-pointer rounded-xl text-sm font-bold"
        >
          Post Review
        </button>
      </form>
    </div>
  );
}

/* ================= CHECKOUT MODAL (GATEWAY UI) ================= */

interface CheckoutModalProps {
  payload: CheckoutPayload | null;
  paymentSettings?: PaymentSettings;
  siteSettings?: SiteSettings;
  siteName?: string;
  user?: UserSession | null;
  onOpenAuth?: () => void;
  onClose: () => void;
  onConfirmEnroll: (courseIds: string[]) => void;
}

type CheckoutStep = 'pay' | 'success' | 'pending';
type UtrCheckState = 'idle' | 'checking' | 'not_found' | 'mismatch' | 'duplicate' | 'error';

function formatCountdown(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function generateOrderRef(): string {
  const alphabet = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  let code = '';
  for (let i = 0; i < 6; i += 1) {
    code += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return `FL-${code}`;
}

function buildSummaryTitle(courses: CourseItem[]): string {
  if (courses.length === 0) return 'Course';
  if (courses.length === 1) return courses[0].title.slice(0, 140);
  return `${courses[0].title.slice(0, 90)} + ${courses.length - 1} more`.slice(0, 140);
}

export function CheckoutModal({
  payload,
  paymentSettings = DEFAULT_PAYMENT_SETTINGS,
  siteSettings,
  siteName = 'Friendly Learning',
  user,
  onOpenAuth,
  onClose,
  onConfirmEnroll,
}: CheckoutModalProps) {
  const [step, setStep] = useState<CheckoutStep>('pay');
  const [secondsLeft, setSecondsLeft] = useState(600);
  const [copiedUpi, setCopiedUpi] = useState(false);
  const [copiedOrderRef, setCopiedOrderRef] = useState(false);
  const [orderRef, setOrderRef] = useState('');
  const [startedAt, setStartedAt] = useState(0);
  const [showManualUtr, setShowManualUtr] = useState(false);
  const [autoChecking, setAutoChecking] = useState(false);
  const [autoCheckCount, setAutoCheckCount] = useState(0);
  const [autoStatusNote, setAutoStatusNote] = useState<string | null>(null);
  const [utr, setUtr] = useState('');
  const [utrCheckState, setUtrCheckState] = useState<UtrCheckState>('idle');
  const [utrCheckMessage, setUtrCheckMessage] = useState<string | null>(null);
  const [payerNote, setPayerNote] = useState('');
  const [screenshotUrl, setScreenshotUrl] = useState('');
  const [submittingPending, setSubmittingPending] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [orderId, setOrderId] = useState<string | null>(null);
  const [usedUtrs, setUsedUtrs] = useState<string[]>([]);
  const [mismatchAlert, setMismatchAlert] = useState<{
    message: string;
    expectedAmount: number;
    receivedAmount: number;
    extractedUtr?: string;
  } | null>(null);
  const [emailStatus, setEmailStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const [emailNote, setEmailNote] = useState<string | null>(null);
  const verifyingRef = useRef(false);
  const checkAutoPaymentRef = useRef<(manualTrigger?: boolean) => Promise<void>>(async () => {});
  const lastAutoCheckedUtrRef = useRef('');

  const items = useMemo(() => payload?.courses ?? [], [payload]);
  const primaryCourse = items[0] ?? null;
  const itemIds = useMemo(() => items.map((c) => c.id), [items]);
  const itemTitles = useMemo(() => items.map((c) => c.title.slice(0, 140)), [items]);
  const summaryTitle = useMemo(() => buildSummaryTitle(items), [items]);

  const upiId = paymentSettings.upiId.trim();
  const payeeName = paymentSettings.payeeName.trim() || siteName;
  const rawSupportContact =
    paymentSettings.supportMobile ||
    siteSettings?.contactWhatsapp ||
    siteSettings?.helplinePrimary ||
    '';
  const supportDigits = rawSupportContact.replace(/[^0-9]/g, '');
  const supportPhone = supportDigits.length === 10 ? `91${supportDigits}` : supportDigits;
  const supportEmail = (siteSettings?.contactEmail || '').trim();
  const supportTelegram = (siteSettings?.contactTelegramUrl || '').trim();
  const tickColor = /^#[0-9a-fA-F]{6}$/.test((paymentSettings.successTickColor || '').trim())
    ? (paymentSettings.successTickColor || '#10b981').trim()
    : '#10b981';
  const endpoint = (paymentSettings.verifyEndpointUrl || '').trim();
  const receiptEndpoint = /\/verify-payment\/?$/i.test(endpoint)
    ? endpoint.replace(/\/verify-payment\/?$/i, '/send-receipt')
    : '';
  const recipientEmail = useMemo(() => {
    const candidate = (user?.email || user?.identifier || '').trim();
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(candidate) ? candidate : '';
  }, [user]);
  const canAutoPoll = Boolean(
    payload &&
      primaryCourse &&
      payload.finalINR > 0 &&
      upiId &&
      user?.uid &&
      paymentSettings.autoVerifyEnabled &&
      /^https?:\/\//i.test(endpoint)
  );
  const isExpired = secondsLeft <= 0;

  const triggerReceiptEmail = useCallback(
    async (params: { orderId: string; orderRef: string; utr: string }) => {
      if (!payload || !primaryCourse || !receiptEndpoint || !recipientEmail) return;
      setEmailStatus('sending');
      setEmailNote(`Sending invoice to ${recipientEmail}…`);
      try {
        const resp = await fetch(receiptEndpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            toEmail: recipientEmail,
            userName: user?.name || 'Student',
            siteName: payeeName,
            courseTitle: summaryTitle,
            amountINR: payload.finalINR,
            orderId: params.orderId,
            orderRef: params.orderRef,
            utr: params.utr,
            pdfUrl: primaryCourse.pdfUrl || '',
            supportPhone,
            isPdf: isPdfProduct(primaryCourse),
            items: items.map((c) => ({
              title: c.title,
              pdfUrl: c.pdfUrl || '',
              isPdf: isPdfProduct(c),
            })),
          }),
        });
        if (!resp.ok) {
          setEmailStatus('error');
          setEmailNote('Could not send invoice email automatically.');
          return;
        }
        const data = (await resp.json()) as { status?: string; message?: string };
        if (data.status === 'sent') {
          setEmailStatus('sent');
          setEmailNote(data.message || `Invoice sent to ${recipientEmail}`);
        } else {
          setEmailStatus('error');
          setEmailNote(data.message || 'Could not send invoice email right now.');
        }
      } catch {
        setEmailStatus('error');
        setEmailNote('Email server unreachable right now.');
      }
    },
    [payload, primaryCourse, items, summaryTitle, receiptEndpoint, recipientEmail, user?.name, payeeName, supportPhone]
  );

  useEffect(() => {
    if (!payload) return;
    setStep('pay');
    setSecondsLeft(600);
    setOrderRef(generateOrderRef());
    setStartedAt(Date.now());
    setShowManualUtr(!paymentSettings.autoVerifyEnabled || !/^https?:\/\//i.test(endpoint));
    setAutoChecking(false);
    setAutoCheckCount(0);
    setAutoStatusNote(null);
    setUtr('');
    setUtrCheckState('idle');
    setUtrCheckMessage(null);
    setPayerNote('');
    setScreenshotUrl('');
    setSubmittingPending(false);
    setStatusMessage(null);
    setErrorMsg(null);
    setOrderId(null);
    setMismatchAlert(null);
    setEmailStatus('idle');
    setEmailNote(null);
    setCopiedUpi(false);
    setCopiedOrderRef(false);
    verifyingRef.current = false;
    lastAutoCheckedUtrRef.current = '';
  }, [payload, paymentSettings.autoVerifyEnabled, endpoint]);

  // Load this student's own prior UTRs so the same email is never matched twice
  useEffect(() => {
    if (!payload || !user?.uid) {
      setUsedUtrs([]);
      return;
    }
    let cancelled = false;
    fetchUserOrders(user.uid)
      .then((list) => {
        if (cancelled) return;
        setUsedUtrs(list.map((o) => o.utr.toUpperCase()).filter(Boolean));
      })
      .catch(() => {
        if (!cancelled) setUsedUtrs([]);
      });
    return () => {
      cancelled = true;
    };
  }, [payload, user?.uid]);

  useEffect(() => {
    if (!payload || step !== 'pay' || payload.finalINR <= 0) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [payload, step]);

  const completeVerifiedPurchase = useCallback(
    async (params: {
      finalUtr: string;
      verifyMessage: string;
      successMessage: string;
    }) => {
      if (!payload || !primaryCourse || !user?.uid) return;
      setMismatchAlert(null);
      const createdId = await createPaymentOrder({
        orderRef,
        userId: user.uid,
        userName: user.name || 'Student',
        userEmail: user.email || user.identifier || '',
        courseId: primaryCourse.id,
        courseTitle: summaryTitle,
        courseIds: itemIds,
        courseTitles: itemTitles,
        amountINR: payload.finalINR,
        currency: payload.currency,
        couponCode: payload.couponCode || undefined,
        utr: params.finalUtr,
        payerNote: payerNote.trim() || undefined,
        screenshotUrl: screenshotUrl || undefined,
        verifyMessage: params.verifyMessage,
      });
      if (payload.couponCode) {
        void recordCouponRedemption(user.uid, payload.couponCode);
      }
      setOrderId(createdId);
      setUtr(params.finalUtr);
      onConfirmEnroll(itemIds);
      setStatusMessage(params.successMessage);
      setStep('success');
      void triggerReceiptEmail({ orderId: createdId, orderRef, utr: params.finalUtr });
    },
    [
      payload,
      primaryCourse,
      user,
      orderRef,
      summaryTitle,
      itemIds,
      itemTitles,
      payerNote,
      screenshotUrl,
      onConfirmEnroll,
      triggerReceiptEmail,
    ]
  );

  const checkAutoPayment = useCallback(
    async (manualTrigger = false) => {
      if (!payload || !primaryCourse || !canAutoPoll || !user?.uid || !orderRef) return;
      if (step !== 'pay') return;
      if (verifyingRef.current) {
        if (manualTrigger) {
          setAutoStatusNote('Already checking Gmail right now — please wait a second…');
        }
        return;
      }
      verifyingRef.current = true;
      setAutoChecking(true);
      if (manualTrigger) {
        setErrorMsg(null);
      }

      try {
        const isAppsScript = /script\.google\.com/i.test(endpoint);
        const resp = await fetch(endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': isAppsScript ? 'text/plain;charset=utf-8' : 'application/json',
          },
          body: JSON.stringify({
            orderRef,
            amount: payload.finalINR,
            startedAt,
            excludeUtrs: usedUtrs,
          }),
        });
        setAutoCheckCount((c) => c + 1);
        if (!resp.ok) {
          setAutoStatusNote('Backend busy — retrying automatically in a few seconds.');
          return;
        }
        const data = (await resp.json()) as {
          status?: string;
          message?: string;
          extractedUtr?: string;
          matchType?: string;
          expectedAmount?: number;
          receivedAmount?: number;
        };

        if (data.status === 'verified') {
          const capturedUtr = (data.extractedUtr || orderRef).toUpperCase().replace(/[^A-Z0-9]/g, '');
          const finalUtr =
            capturedUtr.length >= 6 ? capturedUtr : orderRef.replace(/[^A-Z0-9]/g, '');
          const claimResult = await claimUsedUtr({
            utr: finalUtr,
            userId: user.uid,
            courseId: primaryCourse.id,
            orderRef,
          });
          if (claimResult === 'duplicate') {
            setUsedUtrs((prev) => (prev.includes(finalUtr) ? prev : [...prev, finalUtr]));
            setAutoStatusNote(
              `Skipped already-used UTR (${finalUtr}) — waiting for a fresh payment.`
            );
            return;
          }
          await completeVerifiedPurchase({
            finalUtr,
            verifyMessage:
              data.matchType === 'order_ref'
                ? `Auto-verified by Order ID (${orderRef})`
                : `Auto-verified by FamPay email (UTR: ${finalUtr})`,
            successMessage:
              data.message || `Payment detected automatically! Order ${orderRef} unlocked.`,
          });
        } else if (data.status === 'amount_mismatch') {
          const received = Number(data.receivedAmount ?? 0);
          const expected = Number(data.expectedAmount ?? payload.finalINR);
          setMismatchAlert({
            message:
              data.message ||
              `Amount mismatch alert: Received ₹${received}, expected ₹${expected}. Payment cannot be unlocked.`,
            expectedAmount: expected,
            receivedAmount: received,
            extractedUtr: data.extractedUtr,
          });
          setAutoStatusNote(`Blocked: received ₹${received} instead of ₹${expected}.`);
        } else if (data.status === 'not_configured') {
          setAutoStatusNote(
            'Auto-verify backend not configured yet — enter UTR below or add Gmail env vars in Netlify.'
          );
          setShowManualUtr(true);
        } else if (data.status === 'error') {
          setAutoStatusNote(data.message || 'Could not reach Gmail right now — retrying.');
        } else {
          setAutoStatusNote(
            `Listening for payment email for Order ${orderRef}…`
          );
        }
      } catch {
        if (manualTrigger) {
          setAutoStatusNote('Auto-verify server unreachable — you can verify by UTR below.');
        }
      } finally {
        setAutoChecking(false);
        verifyingRef.current = false;
      }
    },
    [
      payload,
      primaryCourse,
      canAutoPoll,
      user,
      orderRef,
      step,
      endpoint,
      startedAt,
      usedUtrs,
      completeVerifiedPurchase,
    ]
  );

  // Keep latest checker in a ref so the polling timer NEVER resets on re-renders
  useEffect(() => {
    checkAutoPaymentRef.current = checkAutoPayment;
  }, [checkAutoPayment]);

  // Fast 2.5-second polling + immediate check on returning from GPay/PhonePe/FamPay
  useEffect(() => {
    if (!canAutoPoll || step !== 'pay' || isExpired || mismatchAlert) return;

    const initialTimer = window.setTimeout(() => {
      void checkAutoPaymentRef.current(false);
    }, 900);

    const interval = window.setInterval(() => {
      void checkAutoPaymentRef.current(false);
    }, 2500);

    const triggerOnReturn = () => {
      if (document.visibilityState === 'visible') {
        void checkAutoPaymentRef.current(false);
      }
    };
    window.addEventListener('focus', triggerOnReturn);
    document.addEventListener('visibilitychange', triggerOnReturn);

    return () => {
      window.clearTimeout(initialTimer);
      window.clearInterval(interval);
      window.removeEventListener('focus', triggerOnReturn);
      document.removeEventListener('visibilitychange', triggerOnReturn);
    };
  }, [canAutoPoll, step, isExpired, mismatchAlert]);

  const verifyUtrLive = useCallback(
    async (rawUtr: string, isManualClick = false) => {
      if (!payload || !primaryCourse) return;
      const cleanUtr = rawUtr.trim().replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
      if (cleanUtr.length < 6) {
        if (isManualClick) {
          setErrorMsg('Please enter the 12-digit UTR / Reference number from your payment app.');
        }
        return;
      }
      if (!user?.uid) {
        setErrorMsg('Please sign in with Google first so your purchase is saved to your account.');
        return;
      }
      if (!canAutoPoll) {
        setUtrCheckState('not_found');
        setUtrCheckMessage('Auto-verification is unavailable — tap "Save as Pending for Admin" below.');
        return;
      }
      if (verifyingRef.current && !isManualClick) return;
      verifyingRef.current = true;
      setUtrCheckState('checking');
      setUtrCheckMessage(`Checking Gmail for UTR ${cleanUtr}…`);
      setErrorMsg(null);
      lastAutoCheckedUtrRef.current = cleanUtr;

      try {
        const isAppsScript = /script\.google\.com/i.test(endpoint);
        const resp = await fetch(endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': isAppsScript ? 'text/plain;charset=utf-8' : 'application/json',
          },
          body: JSON.stringify({
            utr: cleanUtr,
            orderRef,
            amount: payload.finalINR,
          }),
        });

        if (!resp.ok) {
          setUtrCheckState('error');
          setUtrCheckMessage('Verification server is busy right now. Please tap Retry Check.');
          return;
        }

        const data = (await resp.json()) as {
          status?: string;
          message?: string;
          expectedAmount?: number;
          receivedAmount?: number;
          extractedUtr?: string;
        };

        if (data.status === 'verified') {
          const claimResult = await claimUsedUtr({
            utr: cleanUtr,
            userId: user.uid,
            courseId: primaryCourse.id,
            orderRef,
          });
          if (claimResult === 'duplicate') {
            setUtrCheckState('duplicate');
            const dupMsg = `Duplicate UTR Alert: ${cleanUtr} has already been used to unlock another order. Please make a fresh payment.`;
            setUtrCheckMessage(dupMsg);
            setErrorMsg(dupMsg);
            return;
          }
          await completeVerifiedPurchase({
            finalUtr: cleanUtr,
            verifyMessage: `Auto-verified via UTR (${cleanUtr}) — unlocked`,
            successMessage: data.message || `Payment verified via UTR (${cleanUtr})! Unlocked now.`,
          });
        } else if (data.status === 'amount_mismatch') {
          const received = Number(data.receivedAmount ?? 0);
          const expected = Number(data.expectedAmount ?? payload.finalINR);
          const alertText =
            data.message ||
            `FRAUD ALERT: Expected ₹${expected}, received ₹${received}.`;
          setMismatchAlert({
            message: alertText,
            expectedAmount: expected,
            receivedAmount: received,
            extractedUtr: data.extractedUtr || cleanUtr,
          });
          setUtrCheckState('mismatch');
          setUtrCheckMessage(alertText);
          setErrorMsg(alertText);
        } else if (data.status === 'not_configured') {
          setUtrCheckState('not_found');
          setUtrCheckMessage(
            'Auto-verify backend not configured — tap "Save as Pending for Admin" below.'
          );
        } else if (data.status === 'error') {
          setUtrCheckState('error');
          setUtrCheckMessage(data.message || 'Could not reach Gmail right now. Please retry.');
        } else {
          setUtrCheckState('not_found');
          setUtrCheckMessage(
            `UTR ${cleanUtr} not found in inbox yet (emails can take 10–30s). Tap "Retry Check" or save as pending for admin.`
          );
        }
      } catch {
        setUtrCheckState('error');
        setUtrCheckMessage('Server unreachable right now. Please tap Retry Check or save as pending.');
      } finally {
        verifyingRef.current = false;
      }
    },
    [payload, primaryCourse, user, canAutoPoll, endpoint, orderRef, completeVerifiedPurchase]
  );

  // Auto-check Gmail 600ms after student finishes typing/pasting a 12+ character UTR
  useEffect(() => {
    if (!showManualUtr || !canAutoPoll || step !== 'pay') return;
    const cleanUtr = utr.trim().replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
    if (cleanUtr.length < 12 || cleanUtr === lastAutoCheckedUtrRef.current) return;
    const timer = window.setTimeout(() => {
      void verifyUtrLive(cleanUtr, false);
    }, 600);
    return () => window.clearTimeout(timer);
  }, [utr, showManualUtr, canAutoPoll, step, verifyUtrLive]);

  const upiUri = useMemo(() => {
    if (!payload || !primaryCourse || !upiId) return '';
    const params = new URLSearchParams({
      pa: upiId,
      pn: payeeName,
      cu: 'INR',
      tn: orderRef || primaryCourse.title.slice(0, 32),
    });
    return `upi://pay?${params.toString()}`;
  }, [payload, primaryCourse, upiId, payeeName, orderRef]);

  if (!payload || !primaryCourse) return null;

  const isFree = payload.finalINR <= 0;
  const isMulti = items.length > 1;
  const anyPdf = items.some((c) => isPdfProduct(c) || Boolean(c.pdfUrl));
  const pdfDownloads = items
    .map((c) => ({ course: c, links: parseGoogleDriveLinks(c.pdfUrl) }))
    .filter((entry): entry is { course: CourseItem; links: NonNullable<ReturnType<typeof parseGoogleDriveLinks>> } =>
      Boolean(entry.links)
    );

  const handleCopyUpi = async () => {
    if (!upiId) return;
    try {
      await navigator.clipboard.writeText(upiId);
      setCopiedUpi(true);
      window.setTimeout(() => setCopiedUpi(false), 1800);
    } catch {
      setCopiedUpi(false);
    }
  };

  const handleCopyOrderRef = async () => {
    if (!orderRef) return;
    try {
      await navigator.clipboard.writeText(orderRef);
      setCopiedOrderRef(true);
      window.setTimeout(() => setCopiedOrderRef(false), 1800);
    } catch {
      setCopiedOrderRef(false);
    }
  };

  const handleFreeUnlock = () => {
    onConfirmEnroll(itemIds);
    setStep('success');
    setStatusMessage(
      isMulti
        ? `${items.length} items unlocked for free!`
        : 'Unlocked for free! Enjoy your learning resource.'
    );
  };

  const handleSaveAsPending = async () => {
    setErrorMsg(null);
    const cleanUtr = utr.trim().replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
    if (cleanUtr.length < 6) {
      setErrorMsg('Please enter the 12-digit UTR / Reference number from your payment app.');
      return;
    }
    if (!user?.uid) {
      setErrorMsg('Please sign in with Google first so your order can be saved.');
      return;
    }
    setSubmittingPending(true);
    try {
      const createdId = await createPaymentOrder({
        orderRef,
        userId: user.uid,
        userName: user.name || 'Student',
        userEmail: user.email || user.identifier || '',
        courseId: primaryCourse.id,
        courseTitle: summaryTitle,
        courseIds: itemIds,
        courseTitles: itemTitles,
        amountINR: payload.finalINR,
        currency: payload.currency,
        couponCode: payload.couponCode || undefined,
        utr: cleanUtr,
        payerNote: payerNote.trim() || undefined,
        screenshotUrl: screenshotUrl || undefined,
        verifyMessage:
          utrCheckState === 'not_found'
            ? `UTR ${cleanUtr} not yet detected — saved for admin approval`
            : 'Submitted manually — waiting for admin verification',
      });
      setOrderId(createdId);
      setStatusMessage(
        'Your order and UTR have been saved for quick admin verification. You will be unlocked once approved.'
      );
      setStep('pending');
    } catch (err) {
      setErrorMsg(formatReadableError(err, 'Could not submit payment order. Please try again.'));
    } finally {
      setSubmittingPending(false);
    }
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (canAutoPoll) {
      await verifyUtrLive(utr, true);
    } else {
      await handleSaveAsPending();
    }
  };

  const whatsappHelpUrl = supportPhone
    ? `https://wa.me/${supportPhone}?text=${encodeURIComponent(
        `Hi ${payeeName}, I paid ₹${payload.finalINR} for "${summaryTitle}". Order ID: ${orderRef}${
          utr ? `, UTR: ${utr}` : ''
        }. Please verify.`
      )}`
    : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-label="Secure Payment Checkout"
    >
      <button
        type="button"
        onClick={onClose}
        className="animate-fade-in fixed inset-0 bg-black/60 backdrop-blur-[2px]"
        aria-label="Close"
      />

      <div
        className={`animate-sheet-up relative z-10 flex max-h-[93vh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl shadow-2xl sm:rounded-3xl ${
          step === 'success' ? 'bg-white text-[#111827]' : 'bg-white dark:bg-[#16181F]'
        }`}
      >
        {/* Gateway Branded Header (hidden on pure-white success screen) */}
        {step !== 'success' && (
          <div className="relative bg-gradient-to-r from-[#111827] via-[#1F2433] to-[#2A2414] px-5 py-4 text-white">
            <button
              type="button"
              onClick={onClose}
              aria-label="Close checkout"
              className="absolute right-3.5 top-3.5 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-white/10 text-white/80 transition-colors hover:bg-white/20"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-amber-300">
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>{payeeName} · Secure UPI Pay</span>
            </div>

            <div className="mt-2 flex items-end justify-between gap-3 pr-7">
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-white/95">
                  {summaryTitle}
                </p>
                <div className="flex flex-wrap items-center gap-x-2 text-[11px]">
                  {isMulti && (
                    <span className="font-semibold text-amber-200">
                      {items.length} items in bundle
                    </span>
                  )}
                  {payload.couponCode && (
                    <span className="font-medium text-emerald-300">
                      Coupon {payload.couponCode} applied
                      {payload.discountINR ? ` (−₹${payload.discountINR})` : ''}
                    </span>
                  )}
                </div>
              </div>
              <div className="shrink-0 text-right">
                <p className="text-[10px] uppercase tracking-wider text-white/60">Payable</p>
                <p className="text-2xl font-extrabold leading-none tabular-nums text-amber-300">
                  {formatPrice(payload.finalINR, payload.currency)}
                </p>
              </div>
            </div>

            {!isFree && step === 'pay' && (
              <div className="mt-3 flex items-center justify-between rounded-xl bg-white/10 px-3 py-1.5 text-[11px]">
                <span className="inline-flex items-center gap-1.5 text-white/85">
                  <Clock className="h-3.5 w-3.5 text-amber-300" />
                  Session expires in{' '}
                  <strong className="font-mono text-amber-300">
                    {formatCountdown(secondsLeft)}
                  </strong>
                </span>
                <span className="font-semibold text-emerald-300">0% Extra Fee</span>
              </div>
            )}
          </div>
        )}

        {/* Body */}
        <div className={step === 'success' ? 'relative overflow-y-auto bg-white p-6 sm:p-7' : 'overflow-y-auto p-5'}>
          {step === 'success' ? (
            <div className="animate-fade-in py-4 text-center text-[#111827]">
              <button
                type="button"
                onClick={onClose}
                aria-label="Close success screen"
                className="absolute right-4 top-4 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-gray-100 text-gray-500 transition-colors hover:bg-gray-200 hover:text-gray-800"
              >
                <X className="h-4 w-4" />
              </button>

              {/* Animated Solid Color Circular Tick Mark */}
              <div className="relative mx-auto mt-3 flex h-24 w-24 items-center justify-center">
                <span
                  style={{ backgroundColor: tickColor }}
                  className="animate-success-ring absolute inset-0 rounded-full opacity-25"
                />
                <div
                  style={{
                    backgroundColor: tickColor,
                    boxShadow: `0 12px 30px -8px ${tickColor}99`,
                  }}
                  className="animate-success-pop relative flex h-20 w-20 items-center justify-center rounded-full text-white"
                >
                  <svg
                    viewBox="0 0 32 32"
                    className="h-11 w-11"
                    fill="none"
                    aria-hidden="true"
                  >
                    <path
                      d="M7 16.5L13 22.5L25 10"
                      stroke="white"
                      strokeWidth="3.6"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="animate-check-draw"
                    />
                  </svg>
                </div>
              </div>

              <h3 className="mt-5 text-2xl font-extrabold tracking-tight text-[#111827]">
                Payment Successful!
              </h3>
              <p className="mt-1.5 text-sm font-medium text-gray-500">
                Thank you for your payment
              </p>

              {/* Clean Receipt Summary Card */}
              <div className="mt-5 rounded-2xl border border-gray-200 bg-gray-50/80 p-4 text-left text-xs">
                <div className="flex items-center justify-between gap-2 py-1.5">
                  <span className="text-gray-500">Merchant</span>
                  <span className="truncate font-bold text-[#111827]">{payeeName}</span>
                </div>
                <div className="flex items-center justify-between gap-2 border-t border-gray-200/70 py-1.5">
                  <span className="text-gray-500">Amount Paid</span>
                  <span className="text-sm font-extrabold tabular-nums text-[#111827]">
                    {formatPrice(payload.finalINR, payload.currency)}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 border-t border-gray-200/70 py-1.5">
                  <span className="text-gray-500">Order ID</span>
                  <span className="font-mono font-semibold text-[#111827]">
                    {orderRef || orderId || 'Verified'}
                  </span>
                </div>
                {utr && (
                  <div className="flex items-center justify-between gap-2 border-t border-gray-200/70 py-1.5">
                    <span className="text-gray-500">UTR / Ref</span>
                    <span className="font-mono font-semibold text-[#111827]">{utr}</span>
                  </div>
                )}
                <div className="flex items-center justify-between gap-2 border-t border-gray-200/70 pt-2">
                  <span className="text-gray-500">Verification</span>
                  <span
                    style={{
                      color: tickColor,
                      backgroundColor: `${tickColor}1A`,
                    }}
                    className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold"
                  >
                    <Check className="h-3 w-3" strokeWidth={3} />
                    Payment received
                  </span>
                </div>
              </div>

              {statusMessage && (
                <p className="mt-3 text-xs font-medium text-gray-500">{statusMessage}</p>
              )}

              {emailStatus !== 'idle' && (
                <div
                  className={`mt-3.5 flex flex-col items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs ${
                    emailStatus === 'sent'
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                      : emailStatus === 'sending'
                      ? 'border-amber-200 bg-amber-50 text-amber-800'
                      : 'border-gray-200 bg-gray-50 text-gray-700'
                  }`}
                >
                  <div className="flex items-center gap-1.5 font-semibold">
                    {emailStatus === 'sending' ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Mail className="h-3.5 w-3.5" />
                    )}
                    <span>{emailNote}</span>
                  </div>
                  {emailStatus === 'error' && receiptEndpoint && recipientEmail && orderId && utr && (
                    <button
                      type="button"
                      onClick={() => void triggerReceiptEmail({ orderId, orderRef, utr })}
                      className="cursor-pointer rounded-lg bg-[#111827] px-3 py-1 text-[11px] font-bold text-white hover:bg-gray-800"
                    >
                      Resend Invoice Email
                    </button>
                  )}
                </div>
              )}

              <div className="mt-5 space-y-2.5">
                {pdfDownloads.length === 1 ? (
                  <a
                    href={pdfDownloads[0].links.downloadUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ backgroundColor: tickColor }}
                    className="flex h-12 w-full items-center justify-center gap-2 rounded-xl text-sm font-bold text-white shadow-sm transition-opacity hover:opacity-95"
                  >
                    <Download className="h-4 w-4" />
                    Download PDF Now
                  </a>
                ) : (
                  pdfDownloads.map(({ course, links }) => (
                    <a
                      key={course.id}
                      href={links.downloadUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{ backgroundColor: tickColor }}
                      className="flex w-full items-center justify-between gap-2 rounded-xl px-4 py-3 text-left text-xs font-bold text-white shadow-sm transition-opacity hover:opacity-95"
                    >
                      <span className="truncate">{course.title}</span>
                      <span className="inline-flex shrink-0 items-center gap-1">
                        <Download className="h-3.5 w-3.5" />
                        PDF
                      </span>
                    </a>
                  ))
                )}
                <button
                  type="button"
                  onClick={onClose}
                  className="h-11 w-full cursor-pointer rounded-xl border border-gray-200 bg-white text-sm font-bold text-[#111827] transition-colors hover:bg-gray-50"
                >
                  {isMulti
                    ? 'Done — View Unlocked Items'
                    : anyPdf
                    ? 'Open PDF Page'
                    : 'Open Course Content'}
                </button>
              </div>
            </div>
          ) : step === 'pending' ? (
            <div className="py-3 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-amber-100 text-amber-600 dark:bg-amber-500/20 dark:text-amber-300">
                <Clock className="h-7 w-7" />
              </div>
              <h3 className="mt-3 text-lg font-extrabold text-[#111827] dark:text-white">
                Payment Submitted for Verification
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-gray-600 dark:text-gray-300">
                {statusMessage}
              </p>

              <div className="mt-4 rounded-2xl border border-amber-200/80 bg-amber-50/50 p-3.5 text-left text-xs dark:border-[#2C2A22] dark:bg-[#1D1B14]">
                <div className="flex justify-between py-1">
                  <span className="text-gray-500">Order ID</span>
                  <span className="font-mono font-semibold text-[#111827] dark:text-white">
                    {orderId || 'Saved'}
                  </span>
                </div>
                <div className="flex justify-between py-1">
                  <span className="text-gray-500">UTR / Ref</span>
                  <span className="font-mono font-semibold text-[#111827] dark:text-white">
                    {utr.toUpperCase()}
                  </span>
                </div>
                <div className="flex justify-between py-1">
                  <span className="text-gray-500">Amount</span>
                  <span className="font-bold text-amber-700 dark:text-amber-300">
                    ₹{payload.finalINR}
                  </span>
                </div>
              </div>

              <div className="mt-5 space-y-2.5">
                {whatsappHelpUrl && (
                  <a
                    href={whatsappHelpUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 text-sm font-bold text-white hover:bg-emerald-700"
                  >
                    <MessageCircle className="h-4 w-4" />
                    Send Confirmation on WhatsApp
                  </a>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  className="h-11 w-full cursor-pointer rounded-xl border border-gray-200 text-sm font-semibold text-gray-700 hover:bg-gray-50 dark:border-[#343846] dark:text-gray-200"
                >
                  Done
                </button>
              </div>
            </div>
          ) : isFree ? (
            <div className="space-y-4 py-2 text-center">
              <p className="text-sm text-gray-600 dark:text-gray-300">
                {isMulti
                  ? 'All selected items are completely free. Unlock them now!'
                  : 'This resource is completely free. Unlock it now to access all content.'}
              </p>
              <button
                type="button"
                onClick={handleFreeUnlock}
                className="btn-yellow h-12 w-full cursor-pointer rounded-xl text-sm font-bold"
              >
                Unlock Free Now
              </button>
            </div>
          ) : (
            <form onSubmit={handleFormSubmit} className="space-y-4">
              {!upiId ? (
                <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-center text-xs text-amber-900 dark:border-amber-500/35 dark:bg-amber-500/10 dark:text-amber-200">
                  UPI ID is not configured yet. Please add your FamPay / UPI ID from{' '}
                  <strong>Admin Panel → Payments &amp; QR</strong>.
                </div>
              ) : (
                <div className="rounded-2xl border border-amber-200/80 bg-amber-50/40 p-4 text-center dark:border-[#2C2A22] dark:bg-[#111319]">
                  <p className="mb-2.5 text-xs font-bold text-[#111827] dark:text-white">
                    Step 1: Scan or Download QR &amp; Pay Exactly{' '}
                    <span className="text-amber-700 dark:text-amber-300">
                      ₹{payload.finalINR}
                    </span>
                  </p>
                  <StyledQrCode
                    value={upiUri}
                    theme={paymentSettings.qrTheme}
                    style={paymentSettings.qrStyle}
                    logoUrl={paymentSettings.qrLogoUrl}
                    size={196}
                    showDownload
                    downloadFileName={`${payeeName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-pay-rs${payload.finalINR}.png`}
                    caption={`Enter exact amount ₹${payload.finalINR} in your UPI app`}
                  />

                  <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-amber-200/80 bg-white px-3 py-2 dark:border-[#2C2A22] dark:bg-[#1A1C24]">
                    <span className="truncate font-mono text-xs font-bold text-[#111827] dark:text-amber-200">
                      {upiId}
                    </span>
                    <button
                      type="button"
                      onClick={handleCopyUpi}
                      className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg bg-amber-100 px-2.5 py-1 text-[11px] font-bold text-amber-900 hover:bg-amber-200 dark:bg-amber-500/20 dark:text-amber-200"
                    >
                      {copiedUpi ? (
                        <>
                          <Check className="h-3 w-3" /> Copied
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" /> Copy
                        </>
                      )}
                    </button>
                  </div>

                  <div className="mt-2.5 flex items-center justify-between gap-2 rounded-xl border border-amber-300/80 bg-amber-100/50 px-3 py-1.5 text-[11px] dark:border-amber-500/30 dark:bg-amber-500/10">
                    <span className="font-medium text-amber-900 dark:text-amber-200">
                      Order ID: <strong className="font-mono tracking-wide">{orderRef}</strong>
                    </span>
                    <button
                      type="button"
                      onClick={handleCopyOrderRef}
                      className="inline-flex cursor-pointer items-center gap-1 font-bold text-amber-900 hover:underline dark:text-amber-300"
                    >
                      {copiedOrderRef ? (
                        <>
                          <Check className="h-3 w-3" /> Copied
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" /> Copy
                        </>
                      )}
                    </button>
                  </div>

                  <p className="mt-2.5 text-[11px] leading-relaxed text-gray-600 dark:text-gray-400">
                    Scan from another phone, download QR to pay from gallery, or copy the UPI ID above. Enter{' '}
                    <strong className="text-[#111827] dark:text-white">₹{payload.finalINR}</strong>{' '}
                    exactly — underpaid transactions are automatically flagged and not unlocked.
                  </p>
                </div>
              )}

              {/* Fraud / Underpayment Amount Mismatch Alert */}
              {mismatchAlert && (
                <div className="rounded-2xl border border-red-300 bg-red-50 p-3.5 text-left dark:border-red-500/40 dark:bg-red-500/15">
                  <div className="flex items-start gap-2.5">
                    <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-600 dark:text-red-400" />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-extrabold uppercase tracking-wide text-red-800 dark:text-red-200">
                        Payment Amount Mismatch Alert
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-red-700 dark:text-red-200/90">
                        {mismatchAlert.message}
                      </p>
                      <div className="mt-2 flex flex-wrap gap-2 text-[11px] font-semibold">
                        <span className="rounded-md bg-white/80 px-2 py-0.5 text-red-800 dark:bg-black/25 dark:text-red-200">
                          Expected: ₹{mismatchAlert.expectedAmount}
                        </span>
                        <span className="rounded-md bg-white/80 px-2 py-0.5 text-red-800 dark:bg-black/25 dark:text-red-200">
                          Received: ₹{mismatchAlert.receivedAmount}
                        </span>
                        {mismatchAlert.extractedUtr && (
                          <span className="rounded-md bg-white/80 px-2 py-0.5 font-mono text-red-800 dark:bg-black/25 dark:text-red-200">
                            UTR: {mismatchAlert.extractedUtr}
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setMismatchAlert(null);
                          setAutoStatusNote('Rechecking for full payment…');
                        }}
                        className="mt-2.5 inline-flex cursor-pointer items-center gap-1 rounded-lg bg-red-600 px-3 py-1 text-[11px] font-bold text-white hover:bg-red-700"
                      >
                        Resume Auto-Check
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Google Sign-in Reminder */}
              {!user?.uid && (
                <div className="flex items-center justify-between gap-3 rounded-2xl border border-blue-200 bg-blue-50 px-3.5 py-2.5 text-xs text-blue-900 dark:border-blue-500/30 dark:bg-blue-500/10 dark:text-blue-200">
                  <span className="font-medium">
                    Sign in with Google to auto-detect payment &amp; unlock forever.
                  </span>
                  {onOpenAuth && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenAuth();
                      }}
                      className="shrink-0 cursor-pointer rounded-lg bg-blue-600 px-3 py-1.5 text-[11px] font-bold text-white"
                    >
                      Sign In
                    </button>
                  )}
                </div>
              )}

              {/* Crisp White Verification Card with Circular Loading Spinner (Video-inspired) */}
              {canAutoPoll && (
                <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-xs font-semibold text-gray-500">Verification</span>
                    <span className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-bold text-blue-700">
                      <span
                        className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-blue-200 border-t-blue-600"
                        aria-hidden="true"
                      />
                      {autoChecking ? 'Checking payment…' : 'Waiting for payment…'}
                    </span>
                  </div>

                  <div className="mt-2.5 flex items-center justify-between gap-2 text-[11px] text-gray-500">
                    <span className="truncate">
                      {autoStatusNote || 'Listening for your UPI payment confirmation…'}
                    </span>
                    {autoCheckCount > 0 && (
                      <span className="shrink-0 font-mono text-[10px] text-gray-400">
                        #{autoCheckCount}
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    disabled={autoChecking}
                    onClick={() => void checkAutoPayment(true)}
                    className="mt-3 flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-emerald-600 text-sm font-bold text-white shadow-sm transition-colors hover:bg-emerald-700 active:scale-[0.99] disabled:opacity-65"
                  >
                    <RefreshCw className={`h-4 w-4 ${autoChecking ? 'animate-spin' : ''}`} />
                    {autoChecking ? 'Checking Payment…' : 'Check Now'}
                  </button>
                </div>
              )}

              {/* Collapsible UTR Auto-Verify Fallback */}
              <div className="overflow-hidden rounded-2xl border border-gray-200/80 bg-gray-50/70 dark:border-[#272A33] dark:bg-[#111319]">
                <button
                  type="button"
                  onClick={() => setShowManualUtr((prev) => !prev)}
                  className="flex w-full cursor-pointer items-center justify-between px-4 py-3 text-left text-xs font-bold text-[#111827] dark:text-white"
                >
                  <span>
                    {canAutoPoll
                      ? 'Not auto-detected? Enter UTR to auto-verify'
                      : 'Step 2: Paste 12-Digit UTR / Transaction ID'}
                  </span>
                  {showManualUtr ? (
                    <ChevronUp className="h-4 w-4 text-gray-500" />
                  ) : (
                    <ChevronDown className="h-4 w-4 text-gray-500" />
                  )}
                </button>

                {showManualUtr && (
                  <div className="space-y-3 border-t border-gray-200/70 px-4 pb-4 pt-3 dark:border-[#272A33]">
                    <div className="relative">
                      <input
                        type="text"
                        required
                        value={utr}
                        onChange={(e) => {
                          setUtr(e.target.value);
                          if (utrCheckState !== 'idle') {
                            setUtrCheckState('idle');
                            setUtrCheckMessage(null);
                          }
                          if (errorMsg) setErrorMsg(null);
                        }}
                        placeholder="Paste 12-digit UTR (auto-verifies live)"
                        maxLength={32}
                        className="w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 pr-10 font-mono text-sm font-semibold tracking-wider text-[#111827] placeholder:font-sans placeholder:font-normal placeholder:tracking-normal focus:border-amber-500 focus:outline-none dark:border-[#343846] dark:bg-[#181A22] dark:text-white"
                      />
                      {utrCheckState === 'checking' && (
                        <Loader2 className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-emerald-600" />
                      )}
                    </div>

                    {utrCheckMessage && (
                      <div
                        className={`rounded-xl px-3 py-2 text-[11px] font-medium leading-relaxed ${
                          utrCheckState === 'checking'
                            ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-300'
                            : utrCheckState === 'not_found'
                            ? 'bg-amber-50 text-amber-900 dark:bg-amber-500/10 dark:text-amber-200'
                            : 'bg-red-50 text-red-800 dark:bg-red-500/15 dark:text-red-300'
                        }`}
                      >
                        {utrCheckMessage}
                      </div>
                    )}

                    <input
                      type="text"
                      value={payerNote}
                      onChange={(e) => setPayerNote(e.target.value)}
                      placeholder="Your name / phone number on UPI app (optional)"
                      maxLength={120}
                      className="w-full rounded-xl border border-gray-200 bg-white px-3.5 py-2 text-xs text-[#111827] focus:border-amber-500 focus:outline-none dark:border-[#343846] dark:bg-[#181A22] dark:text-white"
                    />

                    <ImageUploadField
                      label="Payment Screenshot (optional)"
                      value={screenshotUrl}
                      onChange={setScreenshotUrl}
                      aspect="video"
                      maxWidth={680}
                      maxHeight={680}
                      maxBytes={110_000}
                      helperText="Optional — helps admin verify faster if needed"
                    />

                    <button
                      type="submit"
                      disabled={utrCheckState === 'checking' || submittingPending}
                      className="btn-yellow flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl text-sm font-bold disabled:opacity-60"
                    >
                      {utrCheckState === 'checking' ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          Checking UTR in Gmail…
                        </>
                      ) : utrCheckState === 'not_found' || utrCheckState === 'error' ? (
                        <>
                          <RefreshCw className="h-4 w-4" />
                          Retry UTR Check
                        </>
                      ) : (
                        <>
                          <Lock className="h-4 w-4" />
                          {canAutoPoll ? 'Verify UTR & Unlock' : 'Submit for Admin Approval'}
                        </>
                      )}
                    </button>

                    {canAutoPoll && (utrCheckState === 'not_found' || utrCheckState === 'error') && (
                      <button
                        type="button"
                        disabled={submittingPending}
                        onClick={() => void handleSaveAsPending()}
                        className="flex h-10 w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-amber-300 bg-white text-xs font-bold text-amber-900 hover:bg-amber-50 disabled:opacity-60 dark:border-amber-500/35 dark:bg-[#1A1C24] dark:text-amber-200"
                      >
                        {submittingPending ? 'Saving…' : 'Still not found? Save as Pending for Admin'}
                      </button>
                    )}
                  </div>
                )}
              </div>

              {errorMsg && (
                <p className="rounded-xl bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700 dark:bg-red-500/15 dark:text-red-300">
                  {errorMsg}
                </p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-gray-500 dark:text-gray-400">
                <span className="inline-flex items-center gap-1">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
                  100% Safe UPI Verification
                </span>
                <div className="flex items-center gap-3">
                  {supportEmail && (
                    <a
                      href={`mailto:${supportEmail}`}
                      className="font-semibold text-blue-600 hover:underline dark:text-blue-400"
                    >
                      Email
                    </a>
                  )}
                  {supportTelegram && (
                    <a
                      href={supportTelegram}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold text-sky-600 hover:underline dark:text-sky-400"
                    >
                      Telegram
                    </a>
                  )}
                  {whatsappHelpUrl && (
                    <a
                      href={whatsappHelpUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold text-emerald-600 hover:underline dark:text-emerald-400"
                    >
                      Need help? Contact Support
                    </a>
                  )}
                </div>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

/* ================= QUIZ MODAL ================= */

interface QuizModalProps {
  quiz: MockTestItem | null;
  onClose: () => void;
  onComplete: (quizId: string, score: number, total: number) => void;
}

export function QuizModal({ quiz, onClose, onComplete }: QuizModalProps) {
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [finished, setFinished] = useState(false);

  if (!quiz) return null;

  const current = quiz.questions[index];

  const handleClose = () => {
    setIndex(0);
    setSelected(null);
    setScore(0);
    setFinished(false);
    onClose();
  };

  const handleSelectOption = (optIdx: number) => {
    if (selected !== null) return;
    setSelected(optIdx);
    if (optIdx === current.correctIndex) {
      setScore((s) => s + 1);
    }
  };

  const handleNext = () => {
    if (index + 1 < quiz.questions.length) {
      setIndex((i) => i + 1);
      setSelected(null);
    } else {
      onComplete(quiz.id, score, quiz.questions.length);
      setFinished(true);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label={quiz.title}>
      <button type="button" onClick={handleClose} className="animate-fade-in fixed inset-0 bg-black/55 backdrop-blur-[2px]" aria-label="Close quiz" />
      <div className="animate-sheet-up relative z-10 w-full max-w-lg rounded-t-3xl bg-white p-6 shadow-2xl dark:bg-[#181A20] sm:rounded-3xl">
        <div className="flex items-center justify-between border-b border-gray-100 pb-3 dark:border-[#272A33]">
          <div className="min-w-0 pr-3">
            <h2 className="truncate text-base font-extrabold text-[#111827] dark:text-white">
              {quiz.title}
            </h2>
            {!finished && (
              <p className="text-xs text-gray-500 dark:text-gray-400 tabular-nums">
                Question {index + 1} of {quiz.questions.length}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close"
            className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full bg-gray-100 text-gray-600 dark:bg-[#242731] dark:text-gray-300"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {finished ? (
          <div className="py-8 text-center">
            <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-500" />
            <h3 className="mt-3 text-2xl font-extrabold text-[#111827] dark:text-white tabular-nums">
              {score} / {quiz.questions.length}
            </h3>
            <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">
              {score === quiz.questions.length
                ? 'Outstanding accuracy! Keep up the great momentum.'
                : 'Good attempt! Review the explanations and try again.'}
            </p>
            <button
              type="button"
              onClick={handleClose}
              className="btn-yellow mt-6 h-11 cursor-pointer rounded-xl px-8 text-sm font-bold"
            >
              Done
            </button>
          </div>
        ) : (
          <div className="mt-4">
            <p className="text-[15px] font-semibold leading-snug text-[#111827] dark:text-white">
              {current.question}
            </p>

            <div className="mt-4 space-y-2.5">
              {current.options.map((option, optIdx) => {
                const isSelected = selected === optIdx;
                const isCorrect = optIdx === current.correctIndex;
                let style =
                  'border-gray-200 bg-white text-gray-800 hover:border-amber-400 dark:border-[#2C2A22] dark:bg-[#12141A] dark:text-gray-100';
                if (selected !== null) {
                  if (isCorrect) {
                    style =
                      'border-emerald-500 bg-emerald-50 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-200';
                  } else if (isSelected && !isCorrect) {
                    style =
                      'border-rose-500 bg-rose-50 text-rose-800 dark:bg-rose-500/15 dark:text-rose-200';
                  } else {
                    style =
                      'border-gray-200 bg-gray-50 text-gray-500 opacity-70 dark:border-[#2C2A22] dark:bg-[#12141A] dark:text-gray-400';
                  }
                }
                return (
                  <button
                    key={optIdx}
                    type="button"
                    onClick={() => handleSelectOption(optIdx)}
                    className={`w-full cursor-pointer rounded-xl border px-4 py-3 text-left text-sm font-medium transition-colors ${style}`}
                  >
                    {option}
                  </button>
                );
              })}
            </div>

            {selected !== null && (
              <div className="mt-4 rounded-xl bg-amber-50 p-3.5 text-xs leading-relaxed text-amber-950 dark:bg-amber-500/15 dark:text-amber-200">
                <span className="font-bold">Explanation:</span> {current.explanation}
              </div>
            )}

            <button
              type="button"
              disabled={selected === null}
              onClick={handleNext}
              className="btn-yellow mt-5 h-11 w-full cursor-pointer rounded-xl text-sm font-bold disabled:cursor-not-allowed disabled:opacity-45"
            >
              {index + 1 < quiz.questions.length ? 'Next Question' : 'View Score'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

/* ================= LEGAL MODAL ================= */

interface LegalModalProps {
  docKey: LegalDocKey | null;
  onClose: () => void;
}

export function LegalModal({ docKey, onClose }: LegalModalProps) {
  if (!docKey) return null;
  const doc = LEGAL_DOCS[docKey];

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label={doc.title}>
      <button type="button" onClick={onClose} className="animate-fade-in fixed inset-0 bg-black/50 backdrop-blur-[2px]" aria-label="Close" />
      <div className="animate-sheet-up relative z-10 max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white p-6 shadow-2xl dark:bg-[#181A20] sm:rounded-3xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-xl font-extrabold text-[#111827] dark:text-white">
              {doc.title}
            </h2>
            <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">{doc.updated}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full bg-gray-100 text-gray-600 dark:bg-[#242731] dark:text-gray-300"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 space-y-3 text-sm leading-relaxed text-gray-700 dark:text-gray-300">
          {doc.paragraphs.map((text, idx) => (
            <p key={idx}>{text}</p>
          ))}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="btn-yellow mt-6 h-11 w-full cursor-pointer rounded-xl text-sm font-bold"
        >
          Close
        </button>
      </div>
    </div>
  );
}

/* ================= RESOURCE MODAL ================= */

interface ResourceModalProps {
  resource: { title: string; description: string; actionUrl?: string } | null;
  onClose: () => void;
}

export function ResourceModal({ resource, onClose }: ResourceModalProps) {
  if (!resource) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label={resource.title}>
      <button type="button" onClick={onClose} className="animate-fade-in fixed inset-0 bg-black/50 backdrop-blur-[2px]" aria-label="Close" />
      <div className="animate-sheet-up relative z-10 w-full max-w-md rounded-t-3xl bg-white p-6 shadow-2xl dark:bg-[#181A20] sm:rounded-3xl">
        <div className="flex items-start justify-between gap-4">
          <h2 className="text-lg font-extrabold text-[#111827] dark:text-white">
            {resource.title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full bg-gray-100 text-gray-600 dark:bg-[#242731] dark:text-gray-300"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="font-bn mt-3 text-sm leading-relaxed text-gray-600 dark:text-gray-300">
          {resource.description}
        </p>

        <div className="mt-6 flex gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="h-11 flex-1 cursor-pointer rounded-xl border border-gray-200 text-sm font-semibold text-gray-700 hover:bg-gray-50 dark:border-[#343846] dark:text-gray-200 dark:hover:bg-[#22252E]"
          >
            Close
          </button>
          {resource.actionUrl && (
            <a
              href={resource.actionUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex h-11 flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 text-sm font-bold text-white hover:bg-emerald-700"
            >
              Open <ExternalLink className="h-4 w-4" />
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
