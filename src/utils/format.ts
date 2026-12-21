import type { CurrencyCode } from '../types';

export const CURRENCY_META: Record<
  CurrencyCode,
  { symbol: string; rateFromINR: number; label: string }
> = {
  INR: { symbol: '₹', rateFromINR: 1, label: 'INR' },
  BDT: { symbol: '৳', rateFromINR: 1.43, label: 'BDT' },
  USD: { symbol: '$', rateFromINR: 0.012, label: 'USD' },
};

export function formatPrice(amountINR: number, currency: CurrencyCode = 'INR'): string {
  if (amountINR <= 0) {
    return 'Free';
  }
  const meta = CURRENCY_META[currency];
  const converted = amountINR * meta.rateFromINR;
  if (currency === 'USD') {
    return `${meta.symbol}${converted.toFixed(2)}`;
  }
  const rounded = Math.round(converted);
  return `${meta.symbol}${rounded.toLocaleString('en-IN')}`;
}
