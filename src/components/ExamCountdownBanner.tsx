import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Check, Copy, Flame, Timer } from 'lucide-react';
import type { CategoryId, FlashSaleSettings } from '../types';

interface ExamCountdownBannerProps {
  flashSale?: FlashSaleSettings;
  onNavigateTab?: (tabId: CategoryId) => void;
  onCopyCoupon?: (code: string) => void;
}

interface TimeParts {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  expired: boolean;
}

function getTimeRemaining(targetIso: string | undefined, nowMs: number): TimeParts | null {
  if (!targetIso || !targetIso.trim()) return null;
  const targetMs = Date.parse(targetIso);
  if (Number.isNaN(targetMs)) return null;
  const diff = targetMs - nowMs;
  if (diff <= 0) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, expired: true };
  }
  const totalSec = Math.floor(diff / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  return { days, hours, minutes, seconds, expired: false };
}

function pad2(n: number): string {
  return String(Math.max(0, n)).padStart(2, '0');
}

export function ExamCountdownBanner({
  flashSale,
  onNavigateTab,
  onCopyCoupon,
}: ExamCountdownBannerProps) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [copied, setCopied] = useState(false);

  const hasTimer = Boolean(flashSale?.examDateIso?.trim() || flashSale?.saleEndsAtIso?.trim());

  useEffect(() => {
    if (!flashSale?.enabled || !hasTimer) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [flashSale?.enabled, hasTimer]);

  const examParts = useMemo(
    () => getTimeRemaining(flashSale?.examDateIso, nowMs),
    [flashSale?.examDateIso, nowMs]
  );

  const saleParts = useMemo(
    () => getTimeRemaining(flashSale?.saleEndsAtIso, nowMs),
    [flashSale?.saleEndsAtIso, nowMs]
  );

  if (!flashSale?.enabled) return null;

  // Prefer active sale timer when both exist and sale hasn't expired; also show exam countdown chip
  const primaryTimer =
    saleParts && !saleParts.expired
      ? { parts: saleParts, label: 'Offer Ends In' }
      : examParts && !examParts.expired
      ? { parts: examParts, label: flashSale.examName?.trim() || 'Exam Countdown' }
      : null;

  const secondaryExamDays =
    saleParts && !saleParts.expired && examParts && !examParts.expired
      ? `${examParts.days}d ${pad2(examParts.hours)}h left`
      : null;

  const handleCopy = async () => {
    const code = flashSale.couponCode?.trim().toUpperCase();
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code);
    } catch {
      // Fallback ignored if clipboard blocked
    }
    setCopied(true);
    onCopyCoupon?.(code);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const title = flashSale.title?.trim() || 'Exam Special Flash Sale';
  const badge = flashSale.badgeText?.trim();
  const coupon = flashSale.couponCode?.trim().toUpperCase();
  const ctaLabel = flashSale.ctaLabel?.trim() || 'Explore Now';

  return (
    <section
      aria-label="Exam Countdown and Flash Sale"
      className="animate-card-rise relative overflow-hidden rounded-2xl border border-amber-400/40 bg-gradient-to-br from-[#1C212B] via-[#151821] to-[#0D1017] p-4 text-white shadow-lg shadow-amber-950/15 sm:p-5"
    >
      {/* Subtle warm ambient corner glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-14 -top-14 h-44 w-44 rounded-full bg-amber-400/20 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-16 -left-10 h-36 w-36 rounded-full bg-yellow-500/15 blur-2xl"
      />

      <div className="relative flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        {/* Left: Copy + Badges */}
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            {badge && (
              <span className="inline-flex items-center gap-1 rounded-md bg-gradient-to-r from-amber-400 to-yellow-500 px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-[#111827]">
                <Flame className="h-3 w-3" />
                {badge}
              </span>
            )}
            {flashSale.examName?.trim() && (
              <span className="inline-flex items-center gap-1 rounded-md bg-white/10 px-2 py-0.5 text-[10px] font-bold tracking-wide text-amber-300 ring-1 ring-amber-400/25">
                <Timer className="h-3 w-3" />
                {flashSale.examName.trim()}
                {secondaryExamDays ? ` · ${secondaryExamDays}` : ''}
              </span>
            )}
          </div>

          <h2 className="font-bn text-lg font-extrabold leading-snug tracking-tight text-white sm:text-xl">
            {title}
          </h2>

          {flashSale.subtitle?.trim() && (
            <p className="font-bn max-w-xl text-xs leading-relaxed text-gray-300 sm:text-[13px]">
              {flashSale.subtitle.trim()}
            </p>
          )}

          {/* Coupon + CTA row */}
          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            {coupon && (
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-dashed border-amber-400/60 bg-amber-400/10 px-3 py-1.5 text-xs font-extrabold tracking-wider text-amber-300 transition-colors hover:bg-amber-400/20"
                title="Tap to copy coupon code"
              >
                <span>{coupon}</span>
                {copied ? (
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
              </button>
            )}

            {flashSale.targetTabId?.trim() && onNavigateTab && (
              <button
                type="button"
                onClick={() => onNavigateTab(flashSale.targetTabId!.trim())}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-500 px-3.5 py-1.5 text-xs font-extrabold text-[#111827] shadow-sm transition-transform hover:scale-[1.02] active:scale-95"
              >
                <span>{ctaLabel}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Right: Live Digital Countdown */}
        {primaryTimer && (
          <div className="shrink-0">
            <p className="mb-1.5 text-[10px] font-bold uppercase tracking-widest text-amber-300/90 md:text-right">
              {primaryTimer.label}
            </p>
            <div className="grid grid-cols-4 gap-1.5 sm:gap-2">
              {[
                { label: 'Days', value: pad2(primaryTimer.parts.days) },
                { label: 'Hrs', value: pad2(primaryTimer.parts.hours) },
                { label: 'Min', value: pad2(primaryTimer.parts.minutes) },
                { label: 'Sec', value: pad2(primaryTimer.parts.seconds) },
              ].map((box) => (
                <div
                  key={box.label}
                  className="flex min-w-[48px] flex-col items-center justify-center rounded-xl border border-amber-400/25 bg-white/8 px-2 py-1.5 backdrop-blur-xs sm:min-w-[56px] sm:py-2"
                >
                  <span className="font-mono text-base font-black leading-none tabular-nums text-amber-300 sm:text-xl">
                    {box.value}
                  </span>
                  <span className="mt-0.5 text-[9px] font-semibold uppercase tracking-wider text-gray-300">
                    {box.label}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
