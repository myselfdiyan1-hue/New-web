import type { BrowseCategory, CouponRule, CourseItem } from '../types';
import { isPdfProduct } from './courseType';

export const COUPON_TARGET_ALL = 'all';
export const COUPON_TARGET_ALL_PDFS = '__all_pdfs__';

export interface CouponEvaluation {
  valid: boolean;
  reason?: string;
  qualifyingItems: CourseItem[];
  originalSubtotal: number;
  qualifyingSubtotal: number;
  discountINR: number;
  finalINR: number;
  targetLabel: string;
  minItems: number;
  shortfall: number;
}

export function getCouponTargetLabel(
  targetCategory: string | undefined,
  categories?: BrowseCategory[]
): string {
  const clean = (targetCategory || '').trim();
  if (!clean || clean === COUPON_TARGET_ALL) return 'All Sections';
  if (clean === COUPON_TARGET_ALL_PDFS) return 'All PDFs & Sample Papers';
  const match = categories?.find((c) => c.id === clean);
  if (match?.label) return match.label;
  return clean.replace(/-/g, ' ').replace(/\b\w/g, (ch) => ch.toUpperCase());
}

export function doesItemMatchCouponTarget(item: CourseItem, targetCategory?: string): boolean {
  const clean = (targetCategory || '').trim();
  if (!clean || clean === COUPON_TARGET_ALL) return true;
  if (clean === COUPON_TARGET_ALL_PDFS) return isPdfProduct(item);
  return item.category === clean;
}

export function formatCouponDiscountText(coupon: CouponRule): string {
  return coupon.type === 'percent' ? `${coupon.value}% off` : `₹${coupon.value} off`;
}

export function evaluateCoupon(
  coupon: CouponRule,
  items: CourseItem[],
  userUsedCount = 0,
  categories?: BrowseCategory[]
): CouponEvaluation {
  const paidItems = items.filter((item) => item.priceINR > 0);
  const originalSubtotal = paidItems.reduce((sum, item) => sum + item.priceINR, 0);
  const targetLabel = getCouponTargetLabel(coupon.targetCategory, categories);
  const minItems = Math.max(1, Math.floor(Number(coupon.minItems) || 1));
  const maxUsesPerUser = Math.max(0, Math.floor(Number(coupon.maxUsesPerUser) || 0));
  const maxTotalUses = Math.max(0, Math.floor(Number(coupon.maxTotalUses) || 0));
  const usedCount = Math.max(0, Math.floor(Number(coupon.usedCount) || 0));

  const qualifyingItems = paidItems.filter((item) =>
    doesItemMatchCouponTarget(item, coupon.targetCategory)
  );
  const qualifyingSubtotal = qualifyingItems.reduce((sum, item) => sum + item.priceINR, 0);
  const shortfall = Math.max(0, minItems - qualifyingItems.length);

  if (coupon.active === false) {
    return {
      valid: false,
      reason: 'This coupon is currently paused or expired.',
      qualifyingItems,
      originalSubtotal,
      qualifyingSubtotal,
      discountINR: 0,
      finalINR: originalSubtotal,
      targetLabel,
      minItems,
      shortfall,
    };
  }

  if (paidItems.length === 0) {
    return {
      valid: false,
      reason: 'Add at least one paid item to apply a coupon.',
      qualifyingItems,
      originalSubtotal,
      qualifyingSubtotal,
      discountINR: 0,
      finalINR: originalSubtotal,
      targetLabel,
      minItems,
      shortfall,
    };
  }

  if (maxTotalUses > 0 && usedCount >= maxTotalUses) {
    return {
      valid: false,
      reason: 'This coupon has reached its maximum total usage limit.',
      qualifyingItems,
      originalSubtotal,
      qualifyingSubtotal,
      discountINR: 0,
      finalINR: originalSubtotal,
      targetLabel,
      minItems,
      shortfall,
    };
  }

  if (maxUsesPerUser > 0 && userUsedCount >= maxUsesPerUser) {
    return {
      valid: false,
      reason: `You have already used "${coupon.code}" ${maxUsesPerUser} time${
        maxUsesPerUser === 1 ? '' : 's'
      } (max limit reached).`,
      qualifyingItems,
      originalSubtotal,
      qualifyingSubtotal,
      discountINR: 0,
      finalINR: originalSubtotal,
      targetLabel,
      minItems,
      shortfall,
    };
  }

  const discountLabel = formatCouponDiscountText(coupon);
  if (qualifyingItems.length === 0) {
    return {
      valid: false,
      reason: `This coupon only applies to "${targetLabel}". Add items from that section to use it.`,
      qualifyingItems,
      originalSubtotal,
      qualifyingSubtotal,
      discountINR: 0,
      finalINR: originalSubtotal,
      targetLabel,
      minItems,
      shortfall,
    };
  }

  if (qualifyingItems.length < minItems) {
    return {
      valid: false,
      reason: `Add ${shortfall} more item${shortfall === 1 ? '' : 's'} from "${targetLabel}" (${
        qualifyingItems.length
      }/${minItems}) to unlock ${discountLabel}!`,
      qualifyingItems,
      originalSubtotal,
      qualifyingSubtotal,
      discountINR: 0,
      finalINR: originalSubtotal,
      targetLabel,
      minItems,
      shortfall,
    };
  }

  let discountINR = 0;
  if (coupon.type === 'percent') {
    const pct = Math.max(0, Math.min(100, Number(coupon.value) || 0));
    discountINR = Math.round((qualifyingSubtotal * pct) / 100);
  } else {
    discountINR = Math.min(qualifyingSubtotal, Math.max(0, Math.round(Number(coupon.value) || 0)));
  }

  const finalINR = Math.max(0, Math.round(originalSubtotal - discountINR));

  return {
    valid: true,
    qualifyingItems,
    originalSubtotal,
    qualifyingSubtotal,
    discountINR,
    finalINR,
    targetLabel,
    minItems,
    shortfall: 0,
  };
}
