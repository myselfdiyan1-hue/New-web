import { useEffect, useMemo, useState } from 'react';
import { Timer } from 'lucide-react';
import type { FlashSaleSettings } from '../types';

interface ExamCountdownBannerProps {
  flashSale?: FlashSaleSettings;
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

export function ExamCountdownBanner({ flashSale }: ExamCountdownBannerProps) {
  const [nowMs, setNowMs] = useState(() => Date.now());

  const hasTimer = Boolean(flashSale?.examDateIso?.trim());

  useEffect(() => {
    if (!flashSale?.enabled || !hasTimer) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [flashSale?.enabled, hasTimer]);

  const examParts = useMemo(
    () => getTimeRemaining(flashSale?.examDateIso, nowMs),
    [flashSale?.examDateIso, nowMs]
  );

  if (!flashSale?.enabled) return null;

  const title = flashSale.title?.trim() || 'Exam Countdown';
  const showTimer = Boolean(examParts && !examParts.expired);

  return (
    <section
      aria-label="Exam Countdown Timer"
      className="animate-card-rise relative overflow-hidden rounded-2xl border border-amber-400/40 bg-gradient-to-br from-[#1C212B] via-[#151821] to-[#0D1017] p-4 text-white shadow-lg shadow-amber-950/15 sm:p-5"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-14 -top-14 h-44 w-44 rounded-full bg-amber-400/20 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-16 -left-10 h-36 w-36 rounded-full bg-yellow-500/15 blur-2xl"
      />

      <div className="relative flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="min-w-0 flex-1 space-y-1.5">
          {flashSale.examName?.trim() && (
            <span className="inline-flex items-center gap-1 rounded-md bg-white/10 px-2 py-0.5 text-[10px] font-bold tracking-wide text-amber-300 ring-1 ring-amber-400/25">
              <Timer className="h-3 w-3" />
              {flashSale.examName.trim()}
            </span>
          )}

          <h2 className="font-bn text-lg font-extrabold leading-snug tracking-tight text-white sm:text-xl">
            {title}
          </h2>

          {flashSale.subtitle?.trim() && (
            <p className="font-bn max-w-xl text-xs leading-relaxed text-gray-300 sm:text-[13px]">
              {flashSale.subtitle.trim()}
            </p>
          )}
        </div>

        {showTimer && examParts && (
          <div className="shrink-0">
            <p className="mb-1.5 text-[10px] font-bold uppercase tracking-widest text-amber-300/90 md:text-right">
              Time Remaining
            </p>
            <div className="grid grid-cols-4 gap-1.5 sm:gap-2">
              {[
                { label: 'Days', value: pad2(examParts.days) },
                { label: 'Hrs', value: pad2(examParts.hours) },
                { label: 'Min', value: pad2(examParts.minutes) },
                { label: 'Sec', value: pad2(examParts.seconds) },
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
