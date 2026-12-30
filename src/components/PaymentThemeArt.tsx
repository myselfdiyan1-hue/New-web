import type { CSSProperties } from 'react';
import type { PaymentThemeId } from '../types';

export interface PaymentThemeTokens {
  id: PaymentThemeId;
  label: string;
  accentColor: string;
  backingStyle: CSSProperties;
  shellClass: string;
  bodyClass: string;
  headerTextClass: string;
  mutedTextClass: string;
  totalTextClass: string;
  dividerClass: string;
  rowValueClass: string;
  qrOuterClass: string;
  badgeClass: string;
  badgeStyle?: CSSProperties;
  inputClass: string;
  buttonStyle: CSSProperties;
  buttonTextClass: string;
  secondaryBtnClass: string;
  closeBtnClass: string;
  receiptCardClass: string;
  footerLinkClass: string;
  sealTitle: string;
  displayFontStyle?: CSSProperties;
  isDark: boolean;
}

export function getPaymentThemeTokens(
  themeId: PaymentThemeId,
  customTickColor = '#10b981'
): PaymentThemeTokens {
  const safeTick = /^#[0-9a-fA-F]{6}$/.test(customTickColor.trim())
    ? customTickColor.trim()
    : '#10b981';

  if (themeId === 'natural') {
    return {
      id: 'natural',
      label: 'Natural Edition',
      accentColor: '#2f5d47',
      backingStyle: {
        background: 'linear-gradient(145deg, #b8c9b4 0%, #6f8f72 100%)',
      },
      shellClass:
        'rounded-[28px] border-2 border-[#c6d1c0] bg-[#faf7f0] text-[#1f3328] shadow-[0_24px_60px_-18px_rgba(30,58,47,0.35)]',
      bodyClass: 'relative bg-[#faf7f0] text-[#1f3328]',
      headerTextClass: 'text-[#1c3528]',
      mutedTextClass: 'text-[#5c6f63]',
      totalTextClass: 'text-[#1c3528]',
      dividerClass: 'divide-[#dde3d7]',
      rowValueClass: 'text-[#1f3328]',
      qrOuterClass:
        'relative rounded-2xl border border-[#cfd8c8] bg-[#fffdf8] shadow-[0_4px_18px_rgba(47,93,71,0.08)]',
      badgeClass: 'text-[#244c38] bg-[#e5eee3] border border-[#c3d3be]',
      inputClass:
        'border-[#c8d4c2] bg-[#fffdf9] text-[#1f3328] placeholder:text-[#84958a] focus:border-[#2f5d47] focus:bg-white',
      buttonStyle: {
        background: 'linear-gradient(135deg, #2f5d47 0%, #1e3f30 100%)',
      },
      buttonTextClass: 'text-[#f8f5ec]',
      secondaryBtnClass:
        'border-[#c6d2bf] bg-[#fffdf9] text-[#1f3328] hover:bg-[#f0f4ec]',
      closeBtnClass: 'bg-[#e9eee4] text-[#355342] hover:bg-[#dce5d6]',
      receiptCardClass:
        'rounded-2xl border border-[#cfd8c8] bg-[#f4f0e6]/90 text-[#1f3328]',
      footerLinkClass: 'text-[#4e6758] hover:text-[#1c3528]',
      sealTitle: 'Verified Harvest Receipt',
      displayFontStyle: { fontFamily: 'Georgia, Cambria, "Times New Roman", serif' },
      isDark: false,
    };
  }

  if (themeId === 'universal') {
    return {
      id: 'universal',
      label: 'Universal Edition',
      accentColor: '#1d4ed8',
      backingStyle: {
        background: 'linear-gradient(135deg, #0f2747 0%, #1d4ed8 100%)',
      },
      shellClass:
        'rounded-2xl border border-[#cbd5e1] bg-[#f6f8fb] text-[#0f172a] shadow-[0_26px_60px_-20px_rgba(15,39,71,0.42)]',
      bodyClass: 'relative bg-[#f6f8fb] text-[#0f172a]',
      headerTextClass: 'text-white',
      mutedTextClass: 'text-[#64748b]',
      totalTextClass: 'text-[#0f2747]',
      dividerClass: 'divide-[#e2e8f0]',
      rowValueClass: 'text-[#0f172a]',
      qrOuterClass:
        'relative rounded-xl border border-[#cbd5e1] bg-white shadow-[0_4px_20px_rgba(15,39,71,0.06)]',
      badgeClass: 'text-[#1e40af] bg-[#dbeafe] border border-[#bfdbfe]',
      inputClass:
        'border-[#cbd5e1] bg-white text-[#0f172a] placeholder:text-[#94a3b8] focus:border-[#1d4ed8] focus:bg-white',
      buttonStyle: {
        background: 'linear-gradient(135deg, #0f2747 0%, #1d4ed8 100%)',
      },
      buttonTextClass: 'text-white',
      secondaryBtnClass:
        'border-[#cbd5e1] bg-white text-[#0f2747] hover:bg-[#eff4fa]',
      closeBtnClass: 'bg-white/15 text-white hover:bg-white/25',
      receiptCardClass:
        'rounded-xl border border-[#cbd5e1] bg-white text-[#0f172a]',
      footerLinkClass: 'text-[#475569] hover:text-[#0f2747]',
      sealTitle: 'Precision Verified Statement',
      isDark: false,
    };
  }

  if (themeId === 'cosmic') {
    return {
      id: 'cosmic',
      label: 'Cosmic Edition',
      accentColor: '#f59e0b',
      backingStyle: {
        background: 'linear-gradient(135deg, #38bdf8 0%, #818cf8 48%, #f59e0b 100%)',
      },
      shellClass:
        'rounded-[26px] border border-amber-300/35 bg-[#0b0e1c] text-[#f8fafc] shadow-[0_28px_70px_-18px_rgba(15,23,42,0.85)]',
      bodyClass: 'relative bg-[#0b0e1c] text-[#f8fafc]',
      headerTextClass: 'text-[#f8fafc]',
      mutedTextClass: 'text-[#94a3b8]',
      totalTextClass: 'text-[#fde68a]',
      dividerClass: 'divide-white/10',
      rowValueClass: 'text-[#f1f5f9]',
      qrOuterClass:
        'relative rounded-2xl border border-amber-300/45 bg-white shadow-[0_0_28px_-6px_rgba(56,189,248,0.32)]',
      badgeClass: 'text-[#fde68a] bg-amber-400/15 border border-amber-300/30',
      inputClass:
        'border-white/15 bg-white/[0.06] text-white placeholder:text-slate-400 focus:border-amber-300/70 focus:bg-white/[0.1]',
      buttonStyle: {
        background: 'linear-gradient(135deg, #fbbf24 0%, #f59e0b 65%, #d97706 100%)',
      },
      buttonTextClass: 'text-[#0b0e1c]',
      secondaryBtnClass:
        'border-white/20 bg-white/[0.06] text-slate-100 hover:bg-white/[0.12]',
      closeBtnClass: 'bg-white/10 text-slate-200 hover:bg-white/20',
      receiptCardClass:
        'rounded-2xl border border-white/15 bg-white/[0.05] text-slate-100',
      footerLinkClass: 'text-slate-400 hover:text-amber-200',
      sealTitle: 'Celestial Collector Receipt',
      isDark: true,
    };
  }

  // Classic fallback
  return {
    id: 'classic',
    label: 'Classic',
    accentColor: safeTick,
    backingStyle: { backgroundColor: safeTick },
    shellClass: 'rounded-[24px] border border-gray-200/80 bg-white text-[#111827] shadow-2xl',
    bodyClass: 'relative bg-white text-[#111827]',
    headerTextClass: 'text-[#111827]',
    mutedTextClass: 'text-gray-400',
    totalTextClass: 'text-[#111827]',
    dividerClass: 'divide-gray-100',
    rowValueClass: 'text-[#111827]',
    qrOuterClass:
      'relative rounded-2xl border border-gray-100 bg-white shadow-[0_2px_14px_rgba(17,24,39,0.04)]',
    badgeClass: '',
    badgeStyle: { color: safeTick, backgroundColor: `${safeTick}1A` },
    inputClass:
      'border-gray-200 bg-gray-50/70 text-[#111827] placeholder:text-gray-400 focus:border-gray-400 focus:bg-white',
    buttonStyle: { backgroundColor: safeTick },
    buttonTextClass: 'text-white',
    secondaryBtnClass: 'border-gray-200 bg-white text-[#111827] hover:bg-gray-50',
    closeBtnClass: 'bg-gray-100 text-gray-500 hover:bg-gray-200 hover:text-gray-800',
    receiptCardClass: 'rounded-2xl border border-gray-200 bg-gray-50/80 text-[#111827]',
    footerLinkClass: 'text-gray-500 hover:text-[#111827]',
    sealTitle: 'Payment Verified',
    isDark: false,
  };
}

/**
 * Full-bleed decorative atmospheric layer rendered behind each payment theme.
 * Pointer-events disabled so all buttons and QR scans remain completely crisp.
 */
export function ThemeBackdropArt({
  themeId,
  variant = 'checkout',
}: {
  themeId: PaymentThemeId;
  variant?: 'checkout' | 'success' | 'invoice';
}) {
  if (themeId === 'natural') {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <div
          className="absolute -right-12 -top-12 h-44 w-44 rounded-full opacity-45 blur-2xl"
          style={{
            background: 'radial-gradient(circle, #c8dcc2 0%, transparent 72%)',
          }}
        />
        <div
          className="absolute -left-10 bottom-8 h-40 w-40 rounded-full opacity-35 blur-2xl"
          style={{
            background: 'radial-gradient(circle, #e5d0b3 0%, transparent 70%)',
          }}
        />
        {/* Delicate Botanical Branch SVG Top-Right */}
        <svg
          viewBox="0 0 180 140"
          className="absolute right-0 top-0 h-32 w-40 text-[#2f5d47]/[0.14]"
          fill="currentColor"
        >
          <path
            d="M170 -5 C135 28, 108 55, 86 98"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
          />
          <ellipse cx="142" cy="18" rx="18" ry="7" transform="rotate(-35 142 18)" />
          <ellipse cx="122" cy="42" rx="17" ry="6.5" transform="rotate(-52 122 42)" />
          <ellipse cx="152" cy="44" rx="15" ry="5.5" transform="rotate(14 152 44)" />
          <ellipse cx="105" cy="68" rx="15" ry="5.5" transform="rotate(-48 105 68)" />
          <ellipse cx="132" cy="70" rx="14" ry="5" transform="rotate(20 132 70)" />
        </svg>
        {/* Subtle Corner Leaf Bottom-Left */}
        {variant !== 'invoice' && (
          <svg
            viewBox="0 0 120 100"
            className="absolute bottom-0 left-0 h-24 w-28 text-[#8f6a3f]/[0.12]"
            fill="currentColor"
          >
            <path
              d="M-5 95 C25 75, 48 56, 70 28"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.4"
            />
            <ellipse cx="26" cy="76" rx="14" ry="5" transform="rotate(22 26 76)" />
            <ellipse cx="44" cy="58" rx="13" ry="5" transform="rotate(18 44 58)" />
            <ellipse cx="32" cy="52" rx="11" ry="4.5" transform="rotate(-58 32 52)" />
          </svg>
        )}
        {/* Hairline inset parchment border */}
        <div className="absolute inset-[7px] rounded-[22px] border border-[#2f5d47]/[0.12]" />
      </div>
    );
  }

  if (themeId === 'universal') {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        {/* Architectural Navy Header Band */}
        {variant === 'checkout' && (
          <div className="absolute inset-x-0 top-0 h-[108px] bg-gradient-to-br from-[#0a1c36] via-[#0f2747] to-[#1d4ed8]">
            {/* Precision Meridian Grid */}
            <svg viewBox="0 0 360 110" className="h-full w-full opacity-[0.18]" fill="none">
              <defs>
                <pattern id="uni-grid" width="24" height="24" patternUnits="userSpaceOnUse">
                  <path d="M 24 0 L 0 0 0 24" stroke="#93c5fd" strokeWidth="0.6" />
                </pattern>
              </defs>
              <rect width="360" height="110" fill="url(#uni-grid)" />
              <circle cx="310" cy="55" r="56" stroke="#dbeafe" strokeWidth="0.8" />
              <ellipse cx="310" cy="55" rx="28" ry="56" stroke="#dbeafe" strokeWidth="0.8" />
              <line x1="254" y1="55" x2="366" y2="55" stroke="#dbeafe" strokeWidth="0.8" />
            </svg>
          </div>
        )}
        {variant === 'success' && (
          <svg
            viewBox="0 0 360 220"
            className="absolute inset-x-0 top-0 h-52 w-full text-[#1d4ed8]/[0.07]"
            fill="none"
          >
            <circle cx="180" cy="86" r="72" stroke="currentColor" strokeWidth="1" />
            <circle cx="180" cy="86" r="106" stroke="currentColor" strokeWidth="0.8" strokeDasharray="4 6" />
            <line x1="30" y1="86" x2="330" y2="86" stroke="currentColor" strokeWidth="0.6" />
          </svg>
        )}
      </div>
    );
  }

  if (themeId === 'cosmic') {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        {/* Nebula Glows */}
        <div
          className="absolute -left-16 -top-16 h-56 w-56 rounded-full opacity-55 blur-3xl"
          style={{ background: 'radial-gradient(circle, #312e81 0%, transparent 72%)' }}
        />
        <div
          className="absolute -right-12 top-16 h-48 w-48 rounded-full opacity-40 blur-3xl"
          style={{ background: 'radial-gradient(circle, #0284c7 0%, transparent 74%)' }}
        />
        <div
          className="absolute -bottom-16 left-1/3 h-44 w-44 rounded-full opacity-30 blur-3xl"
          style={{ background: 'radial-gradient(circle, #b45309 0%, transparent 70%)' }}
        />
        {/* Starfield & Celestial Orbit Rings */}
        <svg viewBox="0 0 360 320" className="absolute inset-0 h-full w-full" fill="none">
          <ellipse
            cx="180"
            cy="88"
            rx="165"
            ry="46"
            transform="rotate(-12 180 88)"
            stroke="#fbbf24"
            strokeOpacity="0.16"
            strokeWidth="0.9"
          />
          <ellipse
            cx="180"
            cy="88"
            rx="132"
            ry="32"
            transform="rotate(9 180 88)"
            stroke="#38bdf8"
            strokeOpacity="0.18"
            strokeWidth="0.7"
          />
          {/* Crisp star coordinates */}
          {[
            [28, 26, 1.4, '#fde68a'],
            [72, 62, 1, '#e0f2fe'],
            [118, 22, 0.9, '#ffffff'],
            [214, 18, 1.2, '#fde68a'],
            [292, 34, 1.5, '#e0f2fe'],
            [334, 72, 1, '#ffffff'],
            [44, 128, 0.9, '#38bdf8'],
            [322, 146, 1.1, '#fde68a'],
            [22, 224, 1.1, '#ffffff'],
            [340, 240, 0.9, '#38bdf8'],
            [86, 286, 1, '#fde68a'],
            [274, 294, 1.2, '#ffffff'],
          ].map(([cx, cy, r, fill], idx) => (
            <circle
              key={idx}
              cx={cx as number}
              cy={cy as number}
              r={r as number}
              fill={fill as string}
              opacity="0.7"
            />
          ))}
          {/* 4-point North Star glint */}
          <path
            d="M312 22 L314 29 L321 31 L314 33 L312 40 L310 33 L303 31 L310 29 Z"
            fill="#fde68a"
            opacity="0.75"
          />
        </svg>
      </div>
    );
  }

  return null;
}

/** Decorative corner brackets for the QR pad (Universal/Cosmic/Natural flair). */
export function QrFrameAccents({ themeId }: { themeId: PaymentThemeId }) {
  if (themeId === 'universal') {
    const cls = 'pointer-events-none absolute h-3.5 w-3.5 border-[#1d4ed8]';
    return (
      <>
        <span aria-hidden="true" className={`${cls} left-2 top-2 border-l-2 border-t-2`} />
        <span aria-hidden="true" className={`${cls} right-2 top-2 border-r-2 border-t-2`} />
        <span aria-hidden="true" className={`${cls} bottom-2 left-2 border-b-2 border-l-2`} />
        <span aria-hidden="true" className={`${cls} bottom-2 right-2 border-b-2 border-r-2`} />
      </>
    );
  }
  if (themeId === 'cosmic') {
    const cls = 'pointer-events-none absolute h-3 w-3 border-amber-400';
    return (
      <>
        <span aria-hidden="true" className={`${cls} left-2 top-2 rounded-tl border-l-2 border-t-2`} />
        <span aria-hidden="true" className={`${cls} right-2 top-2 rounded-tr border-r-2 border-t-2`} />
        <span aria-hidden="true" className={`${cls} bottom-2 left-2 rounded-bl border-b-2 border-l-2`} />
        <span aria-hidden="true" className={`${cls} bottom-2 right-2 rounded-br border-b-2 border-r-2`} />
      </>
    );
  }
  if (themeId === 'natural') {
    const cls = 'pointer-events-none absolute h-3 w-3 border-[#587c62]/70';
    return (
      <>
        <span aria-hidden="true" className={`${cls} left-2 top-2 rounded-tl border-l border-t`} />
        <span aria-hidden="true" className={`${cls} right-2 top-2 rounded-tr border-r border-t`} />
        <span aria-hidden="true" className={`${cls} bottom-2 left-2 rounded-bl border-b border-l`} />
        <span aria-hidden="true" className={`${cls} bottom-2 right-2 rounded-br border-b border-r`} />
      </>
    );
  }
  return null;
}

/** Small emblem mark displayed next to theme name in checkout header and invoice masthead. */
export function ThemeEmblem({
  themeId,
  className = 'h-4 w-4',
}: {
  themeId: PaymentThemeId;
  className?: string;
}) {
  if (themeId === 'natural') {
    return (
      <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.8">
        <path d="M12 21c0-5 2-9 8-12-1 7-4 10-8 12Z" strokeLinejoin="round" />
        <path d="M12 21c0-4-2-7-7-9 1 5 3 8 7 9Z" strokeLinejoin="round" />
        <path d="M12 21V9" strokeLinecap="round" />
      </svg>
    );
  }
  if (themeId === 'universal') {
    return (
      <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.8">
        <circle cx="12" cy="12" r="9" />
        <ellipse cx="12" cy="12" rx="4" ry="9" />
        <line x1="3" y1="12" x2="21" y2="12" />
      </svg>
    );
  }
  if (themeId === 'cosmic') {
    return (
      <svg viewBox="0 0 24 24" className={className} fill="currentColor">
        <path d="M12 2l2.1 6.4L20.5 10l-6.4 2.1L12 18.5l-2.1-6.4L3.5 10l6.4-1.6L12 2Z" />
        <circle cx="19" cy="18" r="1.4" />
      </svg>
    );
  }
  return null;
}

/** Decorative ring around the success screen check mark for special editions. */
export function SuccessSealHalo({
  themeId,
  tickColor,
}: {
  themeId: PaymentThemeId;
  tickColor: string;
}) {
  if (themeId === 'natural') {
    return (
      <svg
        viewBox="0 0 120 120"
        className="pointer-events-none absolute -inset-3 h-[120px] w-[120px] text-[#3f6a4f]/45"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeDasharray="3 5"
      >
        <circle cx="60" cy="60" r="54" />
        <circle cx="60" cy="60" r="47" strokeDasharray="none" strokeOpacity="0.35" />
      </svg>
    );
  }
  if (themeId === 'universal') {
    return (
      <svg
        viewBox="0 0 120 120"
        className="pointer-events-none absolute -inset-3 h-[120px] w-[120px] text-[#1d4ed8]/40"
        fill="none"
        stroke="currentColor"
      >
        <circle cx="60" cy="60" r="54" strokeWidth="1" strokeDasharray="6 4" />
        <path d="M60 2v8M60 110v8M2 60h8M110 60h8" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    );
  }
  if (themeId === 'cosmic') {
    return (
      <svg
        viewBox="0 0 128 128"
        className="pointer-events-none absolute -inset-4 h-[128px] w-[128px]"
        fill="none"
      >
        <ellipse
          cx="64"
          cy="64"
          rx="58"
          ry="24"
          transform="rotate(-24 64 64)"
          stroke="#fbbf24"
          strokeOpacity="0.55"
          strokeWidth="1.2"
        />
        <ellipse
          cx="64"
          cy="64"
          rx="56"
          ry="22"
          transform="rotate(28 64 64)"
          stroke="#38bdf8"
          strokeOpacity="0.45"
          strokeWidth="1"
        />
        <circle cx="110" cy="40" r="2.2" fill="#fde68a" />
        <circle cx="20" cy="90" r="1.8" fill="#38bdf8" />
      </svg>
    );
  }
  return (
    <span
      style={{ backgroundColor: tickColor }}
      className="animate-success-ring absolute inset-0 rounded-full opacity-25"
    />
  );
}
