import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ShoppingCart,
  Sparkles,
  Tag,
  Trash2,
  X,
  ArrowRight,
  AlertCircle,
} from 'lucide-react';
import { COUPON_RULES } from '../data/catalog';
import { fetchUserCouponUsage, lookupCouponByCode } from '../lib/firebase';
import type {
  BrowseCategory,
  CheckoutPayload,
  CouponRule,
  CourseItem,
  CurrencyCode,
  OrderBumpSettings,
  UserSession,
} from '../types';
import { evaluateCoupon, formatCouponDiscountText } from '../utils/coupon';
import { isPdfProduct } from '../utils/courseType';
import { CURRENCY_META, formatPrice } from '../utils/format';
import { CourseThumbnail } from './CourseThumbnail';

interface CartModalProps {
  open: boolean;
  items: CourseItem[];
  enrolledIds: string[];
  categories: BrowseCategory[];
  allCourses?: CourseItem[];
  orderBump?: OrderBumpSettings;
  user: UserSession | null;
  onClose: () => void;
  onRemoveItem: (courseId: string) => void;
  onClearCart: () => void;
  onProceedCheckout: (payload: CheckoutPayload) => void;
}

export function CartModal({
  open,
  items,
  enrolledIds,
  categories,
  allCourses = [],
  orderBump,
  user,
  onClose,
  onRemoveItem,
  onClearCart,
  onProceedCheckout,
}: CartModalProps) {
  const [currency, setCurrency] = useState<CurrencyCode>('INR');
  const [couponInput, setCouponInput] = useState('');
  const [loadedCoupon, setLoadedCoupon] = useState<CouponRule | null>(null);
  const [userCouponUsedCount, setUserCouponUsedCount] = useState(0);
  const [couponError, setCouponError] = useState<string | null>(null);
  const [checkingCoupon, setCheckingCoupon] = useState(false);
  const [bumpSelected, setBumpSelected] = useState(false);

  const payableItems = useMemo(
    () => items.filter((item) => !enrolledIds.includes(item.id) && item.priceINR > 0),
    [items, enrolledIds]
  );
  const ownedInCart = useMemo(
    () => items.filter((item) => enrolledIds.includes(item.id)),
    [items, enrolledIds]
  );

  const eligibleBumpCourse = useMemo(() => {
    if (!orderBump?.enabled || !orderBump.courseId || payableItems.length === 0) return null;
    if (enrolledIds.includes(orderBump.courseId)) return null;
    if (items.some((item) => item.id === orderBump.courseId)) return null;
    if (
      items.some(
        (item) => item.isBundle && Array.isArray(item.bundleCourseIds) && item.bundleCourseIds.includes(orderBump.courseId)
      )
    ) {
      return null;
    }
    return allCourses.find((c) => c.id === orderBump.courseId) || null;
  }, [orderBump, payableItems.length, enrolledIds, items, allCourses]);

  const effectiveBumpPrice = useMemo(() => {
    if (!eligibleBumpCourse) return 0;
    return orderBump?.bumpPriceINR !== undefined && orderBump.bumpPriceINR >= 0
      ? Math.min(orderBump.bumpPriceINR, eligibleBumpCourse.priceINR)
      : eligibleBumpCourse.priceINR;
  }, [eligibleBumpCourse, orderBump?.bumpPriceINR]);

  const checkoutItems = useMemo<CourseItem[]>(() => {
    if (bumpSelected && eligibleBumpCourse) {
      return [...payableItems, { ...eligibleBumpCourse, priceINR: effectiveBumpPrice }];
    }
    return payableItems;
  }, [bumpSelected, eligibleBumpCourse, payableItems, effectiveBumpPrice]);

  const subtotalINR = useMemo(
    () => checkoutItems.reduce((sum, item) => sum + item.priceINR, 0),
    [checkoutItems]
  );

  const evaluation = useMemo(() => {
    if (!loadedCoupon) return null;
    return evaluateCoupon(loadedCoupon, payableItems, userCouponUsedCount, categories);
  }, [loadedCoupon, payableItems, userCouponUsedCount, categories]);

  const appliedValid = Boolean(evaluation && evaluation.valid);
  const discountINR = appliedValid && evaluation ? evaluation.discountINR : 0;
  const finalINR = Math.max(0, subtotalINR - discountINR);

  useEffect(() => {
    if (!open) return;
    if (!loadedCoupon || !user?.uid) {
      setUserCouponUsedCount(0);
      return;
    }
    let cancelled = false;
    fetchUserCouponUsage(user.uid, loadedCoupon.code)
      .then((count) => {
        if (!cancelled) setUserCouponUsedCount(count);
      })
      .catch(() => {
        if (!cancelled) setUserCouponUsedCount(0);
      });
    return () => {
      cancelled = true;
    };
  }, [open, loadedCoupon, user?.uid]);

  if (!open) return null;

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
        setLoadedCoupon(null);
        setCouponError('Invalid or inactive coupon code.');
        return;
      }
      let usedCount = 0;
      if (user?.uid) {
        usedCount = await fetchUserCouponUsage(user.uid, found.code);
      }
      setUserCouponUsedCount(usedCount);
      setLoadedCoupon(found);
      const result = evaluateCoupon(found, payableItems, usedCount, categories);
      if (!result.valid) {
        setCouponError(result.reason || 'Coupon requirements not met yet.');
      }
    } catch {
      const fallback = COUPON_RULES.find((rule) => rule.code === code) || null;
      if (fallback) {
        setLoadedCoupon(fallback);
        const result = evaluateCoupon(fallback, payableItems, 0, categories);
        if (!result.valid) {
          setCouponError(result.reason || 'Coupon requirements not met yet.');
        }
      } else {
        setLoadedCoupon(null);
        setCouponError('Could not validate coupon right now.');
      }
    } finally {
      setCheckingCoupon(false);
    }
  };

  const handleClearCoupon = () => {
    setLoadedCoupon(null);
    setCouponInput('');
    setCouponError(null);
    setUserCouponUsedCount(0);
  };

  const handleCheckout = () => {
    if (checkoutItems.length === 0) return;
    onClose();
    onProceedCheckout({
      courses: checkoutItems,
      currency,
      finalINR,
      originalINR: subtotalINR,
      discountINR,
      couponCode: appliedValid && loadedCoupon ? loadedCoupon.code : null,
    });
  };

  const progressPct =
    evaluation && evaluation.minItems > 1
      ? Math.min(100, Math.round((evaluation.qualifyingItems.length / evaluation.minItems) * 100))
      : 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-label="Shopping Cart"
    >
      <button
        type="button"
        onClick={onClose}
        className="animate-fade-in fixed inset-0 bg-black/55 backdrop-blur-[2px]"
        aria-label="Close cart"
      />

      <div className="animate-sheet-up relative z-10 flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl dark:bg-[#16181F] sm:rounded-3xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-amber-200/70 bg-amber-50/60 px-5 py-4 dark:border-[#2C2A22] dark:bg-[#1B1914]">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 to-yellow-500 text-[#111827] shadow-sm">
              <ShoppingCart className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-base font-extrabold text-[#111827] dark:text-white">
                Your Cart
              </h2>
              <p className="text-xs text-gray-600 dark:text-gray-400">
                {items.length} item{items.length === 1 ? '' : 's'} selected
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {items.length > 0 && (
              <button
                type="button"
                onClick={onClearCart}
                className="cursor-pointer rounded-lg px-2.5 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/10"
              >
                Clear
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close cart"
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-white text-gray-700 hover:bg-gray-100 dark:bg-[#242731] dark:text-gray-200"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {items.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-50 text-amber-500 dark:bg-amber-500/10 dark:text-amber-400">
                <ShoppingCart className="h-8 w-8" />
              </div>
              <h3 className="mt-4 text-base font-bold text-[#111827] dark:text-white">
                Your cart is empty
              </h3>
              <p className="mt-1 max-w-xs text-xs leading-relaxed text-gray-500 dark:text-gray-400">
                Add multiple PDFs or courses to buy them together in one quick UPI payment and unlock bundle coupon discounts!
              </p>
              <button
                type="button"
                onClick={onClose}
                className="btn-yellow mt-5 h-10 cursor-pointer rounded-xl px-5 text-xs font-bold"
              >
                Browse Items
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {ownedInCart.length > 0 && (
                <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-xs text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>
                    {ownedInCart.length} item{ownedInCart.length === 1 ? ' is' : 's are'} already purchased and excluded from your total.
                  </span>
                </div>
              )}

              <ul className="space-y-2.5">
                {items.map((item) => {
                  const isOwned = enrolledIds.includes(item.id);
                  const isPdf = isPdfProduct(item);
                  return (
                    <li
                      key={item.id}
                      className={`flex items-center gap-3 rounded-2xl border p-3 transition-colors ${
                        isOwned
                          ? 'border-emerald-200/70 bg-emerald-50/30 dark:border-emerald-500/20 dark:bg-emerald-500/5'
                          : 'border-amber-200/70 bg-white dark:border-[#2C2A22] dark:bg-[#1B1D24]'
                      }`}
                    >
                      <CourseThumbnail
                        item={item}
                        className="h-14 w-14 shrink-0 rounded-xl object-cover"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="line-clamp-1 text-sm font-bold text-[#111827] dark:text-white">
                          {item.title}
                        </p>
                        <p className="mt-0.5 text-[11px] font-medium text-gray-500 dark:text-gray-400">
                          {item.categoryLabel || (isPdf ? 'PDF' : 'Course')}
                          {isOwned && (
                            <span className="ml-1.5 font-semibold text-emerald-600 dark:text-emerald-400">
                              · Already Purchased
                            </span>
                          )}
                        </p>
                        <p className="mt-1 text-sm font-extrabold tabular-nums text-amber-600 dark:text-amber-400">
                          {isOwned ? '₹0' : formatPrice(item.priceINR, currency)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onRemoveItem(item.id)}
                        aria-label={`Remove ${item.title} from cart`}
                        className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-red-200/80 text-red-600 hover:bg-red-50 dark:border-red-500/30 dark:text-red-400 dark:hover:bg-red-500/10"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </li>
                  );
                })}
              </ul>

              {/* 1-Tap Order Bump Offer */}
              {eligibleBumpCourse && orderBump && (
                <label
                  className={`flex cursor-pointer items-start gap-3 rounded-2xl border-2 border-dashed p-3.5 transition-all ${
                    bumpSelected
                      ? 'border-amber-500 bg-amber-50 dark:border-amber-400 dark:bg-amber-500/15'
                      : 'border-amber-300/90 bg-amber-50/40 hover:border-amber-400 dark:border-amber-500/40 dark:bg-[#1E1A12]'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={bumpSelected}
                    onChange={(e) => setBumpSelected(e.target.checked)}
                    className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer rounded accent-amber-500"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="inline-flex items-center gap-1 rounded bg-gradient-to-r from-amber-400 to-yellow-500 px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider text-[#111827]">
                        <Sparkles className="h-2.5 w-2.5" />
                        One-Time Offer
                      </span>
                      {eligibleBumpCourse.priceINR > effectiveBumpPrice && (
                        <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400">
                          Save ₹{Math.round(eligibleBumpCourse.priceINR - effectiveBumpPrice)}
                        </span>
                      )}
                    </div>
                    <p className="font-bn mt-1 text-xs font-extrabold leading-snug text-[#111827] dark:text-white">
                      {orderBump.headline?.trim() || `Add ${eligibleBumpCourse.title}`}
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
                      {eligibleBumpCourse.priceINR > effectiveBumpPrice && (
                        <span className="text-[10px] text-gray-400 line-through tabular-nums">
                          {formatPrice(eligibleBumpCourse.priceINR, currency)}
                        </span>
                      )}
                    </div>
                  </div>
                </label>
              )}

              {/* Coupon Section */}
              {payableItems.length > 0 && (
                <div className="rounded-2xl border border-amber-200/80 bg-amber-50/40 p-4 dark:border-[#2C2A22] dark:bg-[#1B1914]">
                  <p className="flex items-center gap-1.5 text-xs font-bold text-[#111827] dark:text-white">
                    <Tag className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                    Have a coupon or bundle code?
                  </p>
                  <div className="mt-2.5 flex gap-2">
                    <input
                      type="text"
                      value={couponInput}
                      onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                      placeholder="ENTER COUPON CODE"
                      className="min-w-0 flex-1 rounded-xl border border-amber-200 bg-white px-3 py-2.5 text-xs font-semibold uppercase tracking-wide text-gray-900 placeholder:text-gray-400 focus:border-amber-500 focus:outline-none dark:border-[#343026] dark:bg-[#12141A] dark:text-white"
                    />
                    {loadedCoupon ? (
                      <button
                        type="button"
                        onClick={handleClearCoupon}
                        className="cursor-pointer rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-xs font-bold text-gray-700 hover:bg-gray-50 dark:border-[#343846] dark:bg-[#22252E] dark:text-gray-200"
                      >
                        Remove
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={checkingCoupon}
                        onClick={handleApplyCoupon}
                        className="cursor-pointer rounded-xl bg-amber-400 px-4 py-2.5 text-xs font-bold text-[#111827] hover:bg-amber-500 disabled:opacity-60"
                      >
                        {checkingCoupon ? '…' : 'Apply'}
                      </button>
                    )}
                  </div>

                  {/* Applied success state */}
                  {appliedValid && loadedCoupon && evaluation && (
                    <div className="mt-2.5 flex items-start gap-2 rounded-xl bg-emerald-50 px-3 py-2 text-xs text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                      <div>
                        <p className="font-bold">
                          {loadedCoupon.code} applied — you save {formatPrice(discountINR, currency)}!
                        </p>
                        <p className="text-[11px] opacity-90">
                          {loadedCoupon.label || formatCouponDiscountText(loadedCoupon)}
                          {evaluation.targetLabel !== 'All Sections'
                            ? ` · Applied on ${evaluation.qualifyingItems.length} item${
                                evaluation.qualifyingItems.length === 1 ? '' : 's'
                              } from ${evaluation.targetLabel}`
                            : ''}
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Requirement not yet met (with live bundle progress bar) */}
                  {!appliedValid && loadedCoupon && evaluation && (
                    <div className="mt-2.5 rounded-xl border border-amber-300 bg-white px-3 py-2.5 text-xs text-amber-900 dark:border-amber-500/30 dark:bg-[#14151B] dark:text-amber-200">
                      <div className="flex items-start gap-2">
                        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                        <p className="font-medium leading-relaxed">{evaluation.reason}</p>
                      </div>
                      {evaluation.minItems > 1 && evaluation.qualifyingItems.length > 0 && (
                        <div className="mt-2">
                          <div className="h-2 w-full overflow-hidden rounded-full bg-amber-100 dark:bg-amber-500/15">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-amber-400 to-emerald-500 transition-all"
                              style={{ width: `${progressPct}%` }}
                            />
                          </div>
                          <p className="mt-1 text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                            {evaluation.qualifyingItems.length} / {evaluation.minItems} qualifying items added
                          </p>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Generic coupon error */}
                  {couponError && !loadedCoupon && (
                    <p className="mt-2 text-xs font-medium text-red-600 dark:text-red-400">
                      {couponError}
                    </p>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Sticky Footer Totals */}
        {payableItems.length > 0 && (
          <div className="border-t border-amber-200/70 bg-white px-5 pb-5 pt-4 dark:border-[#2C2A22] dark:bg-[#16181F]">
            <div className="mb-3 space-y-1.5 text-xs">
              <div className="flex items-center justify-between text-gray-600 dark:text-gray-400">
                <span>
                  Subtotal ({checkoutItems.length} item{checkoutItems.length === 1 ? '' : 's'})
                </span>
                <span className="font-semibold tabular-nums text-[#111827] dark:text-white">
                  {formatPrice(subtotalINR, currency)}
                </span>
              </div>
              {appliedValid && discountINR > 0 && (
                <div className="flex items-center justify-between font-semibold text-emerald-600 dark:text-emerald-400">
                  <span>Coupon Discount ({loadedCoupon?.code})</span>
                  <span className="tabular-nums">−{formatPrice(discountINR, currency)}</span>
                </div>
              )}
              <div className="flex items-center justify-between border-t border-gray-100 pt-2 dark:border-[#262933]">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-extrabold text-[#111827] dark:text-white">
                    Total Payable
                  </span>
                  <select
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
                    className="cursor-pointer rounded-md border border-gray-200 bg-gray-50 px-1.5 py-0.5 text-[10px] font-bold text-gray-700 focus:outline-none dark:border-[#343846] dark:bg-[#22252E] dark:text-gray-200"
                  >
                    {(Object.keys(CURRENCY_META) as CurrencyCode[]).map((code) => (
                      <option key={code} value={code} className="text-gray-900">
                        {code}
                      </option>
                    ))}
                  </select>
                </div>
                <span className="text-xl font-extrabold tabular-nums text-amber-600 dark:text-amber-400">
                  {formatPrice(finalINR, currency)}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleCheckout}
              className="btn-yellow flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl text-sm font-extrabold"
            >
              <span>Proceed to Pay {formatPrice(finalINR, currency)}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
