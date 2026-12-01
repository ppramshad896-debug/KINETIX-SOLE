import type { User } from 'firebase/auth';
import {
  collection,
  doc,
  getDocFromServer,
  onSnapshot,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { DEFAULT_STORE_CONFIG } from '../data/catalogSeed';
import type { LiveSyncStatus, Shoe, StoreConfig, SyncConnectionState } from '../types';

const CONFIG_CACHE_KEY = 'ks_live_config_v2';
const SHOES_CACHE_KEY = 'ks_live_shoes_v2';
const SYNC_CHANNEL_NAME = 'kinetix_sole_sync_v1';

interface CachedBundle {
  config: StoreConfig;
  shoes: Shoe[];
  lastSyncedAt: string | null;
}

export function normalizeStoreConfig(raw?: Partial<StoreConfig> | null): StoreConfig {
  const base = DEFAULT_STORE_CONFIG;
  if (!raw) return base;
  return {
    ...base,
    ...raw,
    brandName:
      typeof raw.brandName === 'string' && raw.brandName.trim().length >= 2
        ? raw.brandName.trim().slice(0, 80)
        : base.brandName,
    currency: raw.currency === 'USD' ? 'USD' : 'INR',
    layoutMode: raw.layoutMode === 'grid-first' ? 'grid-first' : 'editorial',
    paymentMethods:
      Array.isArray(raw.paymentMethods) && raw.paymentMethods.length > 0
        ? raw.paymentMethods.slice(0, 8)
        : base.paymentMethods,
    launchMode: raw.launchMode === 'pre-launch' ? 'pre-launch' : 'live',
    launchAt: typeof raw.launchAt === 'string' && raw.launchAt.trim() ? raw.launchAt : null,
    launchTitle:
      typeof raw.launchTitle === 'string' && raw.launchTitle.trim()
        ? raw.launchTitle.slice(0, 140)
        : base.launchTitle,
    launchSubtitle:
      typeof raw.launchSubtitle === 'string' && raw.launchSubtitle.trim()
        ? raw.launchSubtitle.slice(0, 400)
        : base.launchSubtitle,
    syncVersion:
      typeof raw.syncVersion === 'number' && Number.isFinite(raw.syncVersion)
        ? Math.max(1, Math.round(raw.syncVersion))
        : base.syncVersion ?? 1,
  };
}

export function readCachedStoreBundle(): CachedBundle {
  let config = DEFAULT_STORE_CONFIG;
  let shoes: Shoe[] = [];
  let lastSyncedAt: string | null = null;

  try {
    const rawCfg = localStorage.getItem(CONFIG_CACHE_KEY);
    if (rawCfg) {
      const parsed = JSON.parse(rawCfg) as { config?: Partial<StoreConfig>; savedAt?: string };
      if (parsed.config) {
        config = normalizeStoreConfig(parsed.config);
      }
      if (parsed.savedAt) {
        lastSyncedAt = parsed.savedAt;
      }
    }
  } catch {
    config = DEFAULT_STORE_CONFIG;
  }

  try {
    const rawShoes = localStorage.getItem(SHOES_CACHE_KEY);
    if (rawShoes) {
      const parsed = JSON.parse(rawShoes) as { shoes?: Shoe[] };
      if (Array.isArray(parsed.shoes)) {
        shoes = parsed.shoes;
      }
    }
  } catch {
    shoes = [];
  }

  return { config, shoes, lastSyncedAt };
}

function writeCachedConfig(config: StoreConfig, savedAt: string): void {
  try {
    localStorage.setItem(CONFIG_CACHE_KEY, JSON.stringify({ config, savedAt }));
  } catch {
    // ignore storage quota errors
  }
}

function writeCachedShoes(shoes: Shoe[], savedAt: string): void {
  try {
    localStorage.setItem(SHOES_CACHE_KEY, JSON.stringify({ shoes, savedAt }));
  } catch {
    // ignore storage quota errors
  }
}

export function sanitizeStoreConfigForFirestore(config: StoreConfig): Record<string, unknown> {
  const normalized = normalizeStoreConfig(config);
  return {
    brandName: normalized.brandName.slice(0, 80),
    tagline: (normalized.tagline || '').slice(0, 140),
    originStory: (normalized.originStory || '').slice(0, 2000),
    usp: (normalized.usp || '').slice(0, 500),
    currency: normalized.currency,
    freeShippingThreshold: Math.max(0, Number(normalized.freeShippingThreshold || 0)),
    standardShippingFee: Math.max(0, Number(normalized.standardShippingFee || 0)),
    layoutMode: normalized.layoutMode,
    bannerEnabled: Boolean(normalized.bannerEnabled),
    bannerTitle: (normalized.bannerTitle || '').slice(0, 120),
    bannerEndsAt: normalized.bannerEndsAt ? String(normalized.bannerEndsAt).slice(0, 64) : null,
    paymentMethods:
      normalized.paymentMethods.length > 0 ? normalized.paymentMethods.slice(0, 8) : ['UPI'],
    shippingPolicyEn: (normalized.shippingPolicyEn || '').slice(0, 3000),
    shippingPolicyMl: (normalized.shippingPolicyMl || '').slice(0, 3000),
    returnsPolicyEn: (normalized.returnsPolicyEn || '').slice(0, 3000),
    returnsPolicyMl: (normalized.returnsPolicyMl || '').slice(0, 3000),
    privacyPolicyEn: (normalized.privacyPolicyEn || '').slice(0, 3000),
    privacyPolicyMl: (normalized.privacyPolicyMl || '').slice(0, 3000),
    launchMode: normalized.launchMode === 'pre-launch' ? 'pre-launch' : 'live',
    launchAt: normalized.launchAt ? String(normalized.launchAt).slice(0, 64) : null,
    launchTitle: (normalized.launchTitle || '').slice(0, 140),
    launchSubtitle: (normalized.launchSubtitle || '').slice(0, 400),
    syncVersion: Math.max(1, Math.round(Number(normalized.syncVersion || 1))),
    updatedAt: serverTimestamp(),
  };
}

function broadcastTabSync(payload: { type: 'config' | 'shoes'; config?: StoreConfig; shoes?: Shoe[] }): void {
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      const ch = new BroadcastChannel(SYNC_CHANNEL_NAME);
      ch.postMessage(payload);
      ch.close();
    }
  } catch {
    // ignore unsupported BroadcastChannel
  }
}

export async function saveStoreConfigLive(
  nextConfig: StoreConfig,
  authUser: User | null,
  reason = 'Storefront configuration updated'
): Promise<StoreConfig> {
  const incremented: StoreConfig = {
    ...normalizeStoreConfig(nextConfig),
    syncVersion: (nextConfig.syncVersion ?? 1) + 1,
  };
  const payload = sanitizeStoreConfigForFirestore(incremented);

  try {
    await setDoc(doc(db, 'storeConfig', 'main'), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'storeConfig/main');
  }

  const nowIso = new Date().toISOString();
  writeCachedConfig(incremented, nowIso);
  broadcastTabSync({ type: 'config', config: incremented });

  if (authUser) {
    try {
      const token = await authUser.getIdToken();
      await fetch('/api/sync/publish', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          config: { ...incremented, updatedAt: nowIso },
          reason,
        }),
      });
    } catch {
      // Non-fatal: Firestore primary sync already succeeded
    }
  }

  return incremented;
}

export async function triggerGoLiveNow(
  currentConfig: StoreConfig,
  authUser: User | null
): Promise<StoreConfig> {
  const liveConfig: StoreConfig = {
    ...currentConfig,
    launchMode: 'live',
    launchAt: null,
  };
  const saved = await saveStoreConfigLive(
    liveConfig,
    authUser,
    'Launch Mode transitioned to LIVE across all connected devices'
  );

  void fetch('/api/analytics/event', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      type: 'visitor',
      title: 'Storefront Went Live',
      message: 'All connected devices unlocked into active shopping mode.',
    }),
  }).catch(() => {});

  return saved;
}

export async function pushCatalogSyncPulse(
  shoes: Shoe[],
  authUser: User | null,
  reason = 'Catalog inventory synchronized'
): Promise<void> {
  const nowIso = new Date().toISOString();
  writeCachedShoes(shoes, nowIso);
  broadcastTabSync({ type: 'shoes', shoes });

  if (!authUser) return;
  try {
    const token = await authUser.getIdToken();
    await fetch('/api/sync/publish', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        shoes: shoes.slice(0, 120),
        reason,
      }),
    });
  } catch {
    // Non-fatal
  }
}

export interface LiveStoreCallbacks {
  onConfig: (config: StoreConfig) => void;
  onShoes: (shoes: Shoe[]) => void;
  onStatus: (status: LiveSyncStatus) => void;
  onServerOffsetMs?: (offsetMs: number) => void;
}

export function subscribeLiveStore(callbacks: LiveStoreCallbacks): {
  forceSync: () => Promise<void>;
  unsubscribe: () => void;
} {
  const initialBundle = readCachedStoreBundle();
  let currentShoes = initialBundle.shoes;
  let currentConfig = initialBundle.config;
  let configFromServer = false;
  let shoesFromServer = false;
  let isOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;
  let lastSyncedAt = initialBundle.lastSyncedAt;

  // Hydrate immediately from local cache for zero-flicker opening
  callbacks.onConfig(currentConfig);
  if (currentShoes.length > 0) {
    callbacks.onShoes(currentShoes);
  }

  const emitStatus = (overrideState?: SyncConnectionState, message?: string) => {
    let state: SyncConnectionState = overrideState || 'syncing';
    if (!overrideState) {
      if (!isOnline) {
        state = 'offline';
      } else if (configFromServer || shoesFromServer) {
        state = 'live';
      } else {
        state = 'cached';
      }
    }
    callbacks.onStatus({
      state,
      source: configFromServer || shoesFromServer ? 'cloud-firestore' : 'local-cache',
      lastSyncedAt,
      shoeCount: currentShoes.length,
      configVersion: currentConfig.syncVersion ?? 1,
      message,
    });
  };

  emitStatus('syncing', 'Connecting to real-time cloud sync');

  const checkServerMirrorFallback = async () => {
    try {
      const resp = await fetch('/api/sync/status', { cache: 'no-store' });
      if (!resp.ok) return;
      const data = (await resp.json()) as {
        serverNowMs?: number;
        updatedAt?: string;
        config?: Partial<StoreConfig> | null;
        shoes?: Shoe[] | null;
      };
      if (typeof data.serverNowMs === 'number' && callbacks.onServerOffsetMs) {
        callbacks.onServerOffsetMs(data.serverNowMs - Date.now());
      }
      if (!configFromServer && data.config) {
        currentConfig = normalizeStoreConfig(data.config);
        callbacks.onConfig(currentConfig);
        if (data.updatedAt) {
          writeCachedConfig(currentConfig, data.updatedAt);
        }
      }
      if (!shoesFromServer && Array.isArray(data.shoes) && data.shoes.length > 0) {
        currentShoes = data.shoes;
        callbacks.onShoes(currentShoes);
      }
    } catch {
      // Ignore fallback fetch errors when offline
    }
  };

  const forceSync = async () => {
    emitStatus('syncing', 'Verifying cloud database sync...');
    try {
      await getDocFromServer(doc(db, 'test', 'connection'));
      configFromServer = true;
      shoesFromServer = true;
      lastSyncedAt = new Date().toISOString();
      emitStatus('live', 'Cloud Firestore verified');
    } catch {
      await checkServerMirrorFallback();
      emitStatus(isOnline ? 'cached' : 'offline', 'Using local cached storefront state');
    }
  };

  void forceSync();

  // Real-time Firestore listener for StoreConfig
  const unsubConfig = onSnapshot(
    doc(db, 'storeConfig', 'main'),
    { includeMetadataChanges: true },
    (snap) => {
      if (snap.exists()) {
        const nextCfg = normalizeStoreConfig(snap.data() as Partial<StoreConfig>);
        currentConfig = nextCfg;
        callbacks.onConfig(nextCfg);
        const nowIso = new Date().toISOString();
        writeCachedConfig(nextCfg, nowIso);
        if (!snap.metadata.fromCache) {
          configFromServer = true;
          lastSyncedAt = nowIso;
        }
      } else if (!snap.metadata.fromCache) {
        configFromServer = true;
        lastSyncedAt = new Date().toISOString();
      }
      emitStatus();
    },
    () => {
      configFromServer = false;
      void checkServerMirrorFallback();
      emitStatus(isOnline ? 'cached' : 'offline');
    }
  );

  // Real-time Firestore listener for Shoes Catalog
  const unsubShoes = onSnapshot(
    collection(db, 'shoes'),
    { includeMetadataChanges: true },
    (snap) => {
      const nextShoes = snap.docs.map((d) => d.data() as Shoe);
      currentShoes = nextShoes;
      callbacks.onShoes(nextShoes);
      const nowIso = new Date().toISOString();
      writeCachedShoes(nextShoes, nowIso);
      if (!snap.metadata.fromCache) {
        shoesFromServer = true;
        lastSyncedAt = nowIso;
      }
      emitStatus();
    },
    (err) => {
      shoesFromServer = false;
      emitStatus(isOnline ? 'cached' : 'offline');
      if (err?.code === 'permission-denied') {
        handleFirestoreError(err, OperationType.LIST, 'shoes');
      }
    }
  );

  // Instant same-browser multi-tab sync
  let channel: BroadcastChannel | null = null;
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      channel = new BroadcastChannel(SYNC_CHANNEL_NAME);
      channel.onmessage = (event: MessageEvent<{ type: string; config?: StoreConfig; shoes?: Shoe[] }>) => {
        if (event.data?.type === 'config' && event.data.config) {
          currentConfig = normalizeStoreConfig(event.data.config);
          callbacks.onConfig(currentConfig);
        } else if (event.data?.type === 'shoes' && Array.isArray(event.data.shoes)) {
          currentShoes = event.data.shoes;
          callbacks.onShoes(currentShoes);
        }
      };
    }
  } catch {
    channel = null;
  }

  const handleStorage = (e: StorageEvent) => {
    if (e.key === CONFIG_CACHE_KEY && e.newValue) {
      try {
        const parsed = JSON.parse(e.newValue) as { config?: Partial<StoreConfig> };
        if (parsed.config) {
          currentConfig = normalizeStoreConfig(parsed.config);
          callbacks.onConfig(currentConfig);
        }
      } catch {
        // ignore parse error
      }
    } else if (e.key === SHOES_CACHE_KEY && e.newValue) {
      try {
        const parsed = JSON.parse(e.newValue) as { shoes?: Shoe[] };
        if (Array.isArray(parsed.shoes)) {
          currentShoes = parsed.shoes;
          callbacks.onShoes(currentShoes);
        }
      } catch {
        // ignore parse error
      }
    }
  };

  const handleOnline = () => {
    isOnline = true;
    void forceSync();
  };

  const handleOffline = () => {
    isOnline = false;
    emitStatus('offline', 'Network disconnected — cached storefront active');
  };

  window.addEventListener('storage', handleStorage);
  window.addEventListener('online', handleOnline);
  window.addEventListener('offline', handleOffline);

  // Periodic background health & server-clock check every 45s
  const pollTimer = window.setInterval(() => {
    if (isOnline && (!configFromServer || !shoesFromServer)) {
      void checkServerMirrorFallback();
    }
  }, 45_000);

  return {
    forceSync,
    unsubscribe: () => {
      unsubConfig();
      unsubShoes();
      channel?.close();
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.clearInterval(pollTimer);
    },
  };
}
