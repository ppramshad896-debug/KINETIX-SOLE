import { useEffect, useState } from 'react';

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export type InstallStatus = 'idle' | 'installing' | 'installed' | 'dismissed';

interface PWAStoreState {
  deferredPrompt: BeforeInstallPromptEvent | null;
  isInstalled: boolean;
  isIOS: boolean;
  isAndroid: boolean;
  status: InstallStatus;
}

function detectStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

function detectIOS(): boolean {
  if (typeof window === 'undefined') return false;
  const ua = window.navigator.userAgent.toLowerCase();
  const isAppleMobile = /iphone|ipad|ipod/.test(ua);
  const isIPadOS =
    window.navigator.platform === 'MacIntel' && (window.navigator.maxTouchPoints || 0) > 1;
  return isAppleMobile || isIPadOS;
}

function detectAndroid(): boolean {
  if (typeof window === 'undefined') return false;
  return /android/i.test(window.navigator.userAgent);
}

const state: PWAStoreState = {
  deferredPrompt: null,
  isInstalled: detectStandalone(),
  isIOS: detectIOS(),
  isAndroid: detectAndroid(),
  status: detectStandalone() ? 'installed' : 'idle',
};

const listeners = new Set<() => void>();
let initialized = false;

function notifyAll() {
  listeners.forEach((cb) => cb());
}

function ensureGlobalListeners() {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;

  window.addEventListener('beforeinstallprompt', (e: Event) => {
    e.preventDefault();
    state.deferredPrompt = e as BeforeInstallPromptEvent;
    if (!state.isInstalled) {
      state.status = 'idle';
    }
    notifyAll();
  });

  window.addEventListener('appinstalled', () => {
    state.isInstalled = true;
    state.deferredPrompt = null;
    state.status = 'installed';
    notifyAll();
  });

  const media = window.matchMedia('(display-mode: standalone)');
  const onDisplayChange = (evt: MediaQueryListEvent) => {
    if (evt.matches) {
      state.isInstalled = true;
      state.deferredPrompt = null;
      state.status = 'installed';
      notifyAll();
    }
  };
  if (typeof media.addEventListener === 'function') {
    media.addEventListener('change', onDisplayChange);
  }
}

ensureGlobalListeners();

export function usePWAInstall() {
  const [, setTick] = useState(0);

  useEffect(() => {
    ensureGlobalListeners();
    const sync = () => setTick((t) => t + 1);
    listeners.add(sync);
    return () => {
      listeners.delete(sync);
    };
  }, []);

  const install = async (): Promise<'accepted' | 'dismissed' | 'unavailable'> => {
    if (state.isInstalled) return 'accepted';
    if (!state.deferredPrompt) return 'unavailable';

    state.status = 'installing';
    notifyAll();
    try {
      await state.deferredPrompt.prompt();
      const { outcome } = await state.deferredPrompt.userChoice;
      if (outcome === 'accepted') {
        state.isInstalled = true;
        state.deferredPrompt = null;
        state.status = 'installed';
        notifyAll();
        return 'accepted';
      }
      state.status = 'dismissed';
      notifyAll();
      return 'dismissed';
    } catch {
      state.status = 'idle';
      notifyAll();
      return 'unavailable';
    }
  };

  return {
    isInstallable: Boolean(state.deferredPrompt),
    isInstalled: state.isInstalled,
    isIOS: state.isIOS,
    isAndroid: state.isAndroid,
    installStatus: state.status,
    install,
  };
}

export function useOnlineStatus() {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);

    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  return isOnline;
}
