import { useState } from 'react';
import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronUp,
  Download,
  ExternalLink,
  Eye,
  FileText,
  FolderOpen,
  Layers,
  Lock,
  MessageCircle,
  PhoneCall,
  PlayCircle,
  ShoppingCart,
  Sparkles,
  Tag,
  Unlock,
} from 'lucide-react';
import { COUPON_RULES } from '../data/catalog';
import { fetchUserCouponUsage, lookupCouponByCode } from '../lib/firebase';
import type {
  BrowseCategory,
  CheckoutPayload,
  CouponRule,
  CourseItem,
  CourseModule,
  CurrencyCode,
  SiteSettings,
  UserSession,
} from '../types';
import { evaluateCoupon } from '../utils/coupon';
import { isPdfProduct } from '../utils/courseType';
import { CURRENCY_META, formatPrice } from '../utils/format';
import { parseGoogleDriveLinks } from '../utils/googleDrive';
import { CourseThumbnail } from './CourseThumbnail';

interface CourseDetailViewProps {
  course: CourseItem;
  isEnrolled: boolean;
  isInCart?: boolean;
  categories?: BrowseCategory[];
  allCourses?: CourseItem[];
  siteSettings?: SiteSettings;
  enrolledIds?: string[];
  user?: UserSession | null;
  onBack: () => void;
  onBuyNow: (payload: CheckoutPayload) => void;
  onToggleCart?: (course: CourseItem) => void;
  onOpenCart?: () => void;
  onOpenPreview?: (course: CourseItem) => void;
  onOpenResource: (title: string, description: string, actionUrl?: string) => void;
}

const MODULE_ACCENTS: Record<NonNullable<CourseModule['accent']>, string> = {
  emerald: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300',
  amber: 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300',
  pink: 'bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300',
  blue: 'bg-blue-50 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300',
};

function renderModuleIcon(type: CourseModule['type']) {
  switch (type) {
    case 'whatsapp':
      return <MessageCircle className="h-5 w-5" />;
    case 'contact':
      return <PhoneCall className="h-5 w-5" />;
    case 'folder':
      return <FolderOpen className="h-5 w-5" />;
    case 'video':
      return <PlayCircle className="h-5 w-5" />;
    case 'pdf':
    case 'announcement':
    default:
      return <FileText className="h-5 w-5" />;
  }
}

export function CourseDetailView({
  course,
  isEnrolled,
  isInCart = false,
  categories,
  allCourses = [],
  siteSettings,
  enrolledIds = [],
  user,
  onBack,
  onBuyNow,
  onToggleCart,
  onOpenCart,
  onOpenPreview,
  onOpenResource,
}: CourseDetailViewProps) {
  const [currency, setCurrency] = useState<CurrencyCode>('INR');
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<CouponRule | null>(null);
  const [userCouponUsedCount, setUserCouponUsedCount] = useState(0);
  const [couponError, setCouponError] = useState<string | null>(null);
  const [checkingCoupon, setCheckingCoupon] = useState(false);
  const [showFullDesc, setShowFullDesc] = useState(false);
  const [bumpChecked, setBumpChecked] = useState(false);

  const bundleIncludedCourses: CourseItem[] =
    course.isBundle && Array.isArray(course.bundleCourseIds)
      ? course.bundleCourseIds
          .map((id) => allCourses.find((c) => c.id === id))
          .filter((c): c is CourseItem => Boolean(c))
      : [];

  const orderBumpConfig = siteSettings?.orderBump;
  const eligibleBumpCourse: CourseItem | null =
    !isEnrolled &&
    course.priceINR > 0 &&
    orderBumpConfig?.enabled &&
    orderBumpConfig.courseId &&
    orderBumpConfig.courseId !== course.id &&
    !enrolledIds.includes(orderBumpConfig.courseId) &&
    !(course.isBundle && course.bundleCourseIds?.includes(orderBumpConfig.courseId))
      ? allCourses.find((c) => c.id === orderBumpConfig.courseId) || null
      : null;

  const effectiveBumpPrice = eligibleBumpCourse
    ? orderBumpConfig?.bumpPriceINR !== undefined && orderBumpConfig.bumpPriceINR >= 0
      ? Math.min(orderBumpConfig.bumpPriceINR, eligibleBumpCourse.priceINR)
      : eligibleBumpCourse.priceINR
    : 0;

  const couponEval = appliedCoupon
    ? evaluateCoupon(appliedCoupon, [course], userCouponUsedCount, categories)
    : null;
  const hasValidDiscount = Boolean(couponEval && couponEval.valid && couponEval.discountINR > 0);
  const discountINR = hasValidDiscount && couponEval ? couponEval.discountINR : 0;
  const baseFinalINR = hasValidDiscount && couponEval ? couponEval.finalINR : course.priceINR;
  const finalINR =
    bumpChecked && eligibleBumpCourse ? baseFinalINR + effectiveBumpPrice : baseFinalINR;
  const totalOriginalINR =
    bumpChecked && eligibleBumpCourse ? course.priceINR + effectiveBumpPrice : course.priceINR;

  const handleApplyCoupon = async () => {
    const code = couponInput.trim().toUpperCase();
    if (!code) {
      setCouponError('Please enter a coupon code.');
      return;
    }
    setCheckingCoupon(true);
    setCouponError(null);
    try {
      let found: CouponRule | null = await lookupCouponByCode(code);
      if (!found) {
        found = COUPON_RULES.find((rule) => rule.code === code) || null;
      }
      if (!found) {
        setCouponError('Invalid or inactive coupon code.');
        setAppliedCoupon(null);
        return;
      }
      let usedCount = 0;
      if (user?.uid) {
        usedCount = await fetchUserCouponUsage(user.uid, found.code);
      }
      const check = evaluateCoupon(found, [course], usedCount, categories);
      if (!check.valid) {
        setCouponError(check.reason || 'This coupon cannot be applied to this item.');
        setAppliedCoupon(null);
        setUserCouponUsedCount(usedCount);
        return;
      }
      setUserCouponUsedCount(usedCount);
      setAppliedCoupon(found);
    } catch {
      const fallback = COUPON_RULES.find((rule) => rule.code === code) || null;
      if (fallback) {
        const check = evaluateCoupon(fallback, [course], 0, categories);
        if (check.valid) {
          setAppliedCoupon(fallback);
        } else {
          setCouponError(check.reason || 'This coupon cannot be applied to this item.');
          setAppliedCoupon(null);
        }
      } else {
        setCouponError('Could not validate coupon right now.');
        setAppliedCoupon(null);
      }
    } finally {
      setCheckingCoupon(false);
    }
  };

  const handleModuleClick = (mod: CourseModule) => {
    const unlocked = isEnrolled || !mod.locked;
    if (!unlocked) {
      onOpenResource(
        mod.title,
        'Enroll in this course to unlock full videos, PDF worksheets, and official WhatsApp doubt support.'
      );
      return;
    }
    onOpenResource(
      mod.title,
      mod.detailContent || mod.subtitle,
      mod.type === 'whatsapp' ? 'https://wa.me/916295716501' : undefined
    );
  };

  const descriptionParagraphs = course.fullDescription.filter((p) => p.trim().length > 0);
  const visibleLines = showFullDesc
    ? descriptionParagraphs
    : descriptionParagraphs.slice(0, 2);

  const triggerCheckout = () => {
    if (course.priceINR === 0 && course.whatsappUrl) {
      window.open(course.whatsappUrl, '_blank', 'noopener,noreferrer');
      return;
    }
    const checkoutCourses: CourseItem[] =
      bumpChecked && eligibleBumpCourse
        ? [course, { ...eligibleBumpCourse, priceINR: effectiveBumpPrice }]
        : [course];
    onBuyNow({
      courses: checkoutCourses,
      currency,
      finalINR,
      originalINR: totalOriginalINR,
      discountINR,
      couponCode: hasValidDiscount && appliedCoupon ? appliedCoupon.code : null,
    });
  };

  const renderOrderBumpBox = () => {
    if (!eligibleBumpCourse || !orderBumpConfig) return null;
    const savedOnBump = Math.max(0, eligibleBumpCourse.priceINR - effectiveBumpPrice);
    return (
      <label
        className={`flex cursor-pointer items-start gap-3 rounded-2xl border-2 border-dashed p-3.5 transition-all ${
          bumpChecked
            ? 'border-amber-500 bg-amber-50 dark:border-amber-400 dark:bg-amber-500/15'
            : 'border-amber-300/90 bg-amber-50/40 hover:border-amber-400 dark:border-amber-500/40 dark:bg-[#1E1A12]'
        }`}
      >
        <input
          type="checkbox"
          checked={bumpChecked}
          onChange={(e) => setBumpChecked(e.target.checked)}
          className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer rounded accent-amber-500"
        />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 rounded bg-gradient-to-r from-amber-400 to-yellow-500 px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider text-[#111827]">
              <Sparkles className="h-2.5 w-2.5" />
              Special Add-On
            </span>
            {savedOnBump > 0 && (
              <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400">
                Save ₹{savedOnBump}
              </span>
            )}
          </div>
          <p className="font-bn mt-1 text-xs font-extrabold leading-snug text-[#111827] dark:text-white">
            {orderBumpConfig.headline?.trim() || `Add ${eligibleBumpCourse.title}`}
          </p>
          {eligibleBumpCourse.orderBumpText?.trim() && (
            <p className="font-bn mt-0.5 text-[11px] leading-snug text-gray-600 dark:text-gray-300">
              {eligibleBumpCourse.orderBumpText.trim()}
            </p>
          )}
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-xs font-extrabold tabular-nums text-amber-700 dark:text-amber-300">
              +{formatPrice(effectiveBumpPrice, currency)}
            </span>
            {savedOnBump > 0 && (
              <span className="text-[10px] text-gray-400 line-through tabular-nums">
                {formatPrice(eligibleBumpCourse.priceINR, currency)}
              </span>
            )}
          </div>
        </div>
      </label>
    );
  };

  const isPortraitCover = course.category === 'suggestion-pdf';
  const isPdf = isPdfProduct(course);
  const pdfLinks = parseGoogleDriveLinks(course.pdfUrl);
  const canDownloadPdf = Boolean(pdfLinks && (isEnrolled || course.priceINR === 0));

  const renderPdfDownloadButtons = (compact = false) => {
    if (!canDownloadPdf || !pdfLinks) return null;
    return (
      <div className={compact ? 'flex items-center gap-2' : 'mt-3 space-y-2'}>
        <a
          href={pdfLinks.downloadUrl}
          target="_blank"
          rel="noopener noreferrer"
          className={`flex items-center justify-center gap-2 rounded-xl bg-emerald-600 font-bold text-white shadow-sm transition-colors hover:bg-emerald-700 ${
            compact ? 'h-11 px-5 text-xs' : 'h-12 w-full text-sm'
          }`}
        >
          <Download className="h-4 w-4" />
          Download PDF
        </a>
        {!compact && (
          <a
            href={pdfLinks.viewUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50/60 text-xs font-semibold text-emerald-800 transition-colors hover:bg-emerald-100 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            {pdfLinks.isDrive ? 'Open in Google Drive' : 'Open PDF Preview'}
          </a>
        )}
      </div>
    );
  };

  return (
    <div className="mx-auto max-w-6xl px-4 pb-24 pt-5 sm:px-6 sm:pb-12">
      {/* Back Header */}
      <div className="mb-4 flex items-center gap-3">
        <button
          type="button"
          onClick={onBack}
          aria-label="Go back"
          className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-gray-200 bg-white text-gray-800 transition-colors hover:bg-gray-100 dark:border-[#272A33] dark:bg-[#181A20] dark:text-gray-100 dark:hover:bg-[#22252E]"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>
        <h1 className="truncate text-base font-bold text-[#111827] dark:text-white sm:text-lg">
          {course.title}
        </h1>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Left Main Content */}
        <div className="space-y-6 lg:col-span-7">
          <div
            className={
              isPortraitCover
                ? 'flex items-center justify-center overflow-hidden rounded-2xl border border-amber-200/80 bg-gradient-to-br from-amber-50/80 via-white to-yellow-50/60 p-6 dark:border-[#2C2A22] dark:from-[#17181D] dark:via-[#141518] dark:to-[#1B1914]'
                : 'overflow-hidden rounded-2xl border border-gray-200/80 bg-white dark:border-[#272A33] dark:bg-[#181A20]'
            }
          >
            {isPortraitCover ? (
              <CourseThumbnail
                item={course}
                className="aspect-[3/4] w-full max-w-[260px] rounded-xl shadow-xl ring-1 ring-amber-200/80 dark:ring-amber-500/20"
              />
            ) : (
              <CourseThumbnail item={course} className="aspect-[16/9] w-full" />
            )}
          </div>

          {/* Mobile Purchase Summary */}
          <div className="rounded-2xl border border-gray-200/80 bg-white p-5 dark:border-[#272A33] dark:bg-[#181A20] lg:hidden">
            <h2 className="text-xl font-extrabold text-[#111827] dark:text-white">
              {course.title}
            </h2>

            <div className="mt-3 flex items-center justify-between gap-3">
              <div className="flex flex-wrap items-baseline gap-2">
                <span className="text-2xl font-extrabold tabular-nums text-[#111827] dark:text-white">
                  {formatPrice(finalINR, currency)}
                </span>
                {appliedCoupon && baseFinalINR < course.priceINR ? (
                  <span className="text-sm text-gray-400 line-through tabular-nums">
                    {formatPrice(totalOriginalINR, currency)}
                  </span>
                ) : course.originalPriceINR && course.originalPriceINR > course.priceINR ? (
                  <>
                    <span className="text-sm text-gray-400 line-through tabular-nums">
                      {formatPrice(course.originalPriceINR, currency)}
                    </span>
                    <span className="rounded-md bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                      Save ₹{Math.round(course.originalPriceINR - course.priceINR)}
                    </span>
                  </>
                ) : null}
              </div>

              {course.priceINR > 0 && (
                <label className="flex items-center gap-1.5 rounded-full border border-gray-200 bg-gray-50 px-3 py-1.5 text-xs font-medium text-gray-700 dark:border-[#2F3340] dark:bg-[#22252E] dark:text-gray-200">
                  <span>Currency:</span>
                  <select
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
                    className="cursor-pointer bg-transparent font-bold focus:outline-none"
                  >
                    {(Object.keys(CURRENCY_META) as CurrencyCode[]).map((code) => (
                      <option key={code} value={code} className="text-gray-900">
                        {code}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </div>

            {isEnrolled ? (
              <div className="mt-4">
                <div className="flex items-center gap-2 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                  <CheckCircle2 className="h-5 w-5 shrink-0" />
                  {isPdf
                    ? pdfLinks
                      ? 'Purchased · Your PDF is ready to download below'
                      : 'Purchased · PDF download link will appear here once added by admin'
                    : 'Enrolled · All course content unlocked below'}
                </div>
                {renderPdfDownloadButtons()}
              </div>
            ) : canDownloadPdf ? (
              <div className="mt-4">{renderPdfDownloadButtons()}</div>
            ) : (
              <div className="mt-4 space-y-2.5">
                {course.previewPdfUrl && onOpenPreview && (
                  <button
                    type="button"
                    onClick={() => onOpenPreview(course)}
                    className="flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-amber-300/90 bg-white text-xs font-extrabold text-amber-800 transition-colors hover:bg-amber-50 dark:border-amber-500/35 dark:bg-[#23211A] dark:text-amber-300"
                  >
                    <Eye className="h-4 w-4" />
                    Read Free Sample Preview
                  </button>
                )}
                {renderOrderBumpBox()}
                <button
                  type="button"
                  onClick={triggerCheckout}
                  className="btn-yellow flex h-12 w-full cursor-pointer items-center justify-center rounded-xl text-sm font-bold"
                >
                  {course.priceINR === 0
                    ? course.actionLabel || (isPdf ? 'Get Free PDF' : 'Access Free')
                    : bumpChecked && eligibleBumpCourse
                    ? `Buy Both · ${formatPrice(finalINR, currency)}`
                    : isPdf
                    ? 'Buy PDF Now'
                    : 'Buy Now'}
                </button>
                {course.priceINR > 0 && onToggleCart && (
                  <button
                    type="button"
                    onClick={() => (isInCart && onOpenCart ? onOpenCart() : onToggleCart(course))}
                    className={`flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl border text-sm font-bold transition-colors ${
                      isInCart
                        ? 'border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-500/35 dark:bg-emerald-500/15 dark:text-emerald-300'
                        : 'border-amber-300 bg-amber-50/70 text-amber-900 hover:bg-amber-100 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200'
                    }`}
                  >
                    {isInCart ? (
                      <>
                        <Check className="h-4 w-4" />
                        In Cart · View Cart
                      </>
                    ) : (
                      <>
                        <ShoppingCart className="h-4 w-4" />
                        Add to Cart
                      </>
                    )}
                  </button>
                )}
              </div>
            )}

            {course.priceINR > 0 && !isEnrolled && (
              <div className="mt-5 border-t border-amber-100 pt-4 dark:border-[#2C2A22]">
                <p className="flex items-center gap-1.5 text-xs font-semibold text-gray-700 dark:text-gray-300">
                  <Tag className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                  Have a coupon?
                </p>
                <div className="mt-2 flex gap-2">
                  <input
                    type="text"
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value)}
                    placeholder="ENTER COUPON CODE"
                    className="min-w-0 flex-1 rounded-xl border border-amber-200 bg-amber-50/40 px-3 py-2.5 text-xs font-semibold uppercase tracking-wide text-gray-900 placeholder:text-gray-400 focus:border-amber-500 focus:bg-white focus:outline-none dark:border-[#343026] dark:bg-[#23211A] dark:text-white"
                  />
                  <button
                    type="button"
                    disabled={checkingCoupon}
                    onClick={handleApplyCoupon}
                    className="cursor-pointer rounded-xl bg-amber-100 px-4 py-2.5 text-xs font-bold text-amber-900 transition-colors hover:bg-amber-200 disabled:opacity-60 dark:bg-amber-500/20 dark:text-amber-300 dark:hover:bg-amber-500/30"
                  >
                    {checkingCoupon ? '…' : 'Apply'}
                  </button>
                </div>
                {couponError && (
                  <p className="mt-1.5 text-xs font-medium text-red-600 dark:text-red-400">
                    {couponError}
                  </p>
                )}
                {appliedCoupon && (
                  <p className="mt-1.5 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                    Coupon {appliedCoupon.code} applied ({appliedCoupon.label})
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Bundle Included Items */}
          {course.isBundle && bundleIncludedCourses.length > 0 && (
            <section className="rounded-2xl border border-amber-300/80 bg-gradient-to-br from-amber-50/80 via-white to-yellow-50/60 p-5 dark:border-amber-500/30 dark:from-[#1B1914] dark:via-[#17181D] dark:to-[#1F1B12]">
              <div className="flex items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 text-lg font-extrabold text-[#111827] dark:text-white">
                  <Layers className="h-5 w-5 text-amber-600 dark:text-amber-400" />
                  Included in this Bundle
                </h2>
                <span className="rounded-lg bg-amber-400/20 px-2 py-0.5 text-[11px] font-bold text-amber-900 dark:text-amber-300">
                  {bundleIncludedCourses.length} item{bundleIncludedCourses.length === 1 ? '' : 's'}
                </span>
              </div>
              <ul className="mt-3.5 space-y-2">
                {bundleIncludedCourses.map((subItem) => (
                  <li
                    key={subItem.id}
                    className="flex items-center gap-3 rounded-xl border border-amber-200/70 bg-white px-3.5 py-2.5 dark:border-[#2C2A22] dark:bg-[#141518]"
                  >
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold text-[#111827] dark:text-white">
                        {subItem.title}
                      </p>
                      <p className="text-[11px] text-gray-500 dark:text-gray-400">
                        {subItem.categoryLabel}
                      </p>
                    </div>
                    {subItem.priceINR > 0 && (
                      <span className="shrink-0 text-xs font-medium text-gray-400 line-through tabular-nums">
                        {formatPrice(subItem.priceINR, currency)}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Description (hidden when empty) */}
          {descriptionParagraphs.length > 0 && (
            <section className="rounded-2xl border border-gray-200/80 bg-white p-5 dark:border-[#272A33] dark:bg-[#181A20]">
              <h2 className="text-lg font-bold text-[#111827] dark:text-white">Description</h2>
              <div className="font-bn mt-3 space-y-2.5 text-[14.5px] leading-relaxed text-gray-700 dark:text-gray-300">
                {visibleLines.map((paragraph, idx) => (
                  <p key={idx}>{paragraph}</p>
                ))}
              </div>
              {descriptionParagraphs.length > 2 && (
                <button
                  type="button"
                  onClick={() => setShowFullDesc((v) => !v)}
                  className="mt-3 inline-flex cursor-pointer items-center gap-1 text-sm font-semibold text-amber-700 hover:underline dark:text-amber-400"
                >
                  {showFullDesc ? (
                    <>
                      Show less <ChevronUp className="h-4 w-4" />
                    </>
                  ) : (
                    <>
                      Show more <ChevronDown className="h-4 w-4" />
                    </>
                  )}
                </button>
              )}
            </section>
          )}

          {/* Content / Modules */}
          {course.modules.length > 0 && (
            <section className="rounded-2xl border border-amber-200/70 bg-white p-5 dark:border-[#2C2A22] dark:bg-[#17181D]">
              <h2 className="text-lg font-bold text-[#111827] dark:text-white">Content</h2>
              <div className="mt-2 border-b border-amber-100 dark:border-[#2C2A22]">
                <span className="inline-block border-b-2 border-amber-500 pb-2 text-sm font-bold text-amber-700 dark:border-amber-400 dark:text-amber-400">
                  Modules
                </span>
              </div>

              <div className="mt-4 space-y-3">
                {course.modules.map((mod) => {
                  const unlocked = isEnrolled || !mod.locked;
                  const accentClass = MODULE_ACCENTS[mod.accent || 'blue'];
                  return (
                    <button
                      key={mod.id}
                      type="button"
                      onClick={() => handleModuleClick(mod)}
                      className="hover-lift flex w-full cursor-pointer items-start gap-3.5 rounded-2xl border border-amber-200/60 bg-amber-50/30 p-3.5 text-left hover:border-amber-400 hover:bg-white dark:border-[#2C2A22] dark:bg-[#141518] dark:hover:border-amber-400/50"
                    >
                      <div
                        className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${accentClass}`}
                      >
                        {renderModuleIcon(mod.type)}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold text-[#111827] dark:text-white">
                          {mod.title}
                        </p>
                        <p className="font-bn mt-0.5 line-clamp-2 text-xs text-gray-600 dark:text-gray-400">
                          {mod.subtitle}
                        </p>
                        <p className="mt-1.5 text-[11px] font-medium text-gray-500 dark:text-gray-400">
                          {mod.stats ? `${mod.stats} · ` : ''}
                          {mod.publishedAt}
                        </p>
                      </div>
                      <span
                        className={`mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                          unlocked
                            ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400'
                            : 'bg-gray-100 text-gray-400 dark:bg-[#242731] dark:text-gray-500'
                        }`}
                        title={unlocked ? 'Unlocked' : 'Locked until enrolled'}
                      >
                        {unlocked ? (
                          <Unlock className="h-4 w-4" />
                        ) : (
                          <Lock className="h-4 w-4" />
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          )}
        </div>

        {/* Desktop Sticky Purchase Card */}
        <aside className="hidden lg:col-span-5 lg:block lg:sticky lg:top-24">
          <div className="rounded-2xl border border-amber-200/80 bg-white p-6 shadow-sm dark:border-[#2C2A22] dark:bg-[#17181D]">
            <p className="text-xs font-bold text-amber-600 dark:text-amber-400">
              {course.categoryLabel}
            </p>
            <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-[#111827] dark:text-white">
              {course.title}
            </h2>

            <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-medium text-gray-500 dark:text-gray-400">
              {course.teacher && <span>Teacher: {course.teacher}</span>}
              {course.validity && <span>Validity: {course.validity}</span>}
              {course.mode && <span>{course.mode}</span>}
            </div>

            <div className="mt-6 flex items-center justify-between gap-3">
              <div className="flex flex-wrap items-baseline gap-2">
                <span className="text-3xl font-extrabold tabular-nums text-[#111827] dark:text-white">
                  {formatPrice(finalINR, currency)}
                </span>
                {appliedCoupon && baseFinalINR < course.priceINR ? (
                  <span className="text-base text-gray-400 line-through tabular-nums">
                    {formatPrice(totalOriginalINR, currency)}
                  </span>
                ) : course.originalPriceINR && course.originalPriceINR > course.priceINR ? (
                  <>
                    <span className="text-base text-gray-400 line-through tabular-nums">
                      {formatPrice(course.originalPriceINR, currency)}
                    </span>
                    <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-xs font-bold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                      Save ₹{Math.round(course.originalPriceINR - course.priceINR)}
                    </span>
                  </>
                ) : null}
              </div>

              {course.priceINR > 0 && (
                <label className="flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50/60 px-3 py-1.5 text-xs font-medium text-gray-700 dark:border-[#343026] dark:bg-[#23211A] dark:text-gray-200">
                  <span>Currency:</span>
                  <select
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
                    className="cursor-pointer bg-transparent font-bold focus:outline-none"
                  >
                    {(Object.keys(CURRENCY_META) as CurrencyCode[]).map((code) => (
                      <option key={code} value={code} className="text-gray-900">
                        {code}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </div>

            {isEnrolled ? (
              <div className="mt-5">
                <div className="flex items-center gap-2 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                  <CheckCircle2 className="h-5 w-5 shrink-0" />
                  {isPdf
                    ? pdfLinks
                      ? 'Purchased · Your PDF is ready to download below'
                      : 'Purchased · PDF download link will appear here once added by admin'
                    : 'Enrolled · All course content unlocked'}
                </div>
                {renderPdfDownloadButtons()}
              </div>
            ) : canDownloadPdf ? (
              <div className="mt-5">{renderPdfDownloadButtons()}</div>
            ) : (
              <div className="mt-5 space-y-2.5">
                {course.previewPdfUrl && onOpenPreview && (
                  <button
                    type="button"
                    onClick={() => onOpenPreview(course)}
                    className="flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-amber-300/90 bg-white text-xs font-extrabold text-amber-800 transition-colors hover:bg-amber-50 dark:border-amber-500/35 dark:bg-[#23211A] dark:text-amber-300"
                  >
                    <Eye className="h-4 w-4" />
                    Read Free Sample Preview
                  </button>
                )}
                {renderOrderBumpBox()}
                <button
                  type="button"
                  onClick={triggerCheckout}
                  className="btn-yellow flex h-12 w-full cursor-pointer items-center justify-center rounded-xl text-sm font-bold"
                >
                  {course.priceINR === 0
                    ? course.actionLabel || (isPdf ? 'Get Free PDF' : 'Access Free')
                    : bumpChecked && eligibleBumpCourse
                    ? `Buy Both · ${formatPrice(finalINR, currency)}`
                    : isPdf
                    ? 'Buy PDF Now'
                    : 'Buy Now'}
                </button>
                {course.priceINR > 0 && onToggleCart && (
                  <button
                    type="button"
                    onClick={() => (isInCart && onOpenCart ? onOpenCart() : onToggleCart(course))}
                    className={`flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl border text-sm font-bold transition-colors ${
                      isInCart
                        ? 'border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-500/35 dark:bg-emerald-500/15 dark:text-emerald-300'
                        : 'border-amber-300 bg-amber-50/70 text-amber-900 hover:bg-amber-100 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200'
                    }`}
                  >
                    {isInCart ? (
                      <>
                        <Check className="h-4 w-4" />
                        In Cart · View Cart
                      </>
                    ) : (
                      <>
                        <ShoppingCart className="h-4 w-4" />
                        Add to Cart
                      </>
                    )}
                  </button>
                )}
              </div>
            )}

            {course.priceINR > 0 && !isEnrolled && (
              <div className="mt-6 border-t border-amber-100 pt-5 dark:border-[#2C2A22]">
                <p className="flex items-center gap-1.5 text-xs font-semibold text-gray-700 dark:text-gray-300">
                  <Tag className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                  Have a coupon?
                </p>
                <div className="mt-2.5 flex gap-2">
                  <input
                    type="text"
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value)}
                    placeholder="ENTER COUPON CODE"
                    className="min-w-0 flex-1 rounded-xl border border-amber-200 bg-amber-50/40 px-3 py-2.5 text-xs font-semibold uppercase tracking-wide text-gray-900 placeholder:text-gray-400 focus:border-amber-500 focus:bg-white focus:outline-none dark:border-[#343026] dark:bg-[#23211A] dark:text-white"
                  />
                  <button
                    type="button"
                    disabled={checkingCoupon}
                    onClick={handleApplyCoupon}
                    className="cursor-pointer rounded-xl bg-amber-100 px-4 py-2.5 text-xs font-bold text-amber-900 transition-colors hover:bg-amber-200 disabled:opacity-60 dark:bg-amber-500/20 dark:text-amber-300 dark:hover:bg-amber-500/30"
                  >
                    {checkingCoupon ? '…' : 'Apply'}
                  </button>
                </div>
                {couponError && (
                  <p className="mt-2 text-xs font-medium text-red-600 dark:text-red-400">
                    {couponError}
                  </p>
                )}
                {appliedCoupon && (
                  <p className="mt-2 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                    Coupon {appliedCoupon.code} applied ({appliedCoupon.label})
                  </p>
                )}
                <p className="mt-2.5 text-[11px] text-gray-500 dark:text-gray-400">
                  Try codes: <span className="font-semibold">FRIEND10</span> or{' '}
                  <span className="font-semibold">FL50</span>
                </p>
              </div>
            )}
          </div>
        </aside>
      </div>

      {/* Mobile Sticky Bottom Purchase / Download Bar */}
      {canDownloadPdf ? (
        <div className="fixed bottom-0 left-0 right-0 z-20 flex items-center justify-between gap-3 border-t border-emerald-200/80 bg-white/95 px-4 py-3 backdrop-blur-md dark:border-[#2C2A22] dark:bg-[#141518]/95 lg:hidden">
          <div className="min-w-0">
            <span className="block truncate text-xs font-bold text-emerald-700 dark:text-emerald-400">
              {isEnrolled ? 'Unlocked' : 'Free PDF'}
            </span>
            <span className="block truncate text-sm font-extrabold text-[#111827] dark:text-white">
              Ready to Download
            </span>
          </div>
          {renderPdfDownloadButtons(true)}
        </div>
      ) : (
        !isEnrolled &&
        course.priceINR > 0 && (
          <div className="fixed bottom-0 left-0 right-0 z-20 flex items-center justify-between gap-3 border-t border-amber-200/80 bg-white/95 px-4 py-3 backdrop-blur-md dark:border-[#2C2A22] dark:bg-[#141518]/95 lg:hidden">
            <div className="shrink-0">
              <span className="block text-xl font-extrabold tabular-nums text-[#111827] dark:text-white">
                {formatPrice(finalINR, currency)}
              </span>
            </div>
            <div className="flex items-center gap-2">
              {onToggleCart && (
                <button
                  type="button"
                  onClick={() => (isInCart && onOpenCart ? onOpenCart() : onToggleCart(course))}
                  aria-label={isInCart ? 'View cart' : 'Add to cart'}
                  className={`flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-xl border transition-colors ${
                    isInCart
                      ? 'border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-500/35 dark:bg-emerald-500/15 dark:text-emerald-300'
                      : 'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200'
                  }`}
                >
                  {isInCart ? <Check className="h-5 w-5" /> : <ShoppingCart className="h-5 w-5" />}
                </button>
              )}
              <button
                type="button"
                onClick={triggerCheckout}
                className="btn-yellow h-11 cursor-pointer rounded-xl px-5 text-sm font-bold"
              >
                {isPdf ? 'Buy PDF' : 'Buy Now'}
              </button>
            </div>
          </div>
        )
      )}
    </div>
  );
}
