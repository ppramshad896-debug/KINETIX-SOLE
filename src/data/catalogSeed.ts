import type { Shoe, ShoeEconomics, ShoeGender, ShoeSpecs, ShoeStyle, StoreConfig } from '../types';

export interface DynamicStudioSlot {
  slotId: string;
  title: string;
  brandLine: string;
  style: ShoeStyle;
  gender: ShoeGender;
  defaultColorway: string;
  swatches: string[];
  visualTheme: string;
  summary: string;
  specs: ShoeSpecs;
}

// Architectural 3D Studio Slots for interactive motion & material inspection
// when live synced/manual products have not yet been published. Zero mock inventory.
export const DYNAMIC_STUDIO_SLOTS: DynamicStudioSlot[] = [
  {
    slotId: 'slot_aero_runner',
    title: 'Aero Propulsion Chassis',
    brandLine: 'DYNAMIC SLIDE SLOT 01',
    style: 'Running',
    gender: 'Boys',
    defaultColorway: 'Electric Cobalt / Chalk White',
    swatches: [
      'Electric Cobalt / Chalk White',
      'Solar Amber / Graphite Carbon',
      'Crimson Pulse / Obsidian Black',
      'Sage Mist / Pearl / Gum',
    ],
    visualTheme: 'from-[#0F1E3D] via-[#132952] to-[#0B0F17]',
    summary:
      'Interactive 3D slide slot ready to populate automatically from Admin catalog entry or connected supplier feeds.',
    specs: {
      upper: 'Engineered Monofilament Mesh',
      midsole: 'Dual-Density Nitrogen PEBA Core',
      outsole: 'High-Abrasion Carbon Rubber',
      drop: '8 mm',
      weight: '218 g',
    },
  },
  {
    slotId: 'slot_atelier_street',
    title: 'Atelier Sculpted Low',
    brandLine: 'DYNAMIC SLIDE SLOT 02',
    style: 'Lifestyle',
    gender: 'Girls',
    defaultColorway: 'Blush Quartz / Alabaster / Obsidian',
    swatches: [
      'Blush Quartz / Alabaster / Obsidian',
      'Oatmeal Suede / Forest Pine / Gum',
      'Chalk White / Cobalt Accent',
      'Plum Rose / Alabaster White',
    ],
    visualTheme: 'from-[#3B262B] via-[#2A1D22] to-[#0E1116]',
    summary:
      'Dedicated interactive slide slot highlighting closed-toe suede construction, spray-swatch finishes, and ergonomic heel lock.',
    specs: {
      upper: 'Brushed Suede & Full-Grain Trim',
      midsole: 'Contoured Dual-Density EVA',
      outsole: 'Sculpted Obsidian Cupsole',
      drop: '9 mm',
      weight: '264 g',
    },
  },
  {
    slotId: 'slot_court_apex',
    title: 'Apex Court Lockdown',
    brandLine: 'DYNAMIC SLIDE SLOT 03',
    style: 'Court & Athletic',
    gender: 'Unisex',
    defaultColorway: 'Obsidian Black / Crimson Pulse',
    swatches: [
      'Obsidian Black / Crimson Pulse',
      'Teal Slate / Obsidian Black',
      'Ice Blue / Chalk / Navy',
      'Olive Forest / Solar Orange',
    ],
    visualTheme: 'from-[#2D1218] via-[#1B1216] to-[#090B0F]',
    summary:
      '360-degree court chassis slot designed for automatic population from connected footwear partners and webhooks.',
    specs: {
      upper: 'Ballistic Knit & TPU Heel Cage',
      midsole: 'Zoom-Response Core Foam',
      outsole: '360° Herringbone Court Rubber',
      drop: '6 mm',
      weight: '295 g',
    },
  },
];

// Zero pre-added dummy/mock products or stock photos requiring deletion.
export const INITIAL_SHOES: Shoe[] = [];
export const INITIAL_ECONOMICS: ShoeEconomics[] = [];

const OFFER_END_WEEK = new Date(Date.now() + 144 * 3600 * 1000).toISOString();

export const DEFAULT_STORE_CONFIG: StoreConfig = {
  brandName: 'KINETIX SOLE',
  tagline: 'Curated Footwear 2027 — Precision Shoes for Boys & Girls',
  originStory:
    'Born from biomechanics labs and street culture, KINETIX SOLE engineers and curates strictly closed-toe performance and lifestyle footwear for boys and girls—never slippers, never sandals. Every silhouette balances kinetic energy return, sculpted arch geometry, and enduring materials built for 2027 and beyond.',
  usp: '100% Shoes-Only Curation · Precision UK Sizing · Dual-Density Kinetic Midsoles · Verified Quality Guarantee',
  currency: 'INR',
  freeShippingThreshold: 3999,
  standardShippingFee: 149,
  layoutMode: 'editorial',
  bannerEnabled: true,
  bannerTitle: '2027 Launch Drop — Free Express Shipping Over ₹3,999',
  bannerEndsAt: OFFER_END_WEEK,
  paymentMethods: ['UPI', 'Card', 'NetBanking', 'Wallet', 'COD'],
  shippingPolicyEn:
    'Orders ship within 24 business hours from our temperature-controlled footwear hub. Express courier delivery completes within 2–4 business days nationwide with live tracking codes. Free shipping applies automatically above the configured threshold.',
  shippingPolicyMl:
    'ഓർഡറുകൾ 24 പ്രവൃത്തി മണിക്കൂറിനുള്ളിൽ ഞങ്ങളുടെ ഫുട്ട്‌വെയർ ഹബ്ബിൽ നിന്ന് അയയ്ക്കുന്നതാണ്. രാജ്യവ്യാപകമായി 2–4 പ്രവൃത്തി ദിവസങ്ങൾക്കുള്ളിൽ ലൈവ് ട്രാക്കിംഗ് കോഡോടെ എക്സ്പ്രസ് ഡെലിവറി ലഭ്യമാണ്.',
  returnsPolicyEn:
    'Unworn shoes in original studio packaging may be exchanged for another size or returned within 14 days of delivery. Instant pickup and zero-fee size exchanges keep every fit effortless.',
  returnsPolicyMl:
    'ഉപയോഗിക്കാത്ത ഷൂസുകൾ ഒറിജിനൽ പാക്കേജിംഗോടെ ഡെലിവറി കഴിഞ്ഞ് 14 ദിവസത്തിനകം സൈസ് മാറ്റാനോ റീഫണ്ട് ചെയ്യാനോ സാധിക്കും.',
  privacyPolicyEn:
    'Shopper account details, delivery addresses, and order records are encrypted and isolated per verified user account. KINETIX SOLE never sells customer data or displays private order records publicly.',
  privacyPolicyMl:
    'ഉപഭോക്തൃ അക്കൗണ്ട് വിവരങ്ങളും വിലാസങ്ങളും ഓർഡർ ചരിത്രവും എൻക്രിപ്റ്റ് ചെയ്ത് സുരക്ഷിതമായി സൂക്ഷിക്കുന്നു. നിങ്ങളുടെ സ്വകാര്യ വിവരങ്ങൾ ഒരിക്കലും പങ്കിടുന്നതല്ല.',
  launchMode: 'live',
  launchAt: null,
  launchTitle: '2027 Studio Collection Drop',
  launchSubtitle:
    'Engineered boys & girls footwear silhouettes unlocking simultaneously across all devices.',
  syncVersion: 1,
};
