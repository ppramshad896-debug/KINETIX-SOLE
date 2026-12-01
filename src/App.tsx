import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Globe,
  Heart,
  HelpCircle,
  Home,
  LayoutGrid,
  LogOut,
  Menu,
  MessageSquare,
  ShieldAlert,
  ShoppingBag,
  Truck,
  User as UserIcon,
  X,
} from 'lucide-react';
import { onAuthStateChanged, sendEmailVerification, signOut, type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
  OWNER_ADMIN_EMAIL,
} from './firebase';
import { DEFAULT_STORE_CONFIG, type DynamicStudioSlot } from './data/catalogSeed';
import type {
  CartItem,
  Inquiry,
  Language,
  LiveSyncStatus,
  Order,
  PaymentMethod,
  Review,
  Shoe,
  ShoeGender,
  StoreConfig,
  UserProfile,
} from './types';
import { t } from './i18n';
import { useContentProtection } from './utils/protection';
import { buildStudioShoeVisual } from './utils/shoeVisual';
import {
  readCachedStoreBundle,
  subscribeLiveStore,
  triggerGoLiveNow,
} from './services/liveSyncService';
import { CountdownTimer } from './components/ShoeImage';
import { OfflineBanner, PWAInstallButton } from './components/PWAInstallBanner';
import { SplashIntro } from './components/SplashIntro';
import { LaunchCountdownView } from './components/LaunchCountdownView';
import { SpotlightCarousel } from './components/SpotlightCarousel';
import { ScrollShowcase } from './components/ScrollShowcase';
import { CatalogSection } from './components/CatalogSection';
import { ProductDetailModal } from './components/ProductDetailModal';
import { ShoeInspectionPage } from './components/ShoeInspectionPage';
import { CartDrawer } from './components/CartDrawer';
import { AuthModal } from './components/AuthModal';
import { OrdersModal } from './components/OrdersModal';
import { InquiryModal } from './components/InquiryModal';
import { AssistantDrawer } from './components/AssistantDrawer';
import { EditorialSections } from './components/EditorialSections';
import { AdminCommandCenter } from './components/AdminCommandCenter';
import { type ProfileTab, UserProfileModal } from './components/UserProfileModal';

const CART_STORAGE_KEY = 'kinetix_sole_bag_v1';
const LANG_STORAGE_KEY = 'kinetix_sole_lang_v1';
const FAVORITES_STORAGE_KEY = 'kinetix_sole_favorites_v1';

export default function App() {
  const [lang, setLang] = useState<Language>(() => {
    try {
      return localStorage.getItem(LANG_STORAGE_KEY) === 'ml' ? 'ml' : 'en';
    } catch {
      return 'en';
    }
  });

  const initialCached = useMemo(() => readCachedStoreBundle(), []);
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [shoes, setShoes] = useState<Shoe[]>(initialCached.shoes);
  const [config, setConfig] = useState<StoreConfig>(initialCached.config || DEFAULT_STORE_CONFIG);
  const [syncStatus, setSyncStatus] = useState<LiveSyncStatus>({
    state: 'syncing',
    source: 'local-cache',
    lastSyncedAt: initialCached.lastSyncedAt,
    shoeCount: initialCached.shoes.length,
    configVersion: initialCached.config?.syncVersion ?? 1,
  });
  const [serverOffsetMs, setServerOffsetMs] = useState(0);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const forceSyncRef = useRef<() => Promise<void>>(async () => {});
  const wasPreLaunchRef = useRef(false);

  const [reviews, setReviews] = useState<Review[]>([]);
  const [userOrders, setUserOrders] = useState<Order[]>([]);
  const [userInquiries, setUserInquiries] = useState<Inquiry[]>([]);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [vipJoined, setVipJoined] = useState(false);

  const [favoriteIds, setFavoriteIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(FAVORITES_STORAGE_KEY);
      const parsed = raw ? (JSON.parse(raw) as unknown) : [];
      return Array.isArray(parsed)
        ? parsed.filter((id): id is string => typeof id === 'string')
        : [];
    } catch {
      return [];
    }
  });

  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const raw = localStorage.getItem(CART_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as CartItem[]) : [];
    } catch {
      return [];
    }
  });

  const [splashDone, setSplashDone] = useState(false);
  const [selectedShoe, setSelectedShoe] = useState<Shoe | null>(null);
  const [inspectedShoePage, setInspectedShoePage] = useState<Shoe | null>(null);
  const [genderShortcut, setGenderShortcut] = useState<{
    gender: 'All' | ShoeGender;
    nonce: number;
  } | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [cartInitialStep, setCartInitialStep] = useState<'bag' | 'checkout'>('bag');
  const [inquiryModal, setInquiryModal] = useState<{ open: boolean; shoe: Shoe | null }>({
    open: false,
    shoe: null,
  });
  const [authModal, setAuthModal] = useState<{ open: boolean; mode: 'signin' | 'register' }>({
    open: false,
    mode: 'signin',
  });
  const [profileState, setProfileState] = useState<{ open: boolean; tab: ProfileTab }>({
    open: false,
    tab: 'account',
  });
  const [ordersOpen, setOrdersOpen] = useState(false);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [adminOpen, setAdminOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [toastMsg, setToastMsg] = useState('');

  const { privacyVeil } = useContentProtection(true);

  const isOwnerAdmin =
    Boolean(authUser?.emailVerified) &&
    authUser?.email?.toLowerCase() === OWNER_ADMIN_EMAIL.toLowerCase();

  useEffect(() => {
    try {
      localStorage.setItem(LANG_STORAGE_KEY, lang);
    } catch {
      // ignore storage failure
    }
  }, [lang]);

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // ignore storage failure
    }
  }, [cart]);

  useEffect(() => {
    try {
      localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(favoriteIds));
    } catch {
      // ignore storage failure
    }
  }, [favoriteIds]);

  // Auth listener (persistent across sessions)
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setAuthUser(user);
    });
    return () => unsub();
  }, []);

  // Centralized Real-Time Cloud Sync + Local Cache Fallback (StoreConfig & Shoes Catalog)
  useEffect(() => {
    const subscription = subscribeLiveStore({
      onConfig: setConfig,
      onShoes: setShoes,
      onStatus: setSyncStatus,
      onServerOffsetMs: setServerOffsetMs,
    });
    forceSyncRef.current = subscription.forceSync;
    return () => subscription.unsubscribe();
  }, []);

  // Pre-launch live 1-second tick for automatic countdown -> live storefront transition
  const launchTargetMs = useMemo(() => {
    if (config.launchMode !== 'pre-launch' || !config.launchAt) return null;
    const ts = new Date(config.launchAt).getTime();
    return Number.isNaN(ts) ? null : ts;
  }, [config.launchMode, config.launchAt]);

  const effectiveNowMs = nowMs + serverOffsetMs;
  const remainingLaunchMs =
    launchTargetMs !== null ? Math.max(0, launchTargetMs - effectiveNowMs) : null;

  const isPreLaunchActive =
    config.launchMode === 'pre-launch' &&
    (launchTargetMs === null || launchTargetMs > effectiveNowMs);

  useEffect(() => {
    if (config.launchMode !== 'pre-launch') return;
    setNowMs(Date.now());
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, [config.launchMode, config.launchAt]);

  useEffect(() => {
    if (isPreLaunchActive) {
      wasPreLaunchRef.current = true;
    } else if (wasPreLaunchRef.current) {
      wasPreLaunchRef.current = false;
      setToastMsg(t(lang, 'goLiveNowToast'));
      const timer = window.setTimeout(() => setToastMsg(''), 4200);
      return () => window.clearTimeout(timer);
    }
  }, [isPreLaunchActive, lang]);

  // Firestore real-time Verified Reviews subscription
  useEffect(() => {
    const unsub = onSnapshot(
      query(collection(db, 'reviews'), orderBy('createdAt', 'desc')),
      (snap) => {
        setReviews(snap.docs.map((d) => d.data() as Review));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'reviews')
    );
    return () => unsub();
  }, []);

  // Firestore User Profile, Orders, Inquiries & VIP status (strictly owner-scoped)
  useEffect(() => {
    if (!authUser) {
      setUserProfile(null);
      setUserOrders([]);
      setUserInquiries([]);
      setVipJoined(false);
      return;
    }

    const unsubProfile = onSnapshot(
      doc(db, 'users', authUser.uid),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as UserProfile;
          setUserProfile(data);
          if (Array.isArray(data.favorites)) {
            setFavoriteIds(data.favorites.slice(0, 50));
          }
        } else {
          setUserProfile(null);
        }
      },
      () => setUserProfile(null)
    );

    const ordersQuery = query(
      collection(db, 'orders'),
      where('userId', '==', authUser.uid)
    );
    const unsubOrders = onSnapshot(
      ordersQuery,
      (snap) => {
        setUserOrders(snap.docs.map((d) => d.data() as Order));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'orders')
    );

    const inquiriesQuery = query(
      collection(db, 'inquiries'),
      where('userId', '==', authUser.uid)
    );
    const unsubInquiries = onSnapshot(
      inquiriesQuery,
      (snap) => {
        setUserInquiries(snap.docs.map((d) => d.data() as Inquiry));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'inquiries')
    );

    const unsubVip = onSnapshot(
      doc(db, 'vipSubscribers', authUser.uid),
      (snap) => setVipJoined(snap.exists()),
      () => setVipJoined(false)
    );

    return () => {
      unsubProfile();
      unsubOrders();
      unsubInquiries();
      unsubVip();
    };
  }, [authUser]);

  // Real Visitor Presence Heartbeat for Live Admin Notifications
  useEffect(() => {
    let sid = '';
    try {
      sid = sessionStorage.getItem('ks_visitor_sid') || '';
      if (!sid) {
        sid = `vs_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
        sessionStorage.setItem('ks_visitor_sid', sid);
      }
    } catch {
      sid = `vs_${Math.random().toString(36).slice(2, 9)}`;
    }

    const sendHeartbeat = () => {
      const isMobile = window.innerWidth < 768;
      void fetch('/api/analytics/visit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId: sid,
          device: isMobile ? 'Mobile' : 'Desktop',
          page: selectedShoe ? selectedShoe.name : 'Storefront',
          language: lang,
        }),
      }).catch(() => {});
    };

    sendHeartbeat();
    const timer = window.setInterval(sendHeartbeat, 30_000);
    return () => window.clearInterval(timer);
  }, [lang, selectedShoe?.id]);

  // Silent Runtime Error Forwarding to Owner Live Pulse
  useEffect(() => {
    let lastSentAt = 0;
    const forwardError = (message: string) => {
      const now = Date.now();
      if (!message || now - lastSentAt < 10_000) return;
      lastSentAt = now;
      void fetch('/api/analytics/event', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'error',
          title: 'Client Exception Detected',
          message: message.slice(0, 280),
        }),
      }).catch(() => {});
    };
    const onError = (evt: ErrorEvent) => {
      if (evt.message && !evt.message.toLowerCase().includes('websocket')) {
        forwardError(evt.message);
      }
    };
    const onRejection = (evt: PromiseRejectionEvent) => {
      const msg =
        evt.reason instanceof Error
          ? evt.reason.message
          : typeof evt.reason === 'string'
            ? evt.reason
            : '';
      if (msg && !msg.toLowerCase().includes('websocket')) {
        forwardError(msg);
      }
    };
    window.addEventListener('error', onError);
    window.addEventListener('unhandledrejection', onRejection);
    return () => {
      window.removeEventListener('error', onError);
      window.removeEventListener('unhandledrejection', onRejection);
    };
  }, []);

  // Sync cart snapshot to /abandonedCarts/{uid} for verified users
  useEffect(() => {
    if (!authUser || !authUser.emailVerified) return;
    const subtotal = cart.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
    if (cart.length === 0) {
      void deleteDoc(doc(db, 'abandonedCarts', authUser.uid)).catch(() => {});
      return;
    }
    void setDoc(doc(db, 'abandonedCarts', authUser.uid), {
      userId: authUser.uid,
      customerEmail: authUser.email || '',
      customerName: authUser.displayName || 'Shopper',
      items: cart,
      subtotal,
      reminderSent: false,
      updatedAt: serverTimestamp(),
    }).catch(() => {});
  }, [cart, authUser]);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg(''), 2600);
  };

  const handleAddToBag = (shoe: Shoe, size: string) => {
    setCart((prev) => {
      const idx = prev.findIndex((i) => i.shoeId === shoe.id && i.size === size);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = { ...copy[idx], quantity: copy[idx].quantity + 1 };
        return copy;
      }
      return [
        ...prev,
        {
          shoeId: shoe.id,
          name: shoe.name,
          style: shoe.style,
          gender: shoe.gender,
          colorway: shoe.colorway,
          size,
          quantity: 1,
          unitPrice: shoe.price,
          regularPrice: shoe.regularPrice,
          imageUrl: shoe.imageUrl,
        },
      ];
    });
    showToast(`${shoe.name} (${size}) added to bag`);
  };

  const handleBuyNow = (shoe: Shoe, size: string) => {
    setCart((prev) => {
      const exists = prev.some((i) => i.shoeId === shoe.id && i.size === size);
      if (exists) return prev;
      return [
        ...prev,
        {
          shoeId: shoe.id,
          name: shoe.name,
          style: shoe.style,
          gender: shoe.gender,
          colorway: shoe.colorway,
          size,
          quantity: 1,
          unitPrice: shoe.price,
          regularPrice: shoe.regularPrice,
          imageUrl: shoe.imageUrl,
        },
      ];
    });
    setSelectedShoe(null);
    setCartInitialStep('checkout');
    setCartOpen(true);
  };

  const handleUpdateQty = (shoeId: string, size: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.shoeId === shoeId && item.size === size
            ? { ...item, quantity: item.quantity + delta }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const handleRemoveItem = (shoeId: string, size: string) => {
    setCart((prev) => prev.filter((item) => !(item.shoeId === shoeId && item.size === size)));
  };

  const handlePlaceOrder = async (payload: {
    customerName: string;
    customerPhone: string;
    shippingAddress: string;
    postalCode: string;
    paymentMethod: PaymentMethod;
  }): Promise<Order> => {
    if (!authUser || !authUser.emailVerified) {
      throw new Error('Verified account required to place an order.');
    }

    const totalPairs = cart.reduce((sum, item) => sum + item.quantity, 0);
    const subtotal = cart.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
    const discount = totalPairs >= 2 ? Math.round(subtotal * 0.1) : 0;
    const afterDiscount = subtotal - discount;
    const shippingFee =
      afterDiscount >= config.freeShippingThreshold ? 0 : config.standardShippingFee;
    const totalAmount = afterDiscount + shippingFee;

    const id = `ord_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    const orderNumber = `KS-${Math.floor(100000 + Math.random() * 899999)}`;
    const trackingCode = `TRK-${Date.now().toString().slice(-6)}`;

    const orderDoc: Order = {
      id,
      userId: authUser.uid,
      orderNumber,
      customerName: payload.customerName,
      customerEmail: authUser.email || '',
      customerPhone: payload.customerPhone,
      shippingAddress: payload.shippingAddress,
      postalCode: payload.postalCode,
      items: cart,
      subtotal,
      discount,
      shippingFee,
      totalAmount,
      paymentMethod: payload.paymentMethod,
      paymentStatus: 'pending',
      fulfillmentStatus: 'placed',
      trackingCode,
    };

    await setDoc(doc(db, 'orders', id), {
      ...orderDoc,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const orderedItemsSnapshot = [...cart];
    await deleteDoc(doc(db, 'abandonedCarts', authUser.uid)).catch(() => {});
    setCart([]);

    void fetch('/api/analytics/event', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: 'order',
        title: `New Order #${orderNumber}`,
        message: `${payload.customerName} placed ${totalPairs} pair(s) via ${payload.paymentMethod} · Total ${totalAmount} (Discount ${discount}, Ship ${shippingFee})`,
      }),
    }).catch(() => {});

    for (const item of orderedItemsSnapshot) {
      const matchedShoe = shoes.find((s) => s.id === item.shoeId);
      const sz = matchedShoe?.sizes.find((s) => s.size === item.size);
      if (sz && sz.stock - item.quantity <= 3) {
        void fetch('/api/analytics/event', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            type: 'stock',
            title: `Post-Order Low Stock: ${item.name}`,
            message: `${item.size} projected remaining stock: ${Math.max(0, sz.stock - item.quantity)} pair(s).`,
          }),
        }).catch(() => {});
      }
    }

    return orderDoc;
  };

  const handleCancelOrder = async (orderId: string) => {
    await updateDoc(doc(db, 'orders', orderId), {
      fulfillmentStatus: 'cancelled',
      updatedAt: serverTimestamp(),
    });
  };

  const handleSubmitReview = async (payload: {
    shoeId: string;
    rating: number;
    title: string;
    comment: string;
    fitFeedback: 'Runs Small' | 'True to Size' | 'Runs Large';
  }) => {
    if (!authUser || !authUser.emailVerified) {
      throw new Error('Verified account required to publish reviews.');
    }
    const id = `rev_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    await setDoc(doc(db, 'reviews', id), {
      id,
      shoeId: payload.shoeId,
      userId: authUser.uid,
      authorName: authUser.displayName || 'Verified Shopper',
      rating: payload.rating,
      title: payload.title,
      comment: payload.comment,
      fitFeedback: payload.fitFeedback,
      createdAt: serverTimestamp(),
    });

    void fetch('/api/analytics/event', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: 'review',
        title: 'New Customer Review',
        message: `${payload.rating}/5 rating: "${payload.title}"`,
      }),
    }).catch(() => {});
  };

  const handleJoinVip = async (preferredGender: ShoeGender) => {
    if (!authUser || !authUser.emailVerified) {
      throw new Error('Verified account required.');
    }
    await setDoc(doc(db, 'vipSubscribers', authUser.uid), {
      userId: authUser.uid,
      email: authUser.email || '',
      name: authUser.displayName || 'Shopper',
      preferredGender,
      createdAt: serverTimestamp(),
    });
  };

  const bagCount = useMemo(() => cart.reduce((sum, item) => sum + item.quantity, 0), [cart]);

  const scrollToSection = (id: string) => {
    setMobileMenuOpen(false);
    setInspectedShoePage(null);
    window.setTimeout(() => {
      document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
    }, 30);
  };

  const openInspectionPage = (shoe: Shoe) => {
    setSelectedShoe(null);
    setInspectedShoePage(shoe);
  };

  const openSlotShowcase = (slot: DynamicStudioSlot) => {
    setSelectedShoe(null);
    setInspectedShoePage({
      id: slot.slotId,
      name: slot.title,
      brandLine: slot.brandLine,
      style: slot.style,
      gender: slot.gender,
      description: slot.summary,
      colorway: slot.defaultColorway,
      price: 0,
      regularPrice: 0,
      imageUrl: buildStudioShoeVisual(slot.title, slot.style, slot.gender, slot.defaultColorway),
      visualTheme: slot.visualTheme,
      isTrending: true,
      isHero: true,
      totalStock: 0,
      sizes: [],
      specs: slot.specs,
      status: 'active',
      source: 'curated',
      colorSwatches: slot.swatches,
    });
  };

  const favoriteShoes = useMemo(
    () => shoes.filter((s) => favoriteIds.includes(s.id) && s.status === 'active'),
    [shoes, favoriteIds]
  );

  const toggleFavorite = (shoeId: string) => {
    const exists = favoriteIds.includes(shoeId);
    const nextIds = exists
      ? favoriteIds.filter((id) => id !== shoeId)
      : [shoeId, ...favoriteIds].slice(0, 50);

    setFavoriteIds(nextIds);
    showToast(exists ? 'Removed from Favorites' : 'Saved to Favorites');

    if (authUser) {
      void (async () => {
        try {
          const ref = doc(db, 'users', authUser.uid);
          const snap = await getDoc(ref);
          if (snap.exists()) {
            await updateDoc(ref, {
              favorites: nextIds,
              updatedAt: serverTimestamp(),
            });
          } else {
            await setDoc(ref, {
              uid: authUser.uid,
              displayName: authUser.displayName || 'Shopper',
              email: authUser.email || '',
              role: 'customer',
              favorites: nextIds,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `users/${authUser.uid}`);
        }
      })();
    }
  };

  const handleOpenProfile = (tab: ProfileTab = 'account') => {
    setMobileMenuOpen(false);
    setProfileState({ open: true, tab });
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F6F3] text-[#0E1116] protected-surface">
      {!splashDone && <SplashIntro onComplete={() => setSplashDone(true)} />}

      {/* Privacy / Capture Deterrence Veil */}
      {privacyVeil && (
        <div className="fixed inset-0 z-[100] bg-[#0B0F17]/95 text-white flex items-center justify-center p-6">
          <p className="text-sm font-display font-semibold tracking-wide">
            {t(lang, 'privacyVeilText')}
          </p>
        </div>
      )}

      {/* Slim Dismissible Campaign Banner (<= 40px) */}
      {config.bannerEnabled && !bannerDismissed && (
        <div className="bg-[#0B0F17] text-slate-200 border-b border-white/10 h-9 px-4 flex items-center justify-center gap-3 text-xs">
          <span className="truncate font-medium">{config.bannerTitle}</span>
          {config.bannerEndsAt && (
            <span className="hidden sm:inline text-blue-300">
              <CountdownTimer endsAt={config.bannerEndsAt} compact />
            </span>
          )}
          <button
            type="button"
            onClick={() => setBannerDismissed(true)}
            aria-label="Dismiss banner"
            className="text-slate-400 hover:text-white cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Clean 3-Zone Top Bar Contract */}
      <header className="bg-white border-b border-slate-200/90">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <a
            href="#spotlight"
            className="text-lg font-bold font-display tracking-tight text-slate-950 whitespace-nowrap shrink-0"
          >
            {config.brandName}
          </a>

          {/* Zone 2: 4 clean separated navigation icon + text links */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <a
              href="#spotlight"
              onClick={(e) => {
                e.preventDefault();
                scrollToSection('spotlight');
              }}
              className="inline-flex items-center gap-2 hover:text-slate-950 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              <Home className="w-4 h-4 text-slate-500" />
              <span>{t(lang, 'navHome')}</span>
            </a>
            <a
              href="#catalog"
              onClick={(e) => {
                e.preventDefault();
                setGenderShortcut({ gender: 'All', nonce: Date.now() });
                scrollToSection('catalog');
              }}
              className="inline-flex items-center gap-2 hover:text-slate-950 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              <LayoutGrid className="w-4 h-4 text-slate-500" />
              <span>{t(lang, 'navCategory')}</span>
            </a>
            <button
              type="button"
              onClick={() => handleOpenProfile('favorites')}
              className="inline-flex items-center gap-2 hover:text-slate-950 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Heart className={`w-4 h-4 ${favoriteIds.length > 0 ? 'text-rose-500 fill-rose-500' : 'text-slate-500'}`} />
              <span>
                {t(lang, 'navFavorites')}
                {favoriteIds.length > 0 ? ` (${favoriteIds.length})` : ''}
              </span>
            </button>
            <button
              type="button"
              onClick={() => handleOpenProfile('account')}
              className="inline-flex items-center gap-2 hover:text-slate-950 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <UserIcon className="w-4 h-4 text-slate-500" />
              <span>{t(lang, 'navProfile')}</span>
            </button>
          </nav>

          {/* Zone 3: 1 Primary Action (Bag) + mobile menu trigger */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setCartInitialStep('bag');
                setCartOpen(true);
              }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-950 hover:bg-blue-700 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ShoppingBag className="w-3.5 h-3.5 shrink-0" />
              <span className="font-mono tabular-nums">
                {t(lang, 'bag')} ({bagCount})
              </span>
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle Store Menu"
              className="md:hidden p-2 rounded-lg border border-slate-200 text-slate-800 cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </header>

      {/* Storefront Utility Toolbar (Track Order, Language, AI Assistant, Account/Profile, Owner-Only Command Center) */}
      <div className="bg-[#F6F6F3] border-b border-slate-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 text-slate-600">
            <span className="font-medium text-slate-800">{config.tagline}</span>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            {/* Track Order */}
            <button
              type="button"
              onClick={() => setOrdersOpen(true)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-white border border-slate-200 hover:border-slate-400 text-slate-800 font-medium whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Truck className="w-3.5 h-3.5 text-blue-600" />
              <span>{t(lang, 'navOrders')}</span>
            </button>

            {/* Language Toggle */}
            <button
              type="button"
              onClick={() => setLang((l) => (l === 'en' ? 'ml' : 'en'))}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-white border border-slate-200 hover:border-slate-400 text-slate-800 font-medium whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Globe className="w-3.5 h-3.5 text-blue-600" />
              <span>{lang === 'en' ? 'മലയാളം' : 'English'}</span>
            </button>

            {/* AI Shopping Assistant */}
            <button
              type="button"
              onClick={() => setAssistantOpen(true)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-white border border-slate-200 hover:border-slate-400 text-slate-800 font-medium whitespace-nowrap shrink-0 cursor-pointer"
            >
              <MessageSquare className="w-3.5 h-3.5 text-blue-600" />
              <span>{t(lang, 'aiAssistantTitle')}</span>
            </button>

            <PWAInstallButton lang={lang} variant="header" />

            {/* Separate Sign In & Register OR Signed-In Account + Profile */}
            {!authUser ? (
              <>
                <button
                  type="button"
                  onClick={() => setAuthModal({ open: true, mode: 'signin' })}
                  className="px-3 py-1.5 rounded-md bg-white border border-slate-200 hover:border-slate-400 text-slate-800 font-medium whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {t(lang, 'signIn')}
                </button>
                <button
                  type="button"
                  onClick={() => setAuthModal({ open: true, mode: 'register' })}
                  className="px-3 py-1.5 rounded-md bg-slate-950 hover:bg-blue-700 text-white font-medium whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {t(lang, 'register')}
                </button>
              </>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleOpenProfile('account')}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-white border border-slate-200 hover:border-blue-500 text-slate-800 font-medium max-w-[180px] truncate cursor-pointer"
                >
                  <UserIcon className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                  <span className="truncate">{userProfile?.displayName || authUser.displayName || authUser.email}</span>
                </button>

                {/* Owner-Only Command Center Trigger (strictly hidden from all customers) */}
                {isOwnerAdmin && (
                  <button
                    type="button"
                    onClick={() => setAdminOpen(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-blue-600 hover:bg-blue-700 text-white font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                    <span>{t(lang, 'adminCommand')}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => void signOut(auth)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-white border border-slate-200 hover:text-red-700 text-slate-700 font-medium whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>{t(lang, 'signOut')}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden bg-white border-b border-slate-200 px-4 py-4 space-y-3 text-sm">
          <div className="grid grid-cols-2 gap-2 font-medium text-slate-800">
            <button
              type="button"
              onClick={() => scrollToSection('spotlight')}
              className="flex items-center gap-2 px-3 py-2.5 rounded-lg bg-slate-50 border border-slate-200 text-left"
            >
              <Home className="w-4 h-4 text-blue-600 shrink-0" />
              <span>{t(lang, 'navHome')}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setGenderShortcut({ gender: 'All', nonce: Date.now() });
                scrollToSection('catalog');
              }}
              className="flex items-center gap-2 px-3 py-2.5 rounded-lg bg-slate-50 border border-slate-200 text-left"
            >
              <LayoutGrid className="w-4 h-4 text-blue-600 shrink-0" />
              <span>{t(lang, 'navCategory')}</span>
            </button>
            <button
              type="button"
              onClick={() => handleOpenProfile('favorites')}
              className="flex items-center gap-2 px-3 py-2.5 rounded-lg bg-slate-50 border border-slate-200 text-left"
            >
              <Heart className="w-4 h-4 text-rose-500 shrink-0" />
              <span>
                {t(lang, 'navFavorites')} ({favoriteIds.length})
              </span>
            </button>
            <button
              type="button"
              onClick={() => handleOpenProfile('account')}
              className="flex items-center gap-2 px-3 py-2.5 rounded-lg bg-slate-50 border border-slate-200 text-left"
            >
              <UserIcon className="w-4 h-4 text-blue-600 shrink-0" />
              <span>{t(lang, 'navProfile')}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                setOrdersOpen(true);
              }}
              className="flex items-center gap-2 px-3 py-2.5 rounded-lg bg-slate-50 border border-slate-200 text-left"
            >
              <Truck className="w-4 h-4 text-slate-600 shrink-0" />
              <span>{t(lang, 'navOrders')}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                setInquiryModal({ open: true, shoe: null });
              }}
              className="flex items-center gap-2 px-3 py-2.5 rounded-lg bg-slate-50 border border-slate-200 text-left"
            >
              <HelpCircle className="w-4 h-4 text-blue-600 shrink-0" />
              <span>{t(lang, 'navInquiry')}</span>
            </button>
          </div>
          <div className="pt-2 border-t border-slate-200">
            <PWAInstallButton lang={lang} variant="menu" />
          </div>
        </div>
      )}

      {/* Email Verification Reminder Banner */}
      {authUser && !authUser.emailVerified && (
        <div className="bg-amber-50 border-b border-amber-200 px-4 py-2.5 text-xs text-amber-900 flex flex-wrap items-center justify-center gap-3">
          <span>{t(lang, 'verifyEmailBanner')}</span>
          <button
            type="button"
            onClick={() => void sendEmailVerification(authUser)}
            className="px-2.5 py-1 rounded bg-amber-900 text-white font-medium cursor-pointer"
          >
            {t(lang, 'resendVerification')}
          </button>
          <button
            type="button"
            onClick={async () => {
              await authUser.reload();
              setAuthUser(auth.currentUser ? ({ ...auth.currentUser } as User) : null);
            }}
            className="px-2.5 py-1 rounded border border-amber-900 text-amber-900 font-medium cursor-pointer"
          >
            {t(lang, 'refreshVerification')}
          </button>
        </div>
      )}

      {/* Main Content, Pre-Launch Countdown, or Dedicated 3D Slide/Product Inspection Page */}
      <main className="flex-1">
        <AnimatePresence mode="wait">
          {isPreLaunchActive ? (
            <motion.div
              key="prelaunch-mode"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.35 }}
            >
              <LaunchCountdownView
                config={config}
                shoes={shoes}
                remainingMs={remainingLaunchMs}
                lang={lang}
                vipJoined={vipJoined}
                hasVerifiedAccount={Boolean(authUser?.emailVerified)}
                onJoinVip={() => {
                  if (!authUser || !authUser.emailVerified) {
                    setAuthModal({ open: true, mode: 'signin' });
                    return;
                  }
                  void handleJoinVip('Unisex').then(() => {
                    showToast(t(lang, 'vipJoined'));
                  });
                }}
                onOpenInquiry={() => setInquiryModal({ open: true, shoe: null })}
              />
              <EditorialSections
                config={config}
                lang={lang}
                authUser={authUser}
                vipJoined={vipJoined}
                onJoinVip={handleJoinVip}
                onOpenAuth={() => setAuthModal({ open: true, mode: 'signin' })}
                onOpenInquiry={() => setInquiryModal({ open: true, shoe: null })}
              />
            </motion.div>
          ) : inspectedShoePage ? (
            <motion.div
              key="inspection-mode"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25 }}
            >
              <ShoeInspectionPage
                shoe={inspectedShoePage}
                allShoes={shoes}
                reviews={reviews}
                currency={config.currency}
                lang={lang}
                authUser={authUser}
                favoriteIds={favoriteIds}
                onToggleFavorite={toggleFavorite}
                onBack={() => setInspectedShoePage(null)}
                onExploreMore={() => scrollToSection('catalog')}
                onAddToBag={handleAddToBag}
                onBuyNow={handleBuyNow}
                onInquireShoe={(shoe) => setInquiryModal({ open: true, shoe })}
                onSelectShoePage={setInspectedShoePage}
                onSubmitReview={handleSubmitReview}
                onOpenAuth={() => setAuthModal({ open: true, mode: 'signin' })}
              />
            </motion.div>
          ) : (
            <motion.div
              key="live-storefront-mode"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.35 }}
            >
            {config.layoutMode === 'grid-first' ? (
              <>
                <CatalogSection
                  shoes={shoes}
                  currency={config.currency}
                  lang={lang}
                  favoriteIds={favoriteIds}
                  genderShortcut={genderShortcut}
                  onToggleFavorite={toggleFavorite}
                  onSelectShoe={setSelectedShoe}
                  onInspectPage={openInspectionPage}
                  onQuickAdd={handleAddToBag}
                  onBuyNow={handleBuyNow}
                />
                <SpotlightCarousel
                  shoes={shoes}
                  currency={config.currency}
                  lang={lang}
                  onSelectShoe={setSelectedShoe}
                  onInspectPage={openInspectionPage}
                  onInspectSlot={openSlotShowcase}
                  onQuickAdd={handleAddToBag}
                  onBuyNow={handleBuyNow}
                  onExploreCatalog={() => scrollToSection('catalog')}
                />
                <ScrollShowcase
                  shoes={shoes}
                  currency={config.currency}
                  lang={lang}
                  onSelectShoe={setSelectedShoe}
                />
              </>
            ) : (
              <>
                <SpotlightCarousel
                  shoes={shoes}
                  currency={config.currency}
                  lang={lang}
                  onSelectShoe={setSelectedShoe}
                  onInspectPage={openInspectionPage}
                  onInspectSlot={openSlotShowcase}
                  onQuickAdd={handleAddToBag}
                  onBuyNow={handleBuyNow}
                  onExploreCatalog={() => scrollToSection('catalog')}
                />
                <ScrollShowcase
                  shoes={shoes}
                  currency={config.currency}
                  lang={lang}
                  onSelectShoe={setSelectedShoe}
                />
                <CatalogSection
                  shoes={shoes}
                  currency={config.currency}
                  lang={lang}
                  favoriteIds={favoriteIds}
                  genderShortcut={genderShortcut}
                  onToggleFavorite={toggleFavorite}
                  onSelectShoe={setSelectedShoe}
                  onInspectPage={openInspectionPage}
                  onQuickAdd={handleAddToBag}
                  onBuyNow={handleBuyNow}
                />
              </>
            )}

              <EditorialSections
                config={config}
                lang={lang}
                authUser={authUser}
                vipJoined={vipJoined}
                onJoinVip={handleJoinVip}
                onOpenAuth={() => setAuthModal({ open: true, mode: 'signin' })}
                onOpenInquiry={() => setInquiryModal({ open: true, shoe: null })}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Clean Footer */}
      <footer className="bg-[#0B0F17] text-slate-400 border-t border-slate-800 py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs">
          <div className="flex items-center gap-3">
            <span className="font-display font-bold text-white">{config.brandName}</span>
            <span aria-hidden="true">·</span>
            <span>{t(lang, 'footerRights')}</span>
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <button
              type="button"
              onClick={() => handleOpenProfile('favorites')}
              className="hover:text-white cursor-pointer"
            >
              {t(lang, 'navFavorites')}
            </button>
            <button
              type="button"
              onClick={() => setInquiryModal({ open: true, shoe: null })}
              className="hover:text-white cursor-pointer"
            >
              {t(lang, 'navInquiry')}
            </button>
            <button type="button" onClick={() => setOrdersOpen(true)} className="hover:text-white cursor-pointer">
              {t(lang, 'navOrders')}
            </button>
            <button type="button" onClick={() => scrollToSection('policies')} className="hover:text-white cursor-pointer">
              {t(lang, 'navPolicies')}
            </button>
            <button type="button" onClick={() => setAssistantOpen(true)} className="hover:text-white cursor-pointer">
              {t(lang, 'aiAssistantTitle')}
            </button>
          </div>
        </div>
      </footer>

      {/* Toast */}
      {toastMsg && (
        <div className="fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-lg bg-slate-950 text-white text-xs font-medium shadow-xl border border-slate-700">
          {toastMsg}
        </div>
      )}

      <OfflineBanner lang={lang} />

      {/* Modals & Drawers */}
      <ProductDetailModal
        shoe={selectedShoe}
        allShoes={shoes}
        reviews={reviews}
        currency={config.currency}
        lang={lang}
        authUser={authUser}
        favoriteIds={favoriteIds}
        onToggleFavorite={toggleFavorite}
        onClose={() => setSelectedShoe(null)}
        onInspectPage={openInspectionPage}
        onAddToBag={handleAddToBag}
        onBuyNow={handleBuyNow}
        onInquireShoe={(shoe) => {
          setSelectedShoe(null);
          setInquiryModal({ open: true, shoe });
        }}
        onSelectShoe={setSelectedShoe}
        onSubmitReview={handleSubmitReview}
        onOpenAuth={() => setAuthModal({ open: true, mode: 'signin' })}
      />

      <CartDrawer
        isOpen={cartOpen}
        initialStep={cartInitialStep}
        items={cart}
        allShoes={shoes}
        config={config}
        lang={lang}
        authUser={authUser}
        userProfile={userProfile}
        onClose={() => setCartOpen(false)}
        onUpdateQty={handleUpdateQty}
        onRemoveItem={handleRemoveItem}
        onAddToBag={handleAddToBag}
        onPlaceOrder={handlePlaceOrder}
        onOpenAuth={() => setAuthModal({ open: true, mode: 'signin' })}
        onResendVerification={async () => {
          if (authUser) await sendEmailVerification(authUser);
        }}
        onRefreshVerification={async () => {
          if (authUser) {
            await authUser.reload();
            setAuthUser(auth.currentUser ? ({ ...auth.currentUser } as User) : null);
          }
        }}
      />

      <AuthModal
        isOpen={authModal.open}
        initialMode={authModal.mode}
        lang={lang}
        onClose={() => setAuthModal((prev) => ({ ...prev, open: false }))}
      />

      <UserProfileModal
        isOpen={profileState.open}
        initialTab={profileState.tab}
        authUser={authUser}
        profile={userProfile}
        orders={userOrders}
        favoriteShoes={favoriteShoes}
        userInquiries={userInquiries}
        config={config}
        lang={lang}
        onChangeLang={setLang}
        onResendVerification={async () => {
          if (authUser) {
            await sendEmailVerification(authUser);
            showToast(t(lang, 'verifyEmailBanner'));
          }
        }}
        onRefreshVerification={async () => {
          if (authUser) {
            await authUser.reload();
            setAuthUser(auth.currentUser ? ({ ...auth.currentUser } as User) : null);
          }
        }}
        onSignIn={() => {
          setProfileState((prev) => ({ ...prev, open: false }));
          setAuthModal({ open: true, mode: 'signin' });
        }}
        onRegister={() => {
          setProfileState((prev) => ({ ...prev, open: false }));
          setAuthModal({ open: true, mode: 'register' });
        }}
        onSignOut={async () => {
          await signOut(auth);
          setProfileState((prev) => ({ ...prev, open: false }));
        }}
        onCancelOrder={handleCancelOrder}
        onToggleFavorite={toggleFavorite}
        onSelectShoe={(shoe) => {
          setProfileState((prev) => ({ ...prev, open: false }));
          setSelectedShoe(shoe);
        }}
        onAddToBag={handleAddToBag}
        onOpenInquiries={() => {
          setProfileState((prev) => ({ ...prev, open: false }));
          setInquiryModal({ open: true, shoe: null });
        }}
        onClose={() => setProfileState((prev) => ({ ...prev, open: false }))}
      />

      <OrdersModal
        isOpen={ordersOpen}
        orders={userOrders}
        currency={config.currency}
        lang={lang}
        authUser={authUser}
        onClose={() => setOrdersOpen(false)}
        onCancelOrder={handleCancelOrder}
        onOpenAuth={() => setAuthModal({ open: true, mode: 'signin' })}
      />

      <InquiryModal
        isOpen={inquiryModal.open}
        initialShoe={inquiryModal.shoe}
        shoes={shoes}
        userInquiries={userInquiries}
        lang={lang}
        authUser={authUser}
        onClose={() => setInquiryModal({ open: false, shoe: null })}
      />

      <AssistantDrawer
        isOpen={assistantOpen}
        shoes={shoes}
        config={config}
        lang={lang}
        onClose={() => setAssistantOpen(false)}
      />

      {isOwnerAdmin && (
        <AdminCommandCenter
          isOpen={adminOpen}
          authUser={authUser}
          shoes={shoes}
          reviews={reviews}
          config={config}
          syncStatus={syncStatus}
          onForceSync={() => forceSyncRef.current()}
          onTriggerGoLive={async () => {
            const updated = await triggerGoLiveNow(config, authUser);
            setConfig(updated);
          }}
          onClose={() => setAdminOpen(false)}
        />
      )}
    </div>
  );
}
