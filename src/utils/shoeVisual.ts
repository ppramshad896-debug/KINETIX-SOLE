import type { ShoeGender, ShoeStyle } from '../types';

const FORBIDDEN_TERMS = /\b(slipper|slippers|sandal|sandals|flip-flop|flip-flops|flip flop|chappal|chappals|clog|clogs)\b/i;

export function assertFootwearOnly(name: string, style: string, description = ''): void {
  if (FORBIDDEN_TERMS.test(`${name} ${style} ${description}`)) {
    throw new Error(
      'KINETIX SOLE is strictly a Boys & Girls Shoes store. Slippers, sandals, flip-flops, and chappals are not permitted.'
    );
  }
}

const COLOR_MAP: Record<string, string> = {
  cobalt: '#2563EB',
  blue: '#1D4ED8',
  navy: '#1E3A8A',
  blush: '#E4A8B2',
  pink: '#EC4899',
  rose: '#E11D48',
  crimson: '#DC2626',
  red: '#B91C1C',
  obsidian: '#111827',
  black: '#18181B',
  chalk: '#F8FAFC',
  white: '#F1F5F9',
  alabaster: '#EFECE6',
  oatmeal: '#D6CFC2',
  sage: '#6E8F7B',
  green: '#15803D',
  forest: '#14532D',
  amber: '#D97706',
  solar: '#F59E0B',
  gold: '#CA8A04',
  graphite: '#374151',
  slate: '#475569',
  gum: '#A86F38',
  violet: '#6D28D9',
  plum: '#7E22CE',
  teal: '#0F766E',
  orange: '#EA580C',
  cream: '#EDE7DC',
  sand: '#C9B99B',
  olive: '#4D5D38',
  burgundy: '#7F1D1D',
  silver: '#94A3B8',
  ice: '#BAE6FD',
};

export interface ShoePalette {
  upperPrimary: string;
  upperSecondary: string;
  accent: string;
  outsole: string;
  midsole: string;
}

export function resolveShoePalette(colorway: string, style: ShoeStyle): ShoePalette {
  const lower = colorway.toLowerCase();
  const hits: string[] = [];
  for (const [k, hex] of Object.entries(COLOR_MAP)) {
    if (lower.includes(k)) hits.push(hex);
  }
  const defaults: Record<ShoeStyle, [string, string, string]> = {
    Running: ['#1D4ED8', '#F8FAFC', '#38BDF8'],
    'Court & Athletic': ['#18181B', '#E2E8F0', '#DC2626'],
    'Gym & Training': ['#4F6F60', '#F1F5F9', '#D97706'],
    Lifestyle: ['#C9B99B', '#EFECE6', '#18181B'],
    Sneakers: ['#1E293B', '#F8FAFC', '#2563EB'],
  };
  const fb = defaults[style] || defaults.Sneakers;
  const upperPrimary = hits[0] || fb[0];
  const upperSecondary = hits[1] || fb[1];
  const accent = hits[2] || hits[0] || fb[2];
  const outsole = lower.includes('gum')
    ? '#A86F38'
    : lower.includes('obsidian') || lower.includes('black')
      ? '#111827'
      : '#1E293B';

  return { upperPrimary, upperSecondary, accent, outsole, midsole: '#F6F6F3' };
}

export const CURATED_SPRAY_SWATCHES = [
  'Electric Cobalt / Chalk White',
  'Crimson Pulse / Obsidian Black',
  'Sage Mist / Pearl / Gum',
  'Solar Amber / Graphite Carbon',
  'Blush Quartz / Alabaster / Obsidian',
  'Oatmeal Suede / Forest Pine / Gum',
];

export function getShoeSwatches(primaryColorway: string, customSwatches?: string[]): string[] {
  const combined = [primaryColorway, ...(customSwatches || []), ...CURATED_SPRAY_SWATCHES];
  const unique: string[] = [];
  const seen = new Set<string>();
  for (const c of combined) {
    const trimmed = c.trim();
    if (trimmed && !seen.has(trimmed.toLowerCase())) {
      seen.add(trimmed.toLowerCase());
      unique.push(trimmed);
    }
    if (unique.length >= 6) break;
  }
  return unique;
}

export function buildStudioShoeVisual(
  name: string,
  style: ShoeStyle,
  gender: ShoeGender,
  colorway: string
): string {
  const p = resolveShoePalette(colorway, style);
  const isHigh = style === 'Court & Athletic';
  const isRunner = style === 'Running';
  const hash = Array.from(`${name}${style}${colorway}`).reduce(
    (acc, ch) => (acc * 31 + ch.charCodeAt(0)) >>> 0,
    7
  );
  const uid = hash.toString(16);

  // Aerodynamic Nike-inspired athletic silhouette geometry
  const collar = isHigh
    ? 'C 146 150 156 96 176 90 C 194 86 212 108 232 132'
    : 'C 142 162 158 122 184 126 C 202 128 214 146 238 156';

  const midsole = isRunner
    ? 'M 86 242 C 138 258 286 264 414 238 C 430 234 436 220 426 210 C 378 216 254 224 102 214 C 90 220 82 232 86 242 Z'
    : 'M 90 240 C 148 252 296 256 416 238 C 428 236 432 222 422 212 C 366 218 242 222 104 214 C 92 220 86 230 90 240 Z';

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 520 390" width="520" height="390">
  <defs>
    <radialGradient id="bg_${uid}" cx="54%" cy="46%" r="68%">
      <stop offset="0%" stop-color="#172033" />
      <stop offset="55%" stop-color="#0B101B" />
      <stop offset="100%" stop-color="#06080E" />
    </radialGradient>
    <radialGradient id="glow_${uid}" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="${p.upperPrimary}" stop-opacity="0.34" />
      <stop offset="100%" stop-color="${p.upperPrimary}" stop-opacity="0" />
    </radialGradient>
    <linearGradient id="up_${uid}" x1="0%" y1="0%" x2="100%" y2="85%">
      <stop offset="0%" stop-color="${p.upperPrimary}" />
      <stop offset="62%" stop-color="${p.upperSecondary}" />
      <stop offset="100%" stop-color="${p.upperPrimary}" />
    </linearGradient>
    <linearGradient id="sole_${uid}" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#E2E8F0" />
      <stop offset="50%" stop-color="#FFFFFF" />
      <stop offset="100%" stop-color="#CBD5E1" />
    </linearGradient>
    <linearGradient id="sw_${uid}" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${p.accent}" />
      <stop offset="100%" stop-color="#FFFFFF" />
    </linearGradient>
  </defs>
  <rect width="520" height="390" fill="url(#bg_${uid})" />
  <ellipse cx="270" cy="195" rx="185" ry="120" fill="url(#glow_${uid})" />
  <ellipse cx="260" cy="276" rx="176" ry="14" fill="#000000" opacity="0.58" />
  <line x1="56" y1="276" x2="464" y2="276" stroke="#FFFFFF" stroke-opacity="0.08" stroke-width="1" />
  <g transform="translate(6, 4) rotate(-6 260 205)">
    <!-- Sculpted Upper Body -->
    <path d="M 98 216 C 102 184 114 162 128 156 ${collar} C 264 160 288 154 318 164 C 366 176 410 194 426 212 C 428 218 422 222 412 222 L 102 222 Z" fill="url(#up_${uid})" stroke="#FFFFFF" stroke-opacity="0.18" stroke-width="1.4" />
    <!-- Heel Structural Wing -->
    <path d="M 102 218 C 108 178 128 156 154 152 L 194 218 Z" fill="${p.upperPrimary}" opacity="0.92" />
    <!-- Engineered Knit Vamp -->
    <path d="M 244 164 C 304 168 358 180 398 206 L 260 214 Z" fill="${p.upperSecondary}" opacity="0.72" />
    <!-- Micro Knit Texture Lines -->
    <g stroke="#FFFFFF" stroke-opacity="0.16" stroke-width="1.1">
      <line x1="258" y1="176" x2="344" y2="188" />
      <line x1="250" y1="186" x2="366" y2="198" />
      <line x1="242" y1="196" x2="386" y2="207" />
    </g>
    <!-- Signature Kinetic Speed Swoop -->
    <path d="M 152 198 C 194 210 264 196 368 184 C 282 208 216 226 146 212 C 136 210 138 194 152 198 Z" fill="url(#sw_${uid})" />
    <!-- Precision Lace Lockdown -->
    <g stroke="#F8FAFC" stroke-width="2.6" stroke-linecap="round" opacity="0.92">
      <line x1="234" y1="149" x2="256" y2="158" />
      <line x1="250" y1="154" x2="274" y2="164" />
      <line x1="268" y1="159" x2="292" y2="169" />
      <line x1="286" y1="165" x2="310" y2="174" />
    </g>
    <!-- Rocker Midsole + Air/PEBA Cushion Chamber -->
    <path d="${midsole}" fill="url(#sole_${uid})" stroke="#0F172A" stroke-opacity="0.18" stroke-width="1.2" />
    <rect x="128" y="227" width="54" height="11" rx="5.5" fill="${p.accent}" opacity="0.88" />
    <rect x="132" y="229" width="46" height="4" rx="2" fill="#FFFFFF" opacity="0.45" />
    <!-- Carbon Traction Outsole -->
    <path d="M 88 242 C 148 258 292 264 422 238 L 418 247 C 290 272 148 268 92 251 Z" fill="${p.outsole}" />
    <!-- Rim Specular Highlight -->
    <path d="M 128 158 C 154 140 198 134 240 156" fill="none" stroke="#FFFFFF" stroke-opacity="0.4" stroke-width="1.2" stroke-linecap="round" />
  </g>
  <text x="28" y="36" font-family="sans-serif" font-size="10" font-weight="600" letter-spacing="2.4" fill="#94A3B8">${gender.toUpperCase()} · ${style.toUpperCase()}</text>
</svg>`;

  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export function calculateEconomics(
  costPrice: number,
  shippingCost: number,
  platformFeePercent: number,
  targetMarginPercent: number,
  currentSellingPrice?: number
) {
  const denom = Math.max(0.08, 1 - platformFeePercent / 100 - targetMarginPercent / 100);
  const suggestedPrice = Math.ceil((costPrice + shippingCost) / denom / 10) * 10;
  const activePrice = currentSellingPrice && currentSellingPrice > 0 ? currentSellingPrice : suggestedPrice;
  const gatewayFee = Math.round((activePrice * platformFeePercent) / 100);
  const netProfit = Math.round(activePrice - costPrice - shippingCost - gatewayFee);
  const actualMarginPercent = activePrice > 0 ? Number(((netProfit / activePrice) * 100).toFixed(1)) : 0;
  const breakEvenRoas =
    actualMarginPercent > 0 ? Number((100 / actualMarginPercent).toFixed(2)) : 0;

  return {
    suggestedPrice,
    gatewayFee,
    netProfit,
    actualMarginPercent,
    breakEvenRoas,
  };
}

export function formatMoney(amount: number, currency: 'INR' | 'USD'): string {
  if (currency === 'USD') {
    const usd = amount > 500 ? Math.round(amount / 84) : amount;
    return `$${usd.toLocaleString('en-US')}`;
  }
  return `₹${Math.round(amount).toLocaleString('en-IN')}`;
}
