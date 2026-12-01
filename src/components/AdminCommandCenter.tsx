import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Bell,
  Calculator,
  Calendar,
  Check,
  Cloud,
  DollarSign,
  DownloadCloud,
  HelpCircle,
  KeyRound,
  Layers,
  Link2,
  Lock,
  MapPin,
  PackageCheck,
  Pencil,
  Plus,
  RefreshCw,
  Rocket,
  Settings,
  ShoppingCart,
  Timer,
  Trash2,
  Users,
  Webhook,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType, OWNER_ADMIN_EMAIL } from '../firebase';
import type {
  AbandonedCart,
  AdminNotification,
  AdminSecurityConfig,
  AutomationConnector,
  BuyerPlan,
  CateringEventType,
  CateringRequest,
  CateringStatus,
  ConnectorType,
  FulfillmentStatus,
  Inquiry,
  InquiryStatus,
  LaunchMode,
  LiveStreamPayload,
  LiveSyncStatus,
  Order,
  PaymentMethod,
  Review,
  Shoe,
  ShoeEconomics,
  ShoeGender,
  ShoeStyle,
  StoreConfig,
  SupplierImport,
} from '../types';
import {
  assertFootwearOnly,
  buildStudioShoeVisual,
  calculateEconomics,
  formatMoney,
} from '../utils/shoeVisual';
import {
  pushCatalogSyncPulse,
  saveStoreConfigLive,
} from '../services/liveSyncService';
import { ShoeImage } from './ShoeImage';

function toLocalDateTimeInput(iso?: string | null): string {
  if (!iso) return '';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}T${pad(dt.getHours())}:${pad(dt.getMinutes())}`;
}

interface AdminCommandCenterProps {
  isOpen: boolean;
  authUser: User | null;
  shoes: Shoe[];
  reviews: Review[];
  config: StoreConfig;
  syncStatus: LiveSyncStatus;
  onForceSync: () => Promise<void>;
  onTriggerGoLive: () => Promise<void>;
  onClose: () => void;
}

type AdminTab =
  | 'pulse'
  | 'catalog'
  | 'economics'
  | 'connectors'
  | 'orders'
  | 'inquiries'
  | 'catering'
  | 'config';

const ALL_PAYMENT_METHODS: PaymentMethod[] = ['UPI', 'Card', 'NetBanking', 'Wallet', 'COD'];
const FULFILLMENT_FLOW: FulfillmentStatus[] = [
  'placed',
  'confirmed',
  'packed',
  'shipped',
  'delivered',
  'cancelled',
];

export const AdminCommandCenter: React.FC<AdminCommandCenterProps> = ({
  isOpen,
  authUser,
  shoes,
  reviews,
  config,
  syncStatus,
  onForceSync,
  onTriggerGoLive,
  onClose,
}) => {
  const isOwnerEmail =
    Boolean(authUser?.emailVerified) &&
    authUser?.email?.toLowerCase() === OWNER_ADMIN_EMAIL.toLowerCase();

  const [unlocked, setUnlocked] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');
  const [verifyingPin, setVerifyingPin] = useState(false);
  const [activeTab, setActiveTab] = useState<AdminTab>('pulse');

  // Owner-only Firestore states
  const [securityCfg, setSecurityCfg] = useState<AdminSecurityConfig | null>(null);
  const [economicsMap, setEconomicsMap] = useState<Record<string, ShoeEconomics>>({});
  const [allOrders, setAllOrders] = useState<Order[]>([]);
  const [abandonedCarts, setAbandonedCarts] = useState<AbandonedCart[]>([]);
  const [notifications, setNotifications] = useState<AdminNotification[]>([]);
  const [supplierImports, setSupplierImports] = useState<SupplierImport[]>([]);
  const [inquiries, setInquiries] = useState<Inquiry[]>([]);
  const [cateringRequests, setCateringRequests] = useState<CateringRequest[]>([]);
  const [connectors, setConnectors] = useState<AutomationConnector[]>([]);
  const [inquiryReplies, setInquiryReplies] = useState<Record<string, string>>({});
  const [cateringNotes, setCateringNotes] = useState<Record<string, string>>({});
  const [liveStream, setLiveStream] = useState<LiveStreamPayload>({
    activeVisitorCount: 0,
    visitors: [],
    event: null,
    recentEvents: [],
  });

  // Catalog Add/Edit Form
  const [shoeName, setShoeName] = useState('');
  const [brandLine, setBrandLine] = useState('KINETIX STUDIO');
  const [shoeStyle, setShoeStyle] = useState<ShoeStyle>('Sneakers');
  const [shoeGender, setShoeGender] = useState<ShoeGender>('Boys');
  const [colorway, setColorway] = useState('Electric Cobalt / Chalk White');
  const [swatchesText, setSwatchesText] = useState(
    'Electric Cobalt / Chalk White, Crimson Pulse / Obsidian Black, Sage Mist / Pearl / Gum'
  );
  const [buyerPlan, setBuyerPlan] = useState<BuyerPlan>('Standard Retail');
  const [photoUrlInput, setPhotoUrlInput] = useState('');
  const [description, setDescription] = useState('');
  const [costPrice, setCostPrice] = useState(1850);
  const [shippingCost, setShippingCost] = useState(140);
  const [feePct, setFeePct] = useState(3.5);
  const [targetMarginPct, setTargetMarginPct] = useState(42);
  const [sellingPrice, setSellingPrice] = useState(0);
  const [regularPrice, setRegularPrice] = useState(0);
  const [offerLabel, setOfferLabel] = useState('');
  const [offerHours, setOfferHours] = useState(0);
  const [supplierName, setSupplierName] = useState('Precision Footwear Foundry');
  const [supplierUrl, setSupplierUrl] = useState('');
  const [commissionPct, setCommissionPct] = useState(8);
  const [isHero, setIsHero] = useState(true);
  const [isTrending, setIsTrending] = useState(true);
  const [sizeStockText, setSizeStockText] = useState('UK 6:8, UK 7:10, UK 8:10, UK 9:8');
  const [autoVisualPreview, setAutoVisualPreview] = useState('');
  const [catalogMsg, setCatalogMsg] = useState('');
  const [savingShoe, setSavingShoe] = useState(false);
  const [editingShoeId, setEditingShoeId] = useState<string | null>(null);

  // Automation Connectors Form
  const [connCompany, setConnCompany] = useState('');
  const [connType, setConnType] = useState<ConnectorType>('feed_url');
  const [connEndpoint, setConnEndpoint] = useState('');
  const [connPublishMode, setConnPublishMode] = useState<'auto_publish' | 'admin_approval'>('auto_publish');
  const [connBuyerPlan, setConnBuyerPlan] = useState<BuyerPlan>('Standard Retail');
  const [connAutoSlide, setConnAutoSlide] = useState(true);
  const [connMsg, setConnMsg] = useState('');
  const [webhookSecretsOnce, setWebhookSecretsOnce] = useState<Record<string, { path: string; secret: string }>>({});
  const [syncingConnId, setSyncingConnId] = useState<string | null>(null);

  // Supplier Feed / Importer State
  const [feedUrl, setFeedUrl] = useState('');
  const [rawFeedText, setRawFeedText] = useState('');
  const [importing, setImporting] = useState(false);
  const [importMsg, setImportMsg] = useState('');

  // Store Configurator Draft State
  const [draftConfig, setDraftConfig] = useState<StoreConfig>(config);
  const [bannerHours, setBannerHours] = useState(72);
  const [newPin, setNewPin] = useState('');
  const [configMsg, setConfigMsg] = useState('');
  const [syncingDevices, setSyncingDevices] = useState(false);

  // Admin-Only Catering Bulk Quote Calculator & Lead Creator State
  const [catOrgName, setCatOrgName] = useState('');
  const [catContactName, setCatContactName] = useState('');
  const [catContactInfo, setCatContactInfo] = useState('');
  const [catEventType, setCatEventType] = useState<CateringEventType>('Sports Team');
  const [catQty, setCatQty] = useState(25);
  const [catGender, setCatGender] = useState<'Boys' | 'Girls' | 'Unisex' | 'Mixed Boys & Girls'>(
    'Mixed Boys & Girls'
  );
  const [catStyle, setCatStyle] = useState<ShoeStyle | 'Mixed Performance'>('Mixed Performance');
  const [catSizes, setCatSizes] = useState('UK 5 (5), UK 6 (8), UK 7 (7), UK 8 (5)');
  const [catDate, setCatDate] = useState(() => {
    const d = new Date(Date.now() + 14 * 86400_000);
    return d.toISOString().slice(0, 10);
  });
  const [catLocation, setCatLocation] = useState('');
  const [catNotes, setCatNotes] = useState('');
  const [catSubmitting, setCatSubmitting] = useState(false);
  const [catMsg, setCatMsg] = useState('');

  useEffect(() => {
    setDraftConfig(config);
  }, [config]);

  useEffect(() => {
    if (!isOwnerEmail) {
      setUnlocked(false);
    }
  }, [isOwnerEmail]);

  // Load owner security config when modal opens for owner
  useEffect(() => {
    if (!isOpen || !isOwnerEmail) return;
    const unsub = onSnapshot(
      doc(db, 'adminConfig', 'security'),
      (snap) => {
        if (snap.exists()) {
          setSecurityCfg(snap.data() as AdminSecurityConfig);
        } else {
          setSecurityCfg(null);
        }
      },
      (err) => handleFirestoreError(err, OperationType.GET, 'adminConfig/security')
    );
    return () => unsub();
  }, [isOpen, isOwnerEmail]);

  // Subscribe to owner operational collections once unlocked
  useEffect(() => {
    if (!isOpen || !isOwnerEmail || !unlocked) return;

    const unsubEcon = onSnapshot(
      collection(db, 'shoeEconomics'),
      (snap) => {
        const next: Record<string, ShoeEconomics> = {};
        snap.docs.forEach((d) => {
          next[d.id] = d.data() as ShoeEconomics;
        });
        setEconomicsMap(next);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'shoeEconomics')
    );

    const unsubOrders = onSnapshot(
      query(collection(db, 'orders'), orderBy('createdAt', 'desc')),
      (snap) => {
        setAllOrders(snap.docs.map((d) => d.data() as Order));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'orders')
    );

    const unsubCarts = onSnapshot(
      collection(db, 'abandonedCarts'),
      (snap) => {
        setAbandonedCarts(snap.docs.map((d) => d.data() as AbandonedCart));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'abandonedCarts')
    );

    const unsubNotifs = onSnapshot(
      query(collection(db, 'adminNotifications'), orderBy('createdAt', 'desc')),
      (snap) => {
        setNotifications(snap.docs.map((d) => d.data() as AdminNotification));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'adminNotifications')
    );

    const unsubImports = onSnapshot(
      query(collection(db, 'supplierImports'), orderBy('createdAt', 'desc')),
      (snap) => {
        setSupplierImports(snap.docs.map((d) => d.data() as SupplierImport));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'supplierImports')
    );

    const unsubInquiries = onSnapshot(
      query(collection(db, 'inquiries'), orderBy('createdAt', 'desc')),
      (snap) => {
        setInquiries(snap.docs.map((d) => d.data() as Inquiry));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'inquiries')
    );

    const unsubCatering = onSnapshot(
      query(collection(db, 'cateringRequests'), orderBy('createdAt', 'desc')),
      (snap) => {
        setCateringRequests(snap.docs.map((d) => d.data() as CateringRequest));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'cateringRequests')
    );

    const unsubConnectors = onSnapshot(
      query(collection(db, 'automationConnectors'), orderBy('createdAt', 'desc')),
      (snap) => {
        setConnectors(snap.docs.map((d) => d.data() as AutomationConnector));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'automationConnectors')
    );

    return () => {
      unsubEcon();
      unsubOrders();
      unsubCarts();
      unsubNotifs();
      unsubImports();
      unsubInquiries();
      unsubCatering();
      unsubConnectors();
    };
  }, [isOpen, isOwnerEmail, unlocked]);

  // Connect to SSE Live Visitor & Notification Stream once unlocked
  useEffect(() => {
    if (!isOpen || !isOwnerEmail || !unlocked || !authUser) return;
    let source: EventSource | null = null;
    let cancelled = false;

    void authUser.getIdToken().then((token) => {
      if (cancelled) return;
      source = new EventSource(`/api/admin/stream?token=${encodeURIComponent(token)}`);
      source.onmessage = (evt) => {
        try {
          const parsed = JSON.parse(evt.data) as LiveStreamPayload;
          setLiveStream(parsed);
        } catch {
          // ignore malformed heartbeat
        }
      };
    });

    return () => {
      cancelled = true;
      source?.close();
    };
  }, [isOpen, isOwnerEmail, unlocked, authUser]);

  const calcPreview = useMemo(
    () =>
      calculateEconomics(
        costPrice,
        shippingCost,
        feePct,
        targetMarginPct,
        sellingPrice > 0 ? sellingPrice : undefined
      ),
    [costPrice, shippingCost, feePct, targetMarginPct, sellingPrice]
  );

  const lowStockThreshold = securityCfg?.lowStockThreshold ?? 3;

  const financialSummary = useMemo(() => {
    let grossRevenue = 0;
    let paidCollected = 0;
    let pendingCollection = 0;
    let refundedOut = 0;
    let supplierCostOut = 0;
    let shippingCostOut = 0;
    let gatewayFeesOut = 0;
    let partnerCommissionOut = 0;

    const ledgerRows = allOrders.map((ord) => {
      const isCancelled = ord.fulfillmentStatus === 'cancelled';
      const isRefunded = ord.paymentStatus === 'refunded';

      let orderSupplierCost = 0;
      let orderShippingCost = 0;
      let orderCommission = 0;
      let weightedFeePct = 0;
      let weightedSubtotal = 0;

      for (const item of ord.items) {
        const econ = economicsMap[item.shoeId];
        const qty = Math.max(1, item.quantity || 1);
        const unitCost = econ?.costPrice ?? Math.round(item.unitPrice * 0.44);
        const unitShip = econ?.shippingCost ?? 140;
        const itemFeePct = econ?.platformFeePercent ?? 3.5;
        const itemCommPct = econ?.commissionPercent ?? 0;
        const itemLineRev = item.unitPrice * qty;

        orderSupplierCost += unitCost * qty;
        orderShippingCost += unitShip * qty;
        orderCommission += Math.round((itemLineRev * itemCommPct) / 100);
        weightedFeePct += itemFeePct * itemLineRev;
        weightedSubtotal += itemLineRev;
      }

      const effectiveFeePct = weightedSubtotal > 0 ? weightedFeePct / weightedSubtotal : 3.5;
      const orderGatewayFee = Math.round((ord.totalAmount * effectiveFeePct) / 100);
      const totalCostOut =
        isCancelled || isRefunded
          ? 0
          : orderSupplierCost + orderShippingCost + orderGatewayFee + orderCommission;
      const grossIn = isCancelled || isRefunded ? 0 : ord.totalAmount;
      const netOwnerPayout = isRefunded ? -ord.totalAmount : grossIn - totalCostOut;
      const ownerMarginPct =
        grossIn > 0 ? Number(((netOwnerPayout / grossIn) * 100).toFixed(1)) : 0;

      if (isRefunded) {
        refundedOut += ord.totalAmount;
      } else if (!isCancelled) {
        grossRevenue += ord.totalAmount;
        if (ord.paymentStatus === 'paid') {
          paidCollected += ord.totalAmount;
        } else {
          pendingCollection += ord.totalAmount;
        }
        supplierCostOut += orderSupplierCost;
        shippingCostOut += orderShippingCost;
        gatewayFeesOut += orderGatewayFee;
        partnerCommissionOut += orderCommission;
      }

      return {
        orderId: ord.id,
        orderNumber: ord.orderNumber,
        customerName: ord.customerName,
        paymentMethod: ord.paymentMethod,
        paymentStatus: ord.paymentStatus,
        fulfillmentStatus: ord.fulfillmentStatus,
        grossIn,
        refundAmount: isRefunded ? ord.totalAmount : 0,
        partnerAndShipOut: isCancelled || isRefunded ? 0 : orderSupplierCost + orderShippingCost,
        feesAndCommissionOut: isCancelled || isRefunded ? 0 : orderGatewayFee + orderCommission,
        netOwnerPayout,
        ownerMarginPct,
      };
    });

    const totalExpensesOut =
      supplierCostOut + shippingCostOut + gatewayFeesOut + partnerCommissionOut;
    const netOwnerPayout = grossRevenue - totalExpensesOut;
    const ownerMarginPct =
      grossRevenue > 0 ? Number(((netOwnerPayout / grossRevenue) * 100).toFixed(1)) : 0;

    return {
      grossRevenue,
      paidCollected,
      pendingCollection,
      refundedOut,
      supplierCostOut,
      shippingCostOut,
      gatewayFeesOut,
      partnerCommissionOut,
      totalExpensesOut,
      netOwnerPayout,
      ownerMarginPct,
      ledgerRows,
    };
  }, [allOrders, economicsMap]);

  // Strict stealth: render nothing at all if not verified owner email
  if (!isOpen || !isOwnerEmail) return null;

  const emitOwnerAlert = async (
    type: AdminNotification['type'],
    title: string,
    message: string
  ) => {
    const id = `n_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    void setDoc(doc(db, 'adminNotifications', id), {
      id,
      type,
      title: title.slice(0, 140),
      message: message.slice(0, 400),
      read: false,
      createdAt: serverTimestamp(),
    }).catch(() => {});

    void fetch('/api/analytics/event', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type,
        title: title.slice(0, 120),
        message: message.slice(0, 320),
      }),
    }).catch(() => {});
  };

  const handleVerifyPin = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinError('');
    setVerifyingPin(true);
    try {
      const token = await authUser?.getIdToken();
      const resp = await fetch('/api/admin/pin-verify', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          pin: pinInput.trim(),
          storedHash: securityCfg?.pinHash,
          storedSalt: securityCfg?.pinSalt,
        }),
      });
      const data = (await resp.json()) as {
        valid?: boolean;
        bootstrapHash?: string;
        bootstrapSalt?: string;
        error?: string;
      };
      if (!resp.ok || !data.valid) {
        setPinError('Invalid Admin PIN.');
        return;
      }
      if (data.bootstrapHash && data.bootstrapSalt) {
        await setDoc(doc(db, 'adminConfig', 'security'), {
          pinHash: data.bootstrapHash,
          pinSalt: data.bootstrapSalt,
          autoApproveImports: false,
          abandonedCartReminderMinutes: 30,
          lowStockThreshold: 3,
          updatedAt: serverTimestamp(),
        });
      }
      setUnlocked(true);
      setPinInput('');
    } catch {
      setPinError('Unable to verify Admin PIN.');
    } finally {
      setVerifyingPin(false);
    }
  };

  const handleGenerateAutoVisual = async () => {
    try {
      assertFootwearOnly(shoeName || 'Shoe', shoeStyle, description);
      const token = await authUser?.getIdToken();
      const resp = await fetch('/api/shoes/auto-visual', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          name: shoeName || 'Kinetix Silhouette',
          style: shoeStyle,
          gender: shoeGender,
          colorway,
        }),
      });
      const data = (await resp.json()) as { imageUrl?: string; error?: string };
      if (resp.ok && data.imageUrl) {
        setAutoVisualPreview(data.imageUrl);
      } else {
        setAutoVisualPreview(
          buildStudioShoeVisual(shoeName || 'Kinetix Silhouette', shoeStyle, shoeGender, colorway)
        );
      }
    } catch (err) {
      setCatalogMsg(err instanceof Error ? err.message : 'Invalid footwear item.');
    }
  };

  const resetShoeForm = () => {
    setEditingShoeId(null);
    setShoeName('');
    setBrandLine('KINETIX STUDIO');
    setShoeStyle('Sneakers');
    setShoeGender('Boys');
    setColorway('Electric Cobalt / Chalk White');
    setSwatchesText(
      'Electric Cobalt / Chalk White, Crimson Pulse / Obsidian Black, Sage Mist / Pearl / Gum'
    );
    setBuyerPlan('Standard Retail');
    setPhotoUrlInput('');
    setDescription('');
    setSellingPrice(0);
    setRegularPrice(0);
    setOfferLabel('');
    setOfferHours(0);
    setIsHero(true);
    setIsTrending(true);
    setSizeStockText('UK 6:8, UK 7:10, UK 8:10, UK 9:8');
    setAutoVisualPreview('');
  };

  const startEditShoe = (shoe: Shoe) => {
    setEditingShoeId(shoe.id);
    setShoeName(shoe.name);
    setBrandLine(shoe.brandLine || 'KINETIX STUDIO');
    setShoeStyle(shoe.style);
    setShoeGender(shoe.gender);
    setColorway(shoe.colorway);
    setSwatchesText(
      (shoe.colorSwatches && shoe.colorSwatches.length > 0
        ? shoe.colorSwatches
        : [shoe.colorway]
      ).join(', ')
    );
    setBuyerPlan(shoe.buyerPlan || 'Standard Retail');
    setPhotoUrlInput(shoe.imageUrl.startsWith('data:') ? '' : shoe.imageUrl);
    setAutoVisualPreview(shoe.imageUrl.startsWith('data:') ? shoe.imageUrl : '');
    setDescription(shoe.description);
    setSellingPrice(shoe.price);
    setRegularPrice(shoe.regularPrice);
    setOfferLabel(shoe.offerLabel || '');
    if (shoe.offerEndsAt) {
      const remHours = Math.max(
        1,
        Math.round((new Date(shoe.offerEndsAt).getTime() - Date.now()) / 3600000)
      );
      setOfferHours(remHours);
    } else {
      setOfferHours(0);
    }
    setIsHero(Boolean(shoe.isHero));
    setIsTrending(Boolean(shoe.isTrending));
    setSizeStockText(shoe.sizes.map((s) => `${s.size}:${s.stock}`).join(', '));
    const econ = economicsMap[shoe.id];
    if (econ) {
      setCostPrice(econ.costPrice);
      setShippingCost(econ.shippingCost);
      setFeePct(econ.platformFeePercent);
      setTargetMarginPct(econ.targetMarginPercent);
      setSupplierName(econ.supplierName || 'Precision Footwear Foundry');
      setSupplierUrl(econ.supplierUrl || '');
      setCommissionPct(econ.commissionPercent ?? 8);
    }
    setCatalogMsg(`Editing "${shoe.name}" — update any field and save.`);
  };

  const handleCreateShoe = async (e: React.FormEvent) => {
    e.preventDefault();
    setCatalogMsg('');
    try {
      assertFootwearOnly(shoeName, shoeStyle, description);
    } catch (err) {
      setCatalogMsg(err instanceof Error ? err.message : 'Shoes only.');
      return;
    }

    const parsedSizes = sizeStockText
      .split(',')
      .map((pair) => {
        const [sz, qty] = pair.split(':').map((s) => s.trim());
        return { size: sz, stock: Math.max(0, Number(qty || 0)) };
      })
      .filter((item) => item.size.length > 0);

    if (parsedSizes.length === 0) {
      setCatalogMsg('Please enter at least one UK size and stock count (e.g., UK 7:10).');
      return;
    }

    setSavingShoe(true);
    try {
      const isEdit = Boolean(editingShoeId);
      const id =
        editingShoeId ||
        `ks_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
      const finalPrice = sellingPrice > 0 ? sellingPrice : calcPreview.suggestedPrice;
      const finalRegular = regularPrice >= finalPrice ? regularPrice : Math.round(finalPrice * 1.2);
      const trimmedPhoto = photoUrlInput.trim();
      const imageUrl =
        trimmedPhoto ||
        autoVisualPreview ||
        buildStudioShoeVisual(shoeName, shoeStyle, shoeGender, colorway);
      const totalStock = parsedSizes.reduce((sum, s) => sum + s.stock, 0);
      const parsedSwatches = swatchesText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      const commonPayload = {
        name: shoeName.trim(),
        brandLine: brandLine.trim() || 'KINETIX STUDIO',
        style: shoeStyle,
        gender: shoeGender,
        description:
          description.trim().length >= 10
            ? description.trim()
            : `${shoeName.trim()} crafted with structured arch geometry and high-traction outsole.`,
        colorway: colorway.trim(),
        colorSwatches: parsedSwatches.length > 0 ? parsedSwatches : [colorway.trim()],
        buyerPlan,
        price: finalPrice,
        regularPrice: finalRegular,
        imageUrl,
        isTrending,
        isHero,
        offerLabel: offerLabel.trim().slice(0, 60),
        offerEndsAt:
          offerHours > 0 ? new Date(Date.now() + offerHours * 3600 * 1000).toISOString() : null,
        totalStock,
        sizes: parsedSizes,
        updatedAt: serverTimestamp(),
      };

      if (isEdit) {
        await updateDoc(doc(db, 'shoes', id), commonPayload);
      } else {
        await setDoc(doc(db, 'shoes', id), {
          id,
          ...commonPayload,
          visualTheme: 'from-[#0F1E3D] via-[#132952] to-[#0B0F17]',
          specs: {
            upper: 'Engineered Performance Knit & Suede',
            midsole: 'Dual-Density Kinetic EVA',
            outsole: 'High-Traction Carbon Rubber',
            drop: '7 mm',
            weight: '248 g',
          },
          ratingAvg: 0,
          reviewCount: 0,
          status: 'active',
          source: 'manual',
          createdAt: serverTimestamp(),
        });
      }

      await setDoc(doc(db, 'shoeEconomics', id), {
        shoeId: id,
        costPrice,
        shippingCost,
        platformFeePercent: feePct,
        targetMarginPercent: targetMarginPct,
        supplierName: supplierName.trim() || 'Partner Footwear Mill',
        supplierUrl: supplierUrl.trim(),
        commissionPercent: commissionPct,
        updatedAt: serverTimestamp(),
      });

      void pushCatalogSyncPulse(
        shoes,
        authUser,
        isEdit ? `Updated ${shoeName.trim()}` : `Published ${shoeName.trim()}`
      );

      const lowSizes = parsedSizes.filter((s) => s.stock <= lowStockThreshold);
      if (lowSizes.length > 0) {
        void emitOwnerAlert(
          'stock',
          `Low Stock: ${shoeName.trim()}`,
          `Sizes near depletion: ${lowSizes.map((s) => `${s.size} (${s.stock})`).join(', ')}`
        );
      } else {
        void emitOwnerAlert(
          'import',
          isEdit ? `Catalog Updated: ${shoeName.trim()}` : `New Shoe Live: ${shoeName.trim()}`,
          `${shoeGender} ${shoeStyle} synced at ${formatMoney(finalPrice, config.currency)} (${totalStock} pairs).`
        );
      }

      resetShoeForm();
      setCatalogMsg(
        isEdit
          ? 'Shoe updated and synced live across connected devices.'
          : 'Shoe added to live slides & catalog across connected devices.'
      );
    } catch (err) {
      setCatalogMsg(err instanceof Error ? err.message : 'Failed to save shoe.');
    } finally {
      setSavingShoe(false);
    }
  };

  const publishNormalizedItems = async (
    items: Array<{
      id: string;
      name: string;
      brandLine?: string;
      style: ShoeStyle;
      gender: ShoeGender;
      colorway?: string;
      description?: string;
      costPrice: number;
      suggestedPrice: number;
      regularPrice?: number;
      supplierName?: string;
      supplierUrl?: string;
      imageUrl?: string;
    }>,
    options: {
      connectorId?: string;
      autoPublish: boolean;
      buyerPlanAlignment: BuyerPlan;
      autoCreateSlide: boolean;
    }
  ) => {
    let published = 0;
    let queued = 0;

    for (const item of items) {
      if (options.autoPublish) {
        const shoeId = `ks_${item.id}`;
        const imageUrl =
          item.imageUrl ||
          buildStudioShoeVisual(item.name, item.style, item.gender, item.colorway || 'Cobalt / Chalk');
        await setDoc(doc(db, 'shoes', shoeId), {
          id: shoeId,
          name: item.name,
          brandLine: item.brandLine || 'KINETIX PARTNER',
          style: item.style,
          gender: item.gender,
          description:
            item.description ||
            `${item.name} synced automatically for closed-toe boys & girls performance.`,
          colorway: item.colorway || 'Cobalt / Chalk',
          colorSwatches: [
            item.colorway || 'Electric Cobalt / Chalk White',
            'Crimson Pulse / Obsidian Black',
            'Sage Mist / Pearl / Gum',
          ],
          buyerPlan: options.buyerPlanAlignment,
          price: item.suggestedPrice,
          regularPrice: item.regularPrice || Math.round(item.suggestedPrice * 1.2),
          imageUrl,
          visualTheme: 'from-[#0F1E3D] via-[#132952] to-[#0B0F17]',
          isTrending: true,
          isHero: options.autoCreateSlide,
          totalStock: 32,
          sizes: [
            { size: 'UK 6', stock: 8 },
            { size: 'UK 7', stock: 8 },
            { size: 'UK 8', stock: 8 },
            { size: 'UK 9', stock: 8 },
          ],
          specs: {
            upper: 'Engineered Mesh & Synthetic Overlay',
            midsole: 'Kinetic EVA Core',
            outsole: 'Multi-Surface Carbon Rubber',
            drop: '7 mm',
            weight: '250 g',
          },
          ratingAvg: 0,
          reviewCount: 0,
          status: 'active',
          source: 'connector',
          ...(options.connectorId ? { connectorId: options.connectorId } : {}),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        await setDoc(doc(db, 'shoeEconomics', shoeId), {
          shoeId,
          costPrice: item.costPrice,
          shippingCost,
          platformFeePercent: feePct,
          targetMarginPercent: targetMarginPct,
          supplierName: item.supplierName || 'Partner Connector',
          supplierUrl: item.supplierUrl || '',
          commissionPercent: commissionPct,
          updatedAt: serverTimestamp(),
        });
        published += 1;
      } else {
        await setDoc(doc(db, 'supplierImports', item.id), {
          id: item.id,
          name: item.name,
          brandLine: item.brandLine || 'KINETIX PARTNER',
          style: item.style,
          gender: item.gender,
          colorway: item.colorway || 'Obsidian / Chalk',
          costPrice: item.costPrice,
          suggestedPrice: item.suggestedPrice,
          supplierName: item.supplierName || 'Partner Connector',
          supplierUrl: item.supplierUrl || '',
          status: 'pending',
          createdAt: serverTimestamp(),
        });
        queued += 1;
      }
    }
    return { published, queued };
  };

  const handleCreateConnector = async (e: React.FormEvent) => {
    e.preventDefault();
    setConnMsg('');
    if (connCompany.trim().length < 2) {
      setConnMsg('Company or partner name is required.');
      return;
    }
    if ((connType === 'feed_url' || connType === 'rest_api') && !connEndpoint.trim()) {
      setConnMsg('External feed or REST API URL is required.');
      return;
    }
    const id = `conn_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    await setDoc(doc(db, 'automationConnectors', id), {
      id,
      companyName: connCompany.trim(),
      connectorType: connType,
      endpointUrl: connEndpoint.trim(),
      autoPublishMode: connPublishMode,
      buyerPlanAlignment: connBuyerPlan,
      autoCreateSlide: connAutoSlide,
      shippingCost,
      platformFeePercent: feePct,
      targetMarginPercent: targetMarginPct,
      commissionPercent: commissionPct,
      enabled: true,
      syncedCount: 0,
      lastStatus: 'Ready',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    setConnCompany('');
    setConnEndpoint('');
    setConnMsg(`Connector "${connCompany.trim()}" created.`);
  };

  const handleRegisterWebhook = async (conn: AutomationConnector) => {
    setConnMsg('');
    const token = await authUser?.getIdToken();
    const resp = await fetch('/api/connectors/register-webhook', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ connectorId: conn.id }),
    });
    const data = (await resp.json()) as {
      webhookPath?: string;
      webhookSecretOnce?: string;
      error?: string;
    };
    if (!resp.ok || !data.webhookPath || !data.webhookSecretOnce) {
      setConnMsg(data.error || 'Unable to generate webhook secret.');
      return;
    }
    setWebhookSecretsOnce((prev) => ({
      ...prev,
      [conn.id]: { path: data.webhookPath!, secret: data.webhookSecretOnce! },
    }));
    await updateDoc(doc(db, 'automationConnectors', conn.id), {
      lastStatus: 'Webhook secret active',
      updatedAt: serverTimestamp(),
    });
  };

  const handleSyncConnector = async (conn: AutomationConnector) => {
    setConnMsg('');
    setSyncingConnId(conn.id);
    try {
      const token = await authUser?.getIdToken();
      if (conn.connectorType === 'webhook') {
        const resp = await fetch('/api/connectors/webhook-queue', {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = (await resp.json()) as {
          batches?: Array<{ connectorId: string; items: Parameters<typeof publishNormalizedItems>[0] }>;
        };
        const relevant = (data.batches || []).filter((b) => b.connectorId === conn.id);
        let totalPub = 0;
        let totalQueue = 0;
        for (const batch of relevant) {
          const res = await publishNormalizedItems(batch.items, {
            connectorId: conn.id,
            autoPublish: conn.autoPublishMode === 'auto_publish',
            buyerPlanAlignment: conn.buyerPlanAlignment,
            autoCreateSlide: conn.autoCreateSlide,
          });
          totalPub += res.published;
          totalQueue += res.queued;
        }
        await updateDoc(doc(db, 'automationConnectors', conn.id), {
          syncedCount: (conn.syncedCount || 0) + totalPub + totalQueue,
          lastStatus: `Webhook drained: ${totalPub} live, ${totalQueue} queued`,
          updatedAt: serverTimestamp(),
        });
        setConnMsg(`Drained webhook batches: ${totalPub} live, ${totalQueue} queued for approval.`);
        return;
      }

      const resp = await fetch('/api/connectors/sync', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          connectorId: conn.id,
          companyName: conn.companyName,
          endpointUrl: conn.endpointUrl,
          shippingCost: conn.shippingCost ?? shippingCost,
          feePct: conn.platformFeePercent ?? feePct,
          marginPct: conn.targetMarginPercent ?? targetMarginPct,
        }),
      });
      const data = (await resp.json()) as {
        accepted?: Parameters<typeof publishNormalizedItems>[0];
        rejectedFootwear?: string[];
        error?: string;
      };
      if (!resp.ok) {
        setConnMsg(data.error || 'Sync failed.');
        return;
      }
      const res = await publishNormalizedItems(data.accepted || [], {
        connectorId: conn.id,
        autoPublish: conn.autoPublishMode === 'auto_publish',
        buyerPlanAlignment: conn.buyerPlanAlignment,
        autoCreateSlide: conn.autoCreateSlide,
      });
      await updateDoc(doc(db, 'automationConnectors', conn.id), {
        syncedCount: (conn.syncedCount || 0) + res.published + res.queued,
        lastStatus: `Synced ${res.published} live / ${res.queued} queued`,
        updatedAt: serverTimestamp(),
      });
      setConnMsg(
        `${conn.companyName}: ${res.published} published live, ${res.queued} queued${
          data.rejectedFootwear?.length ? ` (${data.rejectedFootwear.length} slippers/sandals blocked)` : ''
        }.`
      );
    } catch (err) {
      setConnMsg(err instanceof Error ? err.message : 'Connector sync failed.');
    } finally {
      setSyncingConnId(null);
    }
  };

  const handleImportFeed = async (mode: 'url' | 'raw') => {
    setImportMsg('');
    setImporting(true);
    try {
      const token = await authUser?.getIdToken();
      const endpoint = mode === 'url' ? '/api/supplier/fetch-feed' : '/api/supplier/parse-raw';
      const payload =
        mode === 'url'
          ? { url: feedUrl.trim(), shippingCost, feePct, marginPct: targetMarginPct }
          : { rawText: rawFeedText.trim(), shippingCost, feePct, marginPct: targetMarginPct };

      const resp = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });
      const data = (await resp.json()) as {
        accepted?: Array<{
          id: string;
          name: string;
          brandLine?: string;
          style: ShoeStyle;
          gender: ShoeGender;
          colorway?: string;
          costPrice: number;
          suggestedPrice: number;
          supplierName?: string;
          supplierUrl?: string;
        }>;
        rejectedFootwear?: string[];
        error?: string;
      };
      if (!resp.ok) {
        setImportMsg(data.error || 'Import failed.');
        return;
      }
      const items = data.accepted || [];
      for (const item of items) {
        await setDoc(doc(db, 'supplierImports', item.id), {
          id: item.id,
          name: item.name,
          brandLine: item.brandLine || 'KINETIX PARTNER',
          style: item.style,
          gender: item.gender,
          colorway: item.colorway || 'Obsidian / Chalk',
          costPrice: item.costPrice,
          suggestedPrice: item.suggestedPrice,
          supplierName: item.supplierName || 'External Partner',
          supplierUrl: item.supplierUrl || feedUrl.trim(),
          status: 'pending',
          createdAt: serverTimestamp(),
        });
      }
      const rejectedNote =
        data.rejectedFootwear && data.rejectedFootwear.length > 0
          ? ` Blocked ${data.rejectedFootwear.length} non-shoe items (slippers/sandals).`
          : '';
      setImportMsg(`Queued ${items.length} shoes for approval.${rejectedNote}`);
      setRawFeedText('');
    } catch (err) {
      setImportMsg(err instanceof Error ? err.message : 'Feed import error.');
    } finally {
      setImporting(false);
    }
  };

  const handleApproveImport = async (imp: SupplierImport) => {
    const shoeId = `ks_${imp.id}`;
    const imageUrl = buildStudioShoeVisual(
      imp.name,
      imp.style,
      imp.gender,
      imp.colorway || 'Obsidian / Chalk'
    );
    await setDoc(doc(db, 'shoes', shoeId), {
      id: shoeId,
      name: imp.name,
      brandLine: imp.brandLine || 'KINETIX PARTNER',
      style: imp.style,
      gender: imp.gender,
      description: `${imp.name} sourced via partner footwear feed with precision cushioning and closed-toe support.`,
      colorway: imp.colorway || 'Obsidian / Chalk',
      price: imp.suggestedPrice,
      regularPrice: Math.round(imp.suggestedPrice * 1.2),
      imageUrl,
      visualTheme: 'from-[#182538] via-[#121A26] to-[#0B0F17]',
      isTrending: true,
      isHero: false,
      totalStock: 32,
      sizes: [
        { size: 'UK 6', stock: 8 },
        { size: 'UK 7', stock: 8 },
        { size: 'UK 8', stock: 8 },
        { size: 'UK 9', stock: 8 },
      ],
      specs: {
        upper: 'Engineered Mesh & Synthetic Overlay',
        midsole: 'Kinetic EVA Core',
        outsole: 'Multi-Surface Carbon Rubber',
        drop: '7 mm',
        weight: '250 g',
      },
      ratingAvg: 0,
      reviewCount: 0,
      status: 'active',
      source: 'imported',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await setDoc(doc(db, 'shoeEconomics', shoeId), {
      shoeId,
      costPrice: imp.costPrice,
      shippingCost: 140,
      platformFeePercent: 3.5,
      targetMarginPercent: 38,
      supplierName: imp.supplierName || 'Partner Footwear',
      supplierUrl: imp.supplierUrl || '',
      commissionPercent: 8,
      updatedAt: serverTimestamp(),
    });
    await updateDoc(doc(db, 'supplierImports', imp.id), {
      status: 'approved',
    });
  };

  const adminCateringQuote = useMemo(() => {
    const active = shoes.filter((s) => s.status === 'active');
    const matching =
      catStyle === 'Mixed Performance'
        ? active
        : active.filter((s) => s.style === catStyle);
    const pool = matching.length > 0 ? matching : active;
    const avgBase =
      pool.length > 0
        ? Math.round(pool.reduce((sum, s) => sum + s.price, 0) / pool.length)
        : 3690;

    const safeQty = Math.max(5, Math.min(5000, Math.round(Number(catQty) || 5)));
    const discountPercent =
      safeQty >= 150 ? 32 : safeQty >= 50 ? 25 : safeQty >= 15 ? 18 : 10;
    const estimatedPerPair = Math.max(
      1200,
      Math.round(avgBase * (1 - discountPercent / 100))
    );
    const estimatedTotal = estimatedPerPair * safeQty;

    return {
      safeQty,
      avgBase,
      discountPercent,
      estimatedPerPair,
      estimatedTotal,
    };
  }, [shoes, catStyle, catQty]);

  const handleCreateAdminCatering = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authUser || !isOwnerEmail) return;
    setCatMsg('');

    const cleanOrg = catOrgName.trim();
    const cleanContact = catContactName.trim();
    const cleanInfo = catContactInfo.trim();
    const cleanSizes = catSizes.trim();
    const cleanLocation = catLocation.trim();
    const cleanNotes = catNotes.trim();

    if (cleanOrg.length < 2 || cleanContact.length < 2 || cleanInfo.length < 4) {
      setCatMsg('Enter organization/team name, coordinator name, and contact info.');
      return;
    }
    if (cleanSizes.length < 2 || cleanLocation.length < 3 || !catDate) {
      setCatMsg('Provide size breakdown, event date, and delivery location.');
      return;
    }

    try {
      assertFootwearOnly(cleanOrg, catStyle, `${cleanSizes} ${cleanNotes}`);
    } catch (err) {
      setCatMsg(err instanceof Error ? err.message : 'Shoes-only orders supported.');
      return;
    }

    const id = `cat_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    setCatSubmitting(true);
    try {
      await setDoc(doc(db, 'cateringRequests', id), {
        id,
        userId: authUser.uid,
        organizationName: cleanOrg.slice(0, 120),
        contactName: cleanContact.slice(0, 100),
        contactInfo: cleanInfo.slice(0, 160),
        eventType: catEventType,
        quantity: adminCateringQuote.safeQty,
        preferredGender: catGender,
        preferredStyle: catStyle,
        sizeBreakdown: cleanSizes.slice(0, 400),
        eventDate: catDate.slice(0, 40),
        deliveryLocation: cleanLocation.slice(0, 300),
        estimatedPerPair: adminCateringQuote.estimatedPerPair,
        estimatedTotal: adminCateringQuote.estimatedTotal,
        discountPercent: adminCateringQuote.discountPercent,
        status: 'quoted',
        ...(cleanNotes ? { budgetNotes: cleanNotes.slice(0, 800) } : {}),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      void emitOwnerAlert(
        'catering',
        `Admin Catering Quote Logged: ${cleanOrg}`,
        `${adminCateringQuote.safeQty} pairs · ${formatMoney(adminCateringQuote.estimatedTotal, config.currency)} (${adminCateringQuote.discountPercent}% bulk tier)`
      );

      setCatOrgName('');
      setCatLocation('');
      setCatNotes('');
      setCatMsg(`Saved catering quote (${id}) and synced to Admin ledger.`);
    } catch (err) {
      setCatMsg(err instanceof Error ? err.message : 'Failed to create catering quote.');
    } finally {
      setCatSubmitting(false);
    }
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setConfigMsg('');
    try {
      const nextToSave: StoreConfig = {
        ...draftConfig,
        bannerEndsAt:
          draftConfig.bannerEnabled && bannerHours > 0
            ? new Date(Date.now() + bannerHours * 3600 * 1000).toISOString()
            : draftConfig.bannerEndsAt,
      };
      await saveStoreConfigLive(nextToSave, authUser, 'Store & Launch configuration synced live');

      if (newPin.trim()) {
        const token = await authUser?.getIdToken();
        const resp = await fetch('/api/admin/pin-hash', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ newPin: newPin.trim() }),
        });
        const data = (await resp.json()) as { pinHash?: string; pinSalt?: string; error?: string };
        if (!resp.ok || !data.pinHash || !data.pinSalt) {
          setConfigMsg(data.error || 'Store config saved, but PIN update failed.');
          return;
        }
        await setDoc(doc(db, 'adminConfig', 'security'), {
          pinHash: data.pinHash,
          pinSalt: data.pinSalt,
          autoApproveImports: securityCfg?.autoApproveImports ?? false,
          abandonedCartReminderMinutes: securityCfg?.abandonedCartReminderMinutes ?? 30,
          lowStockThreshold: securityCfg?.lowStockThreshold ?? 3,
          updatedAt: serverTimestamp(),
        });
        setNewPin('');
      }
      setConfigMsg('Configuration saved and synced across all connected devices.');
    } catch (err) {
      setConfigMsg(err instanceof Error ? err.message : 'Unable to save store configuration.');
    }
  };

  const handleManualSyncAll = async () => {
    setSyncingDevices(true);
    try {
      await pushCatalogSyncPulse(shoes, authUser, 'Manual multi-device catalog & config sync');
      await onForceSync();
    } finally {
      setSyncingDevices(false);
    }
  };

  const completedOrdersCount = allOrders.filter((o) => o.fulfillmentStatus === 'delivered').length;
  const pendingOrdersCount = allOrders.filter(
    (o) => o.fulfillmentStatus !== 'delivered' && o.fulfillmentStatus !== 'cancelled'
  ).length;
  const totalRevenue = financialSummary.grossRevenue;
  const lowStockShoes = shoes.filter((s) => s.sizes.some((sz) => sz.stock <= lowStockThreshold));
  const openInquiriesCount = inquiries.filter((i) => i.status === 'new').length;
  const openCateringCount = cateringRequests.filter((c) => c.status === 'new').length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 sm:p-5 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="KINETIX SOLE Command Center"
    >
      <div className="w-full max-w-6xl max-h-[92vh] overflow-hidden rounded-2xl bg-[#0B0F17] text-slate-100 border border-slate-800 shadow-2xl flex flex-col">
        {/* Top Bar */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <Lock className="w-5 h-5 text-blue-400" />
            <div>
              <h2 className="text-base font-bold font-display tracking-tight">
                KINETIX SOLE Command Center
              </h2>
              <p className="text-[11px] text-slate-400">{authUser?.email}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {!unlocked ? (
          <div className="p-8 sm:p-12 flex items-center justify-center">
            <form
              onSubmit={(e) => void handleVerifyPin(e)}
              className="w-full max-w-sm rounded-xl bg-[#121824] border border-slate-800 p-6 space-y-4"
            >
              <div className="flex items-center gap-2.5">
                <KeyRound className="w-5 h-5 text-blue-400" />
                <h3 className="text-base font-semibold">Owner Security Verification</h3>
              </div>
              <p className="text-xs text-slate-400">
                Enter your Admin PIN to unlock live operations, margin controls, and store configuration.
              </p>
              <input
                type="password"
                inputMode="numeric"
                autoFocus
                required
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value)}
                placeholder="Enter Admin PIN"
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B0F17] border border-slate-700 text-sm text-white font-mono tracking-widest focus:outline-none focus:border-blue-500"
              />
              {pinError && <p className="text-xs text-red-400">{pinError}</p>}
              <button
                type="submit"
                disabled={verifyingPin}
                className="w-full py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold cursor-pointer"
              >
                {verifyingPin ? 'Verifying...' : 'Unlock Command Center'}
              </button>
            </form>
          </div>
        ) : (
          <>
            {/* Navigation Tabs */}
            <div className="flex items-center gap-1 px-6 py-2.5 border-b border-slate-800 overflow-x-auto bg-[#0F1420]">
              {(
                [
                  { id: 'pulse', label: 'Live Pulse & Alerts', icon: Activity },
                  { id: 'catalog', label: 'Catalog & Overrides', icon: Plus },
                  { id: 'connectors', label: `Automation Connectors (${connectors.length})`, icon: Link2 },
                  { id: 'economics', label: 'Finance & Margins', icon: DollarSign },
                  { id: 'orders', label: 'Orders & Carts', icon: PackageCheck },
                  { id: 'inquiries', label: `Inquiries (${openInquiriesCount})`, icon: HelpCircle },
                  { id: 'catering', label: `Catering (${openCateringCount})`, icon: Users },
                  { id: 'config', label: 'Brand Configurator', icon: Settings },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      activeTab === tab.id
                        ? 'bg-blue-600 text-white'
                        : 'text-slate-400 hover:text-white hover:bg-slate-800/70'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {/* TAB 1: LIVE PULSE */}
              {activeTab === 'pulse' && (
                <div className="space-y-6">
                  {/* Centralized Cloud Sync & Launch Control Strip */}
                  <div className="p-4 rounded-xl bg-[#121824] border border-slate-800 flex flex-wrap items-center justify-between gap-4">
                    <div className="flex flex-wrap items-center gap-4 text-xs">
                      <div className="flex items-center gap-2">
                        <Cloud
                          className={`w-4 h-4 ${
                            syncStatus.state === 'live'
                              ? 'text-emerald-400'
                              : syncStatus.state === 'syncing'
                                ? 'text-blue-400'
                                : 'text-amber-400'
                          }`}
                        />
                        <span className="font-semibold text-white">
                          {syncStatus.state === 'live'
                            ? 'Live Cloud Sync Active'
                            : syncStatus.state === 'syncing'
                              ? 'Syncing Cloud State...'
                              : syncStatus.state === 'cached'
                                ? 'Cached Fallback Active'
                                : 'Offline Local Cache'}
                        </span>
                      </div>
                      <span className="text-slate-400 font-mono">
                        Source: {syncStatus.source} · v{syncStatus.configVersion}
                        {syncStatus.lastSyncedAt
                          ? ` · Synced ${new Date(syncStatus.lastSyncedAt).toLocaleTimeString()}`
                          : ''}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {config.launchMode === 'pre-launch' && (
                        <button
                          type="button"
                          onClick={() => void onTriggerGoLive()}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
                        >
                          <Rocket className="w-3.5 h-3.5" />
                          <span>Trigger Go-Live Now</span>
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={syncingDevices}
                        onClick={() => void handleManualSyncAll()}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:bg-slate-700 text-white text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${syncingDevices ? 'animate-spin' : ''}`} />
                        <span>{syncingDevices ? 'Syncing...' : 'Sync All Devices'}</span>
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
                    <div className="p-4 rounded-xl bg-[#121824] border border-slate-800">
                      <p className="text-xs text-slate-400">Live Visitors Online</p>
                      <p className="text-2xl font-bold font-mono tabular-nums mt-1 text-emerald-400">
                        {liveStream.activeVisitorCount}
                      </p>
                    </div>
                    <div className="p-4 rounded-xl bg-[#121824] border border-slate-800">
                      <p className="text-xs text-slate-400">Gross / Net Payout</p>
                      <p className="text-xl font-bold font-mono tabular-nums mt-1">
                        {formatMoney(totalRevenue, config.currency)}
                      </p>
                      <p className="text-[11px] font-mono tabular-nums text-emerald-400 mt-0.5">
                        Net {formatMoney(financialSummary.netOwnerPayout, config.currency)} ({financialSummary.ownerMarginPct}%)
                      </p>
                    </div>
                    <div className="p-4 rounded-xl bg-[#121824] border border-slate-800">
                      <p className="text-xs text-slate-400">Pending / Completed</p>
                      <p className="text-2xl font-bold font-mono tabular-nums mt-1">
                        {pendingOrdersCount} / {completedOrdersCount}
                      </p>
                    </div>
                    <div className="p-4 rounded-xl bg-[#121824] border border-slate-800">
                      <p className="text-xs text-slate-400">Low-Stock SKUs</p>
                      <p className="text-2xl font-bold font-mono tabular-nums mt-1 text-amber-400">
                        {lowStockShoes.length}
                      </p>
                    </div>
                    <div className="p-4 rounded-xl bg-[#121824] border border-slate-800">
                      <p className="text-xs text-slate-400">New Inquiries</p>
                      <p className="text-2xl font-bold font-mono tabular-nums mt-1 text-blue-400">
                        {openInquiriesCount}
                      </p>
                    </div>
                    <div className="p-4 rounded-xl bg-[#121824] border border-slate-800">
                      <p className="text-xs text-slate-400">Catering Leads</p>
                      <p className="text-2xl font-bold font-mono tabular-nums mt-1 text-blue-300">
                        {openCateringCount}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                    {/* Real-time Notification Stream */}
                    <div className="lg:col-span-7 p-5 rounded-xl bg-[#121824] border border-slate-800 space-y-4">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Bell className="w-4 h-4 text-blue-400" />
                          <h3 className="text-sm font-semibold">Live Storefront Notifications</h3>
                        </div>
                        <span className="text-[11px] font-mono text-slate-400">
                          {liveStream.recentEvents.length + notifications.length} events
                        </span>
                      </div>

                      <div className="space-y-2 max-h-72 overflow-y-auto">
                        {liveStream.recentEvents.map((ev) => (
                          <div
                            key={ev.id}
                            className="p-3 rounded-lg bg-[#0B0F17] border border-slate-800 text-xs flex justify-between gap-3"
                          >
                            <div>
                              <p className="font-semibold text-white">{ev.title}</p>
                              <p className="text-slate-400 mt-0.5">{ev.message}</p>
                            </div>
                            <span className="text-[10px] font-mono text-slate-500 shrink-0">
                              {new Date(ev.createdAt).toLocaleTimeString()}
                            </span>
                          </div>
                        ))}
                        {notifications.map((n) => (
                          <div
                            key={n.id}
                            className="p-3 rounded-lg bg-[#0B0F17] border border-slate-800 text-xs flex justify-between gap-3"
                          >
                            <div>
                              <p className="font-semibold text-white">{n.title}</p>
                              <p className="text-slate-400 mt-0.5">{n.message}</p>
                            </div>
                            {!n.read && (
                              <button
                                type="button"
                                onClick={() =>
                                  void updateDoc(doc(db, 'adminNotifications', n.id), { read: true })
                                }
                                className="text-[11px] text-blue-400 hover:underline shrink-0 cursor-pointer"
                              >
                                Mark Read
                              </button>
                            )}
                          </div>
                        ))}
                        {liveStream.recentEvents.length === 0 && notifications.length === 0 && (
                          <p className="text-xs text-slate-500 py-6 text-center">
                            Listening for incoming customer visits, orders, and stock alerts.
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Low Stock & Active Visitors */}
                    <div className="lg:col-span-5 space-y-4">
                      <div className="p-5 rounded-xl bg-[#121824] border border-slate-800 space-y-3">
                        <div className="flex items-center gap-2">
                          <AlertTriangle className="w-4 h-4 text-amber-400" />
                          <h3 className="text-sm font-semibold">Low-Stock Alerts (≤ 3 pairs)</h3>
                        </div>
                        {lowStockShoes.length === 0 ? (
                          <p className="text-xs text-slate-400">All active shoe sizes are healthy.</p>
                        ) : (
                          <div className="space-y-2 max-h-40 overflow-y-auto text-xs">
                            {lowStockShoes.map((s) => (
                              <div key={s.id} className="flex justify-between text-slate-300">
                                <span className="truncate">{s.name}</span>
                                <span className="font-mono text-amber-300 shrink-0">
                                  {s.sizes
                                    .filter((sz) => sz.stock <= 3)
                                    .map((sz) => `${sz.size}(${sz.stock})`)
                                    .join(', ')}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="p-5 rounded-xl bg-[#121824] border border-slate-800 space-y-2">
                        <h3 className="text-sm font-semibold">Active Shopper Sessions</h3>
                        {liveStream.visitors.length === 0 ? (
                          <p className="text-xs text-slate-400">No concurrent sessions detected.</p>
                        ) : (
                          <div className="space-y-1.5 text-xs text-slate-300 max-h-32 overflow-y-auto">
                            {liveStream.visitors.map((v) => (
                              <div key={v.sessionId} className="flex justify-between">
                                <span>
                                  {v.device} · {v.page}
                                </span>
                                <span className="font-mono text-slate-500 uppercase">{v.language}</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: CATALOG & AUTO-VISUALS */}
              {activeTab === 'catalog' && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                  <form
                    onSubmit={(e) => void handleCreateShoe(e)}
                    className="lg:col-span-5 p-5 rounded-xl bg-[#121824] border border-slate-800 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-semibold">
                        {editingShoeId
                          ? 'Edit Published Shoe'
                          : 'Add Shoes Manually (Zero Pre-Added Mock Items)'}
                      </h3>
                      {editingShoeId ? (
                        <button
                          type="button"
                          onClick={() => {
                            resetShoeForm();
                            setCatalogMsg('');
                          }}
                          className="text-[11px] font-medium text-amber-300 hover:underline cursor-pointer"
                        >
                          Cancel Edit
                        </button>
                      ) : (
                        <span className="text-[11px] font-mono text-slate-400">
                          Shoes-Only Verified
                        </span>
                      )}
                    </div>

                    <input
                      type="text"
                      required
                      value={shoeName}
                      onChange={(e) => setShoeName(e.target.value)}
                      placeholder="Shoe Name (e.g., Pulse Carbon Runner)"
                      className="w-full px-3 py-2 text-xs rounded-lg bg-[#0B0F17] border border-slate-700 text-white"
                    />

                    <div className="grid grid-cols-3 gap-2">
                      <select
                        value={shoeGender}
                        onChange={(e) => setShoeGender(e.target.value as ShoeGender)}
                        className="px-2.5 py-2 text-xs rounded-lg bg-[#0B0F17] border border-slate-700 text-white"
                      >
                        <option value="Boys">Boys</option>
                        <option value="Girls">Girls</option>
                        <option value="Unisex">Unisex</option>
                      </select>

                      <select
                        value={shoeStyle}
                        onChange={(e) => setShoeStyle(e.target.value as ShoeStyle)}
                        className="px-2.5 py-2 text-xs rounded-lg bg-[#0B0F17] border border-slate-700 text-white"
                      >
                        <option value="Sneakers">Sneakers</option>
                        <option value="Running">Running</option>
                        <option value="Gym & Training">Gym & Training</option>
                        <option value="Lifestyle">Lifestyle</option>
                        <option value="Court & Athletic">Court & Athletic</option>
                      </select>

                      <select
                        value={buyerPlan}
                        onChange={(e) => setBuyerPlan(e.target.value as BuyerPlan)}
                        className="px-2.5 py-2 text-xs rounded-lg bg-[#0B0F17] border border-slate-700 text-white"
                      >
                        <option value="Standard Retail">Standard Retail</option>
                        <option value="VIP Early Drop">VIP Early Drop</option>
                        <option value="Bulk & Catering Ready">Bulk & Catering Ready</option>
                        <option value="All Plans">All Plans</option>
                      </select>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={brandLine}
                        onChange={(e) => setBrandLine(e.target.value)}
                        placeholder="Line (e.g., KINETIX AERO)"
                        className="px-3 py-2 text-xs rounded-lg bg-[#0B0F17] border border-slate-700 text-white"
                      />
                      <input
                        type="text"
                        required
                        value={colorway}
                        onChange={(e) => setColorway(e.target.value)}
                        placeholder="Primary Colorway"
                        className="px-3 py-2 text-xs rounded-lg bg-[#0B0F17] border border-slate-700 text-white"
                      />
                    </div>

                    <input
                      type="text"
                      value={swatchesText}
                      onChange={(e) => setSwatchesText(e.target.value)}
                      placeholder="Spray Swatches CSV (Cobalt / Chalk, Crimson / Black...)"
                      className="w-full px-3 py-2 text-xs rounded-lg bg-[#0B0F17] border border-slate-700 text-white"
                    />

                    <input
                      type="url"
                      value={photoUrlInput}
                      onChange={(e) => setPhotoUrlInput(e.target.value)}
                      placeholder="Optional External Photo URL (leave blank for Auto 3D Studio Visual)"
                      className="w-full px-3 py-2 text-xs rounded-lg bg-[#0B0F17] border border-slate-700 text-white"
                    />

                    <textarea
                      rows={2}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Performance description (min 10 chars)..."
                      className="w-full px-3 py-2 text-xs rounded-lg bg-[#0B0F17] border border-slate-700 text-white"
                    />

                    <input
                      type="text"
                      value={sizeStockText}
                      onChange={(e) => setSizeStockText(e.target.value)}
                      placeholder="UK 6:8, UK 7:10, UK 8:10"
                      className="w-full px-3 py-2 text-xs font-mono rounded-lg bg-[#0B0F17] border border-slate-700 text-white"
                    />

                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <label className="block text-[10px] text-slate-400 mb-1">
                          Selling Price (0=Auto)
                        </label>
                        <input
                          type="number"
                          value={sellingPrice}
                          onChange={(e) => setSellingPrice(Number(e.target.value))}
                          className="w-full px-2.5 py-1.5 text-xs font-mono rounded bg-[#0B0F17] border border-slate-700 text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] text-slate-400 mb-1">Regular Price</label>
                        <input
                          type="number"
                          value={regularPrice}
                          onChange={(e) => setRegularPrice(Number(e.target.value))}
                          className="w-full px-2.5 py-1.5 text-xs font-mono rounded bg-[#0B0F17] border border-slate-700 text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] text-slate-400 mb-1">Offer Hours</label>
                        <input
                          type="number"
                          min={0}
                          value={offerHours}
                          onChange={(e) => setOfferHours(Number(e.target.value))}
                          className="w-full px-2.5 py-1.5 text-xs font-mono rounded bg-[#0B0F17] border border-slate-700 text-white"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={offerLabel}
                        onChange={(e) => setOfferLabel(e.target.value)}
                        placeholder="Offer Label (Optional)"
                        className="px-3 py-1.5 text-xs rounded-lg bg-[#0B0F17] border border-slate-700 text-white"
                      />
                      <div className="flex items-center gap-3 text-xs">
                        <label className="flex items-center gap-1.5 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={isHero}
                            onChange={(e) => setIsHero(e.target.checked)}
                          />
                          <span>Spotlight Slide</span>
                        </label>
                        <label className="flex items-center gap-1.5 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={isTrending}
                            onChange={(e) => setIsTrending(e.target.checked)}
                          />
                          <span>Trending</span>
                        </label>
                      </div>
                    </div>

                    {/* Auto Visual Preview */}
                    <div className="p-3 rounded-lg bg-[#0B0F17] border border-slate-800 space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-400">Auto-Assigned Studio Shoe Visual</span>
                        <button
                          type="button"
                          onClick={() => void handleGenerateAutoVisual()}
                          className="inline-flex items-center gap-1 text-blue-400 hover:underline cursor-pointer"
                        >
                          <RefreshCw className="w-3 h-3" />
                          <span>Generate Preview</span>
                        </button>
                      </div>
                      {(photoUrlInput.trim() || autoVisualPreview) && (
                        <div className="aspect-[4/3] w-full rounded-md overflow-hidden">
                          <ShoeImage
                            src={photoUrlInput.trim() || autoVisualPreview}
                            alt={shoeName || 'Preview'}
                            className="w-full h-full"
                          />
                        </div>
                      )}
                    </div>

                    {catalogMsg && <p className="text-xs text-blue-300">{catalogMsg}</p>}

                    <button
                      type="submit"
                      disabled={savingShoe}
                      className="w-full py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold cursor-pointer"
                    >
                      {savingShoe
                        ? 'Saving...'
                        : editingShoeId
                          ? 'Update Shoe & Sync Across Devices'
                          : 'Add Shoe to Live Catalog & Slides'}
                    </button>
                  </form>

                  {/* Live Catalog List with Inline Overrides */}
                  <div className="lg:col-span-7 space-y-3">
                    <h3 className="text-sm font-semibold">
                      Live Footwear Slides & Inventory ({shoes.length} silhouettes)
                    </h3>
                    {shoes.length === 0 ? (
                      <div className="p-8 rounded-xl bg-[#121824] border border-dashed border-slate-700 text-center text-xs text-slate-400">
                        Zero pre-added mock shoes. Add your first shoe manually on the left or sync items via Automation Connectors.
                      </div>
                    ) : (
                      <div className="space-y-2.5 max-h-[640px] overflow-y-auto pr-1">
                        {shoes.map((shoe) => (
                          <div
                            key={shoe.id}
                            className="flex flex-wrap sm:flex-nowrap items-center gap-3 p-3 rounded-xl bg-[#121824] border border-slate-800"
                          >
                            <div className="w-16 h-12 rounded-lg overflow-hidden shrink-0 bg-[#EAE9E4]">
                              <ShoeImage src={shoe.imageUrl} alt={shoe.name} className="w-full h-full" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-xs font-semibold text-white truncate">{shoe.name}</p>
                              <p className="text-[11px] text-slate-400 truncate">
                                {shoe.gender} · {shoe.style} · {shoe.source}
                                {shoe.buyerPlan ? ` · ${shoe.buyerPlan}` : ''}
                              </p>
                            </div>
                            <input
                              type="number"
                              key={`${shoe.id}-${shoe.price}`}
                              defaultValue={shoe.price}
                              onBlur={(e) => {
                                const val = Number(e.target.value);
                                if (val > 0 && val !== shoe.price) {
                                  void updateDoc(doc(db, 'shoes', shoe.id), {
                                    price: val,
                                    regularPrice: Math.max(shoe.regularPrice, val),
                                    updatedAt: serverTimestamp(),
                                  });
                                }
                              }}
                              aria-label={`Override price for ${shoe.name}`}
                              className="w-20 px-2 py-1 rounded bg-[#0B0F17] border border-slate-700 text-xs font-mono text-white"
                            />
                            <select
                              value={shoe.status}
                              onChange={(e) =>
                                void updateDoc(doc(db, 'shoes', shoe.id), {
                                  status: e.target.value,
                                  updatedAt: serverTimestamp(),
                                })
                              }
                              className="px-2 py-1 rounded bg-[#0B0F17] border border-slate-700 text-[11px] text-white"
                            >
                              <option value="active">Active</option>
                              <option value="draft">Draft</option>
                              <option value="archived">Archived</option>
                            </select>
                            <button
                              type="button"
                              onClick={() =>
                                void updateDoc(doc(db, 'shoes', shoe.id), {
                                  isHero: !shoe.isHero,
                                  updatedAt: serverTimestamp(),
                                })
                              }
                              className={`px-2 py-1 rounded text-[11px] font-medium cursor-pointer ${
                                shoe.isHero
                                  ? 'bg-blue-600 text-white'
                                  : 'bg-slate-800 text-slate-300'
                              }`}
                            >
                              Slide
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                void updateDoc(doc(db, 'shoes', shoe.id), {
                                  isTrending: !shoe.isTrending,
                                  updatedAt: serverTimestamp(),
                                })
                              }
                              className={`px-2 py-1 rounded text-[11px] font-medium cursor-pointer ${
                                shoe.isTrending
                                  ? 'bg-emerald-600 text-white'
                                  : 'bg-slate-800 text-slate-300'
                              }`}
                            >
                              Trend
                            </button>
                            <button
                              type="button"
                              onClick={() => startEditShoe(shoe)}
                              aria-label={`Edit ${shoe.name}`}
                              className={`p-1.5 cursor-pointer ${
                                editingShoeId === shoe.id
                                  ? 'text-blue-400'
                                  : 'text-slate-400 hover:text-white'
                              }`}
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void deleteDoc(doc(db, 'shoes', shoe.id))}
                              aria-label={`Delete ${shoe.name}`}
                              className="p-1.5 text-slate-400 hover:text-red-400 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* TAB: AUTOMATION CONNECTORS */}
              {activeTab === 'connectors' && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                  <form
                    onSubmit={(e) => void handleCreateConnector(e)}
                    className="lg:col-span-5 p-5 rounded-xl bg-[#121824] border border-slate-800 space-y-3"
                  >
                    <div className="flex items-center gap-2">
                      <Webhook className="w-4 h-4 text-blue-400" />
                      <h3 className="text-sm font-semibold">Add External App / Company Connector</h3>
                    </div>
                    <p className="text-xs text-slate-400">
                      Connect JSON/CSV feeds, REST APIs, or push webhooks to auto-populate dynamic slides & catalog pages aligned with Buyer Plans.
                    </p>

                    <input
                      type="text"
                      required
                      value={connCompany}
                      onChange={(e) => setConnCompany(e.target.value)}
                      placeholder="Partner Company / App Name"
                      className="w-full px-3 py-2 text-xs rounded-lg bg-[#0B0F17] border border-slate-700 text-white"
                    />

                    <div className="grid grid-cols-2 gap-2">
                      <select
                        value={connType}
                        onChange={(e) => setConnType(e.target.value as ConnectorType)}
                        className="px-2.5 py-2 text-xs rounded-lg bg-[#0B0F17] border border-slate-700 text-white"
                      >
                        <option value="feed_url">JSON / CSV Feed URL</option>
                        <option value="rest_api">External REST API</option>
                        <option value="webhook">Inbound Push Webhook</option>
                      </select>

                      <select
                        value={connPublishMode}
                        onChange={(e) =>
                          setConnPublishMode(e.target.value as 'auto_publish' | 'admin_approval')
                        }
                        className="px-2.5 py-2 text-xs rounded-lg bg-[#0B0F17] border border-slate-700 text-white"
                      >
                        <option value="auto_publish">Auto-Publish Live</option>
                        <option value="admin_approval">Queue for Approval</option>
                      </select>
                    </div>

                    {(connType === 'feed_url' || connType === 'rest_api') && (
                      <input
                        type="url"
                        required
                        value={connEndpoint}
                        onChange={(e) => setConnEndpoint(e.target.value)}
                        placeholder="https://partner.example.com/api/shoes.json"
                        className="w-full px-3 py-2 text-xs rounded-lg bg-[#0B0F17] border border-slate-700 text-white"
                      />
                    )}

                    <div className="grid grid-cols-2 gap-2 items-center">
                      <select
                        value={connBuyerPlan}
                        onChange={(e) => setConnBuyerPlan(e.target.value as BuyerPlan)}
                        className="px-2.5 py-2 text-xs rounded-lg bg-[#0B0F17] border border-slate-700 text-white"
                      >
                        <option value="Standard Retail">Buyer Plan: Standard Retail</option>
                        <option value="VIP Early Drop">Buyer Plan: VIP Early Drop</option>
                        <option value="Bulk & Catering Ready">Buyer Plan: Bulk & Catering</option>
                        <option value="All Plans">Buyer Plan: All Plans</option>
                      </select>

                      <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={connAutoSlide}
                          onChange={(e) => setConnAutoSlide(e.target.checked)}
                        />
                        <span>Auto-Create Slide</span>
                      </label>
                    </div>

                    {connMsg && <p className="text-xs text-blue-300">{connMsg}</p>}

                    <button
                      type="submit"
                      className="w-full py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold cursor-pointer"
                    >
                      Save Automation Connector
                    </button>
                  </form>

                  <div className="lg:col-span-7 space-y-3">
                    <h3 className="text-sm font-semibold">
                      Connected Companies & Automation Pipelines ({connectors.length})
                    </h3>

                    {connectors.length === 0 ? (
                      <div className="p-8 rounded-xl bg-[#121824] border border-dashed border-slate-700 text-center text-xs text-slate-400">
                        No active connectors yet. Create a Feed URL, REST API, or Webhook connector on the left.
                      </div>
                    ) : (
                      <div className="space-y-3 max-h-[560px] overflow-y-auto pr-1">
                        {connectors.map((conn) => {
                          const secretInfo = webhookSecretsOnce[conn.id];
                          return (
                            <div
                              key={conn.id}
                              className="p-4 rounded-xl bg-[#121824] border border-slate-800 space-y-2.5 text-xs"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div>
                                  <span className="font-semibold text-white">{conn.companyName}</span>
                                  <span className="text-blue-400"> · {conn.connectorType}</span>
                                  <span className="text-slate-400">
                                    {' '}
                                    · {conn.autoPublishMode === 'auto_publish' ? 'Auto-Publish' : 'Approval Queue'} · {conn.buyerPlanAlignment}
                                  </span>
                                </div>
                                <div className="flex items-center gap-2">
                                  {conn.connectorType === 'webhook' && (
                                    <button
                                      type="button"
                                      onClick={() => void handleRegisterWebhook(conn)}
                                      className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                                    >
                                      Generate Webhook Key
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    disabled={syncingConnId === conn.id}
                                    onClick={() => void handleSyncConnector(conn)}
                                    className="px-3 py-1 rounded bg-blue-600 hover:bg-blue-500 text-white font-semibold cursor-pointer"
                                  >
                                    {syncingConnId === conn.id
                                      ? 'Syncing...'
                                      : conn.connectorType === 'webhook'
                                        ? 'Pull Webhook Queue'
                                        : 'Sync Now'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => void deleteDoc(doc(db, 'automationConnectors', conn.id))}
                                    aria-label={`Delete ${conn.companyName}`}
                                    className="p-1 text-slate-400 hover:text-red-400 cursor-pointer"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </div>
                              </div>

                              {conn.endpointUrl && (
                                <p className="text-[11px] font-mono text-slate-400 truncate">
                                  {conn.endpointUrl}
                                </p>
                              )}

                              {secretInfo && (
                                <div className="p-2.5 rounded-lg bg-[#0B0F17] border border-blue-900/60 space-y-1 text-[11px] font-mono">
                                  <p className="text-emerald-300">
                                    POST {secretInfo.path}
                                  </p>
                                  <p className="text-amber-300 break-all">
                                    Bearer Secret (shown once): {secretInfo.secret}
                                  </p>
                                </div>
                              )}

                              <div className="flex items-center justify-between text-[11px] text-slate-400">
                                <span>Status: {conn.lastStatus || 'Ready'}</span>
                                <span className="font-mono">
                                  Synced: {conn.syncedCount || 0} · Slide: {conn.autoCreateSlide ? 'Yes' : 'No'}
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* TAB 3: LIVE FINANCIAL LEDGER, MARGINS & SUPPLIER FEEDS */}
              {activeTab === 'economics' && (
                <div className="space-y-6">
                  {/* Live Revenue, Expense & Partner Settlement Statement */}
                  <div className="p-5 rounded-xl bg-[#121824] border border-slate-800 space-y-5">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h3 className="text-sm font-semibold text-white">
                          Live Revenue, Expense & Partner Settlement Statement
                        </h3>
                        <p className="text-xs text-slate-400">
                          Real-time Money In vs. Partner Cost, Fulfillment Shipping, Gateway Fees & Owner Payout
                        </p>
                      </div>
                      <span className="text-xs font-mono tabular-nums text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 px-3 py-1 rounded-lg">
                        Owner Net Margin: {financialSummary.ownerMarginPct}%
                      </span>
                    </div>

                    <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
                      <div className="p-3.5 rounded-lg bg-[#0B0F17] border border-slate-800">
                        <p className="text-[11px] text-slate-400">Money In (Paid)</p>
                        <p className="text-lg font-bold font-mono tabular-nums text-emerald-400 mt-1">
                          {formatMoney(financialSummary.paidCollected, config.currency)}
                        </p>
                      </div>
                      <div className="p-3.5 rounded-lg bg-[#0B0F17] border border-slate-800">
                        <p className="text-[11px] text-slate-400">Pending Collection</p>
                        <p className="text-lg font-bold font-mono tabular-nums text-blue-300 mt-1">
                          {formatMoney(financialSummary.pendingCollection, config.currency)}
                        </p>
                      </div>
                      <div className="p-3.5 rounded-lg bg-[#0B0F17] border border-slate-800">
                        <p className="text-[11px] text-slate-400">Partner + Ship Out</p>
                        <p className="text-lg font-bold font-mono tabular-nums text-amber-300 mt-1">
                          {formatMoney(
                            financialSummary.supplierCostOut + financialSummary.shippingCostOut,
                            config.currency
                          )}
                        </p>
                      </div>
                      <div className="p-3.5 rounded-lg bg-[#0B0F17] border border-slate-800">
                        <p className="text-[11px] text-slate-400">Fees + Commissions Out</p>
                        <p className="text-lg font-bold font-mono tabular-nums text-slate-200 mt-1">
                          {formatMoney(
                            financialSummary.gatewayFeesOut + financialSummary.partnerCommissionOut,
                            config.currency
                          )}
                        </p>
                      </div>
                      <div className="p-3.5 rounded-lg bg-[#0B0F17] border border-emerald-800/50">
                        <p className="text-[11px] text-slate-400">Net Owner Payout</p>
                        <p className="text-lg font-bold font-mono tabular-nums text-white mt-1">
                          {formatMoney(financialSummary.netOwnerPayout, config.currency)}
                        </p>
                        {financialSummary.refundedOut > 0 && (
                          <p className="text-[10px] font-mono tabular-nums text-red-400 mt-0.5">
                            Refunded Out: {formatMoney(financialSummary.refundedOut, config.currency)}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Per-Order Settlement & Commission Breakdown Table */}
                    <div className="overflow-x-auto border-t border-slate-800 pt-4">
                      <h4 className="text-xs font-semibold text-slate-300 mb-2.5">
                        Money In / Out & Order Payout Ledger ({financialSummary.ledgerRows.length})
                      </h4>
                      {financialSummary.ledgerRows.length === 0 ? (
                        <p className="text-xs text-slate-500 py-4 text-center">
                          No orders recorded yet. Real customer payments and partner payouts appear here automatically.
                        </p>
                      ) : (
                        <table className="w-full text-left text-xs">
                          <thead>
                            <tr className="border-b border-slate-800 text-slate-400">
                              <th className="py-2 pr-4">Order #</th>
                              <th className="py-2 pr-4">Flow Status</th>
                              <th className="py-2 pr-4">Gross In</th>
                              <th className="py-2 pr-4">Partner & Ship Out</th>
                              <th className="py-2 pr-4">Fees & Comm. Out</th>
                              <th className="py-2 pr-4">Net Payout</th>
                              <th className="py-2">Margin %</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-800/70">
                            {financialSummary.ledgerRows.map((row) => (
                              <tr key={row.orderId}>
                                <td className="py-2.5 pr-4 font-mono font-semibold text-white">
                                  #{row.orderNumber}
                                </td>
                                <td className="py-2.5 pr-4">
                                  <span
                                    className={`font-mono text-[11px] ${
                                      row.paymentStatus === 'paid'
                                        ? 'text-emerald-400'
                                        : row.paymentStatus === 'refunded'
                                          ? 'text-red-400'
                                          : 'text-amber-300'
                                    }`}
                                  >
                                    {row.paymentStatus === 'paid'
                                      ? 'Money In (Paid)'
                                      : row.paymentStatus === 'refunded'
                                        ? 'Money Out (Refund)'
                                        : `Pending (${row.paymentMethod})`}
                                  </span>
                                </td>
                                <td className="py-2.5 pr-4 font-mono tabular-nums text-white">
                                  {formatMoney(row.grossIn, config.currency)}
                                </td>
                                <td className="py-2.5 pr-4 font-mono tabular-nums text-amber-300">
                                  {formatMoney(row.partnerAndShipOut, config.currency)}
                                </td>
                                <td className="py-2.5 pr-4 font-mono tabular-nums text-slate-300">
                                  {formatMoney(row.feesAndCommissionOut, config.currency)}
                                </td>
                                <td
                                  className={`py-2.5 pr-4 font-mono tabular-nums font-semibold ${
                                    row.netOwnerPayout < 0 ? 'text-red-400' : 'text-emerald-400'
                                  }`}
                                >
                                  {formatMoney(row.netOwnerPayout, config.currency)}
                                </td>
                                <td className="py-2.5 font-mono tabular-nums text-blue-300">
                                  {row.ownerMarginPct}%
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                    {/* Interactive Margin & ROAS Engine */}
                    <div className="lg:col-span-5 p-5 rounded-xl bg-[#121824] border border-slate-800 space-y-4">
                      <h3 className="text-sm font-semibold">
                        Margin, Pricing & Partner Link Engine
                      </h3>
                      <div className="grid grid-cols-2 gap-3 text-xs">
                        <div>
                          <label className="block text-slate-400 mb-1">Base Cost</label>
                          <input
                            type="number"
                            value={costPrice}
                            onChange={(e) => setCostPrice(Number(e.target.value))}
                            className="w-full px-3 py-1.5 rounded bg-[#0B0F17] border border-slate-700 font-mono"
                          />
                        </div>
                        <div>
                          <label className="block text-slate-400 mb-1">Shipping / Fulfillment</label>
                          <input
                            type="number"
                            value={shippingCost}
                            onChange={(e) => setShippingCost(Number(e.target.value))}
                            className="w-full px-3 py-1.5 rounded bg-[#0B0F17] border border-slate-700 font-mono"
                          />
                        </div>
                        <div>
                          <label className="block text-slate-400 mb-1">Platform / Gateway %</label>
                          <input
                            type="number"
                            step="0.5"
                            value={feePct}
                            onChange={(e) => setFeePct(Number(e.target.value))}
                            className="w-full px-3 py-1.5 rounded bg-[#0B0F17] border border-slate-700 font-mono"
                          />
                        </div>
                        <div>
                          <label className="block text-slate-400 mb-1">Target Margin %</label>
                          <input
                            type="number"
                            value={targetMarginPct}
                            onChange={(e) => setTargetMarginPct(Number(e.target.value))}
                            className="w-full px-3 py-1.5 rounded bg-[#0B0F17] border border-slate-700 font-mono"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-3 text-xs">
                        <input
                          type="text"
                          value={supplierName}
                          onChange={(e) => setSupplierName(e.target.value)}
                          placeholder="Partner / Supplier Name"
                          className="px-3 py-1.5 rounded bg-[#0B0F17] border border-slate-700"
                        />
                        <input
                          type="number"
                          value={commissionPct}
                          onChange={(e) => setCommissionPct(Number(e.target.value))}
                          placeholder="Partner Commission %"
                          className="px-3 py-1.5 rounded bg-[#0B0F17] border border-slate-700 font-mono"
                        />
                      </div>

                      <input
                        type="url"
                        value={supplierUrl}
                        onChange={(e) => setSupplierUrl(e.target.value)}
                        placeholder="Supplier / Partner Link URL"
                        className="w-full px-3 py-1.5 text-xs rounded bg-[#0B0F17] border border-slate-700"
                      />

                      <div className="p-4 rounded-lg bg-[#0B0F17] border border-slate-800 grid grid-cols-3 gap-3 text-center">
                        <div>
                          <p className="text-[10px] text-slate-400">Suggested Price</p>
                          <p className="text-sm font-bold font-mono text-white mt-0.5">
                            {formatMoney(calcPreview.suggestedPrice, config.currency)}
                          </p>
                        </div>
                        <div>
                          <p className="text-[10px] text-slate-400">Net Profit / Pair</p>
                          <p className="text-sm font-bold font-mono text-emerald-400 mt-0.5">
                            {formatMoney(calcPreview.netProfit, config.currency)}
                          </p>
                        </div>
                        <div>
                          <p className="text-[10px] text-slate-400">Break-Even ROAS</p>
                          <p className="text-sm font-bold font-mono text-blue-400 mt-0.5">
                            {calcPreview.breakEvenRoas}x
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* External Supplier Feed / JSON / CSV Importer */}
                    <div className="lg:col-span-7 p-5 rounded-xl bg-[#121824] border border-slate-800 space-y-4">
                      <div className="flex items-center gap-2">
                        <DownloadCloud className="w-4 h-4 text-blue-400" />
                        <h3 className="text-sm font-semibold">
                          Automated Supplier Feed & Trending Shoe Importer
                        </h3>
                      </div>

                      <div className="flex gap-2">
                        <input
                          type="url"
                          value={feedUrl}
                          onChange={(e) => setFeedUrl(e.target.value)}
                          placeholder="https://supplier.example.com/shoes.json or .csv"
                          className="flex-1 px-3 py-2 text-xs rounded-lg bg-[#0B0F17] border border-slate-700 text-white"
                        />
                        <button
                          type="button"
                          disabled={importing || !feedUrl.trim()}
                          onClick={() => void handleImportFeed('url')}
                          className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:bg-slate-700 text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
                        >
                          Fetch URL
                        </button>
                      </div>

                      <textarea
                        rows={4}
                        value={rawFeedText}
                        onChange={(e) => setRawFeedText(e.target.value)}
                        placeholder='Paste JSON, CSV (name,style,gender,colorway,costPrice), or raw supplier shoe list...'
                        className="w-full px-3 py-2 text-xs font-mono rounded-lg bg-[#0B0F17] border border-slate-700 text-white"
                      />

                      <div className="flex items-center justify-between gap-3">
                        <span className="text-xs text-blue-300">{importMsg}</span>
                        <button
                          type="button"
                          disabled={importing || !rawFeedText.trim()}
                          onClick={() => void handleImportFeed('raw')}
                          className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
                        >
                          {importing ? 'Parsing...' : 'Parse & Auto-Visual Queue'}
                        </button>
                      </div>

                      {/* Pending Imports Approval Queue */}
                      {supplierImports.filter((i) => i.status === 'pending').length > 0 && (
                        <div className="pt-3 border-t border-slate-800 space-y-2">
                          <p className="text-xs font-semibold text-slate-300">
                            Pending Partner Shoe Approvals
                          </p>
                          {supplierImports
                            .filter((i) => i.status === 'pending')
                            .map((imp) => (
                              <div
                                key={imp.id}
                                className="flex items-center justify-between gap-3 p-2.5 rounded-lg bg-[#0B0F17] border border-slate-800 text-xs"
                              >
                                <div className="min-w-0">
                                  <p className="font-semibold text-white truncate">{imp.name}</p>
                                  <p className="text-slate-400">
                                    {imp.gender} · {imp.style} · Cost{' '}
                                    {formatMoney(imp.costPrice, config.currency)} → Suggest{' '}
                                    {formatMoney(imp.suggestedPrice, config.currency)}
                                  </p>
                                </div>
                                <div className="flex items-center gap-1.5 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => void handleApproveImport(imp)}
                                    className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-medium inline-flex items-center gap-1 cursor-pointer"
                                  >
                                    <Check className="w-3 h-3" />
                                    <span>Approve</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      void updateDoc(doc(db, 'supplierImports', imp.id), {
                                        status: 'rejected',
                                      })
                                    }
                                    className="px-2.5 py-1 rounded bg-slate-800 text-slate-300 hover:text-red-400 cursor-pointer"
                                  >
                                    Reject
                                  </button>
                                </div>
                              </div>
                            ))}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Per-SKU Profit & Break-Even ROAS Table */}
                  <div className="p-5 rounded-xl bg-[#121824] border border-slate-800 overflow-x-auto">
                    <h3 className="text-sm font-semibold mb-3">Catalog Unit Economics & ROAS</h3>
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-800 text-slate-400">
                          <th className="py-2 pr-4">Shoe SKU</th>
                          <th className="py-2 pr-4">Sell Price</th>
                          <th className="py-2 pr-4">Landed Cost</th>
                          <th className="py-2 pr-4">Net Profit</th>
                          <th className="py-2 pr-4">Margin %</th>
                          <th className="py-2 pr-4">Break-Even ROAS</th>
                          <th className="py-2">Partner</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/70">
                        {shoes.map((shoe) => {
                          const econ = economicsMap[shoe.id] || {
                            shoeId: shoe.id,
                            costPrice: Math.round(shoe.price * 0.44),
                            shippingCost: 140,
                            platformFeePercent: 3.5,
                            targetMarginPercent: 42,
                            supplierName: 'KINETIX Foundry',
                            supplierUrl: '',
                            commissionPercent: 8,
                          };
                          const metrics = calculateEconomics(
                            econ.costPrice,
                            econ.shippingCost,
                            econ.platformFeePercent,
                            econ.targetMarginPercent,
                            shoe.price
                          );
                          return (
                            <tr key={shoe.id}>
                              <td className="py-2.5 pr-4 font-medium text-white">{shoe.name}</td>
                              <td className="py-2.5 pr-4 font-mono tabular-nums">
                                {formatMoney(shoe.price, config.currency)}
                              </td>
                              <td className="py-2.5 pr-4 font-mono tabular-nums text-slate-300">
                                {formatMoney(econ.costPrice + econ.shippingCost, config.currency)}
                              </td>
                              <td className="py-2.5 pr-4 font-mono tabular-nums text-emerald-400">
                                {formatMoney(metrics.netProfit, config.currency)}
                              </td>
                              <td className="py-2.5 pr-4 font-mono tabular-nums">
                                {metrics.actualMarginPercent}%
                              </td>
                              <td className="py-2.5 pr-4 font-mono tabular-nums text-blue-300">
                                {metrics.breakEvenRoas}x
                              </td>
                              <td className="py-2.5 text-slate-400">{econ.supplierName}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* TAB 4: ORDERS, PAYMENTS & ABANDONED CARTS */}
              {activeTab === 'orders' && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                  <div className="lg:col-span-8 p-5 rounded-xl bg-[#121824] border border-slate-800 space-y-4">
                    <h3 className="text-sm font-semibold">Orders & Fulfillment ({allOrders.length})</h3>
                    {allOrders.length === 0 ? (
                      <p className="text-xs text-slate-400 py-8 text-center">
                        No customer orders yet. Real orders placed in checkout will appear here live.
                      </p>
                    ) : (
                      <div className="space-y-3 max-h-[500px] overflow-y-auto">
                        {allOrders.map((ord) => (
                          <div
                            key={ord.id}
                            className="p-4 rounded-xl bg-[#0B0F17] border border-slate-800 space-y-2 text-xs"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div>
                                <span className="font-mono font-bold text-white">
                                  #{ord.orderNumber}
                                </span>{' '}
                                <span className="text-slate-400">
                                  · {ord.customerName} ({ord.customerPhone})
                                </span>
                              </div>
                              <span className="font-mono font-bold text-emerald-400">
                                {formatMoney(ord.totalAmount, config.currency)} ({ord.paymentMethod})
                              </span>
                            </div>
                            <p className="text-slate-400">
                              {ord.shippingAddress}, {ord.postalCode}
                            </p>
                            <div className="flex flex-wrap items-center gap-2 pt-1">
                              <select
                                value={ord.paymentStatus}
                                onChange={(e) => {
                                  const nextPaymentStatus = e.target.value as Order['paymentStatus'];
                                  void updateDoc(doc(db, 'orders', ord.id), {
                                    paymentStatus: nextPaymentStatus,
                                    updatedAt: serverTimestamp(),
                                  });
                                  const row = financialSummary.ledgerRows.find((r) => r.orderId === ord.id);
                                  if (nextPaymentStatus === 'paid') {
                                    void emitOwnerAlert(
                                      'finance',
                                      `Money In: #${ord.orderNumber}`,
                                      `Paid ${formatMoney(ord.totalAmount, config.currency)} (${ord.paymentMethod}) · Partner+Fees Out ${formatMoney((row?.partnerAndShipOut ?? 0) + (row?.feesAndCommissionOut ?? 0), config.currency)} · Net Payout ${formatMoney(row?.netOwnerPayout ?? ord.totalAmount, config.currency)}`
                                    );
                                  } else if (nextPaymentStatus === 'refunded') {
                                    void emitOwnerAlert(
                                      'finance',
                                      `Money Out (Refund): #${ord.orderNumber}`,
                                      `Refunded ${formatMoney(ord.totalAmount, config.currency)} to ${ord.customerName}.`
                                    );
                                  }
                                }}
                                className="px-2.5 py-1 rounded bg-[#121824] border border-slate-700 text-xs"
                              >
                                <option value="pending">Payment: Pending</option>
                                <option value="paid">Payment: Paid</option>
                                <option value="refunded">Payment: Refunded</option>
                              </select>

                              <select
                                value={ord.fulfillmentStatus}
                                onChange={(e) => {
                                  const nextFulfillment = e.target.value as FulfillmentStatus;
                                  void updateDoc(doc(db, 'orders', ord.id), {
                                    fulfillmentStatus: nextFulfillment,
                                    updatedAt: serverTimestamp(),
                                  });
                                  if (
                                    nextFulfillment === 'delivered' ||
                                    nextFulfillment === 'cancelled' ||
                                    nextFulfillment === 'shipped'
                                  ) {
                                    void emitOwnerAlert(
                                      'order',
                                      `Order #${ord.orderNumber} ${nextFulfillment.toUpperCase()}`,
                                      `${ord.customerName} · ${formatMoney(ord.totalAmount, config.currency)} marked ${nextFulfillment}.`
                                    );
                                  }
                                }}
                                className="px-2.5 py-1 rounded bg-[#121824] border border-slate-700 text-xs"
                              >
                                {FULFILLMENT_FLOW.map((st) => (
                                  <option key={st} value={st}>
                                    Status: {st}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Abandoned Carts & Payment Methods */}
                  <div className="lg:col-span-4 space-y-4">
                    <div className="p-5 rounded-xl bg-[#121824] border border-slate-800 space-y-3">
                      <div className="flex items-center gap-2">
                        <ShoppingCart className="w-4 h-4 text-amber-400" />
                        <h3 className="text-sm font-semibold">
                          Abandoned Carts ({abandonedCarts.filter((c) => c.items.length > 0).length})
                        </h3>
                      </div>
                      {abandonedCarts.filter((c) => c.items.length > 0).length === 0 ? (
                        <p className="text-xs text-slate-400">No abandoned carts right now.</p>
                      ) : (
                        <div className="space-y-2 max-h-64 overflow-y-auto text-xs">
                          {abandonedCarts
                            .filter((c) => c.items.length > 0)
                            .map((cart) => (
                              <div
                                key={cart.userId}
                                className="p-3 rounded-lg bg-[#0B0F17] border border-slate-800 space-y-1"
                              >
                                <div className="flex justify-between">
                                  <span className="font-medium text-white truncate">
                                    {cart.customerEmail}
                                  </span>
                                  <span className="font-mono text-amber-300">
                                    {formatMoney(cart.subtotal, config.currency)}
                                  </span>
                                </div>
                                <button
                                  type="button"
                                  disabled={Boolean(cart.reminderSent)}
                                  onClick={() =>
                                    void updateDoc(doc(db, 'abandonedCarts', cart.userId), {
                                      reminderSent: true,
                                      updatedAt: serverTimestamp(),
                                    })
                                  }
                                  className="text-[11px] text-blue-400 hover:underline disabled:text-emerald-400 cursor-pointer"
                                >
                                  {cart.reminderSent ? 'Recovery Triggered' : 'Send Recovery Nudge'}
                                </button>
                              </div>
                            ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 5: CUSTOMER INQUIRIES */}
              {activeTab === 'inquiries' && (
                <div className="p-5 rounded-xl bg-[#121824] border border-slate-800 space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold">
                      Customer Inquiries ({inquiries.length})
                    </h3>
                    <span className="text-xs text-blue-400 font-mono">
                      {openInquiriesCount} awaiting response
                    </span>
                  </div>

                  {inquiries.length === 0 ? (
                    <p className="text-xs text-slate-400 py-8 text-center">
                      No customer inquiries yet. Submissions from the Inquiry form appear here live.
                    </p>
                  ) : (
                    <div className="space-y-3 max-h-[540px] overflow-y-auto pr-1">
                      {inquiries.map((inq) => {
                        const draftReply = inquiryReplies[inq.id] ?? inq.adminReply ?? '';
                        return (
                          <div
                            key={inq.id}
                            className="p-4 rounded-xl bg-[#0B0F17] border border-slate-800 space-y-2.5 text-xs"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div>
                                <span className="font-semibold text-white">{inq.customerName}</span>
                                <span className="text-slate-400"> · {inq.contact}</span>
                                <span className="text-blue-400">
                                  {' '}
                                  · {inq.topic}
                                  {inq.shoeName ? ` (${inq.shoeName})` : ''}
                                </span>
                              </div>
                              <select
                                value={inq.status}
                                onChange={(e) =>
                                  void updateDoc(doc(db, 'inquiries', inq.id), {
                                    status: e.target.value as InquiryStatus,
                                    updatedAt: serverTimestamp(),
                                  })
                                }
                                className="px-2.5 py-1 rounded bg-[#121824] border border-slate-700 text-xs text-white"
                              >
                                <option value="new">New</option>
                                <option value="replied">Replied</option>
                                <option value="resolved">Resolved</option>
                              </select>
                            </div>

                            <p className="text-slate-300 leading-relaxed">{inq.message}</p>

                            <div className="flex flex-col sm:flex-row gap-2 pt-1">
                              <input
                                type="text"
                                value={draftReply}
                                onChange={(e) =>
                                  setInquiryReplies((prev) => ({
                                    ...prev,
                                    [inq.id]: e.target.value,
                                  }))
                                }
                                placeholder="Write reply note for customer..."
                                className="flex-1 px-3 py-1.5 rounded-lg bg-[#121824] border border-slate-700 text-xs text-white"
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  void updateDoc(doc(db, 'inquiries', inq.id), {
                                    status: inq.status === 'new' ? 'replied' : inq.status,
                                    adminReply: draftReply.trim(),
                                    updatedAt: serverTimestamp(),
                                  })
                                }
                                className="px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-semibold cursor-pointer whitespace-nowrap shrink-0"
                              >
                                Save Reply
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* TAB 6: OWNER-ONLY CATERING CALCULATOR & BULK GROUP SUPPLY */}
              {activeTab === 'catering' && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                  {/* Admin-Only Bulk Footwear Quote Calculator & Entry Form */}
                  <form
                    onSubmit={(e) => void handleCreateAdminCatering(e)}
                    className="lg:col-span-5 p-5 rounded-xl bg-[#121824] border border-slate-800 space-y-4 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Calculator className="w-4 h-4 text-blue-400" />
                        <h3 className="text-sm font-semibold text-white">
                          Bulk Catering Quote Calculator
                        </h3>
                      </div>
                      <span className="px-2 py-0.5 rounded bg-blue-500/15 text-blue-300 font-semibold text-[11px]">
                        Admin Only
                      </span>
                    </div>

                    <div className="p-3.5 rounded-xl bg-[#0B0F17] border border-slate-800 grid grid-cols-3 gap-2 text-center">
                      <div>
                        <p className="text-[11px] text-slate-400">Tier Discount</p>
                        <p className="font-mono font-bold text-emerald-400 text-sm tabular-nums">
                          {adminCateringQuote.discountPercent}% OFF
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] text-slate-400">Rate / Pair</p>
                        <p className="font-mono font-bold text-white text-sm tabular-nums">
                          {formatMoney(adminCateringQuote.estimatedPerPair, config.currency)}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] text-slate-400">Bulk Total</p>
                        <p className="font-mono font-bold text-blue-400 text-sm tabular-nums">
                          {formatMoney(adminCateringQuote.estimatedTotal, config.currency)}
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-slate-400 mb-1">Organization / Team *</label>
                        <input
                          type="text"
                          required
                          value={catOrgName}
                          onChange={(e) => setCatOrgName(e.target.value)}
                          placeholder="Apex Athletics / School Team"
                          className="w-full px-3 py-2 rounded bg-[#0B0F17] border border-slate-700 text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-slate-400 mb-1">Event Category</label>
                        <select
                          value={catEventType}
                          onChange={(e) => setCatEventType(e.target.value as CateringEventType)}
                          className="w-full px-3 py-2 rounded bg-[#0B0F17] border border-slate-700 text-white"
                        >
                          <option value="Sports Team">Sports Team</option>
                          <option value="School & Institutional">School & Institutional</option>
                          <option value="Corporate Event">Corporate Event</option>
                          <option value="Tournament & Marathon">Tournament & Marathon</option>
                          <option value="Group & Celebration">Group & Celebration</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-slate-400 mb-1">Coordinator Name *</label>
                        <input
                          type="text"
                          required
                          value={catContactName}
                          onChange={(e) => setCatContactName(e.target.value)}
                          placeholder="Coach / Manager Name"
                          className="w-full px-3 py-2 rounded bg-[#0B0F17] border border-slate-700 text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-slate-400 mb-1">Contact Phone / Email *</label>
                        <input
                          type="text"
                          required
                          value={catContactInfo}
                          onChange={(e) => setCatContactInfo(e.target.value)}
                          placeholder="Phone or email"
                          className="w-full px-3 py-2 rounded bg-[#0B0F17] border border-slate-700 text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-slate-400 mb-1">Pair Quantity (5–5000)</label>
                        <input
                          type="number"
                          min={5}
                          max={5000}
                          value={catQty}
                          onChange={(e) => setCatQty(Number(e.target.value))}
                          className="w-full px-3 py-2 rounded bg-[#0B0F17] border border-slate-700 text-white font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-slate-400 mb-1">Target Delivery Date</label>
                        <div className="relative">
                          <Calendar className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5 pointer-events-none" />
                          <input
                            type="date"
                            required
                            value={catDate}
                            onChange={(e) => setCatDate(e.target.value)}
                            className="w-full pl-8 pr-2 py-2 rounded bg-[#0B0F17] border border-slate-700 text-white font-mono"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="block text-slate-400 mb-1">Department</label>
                        <select
                          value={catGender}
                          onChange={(e) =>
                            setCatGender(
                              e.target.value as 'Boys' | 'Girls' | 'Unisex' | 'Mixed Boys & Girls'
                            )
                          }
                          className="w-full px-3 py-2 rounded bg-[#0B0F17] border border-slate-700 text-white"
                        >
                          <option value="Mixed Boys & Girls">Mixed Boys & Girls</option>
                          <option value="Boys">Boys</option>
                          <option value="Girls">Girls</option>
                          <option value="Unisex">Unisex</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-slate-400 mb-1">Shoe Style</label>
                        <select
                          value={catStyle}
                          onChange={(e) =>
                            setCatStyle(e.target.value as ShoeStyle | 'Mixed Performance')
                          }
                          className="w-full px-3 py-2 rounded bg-[#0B0F17] border border-slate-700 text-white"
                        >
                          <option value="Mixed Performance">Mixed Performance</option>
                          <option value="Sneakers">Sneakers</option>
                          <option value="Running">Running</option>
                          <option value="Gym & Training">Gym & Training</option>
                          <option value="Lifestyle">Lifestyle</option>
                          <option value="Court & Athletic">Court & Athletic</option>
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="block text-slate-400 mb-1">Size Breakdown *</label>
                      <input
                        type="text"
                        required
                        value={catSizes}
                        onChange={(e) => setCatSizes(e.target.value)}
                        className="w-full px-3 py-2 rounded bg-[#0B0F17] border border-slate-700 text-white font-mono"
                      />
                    </div>

                    <div>
                      <label className="block text-slate-400 mb-1 flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-slate-400" />
                        <span>Delivery City / Venue *</span>
                      </label>
                      <input
                        type="text"
                        required
                        value={catLocation}
                        onChange={(e) => setCatLocation(e.target.value)}
                        placeholder="Kochi Stadium / Bengaluru"
                        className="w-full px-3 py-2 rounded bg-[#0B0F17] border border-slate-700 text-white"
                      />
                    </div>

                    <div>
                      <label className="block text-slate-400 mb-1">Billing / Budget Notes</label>
                      <textarea
                        rows={2}
                        value={catNotes}
                        onChange={(e) => setCatNotes(e.target.value)}
                        placeholder="GST invoice terms, colorway lock, split dispatch..."
                        className="w-full px-3 py-2 rounded bg-[#0B0F17] border border-slate-700 text-white"
                      />
                    </div>

                    {catMsg && <p className="text-blue-400">{catMsg}</p>}

                    <button
                      type="submit"
                      disabled={catSubmitting}
                      className="w-full py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white font-semibold flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Layers className="w-4 h-4" />
                      <span>
                        {catSubmitting ? 'Saving Quote...' : 'Save Bulk Catering Quote'}
                      </span>
                    </button>
                  </form>

                  {/* Catering Leads & Bulk Fulfillment Queue */}
                  <div className="lg:col-span-7 p-5 rounded-xl bg-[#121824] border border-slate-800 space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-semibold">
                        Footwear Catering & Group Orders ({cateringRequests.length})
                      </h3>
                      <span className="text-xs text-blue-400 font-mono">
                        {openCateringCount} new lead(s)
                      </span>
                    </div>

                    {cateringRequests.length === 0 ? (
                      <p className="text-xs text-slate-400 py-8 text-center">
                        No bulk catering quotes recorded yet. Use the Admin calculator to create and track team or event shoe orders.
                      </p>
                    ) : (
                      <div className="space-y-3 max-h-[600px] overflow-y-auto pr-1">
                        {cateringRequests.map((req) => {
                          const draftNote = cateringNotes[req.id] ?? req.adminNotes ?? '';
                          return (
                            <div
                              key={req.id}
                              className="p-4 rounded-xl bg-[#0B0F17] border border-slate-800 space-y-2.5 text-xs"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div>
                                  <span className="font-semibold text-white">
                                    {req.organizationName}
                                  </span>
                                  <span className="text-blue-400"> · {req.eventType}</span>
                                  <span className="text-slate-400">
                                    {' '}
                                    · {req.contactName} ({req.contactInfo})
                                  </span>
                                </div>
                                <div className="flex items-center gap-2">
                                  <span className="font-mono font-bold text-emerald-400 tabular-nums">
                                    {req.quantity} pairs ·{' '}
                                    {formatMoney(req.estimatedTotal, config.currency)}
                                  </span>
                                  <select
                                    value={req.status}
                                    onChange={(e) =>
                                      void updateDoc(doc(db, 'cateringRequests', req.id), {
                                        status: e.target.value as CateringStatus,
                                        updatedAt: serverTimestamp(),
                                      })
                                    }
                                    className="px-2.5 py-1 rounded bg-[#121824] border border-slate-700 text-xs text-white"
                                  >
                                    <option value="new">New</option>
                                    <option value="quoted">Quoted</option>
                                    <option value="confirmed">Confirmed</option>
                                    <option value="fulfilled">Fulfilled</option>
                                    <option value="cancelled">Cancelled</option>
                                  </select>
                                </div>
                              </div>

                              <p className="text-slate-300">
                                {req.preferredGender} · {req.preferredStyle} · Sizes: {req.sizeBreakdown}
                              </p>
                              <p className="text-slate-400">
                                Event Date: <span className="font-mono text-slate-200">{req.eventDate}</span>{' '}
                                · Location: {req.deliveryLocation}
                                {req.budgetNotes ? ` · Notes: ${req.budgetNotes}` : ''}
                              </p>

                              <div className="flex flex-col sm:flex-row gap-2 pt-1">
                                <input
                                  type="text"
                                  value={draftNote}
                                  onChange={(e) =>
                                    setCateringNotes((prev) => ({
                                      ...prev,
                                      [req.id]: e.target.value,
                                    }))
                                  }
                                  placeholder="Coordinator note or quote adjustment..."
                                  className="flex-1 px-3 py-1.5 rounded-lg bg-[#121824] border border-slate-700 text-xs text-white"
                                />
                                <button
                                  type="button"
                                  onClick={() =>
                                    void updateDoc(doc(db, 'cateringRequests', req.id), {
                                      status: req.status === 'new' ? 'quoted' : req.status,
                                      adminNotes: draftNote.trim(),
                                      updatedAt: serverTimestamp(),
                                    })
                                  }
                                  className="px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-semibold cursor-pointer whitespace-nowrap shrink-0"
                                >
                                  Save Catering Note
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* TAB 7: BRAND & STORE CONFIGURATOR 2027+ */}
              {activeTab === 'config' && (
                <form
                  onSubmit={(e) => void handleSaveConfig(e)}
                  className="p-6 rounded-xl bg-[#121824] border border-slate-800 space-y-5"
                >
                  <h3 className="text-base font-bold font-display">
                    Future-Ready Brand, Policies & Security Configurator (2027+)
                  </h3>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                    <div>
                      <label className="block text-slate-400 mb-1">Brand Name</label>
                      <input
                        type="text"
                        value={draftConfig.brandName}
                        onChange={(e) =>
                          setDraftConfig((c) => ({ ...c, brandName: e.target.value }))
                        }
                        className="w-full px-3 py-2 rounded bg-[#0B0F17] border border-slate-700 text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-400 mb-1">Currency</label>
                      <select
                        value={draftConfig.currency}
                        onChange={(e) =>
                          setDraftConfig((c) => ({
                            ...c,
                            currency: e.target.value as 'INR' | 'USD',
                          }))
                        }
                        className="w-full px-3 py-2 rounded bg-[#0B0F17] border border-slate-700 text-white"
                      >
                        <option value="INR">INR (₹)</option>
                        <option value="USD">USD ($)</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-slate-400 mb-1">Storefront Layout</label>
                      <select
                        value={draftConfig.layoutMode}
                        onChange={(e) =>
                          setDraftConfig((c) => ({
                            ...c,
                            layoutMode: e.target.value as 'editorial' | 'grid-first',
                          }))
                        }
                        className="w-full px-3 py-2 rounded bg-[#0B0F17] border border-slate-700 text-white"
                      >
                        <option value="editorial">Editorial Spotlight + Showcase</option>
                        <option value="grid-first">Catalog Grid First</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                    <div>
                      <label className="block text-slate-400 mb-1">Brand Origin Story</label>
                      <textarea
                        rows={3}
                        value={draftConfig.originStory}
                        onChange={(e) =>
                          setDraftConfig((c) => ({ ...c, originStory: e.target.value }))
                        }
                        className="w-full px-3 py-2 rounded bg-[#0B0F17] border border-slate-700 text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-400 mb-1">Brand USP</label>
                      <textarea
                        rows={3}
                        value={draftConfig.usp}
                        onChange={(e) => setDraftConfig((c) => ({ ...c, usp: e.target.value }))}
                        className="w-full px-3 py-2 rounded bg-[#0B0F17] border border-slate-700 text-white"
                      />
                    </div>
                  </div>

                  {/* Launch Countdown & Automatic Go-Live Controller */}
                  <div className="p-4 rounded-xl bg-[#0B0F17] border border-slate-800 space-y-4 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <Timer className="w-4 h-4 text-blue-400" />
                        <h4 className="text-sm font-semibold text-white">
                          Launch Countdown & Automatic Go-Live
                        </h4>
                      </div>
                      <div className="flex items-center gap-2">
                        {(['live', 'pre-launch'] as LaunchMode[]).map((mode) => (
                          <button
                            key={mode}
                            type="button"
                            onClick={() =>
                              setDraftConfig((c) => ({
                                ...c,
                                launchMode: mode,
                                launchAt:
                                  mode === 'pre-launch' && !c.launchAt
                                    ? new Date(Date.now() + 3600 * 1000).toISOString()
                                    : mode === 'live'
                                      ? null
                                      : c.launchAt,
                              }))
                            }
                            className={`px-3 py-1.5 rounded-lg border font-semibold cursor-pointer ${
                              (draftConfig.launchMode || 'live') === mode
                                ? mode === 'live'
                                  ? 'bg-emerald-600 border-emerald-600 text-white'
                                  : 'bg-blue-600 border-blue-600 text-white'
                                : 'bg-[#121824] border-slate-700 text-slate-400'
                            }`}
                          >
                            {mode === 'live' ? 'Live Shopping Mode' : 'Pre-Launch Countdown'}
                          </button>
                        ))}
                        {config.launchMode === 'pre-launch' && (
                          <button
                            type="button"
                            onClick={() => void onTriggerGoLive()}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold cursor-pointer"
                          >
                            <Rocket className="w-3.5 h-3.5" />
                            <span>Go-Live Now</span>
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div>
                        <label className="block text-slate-400 mb-1">
                          Target Launch Date & Time
                        </label>
                        <input
                          type="datetime-local"
                          value={toLocalDateTimeInput(draftConfig.launchAt)}
                          onChange={(e) => {
                            const val = e.target.value;
                            setDraftConfig((c) => ({
                              ...c,
                              launchAt: val ? new Date(val).toISOString() : null,
                            }));
                          }}
                          className="w-full px-3 py-2 rounded bg-[#121824] border border-slate-700 text-white font-mono"
                        />
                        <div className="flex flex-wrap gap-1.5 mt-2">
                          {[
                            { label: '+1 Min', ms: 60_000 },
                            { label: '+1 Hour', ms: 3_600_000 },
                            { label: '+24 Hours', ms: 86_400_000 },
                          ].map((preset) => (
                            <button
                              key={preset.label}
                              type="button"
                              onClick={() =>
                                setDraftConfig((c) => ({
                                  ...c,
                                  launchMode: 'pre-launch',
                                  launchAt: new Date(Date.now() + preset.ms).toISOString(),
                                }))
                              }
                              className="px-2 py-1 rounded bg-[#121824] border border-slate-700 hover:border-blue-500 text-[11px] text-slate-300 cursor-pointer"
                            >
                              {preset.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div>
                        <label className="block text-slate-400 mb-1">Pre-Launch Headline</label>
                        <input
                          type="text"
                          maxLength={140}
                          value={draftConfig.launchTitle || ''}
                          onChange={(e) =>
                            setDraftConfig((c) => ({ ...c, launchTitle: e.target.value }))
                          }
                          placeholder="2027 Studio Collection Drop"
                          className="w-full px-3 py-2 rounded bg-[#121824] border border-slate-700 text-white"
                        />
                      </div>

                      <div>
                        <label className="block text-slate-400 mb-1">Pre-Launch Subtitle</label>
                        <textarea
                          rows={2}
                          maxLength={400}
                          value={draftConfig.launchSubtitle || ''}
                          onChange={(e) =>
                            setDraftConfig((c) => ({ ...c, launchSubtitle: e.target.value }))
                          }
                          placeholder="Unlocked across all devices when timer hits zero."
                          className="w-full px-3 py-2 rounded bg-[#121824] border border-slate-700 text-white"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Enabled Payment Methods */}
                  <div className="space-y-2 text-xs">
                    <label className="block text-slate-400">Active Checkout Payment Gateways</label>
                    <div className="flex flex-wrap gap-2">
                      {ALL_PAYMENT_METHODS.map((pm) => {
                        const enabled = draftConfig.paymentMethods.includes(pm);
                        return (
                          <button
                            key={pm}
                            type="button"
                            onClick={() =>
                              setDraftConfig((c) => {
                                const next = enabled
                                  ? c.paymentMethods.filter((m) => m !== pm)
                                  : [...c.paymentMethods, pm];
                                return {
                                  ...c,
                                  paymentMethods: next.length > 0 ? next : [pm],
                                };
                              })
                            }
                            className={`px-3 py-1.5 rounded-lg border font-medium cursor-pointer ${
                              enabled
                                ? 'bg-blue-600 border-blue-600 text-white'
                                : 'bg-[#0B0F17] border-slate-700 text-slate-400'
                            }`}
                          >
                            {pm}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Campaign Banner + Countdown */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs items-end">
                    <div className="md:col-span-2">
                      <label className="flex items-center gap-2 text-slate-300 mb-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={draftConfig.bannerEnabled}
                          onChange={(e) =>
                            setDraftConfig((c) => ({ ...c, bannerEnabled: e.target.checked }))
                          }
                        />
                        <span>Enable Top Campaign Banner & Countdown</span>
                      </label>
                      <input
                        type="text"
                        value={draftConfig.bannerTitle}
                        onChange={(e) =>
                          setDraftConfig((c) => ({ ...c, bannerTitle: e.target.value }))
                        }
                        className="w-full px-3 py-2 rounded bg-[#0B0F17] border border-slate-700 text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-400 mb-1">Banner Countdown (Hours)</label>
                      <input
                        type="number"
                        min={0}
                        value={bannerHours}
                        onChange={(e) => setBannerHours(Number(e.target.value))}
                        className="w-full px-3 py-2 rounded bg-[#0B0F17] border border-slate-700 text-white font-mono"
                      />
                    </div>
                  </div>

                  {/* Store Policies */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                    <div>
                      <label className="block text-slate-400 mb-1">Shipping Policy (EN)</label>
                      <textarea
                        rows={3}
                        value={draftConfig.shippingPolicyEn}
                        onChange={(e) =>
                          setDraftConfig((c) => ({ ...c, shippingPolicyEn: e.target.value }))
                        }
                        className="w-full px-3 py-2 rounded bg-[#0B0F17] border border-slate-700 text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-400 mb-1">Returns Policy (EN)</label>
                      <textarea
                        rows={3}
                        value={draftConfig.returnsPolicyEn}
                        onChange={(e) =>
                          setDraftConfig((c) => ({ ...c, returnsPolicyEn: e.target.value }))
                        }
                        className="w-full px-3 py-2 rounded bg-[#0B0F17] border border-slate-700 text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-400 mb-1">Privacy Policy (EN)</label>
                      <textarea
                        rows={3}
                        value={draftConfig.privacyPolicyEn}
                        onChange={(e) =>
                          setDraftConfig((c) => ({ ...c, privacyPolicyEn: e.target.value }))
                        }
                        className="w-full px-3 py-2 rounded bg-[#0B0F17] border border-slate-700 text-white"
                      />
                    </div>
                  </div>

                  {/* Rotate Admin PIN */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs items-end pt-2 border-t border-slate-800">
                    <div>
                      <label className="block text-slate-400 mb-1">
                        Update Admin PIN (4–8 digits, optional)
                      </label>
                      <input
                        type="password"
                        inputMode="numeric"
                        value={newPin}
                        onChange={(e) => setNewPin(e.target.value)}
                        placeholder="Leave blank to keep current PIN"
                        className="w-full px-3 py-2 rounded bg-[#0B0F17] border border-slate-700 text-white font-mono"
                      />
                    </div>
                    <div className="md:col-span-2 flex items-center justify-between gap-3">
                      <span className="text-emerald-400">{configMsg}</span>
                      <button
                        type="submit"
                        className="px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold cursor-pointer"
                      >
                        Save Live Store Configuration
                      </button>
                    </div>
                  </div>
                </form>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
};
