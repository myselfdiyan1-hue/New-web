import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  FileText,
  Loader2,
  Lock,
  Mail,
  Printer,
  X,
} from 'lucide-react';
import type { CourseItem, PaymentSettings, PaymentThemeId, SiteSettings } from '../types';
import { isPdfProduct } from '../utils/courseType';
import { formatPrice } from '../utils/format';
import { PAYMENT_THEME_LIST, resolvePaymentTheme } from '../utils/paymentThemes';
import {
  getPaymentThemeTokens,
  QrFrameAccents,
  SuccessSealHalo,
  ThemeBackdropArt,
  ThemeEmblem,
} from './PaymentThemeArt';
import { buildUpiPaymentUri, StyledQrCode } from './StyledQrCode';
import { ThemedInvoiceCard, type InvoiceData } from './ThemedInvoice';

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
  /** Optional theme override to preview a specific edition immediately */
  initialThemeId?: PaymentThemeId | 'auto';
  /** Optional starting screen inside demo */
  initialStep?: 'pay' | 'success' | 'invoice';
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
  initialThemeId = 'auto',
  initialStep = 'pay',
  onClose,
  onNotify,
}: PaymentDemoModalProps) {
  const [step, setStep] = useState<'pay' | 'success' | 'invoice'>(initialStep);
  const [selectedTheme, setSelectedTheme] = useState<PaymentThemeId | 'auto'>(initialThemeId);
  const [secondsLeft, setSecondsLeft] = useState(600);
  const [checking, setChecking] = useState(false);
  const [utrInput, setUtrInput] = useState('');
  const [utrChecking, setUtrChecking] = useState(false);
  const [copiedOrderRef, setCopiedOrderRef] = useState(false);
  const [copiedUpi, setCopiedUpi] = useState(false);
  const [orderRef, setOrderRef] = useState(() => generateDemoOrderRef());
  const [verifiedUtr, setVerifiedUtr] = useState(() => generateDemoUtr());

  useEffect(() => {
    if (!course) return;
    setStep(initialStep);
    setSelectedTheme(initialThemeId);
    setSecondsLeft(600);
    setChecking(false);
    setUtrInput('');
    setUtrChecking(false);
    setCopiedOrderRef(false);
    setCopiedUpi(false);
    setOrderRef(generateDemoOrderRef());
    setVerifiedUtr(generateDemoUtr());
  }, [course, initialThemeId, initialStep]);

  useEffect(() => {
    if (!course || step !== 'pay') return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [course, step]);

  // Auto-verify simulation timer (only when running in auto-detect mode on pay screen)
  useEffect(() => {
    if (!course || step !== 'pay' || verifyDelaySec <= 0 || initialThemeId !== 'auto') return;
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
  }, [course, step, verifyDelaySec, initialThemeId]);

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

  const resolvedThemeId: PaymentThemeId =
    selectedTheme === 'auto'
      ? resolvePaymentTheme(finalAmount, paymentSettings.paymentThemes)
      : selectedTheme;
  const tokens = getPaymentThemeTokens(resolvedThemeId, tickColor);

  const demoQrUri = useMemo(() => {
    return buildUpiPaymentUri({
      upiId: 'example-demo@upi',
      payeeName,
      amountINR: finalAmount,
      note: `DEMO ${orderRef}`,
    });
  }, [payeeName, finalAmount, orderRef]);

  if (!course) return null;

  const isPdf = isPdfProduct(course);

  const invoiceData: InvoiceData = {
    orderRef,
    utr: verifiedUtr,
    issuedAt: new Date().toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }),
    merchantName: payeeName,
    merchantLogoUrl: siteSettings.logoUrl || undefined,
    merchantUpi: upiId,
    customerName: 'Demo Student',
    customerEmail: demoEmail.trim() || 'student@gmail.com',
    items: [
      {
        title: course.title,
        priceINR: baseAmount,
        isBundle: Boolean(course.isBundle),
      },
    ],
    currency: 'INR',
    subtotalINR: baseAmount,
    discountINR: appliedDiscount,
    couponCode: cleanCoupon || null,
    totalINR: finalAmount,
    supportText: paymentSettings.supportMobile
      ? `Support: ${paymentSettings.supportMobile}`
      : undefined,
    themeId: resolvedThemeId,
    tickColor,
  };

  const handleCopyOrderRef = async () => {
    try {
      await navigator.clipboard.writeText(orderRef);
    } catch {
      // ignore
    }
    setCopiedOrderRef(true);
    window.setTimeout(() => setCopiedOrderRef(false), 1600);
  };

  const handleCopyUpi = async () => {
    try {
      await navigator.clipboard.writeText(upiId);
    } catch {
      // ignore
    }
    setCopiedUpi(true);
    window.setTimeout(() => setCopiedUpi(false), 1600);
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
    }, 700);
  };

  const handleDemoAction = (label: string) => {
    onNotify?.(`Demo finished — ${label} (no real payment or file change).`);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Payment Checkout Preview"
    >
      <button
        type="button"
        onClick={onClose}
        className="no-print animate-fade-in fixed inset-0 bg-black/65 backdrop-blur-[3px]"
        aria-label="Close"
      />

      <div className="relative z-10 flex max-h-[96vh] w-full max-w-[490px] flex-col items-center gap-3 overflow-y-auto py-1">
        {/* Compact Admin Preview Switcher Bar */}
        <div className="no-print flex w-full flex-col gap-2 rounded-2xl border border-white/15 bg-[#111827]/95 p-2.5 text-white shadow-xl backdrop-blur-md">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1">
              {PAYMENT_THEME_LIST.map((theme) => {
                const active = resolvedThemeId === theme.id;
                return (
                  <button
                    key={theme.id}
                    type="button"
                    onClick={() => setSelectedTheme(theme.id)}
                    className={`cursor-pointer rounded-lg px-2.5 py-1 text-[11px] font-bold transition-colors ${
                      active
                        ? 'bg-amber-400 text-[#111827]'
                        : 'bg-white/10 text-gray-200 hover:bg-white/20'
                    }`}
                  >
                    {theme.name}
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close demo"
              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg bg-white/10 text-gray-200 hover:bg-white/20"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="flex items-center gap-1 rounded-xl bg-white/10 p-1">
            {(
              [
                { id: 'pay', label: 'Payment Page' },
                { id: 'success', label: 'Success' },
                { id: 'invoice', label: 'Invoice' },
              ] as const
            ).map((view) => (
              <button
                key={view.id}
                type="button"
                onClick={() => setStep(view.id)}
                className={`flex-1 cursor-pointer rounded-lg py-1.5 text-[11px] font-bold transition-colors ${
                  step === view.id
                    ? 'bg-white text-[#111827] shadow-xs'
                    : 'text-gray-300 hover:text-white'
                }`}
              >
                {view.label}
              </button>
            ))}
          </div>
        </div>

        {/* Invoice View */}
        {step === 'invoice' ? (
          <div className="w-full space-y-2.5">
            <ThemedInvoiceCard data={invoiceData} />
            <div className="no-print flex justify-center">
              <button
                type="button"
                onClick={() => window.print()}
                className="btn-yellow inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl px-5 text-xs font-extrabold"
              >
                <Printer className="h-3.5 w-3.5" />
                Test Print / Save PDF
              </button>
            </div>
          </div>
        ) : (
          <div className="relative w-full max-w-[368px]">
            {/* Offset Backing Layer */}
            {step === 'pay' && (
              <div
                aria-hidden="true"
                style={tokens.backingStyle}
                className="pointer-events-none absolute -bottom-2 -right-2 left-3 top-3 rounded-[28px] opacity-60"
              />
            )}

            <div
              className={`animate-sheet-up relative flex max-h-[82vh] w-full flex-col overflow-hidden ${tokens.shellClass}`}
            >
              <ThemeBackdropArt
                themeId={resolvedThemeId}
                variant={step === 'success' ? 'success' : 'checkout'}
              />

              <div
                className={`relative z-10 overflow-y-auto ${
                  step === 'success' ? 'p-6 sm:p-7' : 'px-5 pb-4 pt-4'
                }`}
              >
                {step === 'success' ? (
                  <div className="animate-fade-in py-3 text-center">
                    {/* Circular Animated Seal */}
                    <div className="relative mx-auto mt-2 flex h-24 w-24 items-center justify-center">
                      <SuccessSealHalo themeId={resolvedThemeId} tickColor={tokens.accentColor} />
                      <div
                        style={{
                          ...tokens.buttonStyle,
                          boxShadow: `0 12px 30px -8px ${tokens.accentColor}88`,
                        }}
                        className={`animate-success-pop relative flex h-20 w-20 items-center justify-center rounded-full ${tokens.buttonTextClass}`}
                      >
                        <svg viewBox="0 0 32 32" className="h-11 w-11" fill="none" aria-hidden="true">
                          <path
                            d="M7 16.5L13 22.5L25 10"
                            stroke="currentColor"
                            strokeWidth="3.6"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            className="animate-check-draw"
                          />
                        </svg>
                      </div>
                    </div>

                    <h3
                      style={tokens.displayFontStyle}
                      className={`mt-5 text-2xl font-extrabold tracking-tight ${tokens.rowValueClass}`}
                    >
                      Payment Successful!
                    </h3>
                    <p className={`mt-1 text-xs font-medium ${tokens.mutedTextClass}`}>
                      {tokens.sealTitle}
                    </p>

                    <div className={`mt-5 p-4 text-left text-xs ${tokens.receiptCardClass}`}>
                      <div className="flex items-center justify-between gap-2 py-1.5">
                        <span className={tokens.mutedTextClass}>Merchant</span>
                        <span className={`truncate font-bold ${tokens.rowValueClass}`}>
                          {payeeName}
                        </span>
                      </div>
                      <div
                        className={`flex items-center justify-between gap-2 border-t py-1.5 ${
                          tokens.isDark ? 'border-white/10' : 'border-black/10'
                        }`}
                      >
                        <span className={tokens.mutedTextClass}>Amount Paid</span>
                        <span className={`text-sm font-extrabold tabular-nums ${tokens.totalTextClass}`}>
                          {formatPrice(finalAmount, 'INR')}
                        </span>
                      </div>
                      <div
                        className={`flex items-center justify-between gap-2 border-t py-1.5 ${
                          tokens.isDark ? 'border-white/10' : 'border-black/10'
                        }`}
                      >
                        <span className={tokens.mutedTextClass}>Order ID</span>
                        <span className={`font-mono font-semibold ${tokens.rowValueClass}`}>
                          {orderRef}
                        </span>
                      </div>
                      <div
                        className={`flex items-center justify-between gap-2 border-t py-1.5 ${
                          tokens.isDark ? 'border-white/10' : 'border-black/10'
                        }`}
                      >
                        <span className={tokens.mutedTextClass}>UTR / Ref</span>
                        <span className={`font-mono font-semibold ${tokens.rowValueClass}`}>
                          {verifiedUtr}
                        </span>
                      </div>
                      <div
                        className={`flex items-center justify-between gap-2 border-t pt-2 ${
                          tokens.isDark ? 'border-white/10' : 'border-black/10'
                        }`}
                      >
                        <span className={tokens.mutedTextClass}>Verification</span>
                        <span
                          style={tokens.badgeStyle}
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${tokens.badgeClass}`}
                        >
                          <Check className="h-3 w-3" strokeWidth={3} />
                          Payment received
                        </span>
                      </div>
                    </div>

                    {showEmailReceiptLine && (
                      <div
                        className={`mt-3.5 flex items-center justify-center gap-1.5 rounded-xl border px-3.5 py-2.5 text-xs font-semibold ${
                          tokens.isDark
                            ? 'border-amber-300/25 bg-amber-400/10 text-amber-200'
                            : 'border-emerald-200 bg-emerald-50 text-emerald-800'
                        }`}
                      >
                        <Mail className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">
                          Invoice sent to {demoEmail.trim() || 'student@gmail.com'}
                        </span>
                      </div>
                    )}

                    <div className="mt-5 space-y-2">
                      <button
                        type="button"
                        onClick={() => setStep('invoice')}
                        style={tokens.buttonStyle}
                        className={`flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl text-xs font-extrabold shadow-sm transition-opacity hover:opacity-95 ${tokens.buttonTextClass}`}
                      >
                        <FileText className="h-4 w-4" />
                        View {tokens.label} Invoice
                      </button>
                      {isPdf && (
                        <button
                          type="button"
                          onClick={() => handleDemoAction('Download PDF Now clicked')}
                          className={`flex h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-xl border text-xs font-bold ${tokens.secondaryBtnClass}`}
                        >
                          <Download className="h-3.5 w-3.5" />
                          Download PDF Now
                        </button>
                      )}
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleDemoUtrSubmit} className="space-y-3">
                    {/* Top Brand Bar */}
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2">
                        {siteSettings.logoUrl ? (
                          <img
                            src={siteSettings.logoUrl}
                            alt={payeeName}
                            className="h-7 w-7 shrink-0 rounded-lg bg-white/90 object-cover"
                          />
                        ) : (
                          <span
                            style={tokens.buttonStyle}
                            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-black ${tokens.buttonTextClass}`}
                          >
                            {payeeName.slice(0, 1).toUpperCase()}
                          </span>
                        )}
                        <div className="min-w-0">
                          <span
                            style={tokens.displayFontStyle}
                            className={`block truncate text-sm font-extrabold tracking-tight ${tokens.headerTextClass}`}
                          >
                            {payeeName}
                          </span>
                          {resolvedThemeId !== 'classic' && (
                            <span
                              className={`flex items-center gap-1 text-[10px] font-semibold ${
                                resolvedThemeId === 'universal'
                                  ? 'text-blue-200'
                                  : resolvedThemeId === 'cosmic'
                                  ? 'text-amber-300'
                                  : 'text-[#4c6b58]'
                              }`}
                            >
                              <ThemeEmblem themeId={resolvedThemeId} className="h-3 w-3" />
                              {tokens.label}
                            </span>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={onClose}
                        aria-label="Close checkout"
                        className={`flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors ${tokens.closeBtnClass}`}
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    {/* Order Total */}
                    <div className={resolvedThemeId === 'universal' ? 'pb-1.5 pt-0.5' : 'pt-0.5'}>
                      <p
                        className={`text-[10px] font-bold uppercase tracking-[0.1em] ${
                          resolvedThemeId === 'universal' ? 'text-blue-200' : tokens.mutedTextClass
                        }`}
                      >
                        Order Total
                      </p>
                      <div className="mt-0.5 flex items-baseline gap-1.5">
                        <span
                          style={tokens.displayFontStyle}
                          className={`text-[28px] font-black leading-none tracking-tight tabular-nums ${
                            resolvedThemeId === 'universal' ? 'text-white' : tokens.totalTextClass
                          }`}
                        >
                          ₹{formattedTotal}
                        </span>
                        <span
                          className={`text-[11px] font-bold uppercase tracking-wide ${
                            resolvedThemeId === 'universal' ? 'text-blue-200' : tokens.mutedTextClass
                          }`}
                        >
                          INR
                        </span>
                      </div>
                      {cleanCoupon && (
                        <p
                          className={`mt-1 truncate text-[10px] font-medium ${
                            resolvedThemeId === 'universal' ? 'text-blue-100' : tokens.mutedTextClass
                          }`}
                        >
                          Coupon {cleanCoupon}
                          {appliedDiscount > 0 ? ` (−₹${appliedDiscount})` : ''}
                        </p>
                      )}
                    </div>

                    {/* Crisp White Scannable QR Pad (always high-contrast white inside!) */}
                    <div className={`px-3 pb-3 pt-3.5 text-center ${tokens.qrOuterClass}`}>
                      <QrFrameAccents themeId={resolvedThemeId} />
                      <StyledQrCode
                        value={demoQrUri}
                        minimal
                        accentColor={tokens.accentColor}
                        style={paymentSettings.qrStyle}
                        logoUrl={paymentSettings.qrLogoUrl}
                        size={164}
                        showDownload
                        downloadLabel="Save QR"
                        downloadFileName={`demo-qr-rs${finalAmount}.png`}
                        caption="Scan & pay with any UPI app"
                      />
                    </div>

                    {/* Summary Rows */}
                    <div className={`divide-y rounded-xl px-0.5 text-xs ${tokens.dividerClass}`}>
                      <div className="flex items-center justify-between gap-2 py-2">
                        <span className={tokens.mutedTextClass}>Merchant</span>
                        <span className={`inline-flex min-w-0 items-center gap-1 font-bold ${tokens.rowValueClass}`}>
                          <span className="truncate">{payeeName}</span>
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2 py-2">
                        <span className={tokens.mutedTextClass}>Order ID</span>
                        <button
                          type="button"
                          onClick={handleCopyOrderRef}
                          className={`inline-flex cursor-pointer items-center gap-1.5 font-mono text-[11px] font-bold hover:opacity-75 ${tokens.rowValueClass}`}
                        >
                          <span>{orderRef}</span>
                          {copiedOrderRef ? (
                            <Check className="h-3.5 w-3.5 text-emerald-500" />
                          ) : (
                            <Copy className="h-3.5 w-3.5 opacity-55" />
                          )}
                        </button>
                      </div>
                      <div className="flex items-center justify-between gap-2 py-2">
                        <span className={tokens.mutedTextClass}>Expires In</span>
                        <span className={`inline-flex items-center gap-1 font-mono text-[11px] font-bold ${tokens.rowValueClass}`}>
                          <Clock className="h-3.5 w-3.5 opacity-55" />
                          {formatCountdown(secondsLeft)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2 py-2">
                        <span className={tokens.mutedTextClass}>Verification</span>
                        <span
                          style={tokens.badgeStyle}
                          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold ${tokens.badgeClass}`}
                        >
                          <span
                            style={{
                              borderColor: `${tokens.accentColor}40`,
                              borderTopColor: tokens.accentColor,
                            }}
                            className="h-3 w-3 animate-spin rounded-full border-2"
                            aria-hidden="true"
                          />
                          Waiting for payment…
                        </span>
                      </div>
                    </div>

                    {/* Inline UTR Input */}
                    <div className="flex items-center gap-2">
                      <div className="relative min-w-0 flex-1">
                        <input
                          type="text"
                          value={utrInput}
                          onChange={(e) => setUtrInput(e.target.value)}
                          placeholder="Enter 12-digit UTR / Ref ID"
                          maxLength={32}
                          className={`h-10 w-full rounded-xl border px-3 pr-8 font-mono text-xs font-semibold tracking-wider focus:outline-none ${tokens.inputClass}`}
                        />
                        {utrChecking && (
                          <Loader2 className="absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 animate-spin opacity-70" />
                        )}
                      </div>
                      <button
                        type="submit"
                        disabled={utrChecking || checking}
                        style={tokens.buttonStyle}
                        className={`flex h-10 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-xl px-4 text-xs font-bold shadow-xs transition-opacity hover:opacity-90 disabled:opacity-60 ${tokens.buttonTextClass}`}
                      >
                        <Lock className="h-3.5 w-3.5" />
                        {utrChecking ? 'Checking' : 'Verify'}
                      </button>
                    </div>

                    {/* Footer */}
                    <div className={`flex items-center justify-center gap-2 pt-0.5 text-[11px] ${tokens.mutedTextClass}`}>
                      <button
                        type="button"
                        onClick={handleCopyUpi}
                        className={`inline-flex cursor-pointer items-center gap-1 font-medium ${tokens.footerLinkClass}`}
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
                        onClick={() => setStep('invoice')}
                        className={`cursor-pointer font-medium ${tokens.footerLinkClass}`}
                      >
                        Preview Invoice
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
