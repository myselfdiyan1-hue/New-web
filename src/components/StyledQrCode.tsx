import { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { Download } from 'lucide-react';
import type { QrStyle, QrTheme } from '../types';

export interface QrThemeConfig {
  id: QrTheme;
  label: string;
  swatch: string;
  fg: string;
  fgEnd: string;
  bg: string;
  eyeOuter: string;
  eyeInner: string;
  frame: string;
}

export const QR_THEMES: Record<QrTheme, QrThemeConfig> = {
  amber: {
    id: 'amber',
    label: 'Golden Amber',
    swatch: 'linear-gradient(135deg, #D97706, #F59E0B)',
    fg: '#111827',
    fgEnd: '#B45309',
    bg: '#FFFDF7',
    eyeOuter: '#B45309',
    eyeInner: '#111827',
    frame: '#F59E0B',
  },
  obsidian: {
    id: 'obsidian',
    label: 'Obsidian Dark',
    swatch: 'linear-gradient(135deg, #111827, #374151)',
    fg: '#111827',
    fgEnd: '#1F2937',
    bg: '#FFFFFF',
    eyeOuter: '#111827',
    eyeInner: '#111827',
    frame: '#111827',
  },
  emerald: {
    id: 'emerald',
    label: 'Emerald Pay',
    swatch: 'linear-gradient(135deg, #047857, #10B981)',
    fg: '#064E3B',
    fgEnd: '#059669',
    bg: '#F7FEFA',
    eyeOuter: '#047857',
    eyeInner: '#064E3B',
    frame: '#10B981',
  },
  indigo: {
    id: 'indigo',
    label: 'Royal Indigo',
    swatch: 'linear-gradient(135deg, #3730A3, #6366F1)',
    fg: '#1E1B4B',
    fgEnd: '#4338CA',
    bg: '#F8F9FF',
    eyeOuter: '#3730A3',
    eyeInner: '#1E1B4B',
    frame: '#6366F1',
  },
  crimson: {
    id: 'crimson',
    label: 'Crimson Rose',
    swatch: 'linear-gradient(135deg, #9F1239, #E11D48)',
    fg: '#4C0519',
    fgEnd: '#BE123C',
    bg: '#FFF8F9',
    eyeOuter: '#9F1239',
    eyeInner: '#4C0519',
    frame: '#E11D48',
  },
  sunset: {
    id: 'sunset',
    label: 'Sunset Orange',
    swatch: 'linear-gradient(135deg, #C2410C, #F97316)',
    fg: '#431407',
    fgEnd: '#EA580C',
    bg: '#FFF9F5',
    eyeOuter: '#C2410C',
    eyeInner: '#7C2D12',
    frame: '#F97316',
  },
};

export const QR_STYLE_OPTIONS: Array<{ id: QrStyle; label: string }> = [
  { id: 'squares', label: 'Squares' },
  { id: 'rounded', label: 'Rounded' },
  { id: 'dots', label: 'Dots' },
];

interface StyledQrCodeProps {
  value: string;
  theme?: QrTheme;
  style?: QrStyle;
  logoUrl?: string;
  size?: number;
  showDownload?: boolean;
  downloadFileName?: string;
  downloadLabel?: string;
  caption?: string;
  minimal?: boolean;
  accentColor?: string;
}

/**
 * Builds an NPCI-compliant UPI payment URI with exact 2-decimal amount and %20 encoding
 * (avoiding '+' which can fail on PhonePe, Paytm, BHIM, FamPay, or bank apps).
 */
export function buildUpiPaymentUri(params: {
  upiId: string;
  payeeName: string;
  amountINR: number;
  note?: string;
}): string {
  const pa = params.upiId.trim();
  if (!pa) return '';
  const pn =
    params.payeeName
      .replace(/[^a-zA-Z0-9 ]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 40) || 'Merchant';
  const am = Number.isFinite(params.amountINR) && params.amountINR > 0
    ? Number(params.amountINR).toFixed(2)
    : '';
  const tn = (params.note || 'Payment')
    .replace(/[^a-zA-Z0-9 -]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 32);

  const parts = [
    `pa=${encodeURIComponent(pa)}`,
    `pn=${encodeURIComponent(pn)}`,
  ];
  if (am) parts.push(`am=${am}`);
  parts.push('cu=INR');
  if (tn) parts.push(`tn=${encodeURIComponent(tn)}`);
  return `upi://pay?${parts.join('&')}`;
}

function isFinderZone(row: number, col: number, count: number): boolean {
  const inTopLeft = row < 7 && col < 7;
  const inTopRight = row < 7 && col >= count - 7;
  const inBottomLeft = row >= count - 7 && col < 7;
  return inTopLeft || inTopRight || inBottomLeft;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

export function StyledQrCode({
  value,
  theme = 'amber',
  style = 'rounded',
  logoUrl,
  size = 240,
  showDownload = false,
  downloadFileName = 'upi-payment-qr.png',
  downloadLabel,
  caption,
  minimal = false,
  accentColor,
}: StyledQrCodeProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [logoImg, setLogoImg] = useState<HTMLImageElement | null>(null);

  const baseCfg = QR_THEMES[theme] || QR_THEMES.amber;
  const cfg = minimal
    ? {
        ...baseCfg,
        fg: '#000000',
        fgEnd: '#000000',
        bg: '#FFFFFF',
        eyeOuter: '#000000',
        eyeInner: '#000000',
        frame: accentColor || '#6366F1',
      }
    : baseCfg;

  useEffect(() => {
    const clean = (logoUrl || '').trim();
    if (!clean) {
      setLogoImg(null);
      return;
    }
    const resolved = clean.startsWith('/src/assets/')
      ? `${import.meta.env.BASE_URL}${clean.slice(1)}`
      : clean;
    const img = new Image();
    if (/^https?:\/\//i.test(resolved)) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => setLogoImg(img);
    img.onerror = () => setLogoImg(null);
    img.src = resolved;
  }, [logoUrl]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !value) return;

    const dpr = Math.max(2, Math.min(3, window.devicePixelRatio || 2));
    const pixelSize = size * dpr;
    canvas.width = pixelSize;
    canvas.height = pixelSize;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const qr = QRCode.create(value, { errorCorrectionLevel: 'H' });
    const modules = qr.modules;
    const count = modules.size;
    const margin = Math.round(pixelSize * (minimal ? 0.095 : 0.085));
    const drawArea = pixelSize - margin * 2;
    const cell = drawArea / count;

    // Background
    ctx.clearRect(0, 0, pixelSize, pixelSize);
    drawRoundedRect(ctx, 0, 0, pixelSize, pixelSize, pixelSize * 0.075);
    ctx.fillStyle = cfg.bg;
    ctx.fill();

    // Subtle border (or crisp corner L-brackets in minimal mode)
    if (minimal) {
      const bLen = pixelSize * 0.14;
      const bPad = pixelSize * 0.018;
      const bR = pixelSize * 0.045;
      ctx.lineWidth = Math.max(3, pixelSize * 0.014);
      ctx.strokeStyle = cfg.frame;
      ctx.lineCap = 'round';
      // Top-left
      ctx.beginPath();
      ctx.moveTo(bPad, bPad + bLen);
      ctx.lineTo(bPad, bPad + bR);
      ctx.quadraticCurveTo(bPad, bPad, bPad + bR, bPad);
      ctx.lineTo(bPad + bLen, bPad);
      ctx.stroke();
      // Top-right
      ctx.beginPath();
      ctx.moveTo(pixelSize - bPad - bLen, bPad);
      ctx.lineTo(pixelSize - bPad - bR, bPad);
      ctx.quadraticCurveTo(pixelSize - bPad, bPad, pixelSize - bPad, bPad + bR);
      ctx.lineTo(pixelSize - bPad, bPad + bLen);
      ctx.stroke();
      // Bottom-left
      ctx.beginPath();
      ctx.moveTo(bPad, pixelSize - bPad - bLen);
      ctx.lineTo(bPad, pixelSize - bPad - bR);
      ctx.quadraticCurveTo(bPad, pixelSize - bPad, bPad + bR, pixelSize - bPad);
      ctx.lineTo(bPad + bLen, pixelSize - bPad);
      ctx.stroke();
      // Bottom-right
      ctx.beginPath();
      ctx.moveTo(pixelSize - bPad - bLen, pixelSize - bPad);
      ctx.lineTo(pixelSize - bPad - bR, pixelSize - bPad);
      ctx.quadraticCurveTo(pixelSize - bPad, pixelSize - bPad, pixelSize - bPad, pixelSize - bPad - bR);
      ctx.lineTo(pixelSize - bPad, pixelSize - bPad - bLen);
      ctx.stroke();
    } else {
      ctx.lineWidth = Math.max(2, pixelSize * 0.012);
      ctx.strokeStyle = cfg.frame;
      drawRoundedRect(
        ctx,
        ctx.lineWidth / 2,
        ctx.lineWidth / 2,
        pixelSize - ctx.lineWidth,
        pixelSize - ctx.lineWidth,
        pixelSize * 0.075
      );
      ctx.stroke();
    }

    // Data module gradient
    const grad = ctx.createLinearGradient(margin, margin, pixelSize - margin, pixelSize - margin);
    grad.addColorStop(0, cfg.fg);
    grad.addColorStop(1, cfg.fgEnd);

    // Smaller center cutout zone when logo present so every UPI scanner reads reliably
    const logoBadgeSize = logoImg ? drawArea * 0.18 : 0;
    const logoHalf = logoBadgeSize / 2;
    const center = pixelSize / 2;
    const clearPad = cell * 0.35;

    ctx.fillStyle = grad;
    for (let r = 0; r < count; r += 1) {
      for (let c = 0; c < count; c += 1) {
        if (!modules.get(r, c)) continue;
        if (isFinderZone(r, c, count)) continue;

        const x = margin + c * cell;
        const y = margin + r * cell;
        const cx = x + cell / 2;
        const cy = y + cell / 2;

        if (
          logoImg &&
          Math.abs(cx - center) < logoHalf + clearPad &&
          Math.abs(cy - center) < logoHalf + clearPad
        ) {
          continue;
        }

        if (style === 'dots') {
          ctx.beginPath();
          ctx.arc(cx, cy, cell * 0.42, 0, Math.PI * 2);
          ctx.fill();
        } else if (style === 'rounded') {
          drawRoundedRect(ctx, x + cell * 0.06, y + cell * 0.06, cell * 0.88, cell * 0.88, cell * 0.28);
          ctx.fill();
        } else {
          ctx.fillRect(x, y, cell + 0.4, cell + 0.4);
        }
      }
    }

    // Custom Finder Eyes
    const eyeCoords: Array<[number, number]> = [
      [0, 0],
      [0, count - 7],
      [count - 7, 0],
    ];
    eyeCoords.forEach(([er, ec]) => {
      const ex = margin + ec * cell;
      const ey = margin + er * cell;
      const outerSize = cell * 7;
      const radiusOuter = style === 'squares' ? 0 : style === 'dots' ? cell * 2.1 : cell * 1.4;
      const radiusMid = style === 'squares' ? 0 : style === 'dots' ? cell * 1.5 : cell * 1.0;
      const radiusInner = style === 'squares' ? 0 : style === 'dots' ? cell * 1.5 : cell * 0.8;

      ctx.fillStyle = cfg.eyeOuter;
      drawRoundedRect(ctx, ex, ey, outerSize, outerSize, radiusOuter);
      ctx.fill();

      ctx.fillStyle = cfg.bg;
      drawRoundedRect(ctx, ex + cell, ey + cell, cell * 5, cell * 5, radiusMid);
      ctx.fill();

      ctx.fillStyle = cfg.eyeInner;
      drawRoundedRect(ctx, ex + cell * 2, ey + cell * 2, cell * 3, cell * 3, radiusInner);
      ctx.fill();
    });

    // Center Logo Badge
    if (logoImg) {
      const bx = center - logoHalf;
      const by = center - logoHalf;
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.14)';
      ctx.shadowBlur = pixelSize * 0.03;
      ctx.fillStyle = '#FFFFFF';
      drawRoundedRect(ctx, bx, by, logoBadgeSize, logoBadgeSize, logoBadgeSize * 0.24);
      ctx.fill();
      ctx.restore();

      ctx.lineWidth = Math.max(2, pixelSize * 0.008);
      ctx.strokeStyle = cfg.frame;
      drawRoundedRect(ctx, bx, by, logoBadgeSize, logoBadgeSize, logoBadgeSize * 0.24);
      ctx.stroke();

      const inset = logoBadgeSize * 0.13;
      const imgBox = logoBadgeSize - inset * 2;
      ctx.save();
      drawRoundedRect(ctx, bx + inset, by + inset, imgBox, imgBox, imgBox * 0.18);
      ctx.clip();
      ctx.drawImage(logoImg, bx + inset, by + inset, imgBox, imgBox);
      ctx.restore();
    }
  }, [value, cfg, style, logoImg, size]);

  const handleDownload = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    try {
      const url = canvas.toDataURL('image/png');
      const link = document.createElement('a');
      link.href = url;
      link.download = downloadFileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch {
      // Cross-origin logo may taint canvas; ignore gracefully
    }
  };

  return (
    <div className="flex flex-col items-center">
      <canvas
        ref={canvasRef}
        style={{ width: size, height: size }}
        className={minimal ? 'max-w-full rounded-xl' : 'max-w-full rounded-2xl shadow-md'}
        aria-label={caption || 'UPI Payment QR Code'}
      />
      {caption && (
        <p
          className={
            minimal
              ? 'mt-2.5 text-center text-[10px] font-bold uppercase tracking-wider text-gray-400'
              : 'mt-2 text-center text-[11px] font-semibold text-gray-500 dark:text-gray-400'
          }
        >
          {caption}
        </p>
      )}
      {showDownload && (
        <button
          type="button"
          onClick={handleDownload}
          className={
            minimal
              ? 'mt-2 inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-gray-200 bg-white px-4 py-1.5 text-[11px] font-bold text-[#111827] shadow-xs transition-colors hover:bg-gray-50'
              : 'mt-2.5 inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-bold text-amber-900 transition-colors hover:bg-amber-100 dark:border-amber-500/35 dark:bg-amber-500/10 dark:text-amber-200 dark:hover:bg-amber-500/20'
          }
        >
          <Download className="h-3.5 w-3.5" />
          {downloadLabel || (minimal ? 'Save QR' : 'Download QR')}
        </button>
      )}
    </div>
  );
}
