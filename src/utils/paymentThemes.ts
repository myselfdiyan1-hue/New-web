import type { PaymentThemeId, PaymentThemesConfig } from '../types';

export const DEFAULT_PAYMENT_THEMES: PaymentThemesConfig = {
  natural: { enabled: true, minAmountINR: 1 },
  universal: { enabled: true, minAmountINR: 50 },
  cosmic: { enabled: true, minAmountINR: 150 },
};

export interface PaymentThemeMeta {
  id: PaymentThemeId;
  name: string;
  subtitle: string;
  description: string;
  defaultMinINR: number;
  accentHex: string;
  secondaryHex: string;
  swatchBg: string;
  isDarkSurface: boolean;
  configurable: boolean;
}

export const PAYMENT_THEME_LIST: PaymentThemeMeta[] = [
  {
    id: 'classic',
    name: 'Classic',
    subtitle: 'Clean Default',
    description: 'Pure white gateway card & crisp minimal receipt. Shown when no special theme matches.',
    defaultMinINR: 0,
    accentHex: '#10b981',
    secondaryHex: '#f59e0b',
    swatchBg: 'linear-gradient(135deg, #ffffff 0%, #f3f4f6 100%)',
    isDarkSurface: false,
    configurable: false,
  },
  {
    id: 'natural',
    name: 'Natural',
    subtitle: 'Botanical Parchment',
    description: 'Warm linen paper, deep forest sage palette, leaf silhouettes & heirloom stamped invoice.',
    defaultMinINR: 1,
    accentHex: '#2f5d47',
    secondaryHex: '#c6935b',
    swatchBg: 'linear-gradient(135deg, #faf6ee 0%, #d8e3d6 52%, #2f5d47 100%)',
    isDarkSurface: false,
    configurable: true,
  },
  {
    id: 'universal',
    name: 'Universal',
    subtitle: 'Editorial Blueprint',
    description: 'Deep slate-navy masthead, precision meridian grid, corner brackets & bank-grade invoice.',
    defaultMinINR: 50,
    accentHex: '#1d4ed8',
    secondaryHex: '#0f2747',
    swatchBg: 'linear-gradient(135deg, #0f2747 0%, #1e3a8a 52%, #e2e8f0 100%)',
    isDarkSurface: false,
    configurable: true,
  },
  {
    id: 'cosmic',
    name: 'Cosmic',
    subtitle: 'Nebula Obsidian',
    description: 'Starfield indigo-obsidian sky, orbital gold rings, icy cyan glow & collector edition invoice.',
    defaultMinINR: 150,
    accentHex: '#f59e0b',
    secondaryHex: '#38bdf8',
    swatchBg: 'linear-gradient(135deg, #090b16 0%, #1e1b4b 55%, #3b1d5a 100%)',
    isDarkSurface: true,
    configurable: true,
  },
];

export const PAYMENT_THEME_MAP: Record<PaymentThemeId, PaymentThemeMeta> = PAYMENT_THEME_LIST.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<PaymentThemeId, PaymentThemeMeta>
);

export function normalizePaymentThemes(
  raw?: Partial<PaymentThemesConfig> | null
): PaymentThemesConfig {
  const safeRule = (
    entry: { enabled?: unknown; minAmountINR?: unknown } | undefined,
    fallback: { enabled: boolean; minAmountINR: number }
  ) => {
    const enabled = typeof entry?.enabled === 'boolean' ? entry.enabled : fallback.enabled;
    const num = Number(entry?.minAmountINR);
    const minAmountINR = Number.isFinite(num)
      ? Math.max(0, Math.min(100000, Math.round(num)))
      : fallback.minAmountINR;
    return { enabled, minAmountINR };
  };
  return {
    natural: safeRule(raw?.natural, DEFAULT_PAYMENT_THEMES.natural),
    universal: safeRule(raw?.universal, DEFAULT_PAYMENT_THEMES.universal),
    cosmic: safeRule(raw?.cosmic, DEFAULT_PAYMENT_THEMES.cosmic),
  };
}

/**
 * Picks the highest-threshold enabled theme that matches the order amount.
 * Falls back cleanly to 'classic' if no special theme is enabled or qualifies.
 */
export function resolvePaymentTheme(
  amountINR: number,
  config?: PaymentThemesConfig | null
): PaymentThemeId {
  const normalized = normalizePaymentThemes(config);
  const safeAmount = Math.max(0, Number(amountINR) || 0);
  const priority: Record<'natural' | 'universal' | 'cosmic', number> = {
    natural: 1,
    universal: 2,
    cosmic: 3,
  };
  const candidates = (['natural', 'universal', 'cosmic'] as const)
    .filter((id) => normalized[id].enabled && safeAmount >= normalized[id].minAmountINR)
    .sort((a, b) => {
      const diff = normalized[b].minAmountINR - normalized[a].minAmountINR;
      return diff !== 0 ? diff : priority[b] - priority[a];
    });
  return candidates[0] || 'classic';
}

export function getThemePriceRangeLabel(
  id: PaymentThemeId,
  config?: PaymentThemesConfig | null
): string {
  if (id === 'classic') return 'Fallback Default';
  const normalized = normalizePaymentThemes(config);
  const rule = normalized[id];
  if (!rule.enabled) return 'Turned Off';
  return `₹${rule.minAmountINR}+`;
}
