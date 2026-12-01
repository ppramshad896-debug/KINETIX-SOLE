import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { GoogleGenAI, Type } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const OWNER_EMAIL = (process.env.OWNER_ADMIN_EMAIL || 'kinetixsole.store@gmail.com').toLowerCase();

interface FirebaseConfigFile {
  apiKey?: string;
  projectId?: string;
}

let firebaseApiKey = '';
try {
  const cfgRaw = fs.readFileSync(path.resolve(__dirname, 'firebase-applet-config.json'), 'utf8');
  const cfg = JSON.parse(cfgRaw) as FirebaseConfigFile;
  firebaseApiKey = cfg.apiKey || '';
} catch {
  firebaseApiKey = '';
}

const ai = process.env.GEMINI_API_KEY
  ? new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    })
  : null;

const FORBIDDEN_FOOTWEAR_REGEX = /\b(slipper|slippers|sandal|sandals|flip-flop|flip-flops|flip flop|chappal|chappals|clog|clogs)\b/i;

function isForbiddenFootwear(text: string): boolean {
  return FORBIDDEN_FOOTWEAR_REGEX.test(text);
}

interface VerifiedFirebaseUser {
  uid: string;
  email: string;
  emailVerified: boolean;
  displayName?: string;
}

async function verifyFirebaseIdToken(idToken: string): Promise<VerifiedFirebaseUser | null> {
  if (!idToken || !firebaseApiKey) return null;
  try {
    const resp = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(firebaseApiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      }
    );
    if (!resp.ok) return null;
    const data = (await resp.json()) as {
      users?: Array<{
        localId?: string;
        email?: string;
        emailVerified?: boolean;
        displayName?: string;
      }>;
    };
    const u = data.users?.[0];
    if (!u || !u.localId || !u.email) return null;
    return {
      uid: u.localId,
      email: u.email.toLowerCase(),
      emailVerified: Boolean(u.emailVerified),
      displayName: u.displayName,
    };
  } catch {
    return null;
  }
}

interface AuthedRequest extends Request {
  authUser?: VerifiedFirebaseUser;
}

async function requireVerifiedOwner(req: AuthedRequest, res: Response, next: NextFunction): Promise<void> {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const queryToken = typeof req.query.token === 'string' ? req.query.token.trim() : '';
  const resolvedToken = token || queryToken;

  if (!resolvedToken) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }
  const user = await verifyFirebaseIdToken(resolvedToken);
  if (!user || !user.emailVerified || user.email !== OWNER_EMAIL) {
    res.status(403).json({ error: 'Forbidden' });
    return;
  }
  req.authUser = user;
  next();
}

// Live Visitor & Notification Real-Time Registry
interface ActiveVisitor {
  sessionId: string;
  device: string;
  page: string;
  language: string;
  lastSeen: number;
  firstSeen: number;
}

interface LiveNotificationEvent {
  id: string;
  type: 'visitor' | 'order' | 'stock' | 'review' | 'import' | 'inquiry' | 'catering' | 'finance' | 'error';
  title: string;
  message: string;
  createdAt: string;
}

const activeVisitors = new Map<string, ActiveVisitor>();
const recentEvents: LiveNotificationEvent[] = [];
const sseClients = new Set<Response>();

// In-memory Automation Connector Webhook Registry & Inbound Queue
const webhookSecretDigests = new Map<string, string>();
interface QueuedWebhookBatch {
  id: string;
  connectorId: string;
  receivedAt: string;
  items: Array<Record<string, unknown>>;
  rejectedFootwear: string[];
}
const webhookInboundQueue: QueuedWebhookBatch[] = [];

function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

function verifyWebhookSecret(connectorId: string, provided: string): boolean {
  if (!provided) return false;
  const providedDigest = Buffer.from(sha256Hex(provided), 'hex');
  const registeredDigestHex = webhookSecretDigests.get(connectorId);
  if (registeredDigestHex) {
    const expected = Buffer.from(registeredDigestHex, 'hex');
    if (expected.length === providedDigest.length && crypto.timingSafeEqual(expected, providedDigest)) {
      return true;
    }
  }
  const envSecret = (process.env.CONNECTOR_WEBHOOK_SECRET || '').trim();
  if (envSecret) {
    const envDigest = Buffer.from(sha256Hex(envSecret), 'hex');
    if (envDigest.length === providedDigest.length && crypto.timingSafeEqual(envDigest, providedDigest)) {
      return true;
    }
  }
  return false;
}

function pruneVisitors(): void {
  const cutoff = Date.now() - 90_000;
  for (const [key, visitor] of activeVisitors.entries()) {
    if (visitor.lastSeen < cutoff) {
      activeVisitors.delete(key);
    }
  }
}

function broadcastAdminUpdate(event?: LiveNotificationEvent): void {
  pruneVisitors();
  if (event) {
    recentEvents.unshift(event);
    if (recentEvents.length > 40) recentEvents.pop();
  }
  const payload = JSON.stringify({
    activeVisitorCount: activeVisitors.size,
    visitors: Array.from(activeVisitors.values()).slice(0, 25),
    event: event || null,
    recentEvents: recentEvents.slice(0, 15),
  });
  for (const client of sseClients) {
    client.write(`data: ${payload}\n\n`);
  }
}

// Deterministic + Palette-Driven Studio Footwear SVG Generator
interface PaletteSpec {
  upperPrimary: string;
  upperSecondary: string;
  midsole: string;
  outsole: string;
  accent: string;
  backdropStart: string;
  backdropEnd: string;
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
  sage: '#7F9F8A',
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
};

function resolvePaletteFromColorway(colorway: string, style: string): PaletteSpec {
  const lower = colorway.toLowerCase();
  const matched: string[] = [];
  for (const [key, hex] of Object.entries(COLOR_MAP)) {
    if (lower.includes(key)) {
      matched.push(hex);
    }
  }
  const styleDefaults: Record<string, [string, string, string]> = {
    Running: ['#1D4ED8', '#F8FAFC', '#38BDF8'],
    'Court & Athletic': ['#18181B', '#E2E8F0', '#DC2626'],
    'Gym & Training': ['#4F6F60', '#F1F5F9', '#D97706'],
    Lifestyle: ['#C9B99B', '#EFECE6', '#18181B'],
    Sneakers: ['#1E293B', '#F8FAFC', '#2563EB'],
  };
  const fallback = styleDefaults[style] || ['#1E293B', '#F8FAFC', '#2563EB'];

  const upperPrimary = matched[0] || fallback[0];
  const upperSecondary = matched[1] || fallback[1];
  const accent = matched[2] || matched[0] || fallback[2];
  const hasGum = lower.includes('gum');
  const outsole = hasGum ? '#A86F38' : lower.includes('black') || lower.includes('obsidian') ? '#111827' : '#1E293B';

  return {
    upperPrimary,
    upperSecondary,
    midsole: '#F5F5F2',
    outsole,
    accent,
    backdropStart: '#F3F2EE',
    backdropEnd: '#E5E4DE',
  };
}

function buildStudioShoeSvgDataUrl(name: string, style: string, gender: string, colorway: string): string {
  const p = resolvePaletteFromColorway(colorway, style);
  const isHighTop = style === 'Court & Athletic';
  const uid = crypto.createHash('sha1').update(`${name}-${style}-${colorway}`).digest('hex').slice(0, 8);
  const upperPath = isHighTop
    ? 'M 108 214 L 122 150 Q 134 114 156 102 Q 178 92 204 110 L 238 142 Q 282 146 332 162 Q 382 178 418 202 Q 428 210 422 222 L 106 222 Z'
    : 'M 106 216 Q 112 178 134 148 Q 152 128 176 130 Q 198 134 226 146 Q 272 150 326 164 Q 378 178 416 202 Q 428 210 420 222 L 106 222 Z';

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 520 390" width="520" height="390">
  <defs>
    <radialGradient id="bg_${uid}" cx="52%" cy="44%" r="68%">
      <stop offset="0%" stop-color="#172033" />
      <stop offset="55%" stop-color="#0C111C" />
      <stop offset="100%" stop-color="#06080E" />
    </radialGradient>
    <radialGradient id="spot_${uid}" cx="50%" cy="46%" r="48%">
      <stop offset="0%" stop-color="${p.accent}" stop-opacity="0.28" />
      <stop offset="55%" stop-color="${p.upperPrimary}" stop-opacity="0.12" />
      <stop offset="100%" stop-color="#06080E" stop-opacity="0" />
    </radialGradient>
    <linearGradient id="up_${uid}" x1="0" y1="0" x2="1" y2="0.85">
      <stop offset="0%" stop-color="${p.upperPrimary}" />
      <stop offset="58%" stop-color="${p.upperSecondary}" />
      <stop offset="100%" stop-color="${p.upperPrimary}" />
    </linearGradient>
    <linearGradient id="swoop_${uid}" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="${p.accent}" />
      <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0.95" />
    </linearGradient>
    <radialGradient id="sh_${uid}" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#000000" stop-opacity="0.65" />
      <stop offset="100%" stop-color="#000000" stop-opacity="0" />
    </radialGradient>
  </defs>
  <rect width="520" height="390" fill="url(#bg_${uid})" />
  <circle cx="268" cy="186" r="190" fill="url(#spot_${uid})" />
  <circle cx="264" cy="194" r="118" fill="none" stroke="#FFFFFF" stroke-opacity="0.06" stroke-width="1" stroke-dasharray="4 6" />
  <ellipse cx="264" cy="284" rx="172" ry="18" fill="url(#sh_${uid})" />
  <g transform="translate(8, 10) rotate(-6 260 205)">
    <path d="M 102 222 Q 112 182 130 144 Q 146 130 174 134 L 222 150 L 326 164 Q 382 178 416 202 L 418 222 Z" fill="#0B0F17" opacity="0.55" transform="translate(-5, -6)" />
    <path d="${upperPath}" fill="url(#up_${uid})" stroke="#FFFFFF" stroke-opacity="0.16" stroke-width="1.3" />
    <path d="M 114 218 Q 126 168 158 152 L 194 218 Z" fill="${p.upperPrimary}" opacity="0.88" />
    <path d="M 224 162 L 322 174 Q 368 188 396 212 L 242 216 Z" fill="${p.upperSecondary}" opacity="0.28" />
    <g stroke="#FFFFFF" stroke-opacity="0.16" stroke-width="1" stroke-linecap="round">
      <line x1="258" y1="168" x2="348" y2="188" />
      <line x1="250" y1="178" x2="362" y2="200" />
      <line x1="242" y1="188" x2="374" y2="210" />
    </g>
    <path d="M 164 202 Q 248 192 362 172 Q 282 212 184 214 Q 160 214 164 202 Z" fill="url(#swoop_${uid})" />
    <path d="M 96 242 Q 214 268 398 242 Q 422 238 428 224 L 416 216 Q 246 230 106 216 Z" fill="${p.midsole}" stroke="#FFFFFF" stroke-opacity="0.22" stroke-width="1.2" />
    <rect x="148" y="232" width="44" height="11" rx="5.5" fill="${p.accent}" fill-opacity="0.88" />
    <path d="M 98 244 Q 232 272 426 240 L 422 251 Q 232 282 102 254 Z" fill="${p.outsole}" />
    <g stroke="#F8FAFC" stroke-width="2.6" stroke-linecap="round">
      <line x1="234" y1="146" x2="256" y2="156" />
      <line x1="250" y1="152" x2="272" y2="162" />
      <line x1="266" y1="158" x2="288" y2="168" />
      <line x1="282" y1="164" x2="304" y2="174" />
    </g>
  </g>
  <text x="28" y="38" font-family="sans-serif" font-size="10" font-weight="600" letter-spacing="2.2" fill="#94A3B8">${gender.toUpperCase()} · ${style.toUpperCase()}</text>
</svg>`;

  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

// SSRF Protection Validator
function isSafeExternalUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '0.0.0.0' ||
      host === '::1' ||
      host.endsWith('.local') ||
      host.endsWith('.internal')
    ) {
      return false;
    }
    const ipv4Match = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
    if (ipv4Match) {
      const a = Number(ipv4Match[1]);
      const b = Number(ipv4Match[2]);
      if (a === 10) return false;
      if (a === 127) return false;
      if (a === 169 && b === 254) return false;
      if (a === 172 && b >= 16 && b <= 31) return false;
      if (a === 192 && b === 168) return false;
      if (a === 0) return false;
    }
    return true;
  } catch {
    return false;
  }
}

function computeAutoPricing(costPrice: number, shippingCost: number, feePct: number, marginPct: number) {
  const denom = Math.max(0.08, 1 - feePct / 100 - marginPct / 100);
  const suggestedPrice = Math.ceil((costPrice + shippingCost) / denom / 10) * 10;
  const gatewayFee = Math.round((suggestedPrice * feePct) / 100);
  const netProfit = Math.round(suggestedPrice - costPrice - shippingCost - gatewayFee);
  const grossMarginRatio = suggestedPrice > 0 ? netProfit / suggestedPrice : 0;
  const breakEvenRoas = grossMarginRatio > 0 ? Number((1 / grossMarginRatio).toFixed(2)) : 0;
  return { suggestedPrice, netProfit, breakEvenRoas };
}

function parseCsvLines(csvText: string): Array<Record<string, string>> {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return [];
  const headers = lines[0].split(',').map((h) => h.trim().replace(/^"|"$/g, '').toLowerCase());
  const rows: Array<Record<string, string>> = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
    const record: Record<string, string> = {};
    headers.forEach((h, idx) => {
      record[h] = cols[idx] || '';
    });
    rows.push(record);
  }
  return rows;
}

function normalizeImportedShoes(
  rawItems: Array<Record<string, unknown>>,
  defaults: { shippingCost: number; feePct: number; marginPct: number }
) {
  const validStyles = ['Sneakers', 'Running', 'Gym & Training', 'Lifestyle', 'Court & Athletic'];
  const validGenders = ['Boys', 'Girls', 'Unisex'];
  const accepted: Array<Record<string, unknown>> = [];
  const rejectedFootwear: string[] = [];

  for (const item of rawItems.slice(0, 40)) {
    const name = String(item.name || item.title || '').trim();
    const rawCat = String(item.style || item.category || 'Sneakers').trim();
    const desc = String(item.description || '').trim();
    if (!name) continue;
    if (isForbiddenFootwear(`${name} ${rawCat} ${desc}`)) {
      rejectedFootwear.push(name);
      continue;
    }

    const style = validStyles.find((s) => s.toLowerCase() === rawCat.toLowerCase()) ||
      (rawCat.toLowerCase().includes('run')
        ? 'Running'
        : rawCat.toLowerCase().includes('gym') || rawCat.toLowerCase().includes('train')
          ? 'Gym & Training'
          : rawCat.toLowerCase().includes('court') || rawCat.toLowerCase().includes('basket')
            ? 'Court & Athletic'
            : rawCat.toLowerCase().includes('life') || rawCat.toLowerCase().includes('street')
              ? 'Lifestyle'
              : 'Sneakers');

    const rawGender = String(item.gender || 'Unisex').trim();
    const gender = validGenders.find((g) => g.toLowerCase() === rawGender.toLowerCase()) ||
      (rawGender.toLowerCase().includes('men') || rawGender.toLowerCase().includes('boy')
        ? 'Boys'
        : rawGender.toLowerCase().includes('women') || rawGender.toLowerCase().includes('girl')
          ? 'Girls'
          : 'Unisex');

    const colorway = String(item.colorway || item.color || 'Obsidian / Chalk').trim();
    const costPrice = Math.max(200, Number(item.costPrice || item.cost || 1450));
    const pricing = computeAutoPricing(costPrice, defaults.shippingCost, defaults.feePct, defaults.marginPct);
    const sellingPrice = Number(item.price) > costPrice ? Number(item.price) : pricing.suggestedPrice;
    const regularPrice = Math.max(sellingPrice, Math.round(sellingPrice * 1.22));
    const imageUrl = buildStudioShoeSvgDataUrl(name, style, gender, colorway);

    accepted.push({
      id: `imp_${crypto.randomBytes(5).toString('hex')}`,
      name: name.slice(0, 120),
      brandLine: String(item.brandLine || item.brand || 'KINETIX STUDIO').slice(0, 80),
      style,
      gender,
      colorway: colorway.slice(0, 80),
      description:
        desc.length >= 10
          ? desc.slice(0, 1400)
          : `${name} engineered for daily grip, cushioned impact return, and breathable structured support.`,
      costPrice,
      shippingCost: defaults.shippingCost,
      platformFeePercent: defaults.feePct,
      targetMarginPercent: defaults.marginPct,
      suggestedPrice: sellingPrice,
      regularPrice,
      netProfit: pricing.netProfit,
      breakEvenRoas: pricing.breakEvenRoas,
      supplierName: String(item.supplierName || item.supplier || 'Partner Footwear Mill').slice(0, 100),
      supplierUrl: String(item.supplierUrl || item.url || '').slice(0, 500),
      commissionPercent: Number(item.commissionPercent || 8),
      imageUrl,
    });
  }

  return { accepted, rejectedFootwear };
}

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // Health
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, brand: 'KINETIX SOLE' });
  });

  // Centralized Public Store Sync Mirror (fallback & clock alignment across devices)
  interface SyncMirrorState {
    version: number;
    updatedAt: string;
    config: Record<string, unknown> | null;
    shoes: Array<Record<string, unknown>> | null;
  }
  let syncMirror: SyncMirrorState = {
    version: 1,
    updatedAt: new Date().toISOString(),
    config: null,
    shoes: null,
  };

  app.get('/api/sync/status', (_req, res) => {
    res.json({
      ok: true,
      serverNowMs: Date.now(),
      version: syncMirror.version,
      updatedAt: syncMirror.updatedAt,
      config: syncMirror.config,
      shoes: syncMirror.shoes,
      activeVisitors: activeVisitors.size,
    });
  });

  app.post('/api/sync/publish', requireVerifiedOwner, (req, res) => {
    const body = req.body as {
      config?: Record<string, unknown>;
      shoes?: Array<Record<string, unknown>>;
      reason?: string;
    };
    syncMirror = {
      version: syncMirror.version + 1,
      updatedAt: new Date().toISOString(),
      config: body.config ? body.config : syncMirror.config,
      shoes: Array.isArray(body.shoes) ? body.shoes.slice(0, 120) : syncMirror.shoes,
    };
    if (body.reason) {
      broadcastAdminUpdate({
        id: `evt_${crypto.randomBytes(4).toString('hex')}`,
        type: 'import',
        title: 'Storefront Sync Propagated',
        message: String(body.reason).slice(0, 220),
        createdAt: syncMirror.updatedAt,
      });
    } else {
      broadcastAdminUpdate();
    }
    res.json({
      ok: true,
      version: syncMirror.version,
      updatedAt: syncMirror.updatedAt,
    });
  });

  // Visitor presence heartbeat (real active visitors)
  app.post('/api/analytics/visit', (req, res) => {
    const body = req.body as { sessionId?: string; device?: string; page?: string; language?: string };
    const sessionId = typeof body.sessionId === 'string' && body.sessionId.length <= 64 ? body.sessionId : '';
    if (!sessionId) {
      res.status(400).json({ error: 'Invalid sessionId' });
      return;
    }
    const isNew = !activeVisitors.has(sessionId);
    const now = Date.now();
    const existing = activeVisitors.get(sessionId);
    activeVisitors.set(sessionId, {
      sessionId,
      device: String(body.device || 'Desktop').slice(0, 40),
      page: String(body.page || 'Storefront').slice(0, 80),
      language: body.language === 'ml' ? 'ml' : 'en',
      lastSeen: now,
      firstSeen: existing?.firstSeen || now,
    });

    if (isNew) {
      broadcastAdminUpdate({
        id: `evt_${crypto.randomBytes(4).toString('hex')}`,
        type: 'visitor',
        title: 'Live Shopper Entered',
        message: `${String(body.device || 'Browser')} visitor browsing ${String(body.page || 'Storefront')}`,
        createdAt: new Date().toISOString(),
      });
    } else {
      broadcastAdminUpdate();
    }
    res.json({ ok: true, activeVisitors: activeVisitors.size });
  });

  // Real store event notification emitter
  app.post('/api/analytics/event', (req, res) => {
    const body = req.body as {
      type?: 'order' | 'stock' | 'review' | 'import' | 'visitor' | 'inquiry' | 'catering' | 'finance' | 'error';
      title?: string;
      message?: string;
    };
    const allowedTypes = ['order', 'stock', 'review', 'import', 'visitor', 'inquiry', 'catering', 'finance', 'error'] as const;
    const type = body.type && allowedTypes.includes(body.type) ? body.type : 'visitor';
    const title = String(body.title || 'Store Activity').slice(0, 120);
    const message = String(body.message || '').slice(0, 320);
    if (!message) {
      res.status(400).json({ error: 'Message required' });
      return;
    }
    broadcastAdminUpdate({
      id: `evt_${crypto.randomBytes(4).toString('hex')}`,
      type,
      title,
      message,
      createdAt: new Date().toISOString(),
    });
    res.json({ ok: true });
  });

  // Real-time SSE stream strictly for verified Owner/Admin
  app.get('/api/admin/stream', requireVerifiedOwner, (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders();

    sseClients.add(res);
    pruneVisitors();
    res.write(
      `data: ${JSON.stringify({
        activeVisitorCount: activeVisitors.size,
        visitors: Array.from(activeVisitors.values()).slice(0, 25),
        event: null,
        recentEvents: recentEvents.slice(0, 15),
      })}\n\n`
    );

    const ping = setInterval(() => {
      res.write(': keepalive\n\n');
    }, 25_000);

    req.on('close', () => {
      clearInterval(ping);
      sseClients.delete(res);
    });
  });

  // Server-side Admin PIN verification & salted hash helper
  app.post('/api/admin/pin-verify', requireVerifiedOwner, (req, res) => {
    const body = req.body as { pin?: string; storedHash?: string; storedSalt?: string };
    const pin = typeof body.pin === 'string' ? body.pin.trim() : '';
    if (!/^\d{4,8}$/.test(pin)) {
      res.status(400).json({ valid: false, error: 'Invalid PIN format' });
      return;
    }

    if (body.storedHash && body.storedSalt) {
      const derived = crypto.scryptSync(pin, body.storedSalt, 32).toString('hex');
      const a = Buffer.from(derived, 'hex');
      const b = Buffer.from(body.storedHash, 'hex');
      const match = a.length === b.length && crypto.timingSafeEqual(a, b);
      res.json({ valid: match });
      return;
    }

    // Initial bootstrap check when adminConfig/security doesn't exist yet
    const defaultPin = process.env.INITIAL_ADMIN_PIN || '1234';
    const isMatch = pin === defaultPin;
    if (isMatch) {
      const newSalt = crypto.randomBytes(16).toString('hex');
      const newHash = crypto.scryptSync(pin, newSalt, 32).toString('hex');
      res.json({ valid: true, bootstrapHash: newHash, bootstrapSalt: newSalt });
      return;
    }
    res.json({ valid: false });
  });

  app.post('/api/admin/pin-hash', requireVerifiedOwner, (req, res) => {
    const body = req.body as { newPin?: string };
    const newPin = typeof body.newPin === 'string' ? body.newPin.trim() : '';
    if (!/^\d{4,8}$/.test(newPin)) {
      res.status(400).json({ error: 'PIN must be 4 to 8 digits' });
      return;
    }
    const pinSalt = crypto.randomBytes(16).toString('hex');
    const pinHash = crypto.scryptSync(newPin, pinSalt, 32).toString('hex');
    res.json({ pinHash, pinSalt });
  });

  // Automatic Shoe Visual Generator (for manual add or automated import)
  app.post('/api/shoes/auto-visual', requireVerifiedOwner, (req, res) => {
    const body = req.body as { name?: string; style?: string; gender?: string; colorway?: string };
    const name = String(body.name || 'Kinetix Silhouette').trim();
    const style = String(body.style || 'Sneakers').trim();
    const gender = String(body.gender || 'Unisex').trim();
    const colorway = String(body.colorway || 'Obsidian / Chalk').trim();

    if (isForbiddenFootwear(`${name} ${style}`)) {
      res.status(400).json({ error: 'KINETIX SOLE strictly accepts shoes only (no slippers or sandals).' });
      return;
    }
    const imageUrl = buildStudioShoeSvgDataUrl(name, style, gender, colorway);
    res.json({ imageUrl });
  });

  // External Supplier URL Feed Fetcher (SSRF-Hardened)
  app.post('/api/supplier/fetch-feed', requireVerifiedOwner, async (req, res) => {
    const body = req.body as {
      url?: string;
      shippingCost?: number;
      feePct?: number;
      marginPct?: number;
    };
    const url = typeof body.url === 'string' ? body.url.trim() : '';
    if (!isSafeExternalUrl(url)) {
      res.status(400).json({ error: 'Invalid or restricted supplier URL' });
      return;
    }
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 8000);
      const response = await fetch(url, {
        signal: controller.signal,
        headers: { Accept: 'application/json, text/csv, text/plain' },
      });
      clearTimeout(timer);
      if (!response.ok) {
        res.status(502).json({ error: `Supplier feed returned HTTP ${response.status}` });
        return;
      }
      const rawText = await response.text();
      let parsedItems: Array<Record<string, unknown>> = [];
      const trimmed = rawText.trim();
      if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
        const json = JSON.parse(trimmed) as unknown;
        parsedItems = Array.isArray(json)
          ? (json as Array<Record<string, unknown>>)
          : ((json as { items?: Array<Record<string, unknown>>; products?: Array<Record<string, unknown>> }).items ||
            (json as { products?: Array<Record<string, unknown>> }).products ||
            []);
      } else {
        parsedItems = parseCsvLines(trimmed);
      }

      const result = normalizeImportedShoes(parsedItems, {
        shippingCost: Number(body.shippingCost ?? 140),
        feePct: Number(body.feePct ?? 3.5),
        marginPct: Number(body.marginPct ?? 38),
      });
      res.json(result);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to fetch supplier feed' });
    }
  });

  // Raw JSON / CSV / Smart Text Importer (uses Gemini when unstructured text is pasted)
  app.post('/api/supplier/parse-raw', requireVerifiedOwner, async (req, res) => {
    const body = req.body as {
      rawText?: string;
      shippingCost?: number;
      feePct?: number;
      marginPct?: number;
    };
    const rawText = typeof body.rawText === 'string' ? body.rawText.trim() : '';
    if (!rawText) {
      res.status(400).json({ error: 'Input text, CSV, or JSON is required' });
      return;
    }
    const defaults = {
      shippingCost: Number(body.shippingCost ?? 140),
      feePct: Number(body.feePct ?? 3.5),
      marginPct: Number(body.marginPct ?? 38),
    };

    try {
      if (rawText.startsWith('[') || rawText.startsWith('{')) {
        const parsed = JSON.parse(rawText) as unknown;
        const arr = Array.isArray(parsed)
          ? (parsed as Array<Record<string, unknown>>)
          : ((parsed as { items?: Array<Record<string, unknown>> }).items || []);
        res.json(normalizeImportedShoes(arr, defaults));
        return;
      }

      if (rawText.includes(',') && rawText.split('\n').length >= 2) {
        const csvRows = parseCsvLines(rawText);
        if (csvRows.length > 0 && (csvRows[0].name || csvRows[0].title)) {
          res.json(normalizeImportedShoes(csvRows, defaults));
          return;
        }
      }

      if (!ai) {
        res.status(503).json({
          error: 'GEMINI_API_KEY is required for unstructured text parsing; paste valid JSON or CSV instead.',
        });
        return;
      }

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Extract structured footwear products from this supplier catalog snippet. Strictly exclude slippers, sandals, flip-flops, chappals, or clogs:\n\n${rawText.slice(0, 6000)}`,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                name: { type: Type.STRING },
                brandLine: { type: Type.STRING },
                style: { type: Type.STRING },
                gender: { type: Type.STRING },
                colorway: { type: Type.STRING },
                costPrice: { type: Type.NUMBER },
                description: { type: Type.STRING },
                supplierName: { type: Type.STRING },
              },
            },
          },
        },
      });
      const extracted = JSON.parse((response.text ?? '[]').trim()) as Array<Record<string, unknown>>;
      res.json(normalizeImportedShoes(extracted, defaults));
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to parse supplier catalog' });
    }
  });

  // Register Inbound Webhook Secret for an Automation Connector (Owner-Only)
  app.post('/api/connectors/register-webhook', requireVerifiedOwner, (req, res) => {
    const body = req.body as { connectorId?: string };
    const connectorId = typeof body.connectorId === 'string' ? body.connectorId.trim() : '';
    if (!/^[a-zA-Z0-9_-]{2,128}$/.test(connectorId)) {
      res.status(400).json({ error: 'Invalid connectorId' });
      return;
    }
    const rawSecret = `ks_wh_${crypto.randomBytes(20).toString('hex')}`;
    webhookSecretDigests.set(connectorId, sha256Hex(rawSecret));
    res.json({
      connectorId,
      webhookPath: `/api/connectors/webhook/${connectorId}`,
      webhookSecretOnce: rawSecret,
    });
  });

  // Sync External Company / Supplier API or Feed (Owner-Only, SSRF-Hardened)
  app.post('/api/connectors/sync', requireVerifiedOwner, async (req, res) => {
    const body = req.body as {
      connectorId?: string;
      companyName?: string;
      endpointUrl?: string;
      shippingCost?: number;
      feePct?: number;
      marginPct?: number;
    };
    const url = typeof body.endpointUrl === 'string' ? body.endpointUrl.trim() : '';
    if (!isSafeExternalUrl(url)) {
      res.status(400).json({ error: 'Invalid or restricted external connector URL' });
      return;
    }
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 8000);
      const response = await fetch(url, {
        signal: controller.signal,
        headers: { Accept: 'application/json, text/csv, text/plain' },
      });
      clearTimeout(timer);
      if (!response.ok) {
        res.status(502).json({ error: `Connector endpoint returned HTTP ${response.status}` });
        return;
      }
      const rawText = (await response.text()).trim();
      let parsedItems: Array<Record<string, unknown>> = [];
      if (rawText.startsWith('[') || rawText.startsWith('{')) {
        const json = JSON.parse(rawText) as unknown;
        parsedItems = Array.isArray(json)
          ? (json as Array<Record<string, unknown>>)
          : ((json as { items?: Array<Record<string, unknown>>; products?: Array<Record<string, unknown>>; data?: Array<Record<string, unknown>> }).items ||
            (json as { products?: Array<Record<string, unknown>> }).products ||
            (json as { data?: Array<Record<string, unknown>> }).data ||
            []);
      } else {
        parsedItems = parseCsvLines(rawText);
      }

      const result = normalizeImportedShoes(parsedItems, {
        shippingCost: Number(body.shippingCost ?? 140),
        feePct: Number(body.feePct ?? 3.5),
        marginPct: Number(body.marginPct ?? 38),
      });

      broadcastAdminUpdate({
        id: `evt_${crypto.randomBytes(4).toString('hex')}`,
        type: 'import',
        title: `Connector Synced: ${String(body.companyName || 'Partner Feed').slice(0, 60)}`,
        message: `Pulled ${result.accepted.length} shoes (${result.rejectedFootwear.length} non-shoe items blocked)`,
        createdAt: new Date().toISOString(),
      });

      res.json(result);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Connector sync failed' });
    }
  });

  // Inbound Partner / App Webhook Receiver (Verified via timingSafeEqual secret)
  app.post('/api/connectors/webhook/:connectorId', (req, res) => {
    const connectorId = String(req.params.connectorId || '').trim();
    if (!/^[a-zA-Z0-9_-]{2,128}$/.test(connectorId)) {
      res.status(400).json({ error: 'Invalid connectorId' });
      return;
    }

    const authHeader = req.headers.authorization || '';
    const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    const headerSecret = typeof req.headers['x-kinetix-webhook-secret'] === 'string'
      ? req.headers['x-kinetix-webhook-secret'].trim()
      : '';
    const provided = bearer || headerSecret;

    if (!verifyWebhookSecret(connectorId, provided)) {
      res.status(401).json({ error: 'Invalid or missing webhook secret' });
      return;
    }

    const body = req.body as unknown;
    let rawItems: Array<Record<string, unknown>> = [];
    if (Array.isArray(body)) {
      rawItems = body as Array<Record<string, unknown>>;
    } else if (body && typeof body === 'object') {
      const obj = body as {
        items?: Array<Record<string, unknown>>;
        products?: Array<Record<string, unknown>>;
        name?: string;
        title?: string;
      };
      if (Array.isArray(obj.items)) rawItems = obj.items;
      else if (Array.isArray(obj.products)) rawItems = obj.products;
      else if (obj.name || obj.title) rawItems = [obj as Record<string, unknown>];
    }

    const result = normalizeImportedShoes(rawItems, {
      shippingCost: 140,
      feePct: 3.5,
      marginPct: 38,
    });

    const batchId = `wh_${crypto.randomBytes(4).toString('hex')}`;
    if (result.accepted.length > 0) {
      webhookInboundQueue.push({
        id: batchId,
        connectorId,
        receivedAt: new Date().toISOString(),
        items: result.accepted,
        rejectedFootwear: result.rejectedFootwear,
      });
      if (webhookInboundQueue.length > 50) webhookInboundQueue.shift();
    }

    broadcastAdminUpdate({
      id: `evt_${crypto.randomBytes(4).toString('hex')}`,
      type: 'import',
      title: `Webhook Push (${connectorId})`,
      message: `Received ${result.accepted.length} shoe item(s)${result.rejectedFootwear.length ? ` · Blocked ${result.rejectedFootwear.length} non-shoe item(s)` : ''}`,
      createdAt: new Date().toISOString(),
    });

    res.json({
      ok: true,
      batchId,
      acceptedCount: result.accepted.length,
      rejectedFootwear: result.rejectedFootwear,
    });
  });

  // Drain Inbound Webhook Queue into Admin Command Center (Owner-Only)
  app.get('/api/connectors/webhook-queue', requireVerifiedOwner, (_req, res) => {
    const drained = webhookInboundQueue.splice(0, webhookInboundQueue.length);
    res.json({ batches: drained });
  });

  // AI Shopping & Support Assistant (Server-Side Gemini API)
  app.post('/api/ai/assistant', async (req, res) => {
    const body = req.body as {
      message?: string;
      language?: 'en' | 'ml';
      catalogSummary?: Array<{
        name: string;
        style: string;
        gender: string;
        price: number;
        colorway: string;
        sizes: string[];
      }>;
      currency?: string;
      policiesSummary?: string;
    };

    const userMessage = typeof body.message === 'string' ? body.message.trim() : '';
    if (!userMessage) {
      res.status(400).json({ error: 'Message is required' });
      return;
    }

    if (!ai) {
      res.status(503).json({
        error: 'Assistant is unavailable because GEMINI_API_KEY is not configured in Settings > Secrets.',
      });
      return;
    }

    const langInstruction =
      body.language === 'ml'
        ? 'Reply clearly in natural Malayalam (മലയാളം), using clean everyday phrasing while keeping shoe model names accurate.'
        : 'Reply concisely in natural, helpful English.';

    const catalogContext = JSON.stringify((body.catalogSummary || []).slice(0, 20));

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Shopper Question: ${userMessage}`,
        config: {
          systemInstruction: `You are the KINETIX SOLE Footwear Specialist.
KINETIX SOLE is strictly a Boys & Girls Shoes-only boutique (sneakers, running, gym/training, lifestyle, court/athletic shoes — NO slippers, sandals, flip-flops, or chappals).
${langInstruction}
Currency: ${body.currency || 'INR'}.
Live Catalog: ${catalogContext}
Store Policies Summary: ${body.policiesSummary || 'Free shipping on qualifying orders, 14-day unworn exchange/return, verified order tracking.'}
Only recommend shoes actually present in Live Catalog. Keep answers concise (under 110 words), practical, and focused on sizing, style, performance, or order/policy guidance.`,
        },
      });

      res.json({ reply: response.text || 'I am happy to help you pick the right pair of shoes.' });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'AI assistant request failed' });
    }
  });

  // Mount Vite dev middleware or static dist
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`KINETIX SOLE server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
