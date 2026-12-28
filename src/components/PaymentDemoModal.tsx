import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  Download,
  Loader2,
  Lock,
  Mail,
  RefreshCw,
  X,
} from 'lucide-react';
import type { CourseItem, PaymentSettings, SiteSettings } from '../types';
import { isPdfProduct } from '../utils/courseType';
import { formatPrice } from '../utils/format';
import { StyledQrCode } from './StyledQrCode';

interface PaymentDemoModalProps {
  course: CourseItem | null;
  siteSettings: SiteSettings;
  paymentSettings: PaymentSettings;
  /** Seconds before auto-transitioning from paying → verified (0 = manual Check Now click only) */
  verifyDelaySec: number;
  /** Optional custom amount override in INR (null = use course's priceINR) */
  overrideAmountINR?: number | null;
  /** Optional fake coupon code shown under Order Total */
  demoCouponCode?: string;
  /** Optional demo discount subtracted when coupon code is set */
  demoDiscountINR?: number;
  /** Whether to show simulated "Invoice sent to email" line on success screen */
  showEmailReceiptLine?: boolean;
  /** Optional fake recipient email displayed in the simulated receipt line */
  demoEmail?: string;
  onClose: () => void;
  onNotify?: (msg: string) => void;
}

function generateDemoOrderRef(): string {
  const alphabet = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  let code = '';
  for (let i = 0; i < 6; i += 1) {
    code += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return `GB-${code}`;
}

function generateDemoUtr(): string {
  const digits = '0123456789';
  let out = '43';
  for (let i = 0; i < 10; i += 1) {
    out += digits[Math.floor(Math.random() * digits.length)];
  }
  return out;
}

function formatCountdown(totalSeconds: number): string {
  const safe = Math.max(0, totalSeconds);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function PaymentDemoModal({
  course,
  siteSettings,
  paymentSettings,
  verifyDelaySec,
  overrideAmountINR = null,
  demoCouponCode = '',
  demoDiscountINR = 0,
  showEmailReceiptLine = true,
  demoEmail = 'student@gmail.com',
  onClose,
  onNotify,
}: PaymentDemoModalProps) {
  const [step, setStep] = useState<'pay' | 'success'>('pay');
  const [secondsLeft, setSecondsLeft] = useState(600);
  const [checking, setChecking] = useState(false);
  const [showManualUtr, setShowManualUtr] = useState(false);
  const [utrInput, setUtrInput] = useState('');
  const [utrChecking, setUtrChecking] = useState(false);
  const [copiedOrderRef, setCopiedOrderRef] = useState(false);
  const [copiedUpi, setCopiedUpi] = useState(false);
  const [orderRef, setOrderRef] = useState(() => generateDemoOrderRef());
  const [verifiedUtr, setVerifiedUtr] = useState(() => generateDemoUtr());

  // Reset state whenever a new demo course opens
  useEffect(() => {
    if (!course) return;
    setStep('pay');
    setSecondsLeft(600);
    setChecking(false);
    setShowManualUtr(false);
    setUtrInput('');
    setUtrChecking(false);
    setCopiedOrderRef(false);
    setCopiedUpi(false);
    setOrderRef(generateDemoOrderRef());
    setVerifiedUtr(generateDemoUtr());
  }, [course]);

  // Countdown timer
  useEffect(() => {
    if (!course || step !== 'pay') return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [course, step]);

  // Auto-verify simulation timer
  useEffect(() => {
    if (!course || step !== 'pay' || verifyDelaySec <= 0) return;
    const startCheckAt = Math.max(800, (verifyDelaySec - 1.2) * 1000);
    const completeAt = verifyDelaySec * 1000;

    const checkTimer = window.setTimeout(() => {
      setChecking(true);
    }, startCheckAt);

    const doneTimer = window.setTimeout(() => {
      setChecking(false);
      setStep('success');
    }, completeAt);

    return () => {
      window.clearTimeout(checkTimer);
      window.clearTimeout(doneTimer);
    };
  }, [course, step, verifyDelaySec]);

  const payeeName =
    paymentSettings.payeeName.trim() || siteSettings.siteName.trim() || 'GYAN BINDU';
  const upiId = paymentSettings.upiId.trim() || 'demo@upi';
  const tickColor = /^#[0-9a-fA-F]{6}$/.test((paymentSettings.successTickColor || '').trim())
    ? (paymentSettings.successTickColor || '#10b981').trim()
    : '#10b981';

  const baseAmount =
    overrideAmountINR !== null && overrideAmountINR >= 0
      ? overrideAmountINR
      : Math.max(1, course?.priceINR || 49);
  const cleanCoupon = demoCouponCode.trim().toUpperCase();
  const appliedDiscount = cleanCoupon ? Math.max(0, Math.min(baseAmount - 1, demoDiscountINR)) : 0;
  const finalAmount = Math.max(1, baseAmount - appliedDiscount);
  const formattedTotal = Number.isInteger(finalAmount)
    ? `${finalAmount}.00`
    : finalAmount.toFixed(2);

  // Use a non-payable sample URI so even if a viewer scans the video frame, no real debit occurs
  const demoQrUri = useMemo(() => {
    return `upi://pay?pa=example-demo@upi&pn=${encodeURIComponent(
      payeeName
    )}&am=${finalAmount.toFixed(2)}&cu=INR&tn=${encodeURIComponent(`DEMO ${orderRef}`)}`;
  }, [payeeName, finalAmount, orderRef]);

  if (!course) return null;

  const isPdf = isPdfProduct(course);

  const handleCopyOrderRef = async () => {
    try {
      await navigator.clipboard.writeText(orderRef);
    } catch {
      // ignore clipboard errors
    }
    setCopiedOrderRef(true);
    window.setTimeout(() => setCopiedOrderRef(false), 1600);
  };

  const handleCopyUpi = async () => {
    try {
      await navigator.clipboard.writeText(upiId);
    } catch {
      // ignore clipboard errors
    }
    setCopiedUpi(true);
    window.setTimeout(() => setCopiedUpi(false), 1600);
  };

  const handleManualCheckNow = () => {
    if (checking || step !== 'pay') return;
    setChecking(true);
    window.setTimeout(() => {
      setChecking(false);
      setStep('success');
    }, 950);
  };

  const handleDemoUtrSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (utrChecking || checking || step !== 'pay') return;
    const cleaned = utrInput.trim().replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
    if (cleaned.length >= 6) {
      setVerifiedUtr(cleaned);
    }
    setUtrChecking(true);
    window.setTimeout(() => {
      setUtrChecking(false);
      setStep('success');
    }, 900);
  };

  const handleDemoAction = (label: string) => {
    onNotify?.(`Demo finished — ${label} (no real payment or file change).`);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Payment Checkout Preview"
    >
      <button
        type="button"
        onClick={onClose}
        className="animate-fade-in fixed inset-0 bg-black/55 backdrop-blur-[3px]"
        aria-label="Close"
      />

      <div className="relative z-10 w-full max-w-[360px]">
        {/* Subtle offset accent backing layer matching live CheckoutModal */}
        {step === 'pay' && (
          <div
            aria-hidden="true"
            style={{ backgroundColor: tickColor }}
            className="pointer-events-none absolute -bottom-2 -right-2 left-3 top-3 rounded-[26px] opacity-55"
          />
        )}

        <div className="animate-sheet-up relative flex max-h-[92vh] w-full flex-col overflow-hidden rounded-[24px] border border-gray-200/80 bg-white text-[#111827] shadow-2xl">
          <div
            className={
              step === 'success'
                ? 'relative overflow-y-auto bg-white p-6 sm:p-7'
                : 'overflow-y-auto bg-white px-5 pb-4 pt-4 text-[#111827]'
            }
          >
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
                      {formatPrice(finalAmount, 'INR')}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 border-t border-gray-200/70 py-1.5">
                    <span className="text-gray-500">Order ID</span>
                    <span className="font-mono font-semibold text-[#111827]">{orderRef}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2 border-t border-gray-200/70 py-1.5">
                    <span className="text-gray-500">UTR / Ref</span>
                    <span className="font-mono font-semibold text-[#111827]">{verifiedUtr}</span>
                  </div>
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

                <p className="mt-3 text-xs font-medium text-gray-500">
                  Payment detected automatically! Order {orderRef} unlocked.
                </p>

                {showEmailReceiptLine && (
                  <div className="mt-3.5 flex items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-800">
                    <Mail className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">
                      Invoice sent to {demoEmail.trim() || 'student@gmail.com'}
                    </span>
                  </div>
                )}

                <div className="mt-5 space-y-2.5">
                  {isPdf && (
                    <button
                      type="button"
                      onClick={() => handleDemoAction('Download PDF Now clicked')}
                      style={{ backgroundColor: tickColor }}
                      className="flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl text-sm font-bold text-white shadow-sm transition-opacity hover:opacity-95"
                    >
                      <Download className="h-4 w-4" />
                      Download PDF Now
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleDemoAction(isPdf ? 'Open PDF Page' : 'Open Course Content')}
                    className="h-11 w-full cursor-pointer rounded-xl border border-gray-200 bg-white text-sm font-bold text-[#111827] transition-colors hover:bg-gray-50"
                  >
                    {isPdf ? 'Open PDF Page' : 'Open Course Content'}
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleDemoUtrSubmit} className="space-y-3 text-[#111827]">
                {/* Top Minimal Brand Bar */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    {siteSettings.logoUrl ? (
                      <img
                        src={siteSettings.logoUrl}
                        alt={payeeName}
                        className="h-6 w-6 shrink-0 rounded-md object-cover"
                      />
                    ) : (
                      <span
                        style={{ backgroundColor: tickColor }}
                        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-xs font-black text-white"
                      >
                        {payeeName.slice(0, 1).toUpperCase()}
                      </span>
                    )}
                    <span className="truncate text-sm font-extrabold tracking-tight text-[#111827]">
                      {payeeName}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={onClose}
                    aria-label="Close checkout"
                    className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full bg-gray-100 text-gray-500 transition-colors hover:bg-gray-200 hover:text-gray-800"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>

                {/* Order Total */}
                <div className="pt-0.5">
                  <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-gray-400">
                    Order Total
                  </p>
                  <div className="mt-0.5 flex items-baseline gap-1.5">
                    <span className="text-[28px] font-black leading-none tracking-tight tabular-nums text-[#111827]">
                      ₹{formattedTotal}
                    </span>
                    <span className="text-[11px] font-bold uppercase tracking-wide text-gray-400">
                      INR
                    </span>
                  </div>
                  {cleanCoupon && (
                    <p className="mt-1 truncate text-[10px] font-medium text-gray-500">
                      Coupon {cleanCoupon}
                      {appliedDiscount > 0 ? ` (−₹${appliedDiscount})` : ''}
                    </p>
                  )}
                </div>

                {/* Inner Crisp White QR Box */}
                <div className="rounded-2xl border border-gray-100 bg-white px-3 pb-3 pt-3.5 text-center shadow-[0_2px_14px_rgba(17,24,39,0.04)]">
                  <StyledQrCode
                    value={demoQrUri}
                    minimal
                    accentColor={tickColor}
                    style={paymentSettings.qrStyle}
                    logoUrl={paymentSettings.qrLogoUrl}
                    size={168}
                    showDownload
                    downloadLabel="Save QR"
                    downloadFileName={`demo-qr-rs${finalAmount}.png`}
                    caption="Scan & pay with any UPI app"
                  />
                </div>

                {/* Compact Key-Value Summary Rows */}
                <div className="divide-y divide-gray-100 rounded-xl px-0.5 text-xs">
                  <div className="flex items-center justify-between gap-2 py-2">
                    <span className="text-gray-400">Merchant</span>
                    <span className="inline-flex min-w-0 items-center gap-1 font-bold text-[#111827]">
                      <span className="truncate">{payeeName}</span>
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2 py-2">
                    <span className="text-gray-400">Order ID</span>
                    <button
                      type="button"
                      onClick={handleCopyOrderRef}
                      title="Copy Order ID"
                      className="inline-flex cursor-pointer items-center gap-1.5 font-mono text-[11px] font-bold text-[#111827] hover:opacity-75"
                    >
                      <span className="max-w-[160px] truncate">{orderRef}</span>
                      {copiedOrderRef ? (
                        <Check className="h-3.5 w-3.5 text-emerald-500" />
                      ) : (
                        <Copy className="h-3.5 w-3.5 text-gray-400" />
                      )}
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-2 py-2">
                    <span className="text-gray-400">Expires In</span>
                    <span className="inline-flex items-center gap-1 font-mono text-[11px] font-bold text-[#111827]">
                      <Clock className="h-3.5 w-3.5 text-gray-400" />
                      {formatCountdown(secondsLeft)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2 py-2">
                    <span className="text-gray-400">Verification</span>
                    <span
                      style={{
                        backgroundColor: `${tickColor}18`,
                        color: tickColor,
                      }}
                      className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold"
                    >
                      <span
                        style={{
                          borderColor: `${tickColor}40`,
                          borderTopColor: tickColor,
                        }}
                        className="h-3 w-3 animate-spin rounded-full border-2"
                        aria-hidden="true"
                      />
                      {checking ? 'Checking…' : 'Waiting for payment…'}
                    </span>
                  </div>
                </div>

                {/* Compact Check Now Button */}
                <button
                  type="button"
                  disabled={checking}
                  onClick={handleManualCheckNow}
                  style={{ backgroundColor: tickColor }}
                  className="flex h-10 w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl text-xs font-bold text-white shadow-xs transition-opacity hover:opacity-90 active:scale-[0.99] disabled:opacity-65"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${checking ? 'animate-spin' : ''}`} />
                  {checking ? 'Checking Payment…' : 'Check Now'}
                </button>

                {/* Collapsible UTR Option (Matches live page) */}
                <div className="overflow-hidden rounded-xl border border-gray-100 bg-gray-50/70">
                  <button
                    type="button"
                    onClick={() => setShowManualUtr((prev) => !prev)}
                    className="flex w-full cursor-pointer items-center justify-between px-3 py-2 text-left text-[11px] font-semibold text-gray-600 hover:text-[#111827]"
                  >
                    <span>Having trouble? Verify with UTR</span>
                    {showManualUtr ? (
                      <ChevronUp className="h-3.5 w-3.5 text-gray-400" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5 text-gray-400" />
                    )}
                  </button>

                  {showManualUtr && (
                    <div className="space-y-2.5 border-t border-gray-100 px-3 pb-3 pt-2.5">
                      <div className="relative">
                        <input
                          type="text"
                          value={utrInput}
                          onChange={(e) => setUtrInput(e.target.value)}
                          placeholder="Paste 12-digit UTR (auto-verifies)"
                          maxLength={32}
                          className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 pr-9 font-mono text-xs font-semibold tracking-wider text-[#111827] placeholder:font-sans placeholder:font-normal placeholder:tracking-normal focus:border-gray-400 focus:outline-none"
                        />
                        {utrChecking && (
                          <Loader2 className="absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 animate-spin text-emerald-600" />
                        )}
                      </div>
                      <button
                        type="submit"
                        disabled={utrChecking}
                        className="flex h-9 w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-[#111827] text-[11px] font-bold text-white hover:bg-black disabled:opacity-60"
                      >
                        {utrChecking ? (
                          <>
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            Checking UTR…
                          </>
                        ) : (
                          <>
                            <Lock className="h-3.5 w-3.5" />
                            Verify UTR
                          </>
                        )}
                      </button>
                    </div>
                  )}
                </div>

                {/* Minimal Footer */}
                <div className="flex items-center justify-center gap-2 pt-0.5 text-[11px] text-gray-400">
                  <button
                    type="button"
                    onClick={handleCopyUpi}
                    className="inline-flex cursor-pointer items-center gap-1 font-medium text-gray-500 hover:text-[#111827]"
                  >
                    {copiedUpi ? (
                      <>
                        <Check className="h-3 w-3 text-emerald-500" />
                        Copied UPI
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" />
                        Copy UPI ID
                      </>
                    )}
                  </button>
                  <span aria-hidden="true">·</span>
                  <button
                    type="button"
                    onClick={onClose}
                    className="cursor-pointer font-medium text-gray-500 hover:text-[#111827]"
                  >
                    Contact Support
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
