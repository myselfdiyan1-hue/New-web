import { Check, Copy, Printer, X } from 'lucide-react';
import { useState } from 'react';
import type { CurrencyCode, PaymentThemeId } from '../types';
import { formatPrice } from '../utils/format';
import { PAYMENT_THEME_MAP } from '../utils/paymentThemes';
import { ThemeEmblem } from './PaymentThemeArt';

export interface InvoiceLineItem {
  title: string;
  priceINR: number;
  isBundle?: boolean;
}

export interface InvoiceData {
  orderRef: string;
  utr: string;
  issuedAt: string;
  merchantName: string;
  merchantLogoUrl?: string;
  merchantUpi?: string;
  customerName: string;
  customerEmail?: string;
  items: InvoiceLineItem[];
  currency: CurrencyCode;
  subtotalINR: number;
  discountINR: number;
  couponCode?: string | null;
  totalINR: number;
  supportText?: string;
  themeId: PaymentThemeId;
  tickColor?: string;
}

function getInvoiceStyles(themeId: PaymentThemeId, tickColor = '#10b981') {
  if (themeId === 'natural') {
    return {
      card: 'border-2 border-[#c3d2bd] bg-[#faf7f0] text-[#1f3328]',
      header: 'bg-gradient-to-br from-[#234736] to-[#34614b] text-[#f8f5ec]',
      headerSub: 'text-[#cde0ce]',
      accentText: 'text-[#244c38]',
      rule: 'border-[#d8e0d2]',
      rowBg: 'bg-[#f1ede2]',
      totalBar: 'bg-[#e6eee3] text-[#1c3528] border border-[#c3d3be]',
      stamp: 'border-[#2f5d47] text-[#2f5d47] bg-[#e9f1e6]/80',
      displayFont: { fontFamily: 'Georgia, Cambria, "Times New Roman", serif' },
    };
  }
  if (themeId === 'universal') {
    return {
      card: 'border border-[#cbd5e1] bg-white text-[#0f172a]',
      header: 'bg-gradient-to-r from-[#0a1c36] via-[#0f2747] to-[#1d4ed8] text-white',
      headerSub: 'text-blue-200',
      accentText: 'text-[#1d4ed8]',
      rule: 'border-[#e2e8f0]',
      rowBg: 'bg-[#f8fafc]',
      totalBar: 'bg-[#eff6ff] text-[#0f2747] border border-[#bfdbfe]',
      stamp: 'border-[#1d4ed8] text-[#1d4ed8] bg-[#eff6ff]',
      displayFont: undefined,
    };
  }
  if (themeId === 'cosmic') {
    return {
      card: 'border border-amber-300/40 bg-white text-[#0f172a]',
      header: 'bg-gradient-to-br from-[#090b16] via-[#1b1b45] to-[#331a4d] text-white',
      headerSub: 'text-amber-200/90',
      accentText: 'text-[#b45309]',
      rule: 'border-slate-200',
      rowBg: 'bg-slate-50',
      totalBar: 'bg-[#0f1328] text-[#fde68a] border border-amber-400/35',
      stamp: 'border-amber-500 text-amber-700 bg-amber-50',
      displayFont: undefined,
    };
  }
  return {
    card: 'border border-gray-200 bg-white text-[#111827]',
    header: 'bg-[#111827] text-white',
    headerSub: 'text-gray-300',
    accentText: 'text-[#111827]',
    rule: 'border-gray-200',
    rowBg: 'bg-gray-50',
    totalBar: 'bg-gray-100 text-[#111827] border border-gray-200',
    stamp: '',
    stampStyle: { borderColor: tickColor, color: tickColor, backgroundColor: `${tickColor}14` },
    displayFont: undefined,
  };
}

export function ThemedInvoiceCard({ data }: { data: InvoiceData }) {
  const safeTick = /^#[0-9a-fA-F]{6}$/.test((data.tickColor || '').trim())
    ? (data.tickColor || '#10b981').trim()
    : '#10b981';
  const styles = getInvoiceStyles(data.themeId, safeTick);
  const meta = PAYMENT_THEME_MAP[data.themeId];

  return (
    <div
      className={`invoice-print-area overflow-hidden rounded-2xl shadow-lg ${styles.card}`}
    >
      {/* Masthead */}
      <div className={`relative overflow-hidden px-5 py-5 sm:px-6 ${styles.header}`}>
        {data.themeId === 'cosmic' && (
          <svg
            aria-hidden="true"
            viewBox="0 0 360 120"
            className="pointer-events-none absolute inset-0 h-full w-full opacity-55"
            fill="none"
          >
            <ellipse
              cx="300"
              cy="60"
              rx="105"
              ry="28"
              transform="rotate(-14 300 60)"
              stroke="#fbbf24"
              strokeOpacity="0.35"
            />
            <circle cx="48" cy="24" r="1.4" fill="#fde68a" />
            <circle cx="152" cy="18" r="1" fill="#e0f2fe" />
            <circle cx="242" cy="28" r="1.2" fill="#ffffff" />
            <circle cx="322" cy="22" r="1.6" fill="#38bdf8" />
            <circle cx="212" cy="96" r="1" fill="#fde68a" />
          </svg>
        )}
        {data.themeId === 'universal' && (
          <svg
            aria-hidden="true"
            viewBox="0 0 360 120"
            className="pointer-events-none absolute inset-0 h-full w-full opacity-20"
            fill="none"
          >
            <circle cx="320" cy="60" r="58" stroke="#ffffff" strokeWidth="0.9" />
            <ellipse cx="320" cy="60" rx="26" ry="58" stroke="#ffffff" strokeWidth="0.9" />
            <line x1="0" y1="98" x2="360" y2="98" stroke="#93c5fd" strokeWidth="0.6" />
          </svg>
        )}
        {data.themeId === 'natural' && (
          <svg
            aria-hidden="true"
            viewBox="0 0 180 120"
            className="pointer-events-none absolute right-0 top-0 h-28 w-40 text-white/15"
            fill="currentColor"
          >
            <path d="M168 4 C135 28, 110 58, 92 104" fill="none" stroke="currentColor" strokeWidth="1.5" />
            <ellipse cx="144" cy="22" rx="16" ry="6" transform="rotate(-36 144 22)" />
            <ellipse cx="122" cy="48" rx="15" ry="5.5" transform="rotate(-48 122 48)" />
            <ellipse cx="148" cy="54" rx="13" ry="4.5" transform="rotate(18 148 54)" />
          </svg>
        )}

        <div className="relative flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            {data.merchantLogoUrl ? (
              <img
                src={data.merchantLogoUrl}
                alt={data.merchantName}
                referrerPolicy="no-referrer"
                className="h-10 w-10 shrink-0 rounded-xl bg-white/90 object-cover ring-1 ring-white/25"
              />
            ) : (
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/15 text-base font-black text-white ring-1 ring-white/25">
                {data.merchantName.slice(0, 1).toUpperCase()}
              </div>
            )}
            <div className="min-w-0">
              <p
                style={styles.displayFont}
                className="truncate text-lg font-extrabold tracking-tight"
              >
                {data.merchantName}
              </p>
              <p className={`mt-0.5 flex items-center gap-1.5 text-[11px] font-medium ${styles.headerSub}`}>
                <ThemeEmblem themeId={data.themeId} className="h-3.5 w-3.5" />
                <span>
                  {data.themeId === 'classic' ? 'Payment Receipt' : `${meta.name} Edition Receipt`}
                </span>
              </p>
            </div>
          </div>

          <div className="text-right">
            <p className={`text-[10px] font-bold uppercase tracking-[0.14em] ${styles.headerSub}`}>
              Invoice
            </p>
            <p className="font-mono text-sm font-bold tracking-wider">{data.orderRef}</p>
          </div>
        </div>
      </div>

      {/* Natural subtle rule */}
      {data.themeId === 'natural' && (
        <div className="h-1 bg-gradient-to-r from-[#c6935b] via-[#e2c299] to-[#c6935b]" />
      )}
      {data.themeId === 'cosmic' && (
        <div className="h-0.5 bg-gradient-to-r from-sky-400 via-amber-300 to-indigo-400" />
      )}

      {/* Body */}
      <div className="space-y-4 px-5 py-5 sm:px-6">
        {/* Billed To & Metadata Grid */}
        <div className={`grid grid-cols-2 gap-3 border-b pb-4 text-xs ${styles.rule}`}>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-gray-500">
              Billed To
            </p>
            <p className="mt-1 font-bold">{data.customerName || 'Student'}</p>
            {data.customerEmail && (
              <p className="mt-0.5 truncate text-[11px] text-gray-500">{data.customerEmail}</p>
            )}
          </div>
          <div className="text-right">
            <p className="text-[10px] font-bold uppercase tracking-wider text-gray-500">
              Issued Date
            </p>
            <p className="mt-1 font-semibold tabular-nums">{data.issuedAt}</p>
            {data.utr && (
              <p className="mt-0.5 font-mono text-[11px] text-gray-500">UTR: {data.utr}</p>
            )}
          </div>
        </div>

        {/* Itemized Table */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-gray-500">
            <span>Description</span>
            <span>Amount</span>
          </div>
          <div className={`divide-y rounded-xl border px-3.5 ${styles.rule} ${styles.rowBg}`}>
            {data.items.map((item, idx) => (
              <div key={idx} className="flex items-start justify-between gap-3 py-2.5 text-xs">
                <div className="min-w-0">
                  <p className="font-semibold leading-snug">{item.title}</p>
                  {item.isBundle && (
                    <p className={`text-[10px] font-bold ${styles.accentText}`}>Bundle Pack</p>
                  )}
                </div>
                <span className="shrink-0 font-bold tabular-nums">
                  {formatPrice(item.priceINR, data.currency)}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Totals */}
        <div className="space-y-1.5 text-xs">
          <div className="flex items-center justify-between text-gray-600">
            <span>Subtotal</span>
            <span className="tabular-nums font-medium">
              {formatPrice(data.subtotalINR, data.currency)}
            </span>
          </div>
          {data.discountINR > 0 && (
            <div className="flex items-center justify-between text-emerald-700">
              <span>
                Discount{data.couponCode ? ` (${data.couponCode})` : ''}
              </span>
              <span className="tabular-nums font-semibold">
                −{formatPrice(data.discountINR, data.currency)}
              </span>
            </div>
          )}
          <div
            className={`mt-2 flex items-center justify-between rounded-xl px-4 py-3 ${styles.totalBar}`}
          >
            <span className="text-xs font-bold uppercase tracking-wider">Total Paid</span>
            <span
              style={styles.displayFont}
              className="text-lg font-extrabold tabular-nums"
            >
              {formatPrice(data.totalINR, data.currency)}
            </span>
          </div>
        </div>

        {/* Footer Seal & Verification */}
        <div className={`flex flex-wrap items-center justify-between gap-3 border-t pt-4 ${styles.rule}`}>
          <div className="text-[11px] text-gray-500">
            <p className="font-semibold text-gray-700">Payment Method: UPI</p>
            {data.merchantUpi && <p className="font-mono text-[10px]">{data.merchantUpi}</p>}
            {data.supportText && <p className="mt-0.5 text-[10px]">{data.supportText}</p>}
          </div>

          <div
            style={data.themeId === 'classic' ? styles.stampStyle : undefined}
            className={`inline-flex items-center gap-1.5 rounded-lg border-2 px-3 py-1.5 text-[10px] font-black uppercase tracking-[0.12em] ${styles.stamp}`}
          >
            <Check className="h-3.5 w-3.5" strokeWidth={3} />
            Paid · Verified
          </div>
        </div>
      </div>
    </div>
  );
}

interface ThemedInvoiceModalProps {
  data: InvoiceData | null;
  onClose: () => void;
}

export function ThemedInvoiceModal({ data, onClose }: ThemedInvoiceModalProps) {
  const [copied, setCopied] = useState(false);

  if (!data) return null;

  const handlePrint = () => {
    window.print();
  };

  const handleCopyText = async () => {
    const lines = [
      `${data.merchantName} — INVOICE (${data.orderRef})`,
      `Date: ${data.issuedAt}`,
      `Billed To: ${data.customerName}${data.customerEmail ? ` (${data.customerEmail})` : ''}`,
      ...data.items.map((i) => `- ${i.title}: ${formatPrice(i.priceINR, data.currency)}`),
      data.discountINR > 0
        ? `Discount${data.couponCode ? ` (${data.couponCode})` : ''}: -${formatPrice(data.discountINR, data.currency)}`
        : '',
      `Total Paid: ${formatPrice(data.totalINR, data.currency)}`,
      data.utr ? `UTR: ${data.utr}` : '',
      'Status: PAID & VERIFIED',
    ].filter(Boolean);
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="Payment Invoice"
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="Close invoice"
        className="no-print animate-fade-in fixed inset-0 bg-black/65 backdrop-blur-[2px]"
      />
      <div className="animate-sheet-up relative z-10 flex max-h-[92vh] w-full max-w-lg flex-col gap-3">
        <div className="overflow-y-auto rounded-2xl">
          <ThemedInvoiceCard data={data} />
        </div>

        {/* Action Bar */}
        <div className="no-print flex items-center gap-2 rounded-2xl border border-white/15 bg-[#111827]/95 p-2.5 shadow-xl backdrop-blur-md">
          <button
            type="button"
            onClick={handlePrint}
            className="btn-yellow flex h-10 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl px-4 text-xs font-extrabold"
          >
            <Printer className="h-3.5 w-3.5" />
            Print / Save PDF
          </button>
          <button
            type="button"
            onClick={handleCopyText}
            className="flex h-10 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3.5 text-xs font-bold text-white hover:bg-white/20"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? 'Copied' : 'Copy'}
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close invoice"
            className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl bg-white/10 text-white hover:bg-white/20"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
