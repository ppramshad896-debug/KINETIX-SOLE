import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Heart,
  HelpCircle,
  LogOut,
  Package,
  Ruler,
  Save,
  ShieldCheck,
  ShoppingBag,
  Trash2,
  User as UserIcon,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type { Inquiry, Language, Order, Shoe, StoreConfig, UserProfile } from '../types';
import { t } from '../i18n';
import { formatMoney } from '../utils/shoeVisual';
import { ShoeImage } from './ShoeImage';

export type ProfileTab = 'account' | 'orders' | 'favorites' | 'help';

interface UserProfileModalProps {
  isOpen: boolean;
  initialTab?: ProfileTab;
  authUser: User | null;
  profile: UserProfile | null;
  orders: Order[];
  favoriteShoes: Shoe[];
  userInquiries: Inquiry[];
  config: StoreConfig;
  lang: Language;
  onChangeLang: (next: Language) => void;
  onResendVerification: () => Promise<void>;
  onRefreshVerification: () => Promise<void>;
  onSignIn: () => void;
  onRegister: () => void;
  onSignOut: () => Promise<void>;
  onCancelOrder: (orderId: string) => Promise<void>;
  onToggleFavorite: (shoeId: string) => void;
  onSelectShoe: (shoe: Shoe) => void;
  onAddToBag: (shoe: Shoe, size: string) => void;
  onOpenInquiries: () => void;
  onClose: () => void;
}

const UK_SIZES = ['UK 3', 'UK 4', 'UK 5', 'UK 6', 'UK 7', 'UK 8', 'UK 9', 'UK 10', 'UK 11'];

export const UserProfileModal: React.FC<UserProfileModalProps> = ({
  isOpen,
  initialTab = 'account',
  authUser,
  profile,
  orders,
  favoriteShoes,
  userInquiries,
  config,
  lang,
  onChangeLang,
  onResendVerification,
  onRefreshVerification,
  onSignIn,
  onRegister,
  onSignOut,
  onCancelOrder,
  onToggleFavorite,
  onSelectShoe,
  onAddToBag,
  onOpenInquiries,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<ProfileTab>(initialTab);
  const [displayName, setDisplayName] = useState('');
  const [phone, setPhone] = useState('');
  const [defaultAddress, setDefaultAddress] = useState('');
  const [preferredSize, setPreferredSize] = useState('UK 7');
  const [prefLang, setPrefLang] = useState<Language>(lang);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setActiveTab(initialTab);
  }, [isOpen, initialTab]);

  useEffect(() => {
    if (!isOpen || !authUser) return;
    setDisplayName(profile?.displayName || authUser.displayName || '');
    setPhone(profile?.phone || '');
    setDefaultAddress(profile?.defaultAddress || '');
    setPreferredSize(profile?.preferredSize || 'UK 7');
    setPrefLang(profile?.language || lang);
    setSavedNotice(false);
    setError('');
  }, [isOpen, authUser, profile, lang]);

  if (!isOpen) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authUser) return;
    setError('');
    setSavedNotice(false);
    const cleanName = displayName.trim();
    if (cleanName.length < 1 || cleanName.length > 100) {
      setError('Display name must be between 1 and 100 characters.');
      return;
    }

    setSaving(true);
    try {
      const ref = doc(db, 'users', authUser.uid);
      const snap = await getDoc(ref);
      const mutableFields = {
        displayName: cleanName.slice(0, 100),
        phone: phone.trim().slice(0, 30),
        defaultAddress: defaultAddress.trim().slice(0, 400),
        preferredSize: preferredSize.slice(0, 16),
        language: prefLang,
        updatedAt: serverTimestamp(),
      };

      if (snap.exists()) {
        await updateDoc(ref, mutableFields);
      } else {
        await setDoc(ref, {
          uid: authUser.uid,
          email: (authUser.email || '').slice(0, 160),
          role: 'customer',
          favorites: [],
          ...mutableFields,
          createdAt: serverTimestamp(),
        });
      }

      onChangeLang(prefLang);
      setSavedNotice(true);
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.UPDATE, `users/${authUser.uid}`);
      } catch (wrapped) {
        setError(wrapped instanceof Error ? wrapped.message : 'Unable to save profile.');
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={t(lang, 'profileTitle')}
    >
      <div className="w-full max-w-2xl max-h-[90vh] overflow-hidden rounded-2xl bg-white text-slate-950 border border-slate-200 shadow-2xl flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-white">
          <div className="flex items-center gap-2.5 min-w-0">
            <UserIcon className="w-5 h-5 text-blue-600 shrink-0" />
            <div className="min-w-0">
              <h2 className="text-base font-bold font-display truncate">{t(lang, 'profileTitle')}</h2>
              <p className="text-[11px] text-slate-500 truncate">
                {authUser ? authUser.email : t(lang, 'profileSubtitle')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t(lang, 'close')}
            className="p-2 rounded-lg text-slate-400 hover:text-slate-950 hover:bg-slate-100 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 4 Dedicated Profile Section Tabs: Account, Orders, Favorites, Help Center */}
        <div className="flex items-center gap-1.5 px-6 py-2.5 border-b border-slate-200 bg-[#F6F6F3] overflow-x-auto">
          {(
            [
              { id: 'account' as const, label: t(lang, 'profileTabAccount'), icon: UserIcon },
              {
                id: 'orders' as const,
                label: `${t(lang, 'profileTabOrders')} (${orders.length})`,
                icon: Package,
              },
              {
                id: 'favorites' as const,
                label: `${t(lang, 'profileTabFavorites')} (${favoriteShoes.length})`,
                icon: Heart,
              },
              { id: 'help' as const, label: t(lang, 'profileTabHelp'), icon: HelpCircle },
            ]
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'bg-slate-950 text-white'
                    : 'bg-white text-slate-700 border border-slate-200 hover:border-slate-400'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Tab Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {/* TAB 1: ACCOUNT & EMAIL DETAILS */}
          {activeTab === 'account' && (
            <div className="space-y-5">
              {!authUser ? (
                <div className="p-6 rounded-xl bg-[#F6F6F3] border border-slate-200 space-y-4 text-center">
                  <UserIcon className="w-8 h-8 text-blue-600 mx-auto" />
                  <div className="space-y-1">
                    <h3 className="text-sm font-bold text-slate-950">{t(lang, 'account')}</h3>
                    <p className="text-xs text-slate-600 max-w-md mx-auto">
                      {t(lang, 'signInProfilePrompt')}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onSignIn();
                      }}
                      className="px-5 py-2.5 rounded-lg bg-slate-950 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer"
                    >
                      {t(lang, 'signIn')}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onRegister();
                      }}
                      className="px-5 py-2.5 rounded-lg bg-white border border-slate-300 hover:border-slate-900 text-slate-900 text-xs font-semibold cursor-pointer"
                    >
                      {t(lang, 'register')}
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  {/* Logged-In Email & Sign Out */}
                  <div className="p-4 rounded-xl bg-[#F6F6F3] border border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div className="space-y-0.5 min-w-0">
                      <p className="font-mono text-slate-900 font-semibold truncate">{authUser.email}</p>
                      <p
                        className={`inline-flex items-center gap-1.5 font-semibold ${
                          authUser.emailVerified ? 'text-emerald-700' : 'text-amber-700'
                        }`}
                      >
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>
                          {authUser.emailVerified
                            ? t(lang, 'emailVerifiedBadge')
                            : t(lang, 'emailUnverifiedBadge')}
                        </span>
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {!authUser.emailVerified && (
                        <>
                          <button
                            type="button"
                            onClick={() => void onResendVerification()}
                            className="px-2.5 py-1.5 rounded-md bg-amber-900 text-white font-medium cursor-pointer"
                          >
                            {t(lang, 'resendVerification')}
                          </button>
                          <button
                            type="button"
                            onClick={() => void onRefreshVerification()}
                            className="px-2.5 py-1.5 rounded-md border border-amber-900 text-amber-900 font-medium cursor-pointer"
                          >
                            {t(lang, 'refreshVerification')}
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          void onSignOut().then(() => onClose());
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-white border border-slate-300 hover:text-red-700 text-slate-800 font-medium cursor-pointer"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        <span>{t(lang, 'signOut')}</span>
                      </button>
                    </div>
                  </div>

                  {/* Editable Customer Preferences */}
                  <form onSubmit={(e) => void handleSave(e)} className="space-y-3.5">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        {t(lang, 'fullName')}
                      </label>
                      <input
                        type="text"
                        required
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-slate-950"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          {t(lang, 'phone')}
                        </label>
                        <input
                          type="tel"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="+91 98765 43210"
                          className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-slate-950"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          {t(lang, 'preferredShoeSize')}
                        </label>
                        <select
                          value={preferredSize}
                          onChange={(e) => setPreferredSize(e.target.value)}
                          className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-slate-950"
                        >
                          {UK_SIZES.map((sz) => (
                            <option key={sz} value={sz}>
                              {sz}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        {t(lang, 'defaultAddressLabel')}
                      </label>
                      <textarea
                        rows={2}
                        value={defaultAddress}
                        onChange={(e) => setDefaultAddress(e.target.value)}
                        placeholder="House/Apartment, Street, City, State, PIN"
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-slate-950"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        {lang === 'ml' ? 'ഭാഷ / Language' : 'Language / ഭാഷ'}
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        {(['en', 'ml'] as Language[]).map((code) => (
                          <button
                            key={code}
                            type="button"
                            onClick={() => setPrefLang(code)}
                            className={`py-2 px-3 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                              prefLang === code
                                ? 'bg-slate-950 text-white border-slate-950'
                                : 'bg-white text-slate-700 border-slate-300 hover:border-slate-500'
                            }`}
                          >
                            {code === 'en' ? 'English' : 'മലയാളം'}
                          </button>
                        ))}
                      </div>
                    </div>

                    {savedNotice && (
                      <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                        <span>{t(lang, 'profileSaved')}</span>
                      </div>
                    )}
                    {error && <p className="text-xs text-red-600">{error}</p>}

                    <button
                      type="submit"
                      disabled={saving}
                      className="w-full py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:bg-slate-400 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      <Save className="w-4 h-4" />
                      <span>{saving ? t(lang, 'savingProfile') : t(lang, 'saveProfile')}</span>
                    </button>
                  </form>
                </>
              )}
            </div>
          )}

          {/* TAB 2: ORDERS & TRACKING */}
          {activeTab === 'orders' && (
            <div className="space-y-4">
              {!authUser ? (
                <div className="py-10 text-center space-y-3 border border-dashed border-slate-300 rounded-xl bg-[#F6F6F3]">
                  <p className="text-xs text-slate-600 max-w-xs mx-auto">
                    {t(lang, 'signInOrdersPrompt')}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onSignIn();
                    }}
                    className="px-5 py-2 rounded-lg bg-slate-950 text-white text-xs font-semibold cursor-pointer"
                  >
                    {t(lang, 'signIn')}
                  </button>
                </div>
              ) : orders.length === 0 ? (
                <div className="py-10 text-center border border-dashed border-slate-300 rounded-xl bg-[#F6F6F3]">
                  <Package className="w-7 h-7 text-slate-400 mx-auto mb-2" />
                  <p className="text-xs text-slate-600">{t(lang, 'noOrdersYet')}</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {orders.map((order) => (
                    <div
                      key={order.id}
                      className="p-4 rounded-xl border border-slate-200 bg-[#F6F6F3] space-y-2.5 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="font-mono font-bold text-slate-950">
                            {t(lang, 'orderNumberPrefix')}
                            {order.orderNumber}
                          </span>
                          <span className="text-slate-500">
                            {' '}
                            · {order.paymentMethod} ({order.paymentStatus})
                          </span>
                        </div>
                        <span className="font-semibold text-blue-700 uppercase font-mono">
                          {order.fulfillmentStatus}
                        </span>
                      </div>

                      <div className="space-y-1 border-t border-slate-200 pt-2">
                        {order.items.map((item, idx) => (
                          <div
                            key={`${item.shoeId}-${item.size}-${idx}`}
                            className="flex justify-between text-slate-700"
                          >
                            <span>
                              {item.name} ({item.size}) × {item.quantity}
                            </span>
                            <span className="font-mono tabular-nums">
                              {formatMoney(item.unitPrice * item.quantity, config.currency)}
                            </span>
                          </div>
                        ))}
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200">
                        <span className="font-mono text-slate-600">
                          {t(lang, 'trackingCodeLabel')}: {order.trackingCode}
                        </span>
                        <div className="flex items-center gap-3">
                          <span className="font-bold font-mono tabular-nums text-slate-950">
                            {t(lang, 'total')}: {formatMoney(order.totalAmount, config.currency)}
                          </span>
                          {order.fulfillmentStatus === 'placed' && (
                            <button
                              type="button"
                              onClick={() => void onCancelOrder(order.id)}
                              className="px-2.5 py-1 rounded border border-red-200 text-red-700 hover:bg-red-50 font-medium cursor-pointer"
                            >
                              {t(lang, 'cancelOrder')}
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: FAVORITES / WISHLIST */}
          {activeTab === 'favorites' && (
            <div className="space-y-4">
              {favoriteShoes.length === 0 ? (
                <div className="py-10 px-4 text-center border border-dashed border-slate-300 rounded-xl bg-[#F6F6F3] space-y-2">
                  <Heart className="w-7 h-7 text-slate-400 mx-auto" />
                  <p className="text-xs text-slate-600 max-w-sm mx-auto">
                    {t(lang, 'favoritesEmpty')}
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {favoriteShoes.map((shoe) => {
                    const defaultSize =
                      shoe.sizes.find((s) => s.stock > 0)?.size || shoe.sizes[0]?.size || '';
                    return (
                      <div
                        key={shoe.id}
                        className="flex flex-wrap sm:flex-nowrap items-center gap-3.5 p-3.5 rounded-xl bg-[#F6F6F3] border border-slate-200"
                      >
                        <div
                          onClick={() => {
                            onClose();
                            onSelectShoe(shoe);
                          }}
                          className="w-20 h-16 rounded-lg overflow-hidden bg-[#EAE9E4] shrink-0 cursor-pointer"
                        >
                          <ShoeImage src={shoe.imageUrl} alt={shoe.name} className="w-full h-full" />
                        </div>
                        <div className="flex-1 min-w-0 space-y-0.5">
                          <p className="text-[11px] text-slate-500">
                            {shoe.gender} · {shoe.style}
                          </p>
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onSelectShoe(shoe);
                            }}
                            className="text-sm font-semibold text-slate-950 hover:text-blue-700 truncate block text-left w-full cursor-pointer"
                          >
                            {shoe.name}
                          </button>
                          <p className="text-xs font-mono tabular-nums font-semibold text-slate-800">
                            {formatMoney(shoe.price, config.currency)}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            disabled={!defaultSize}
                            onClick={() => defaultSize && onAddToBag(shoe, defaultSize)}
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-950 hover:bg-blue-700 disabled:bg-slate-300 text-white text-xs font-semibold cursor-pointer"
                          >
                            <ShoppingBag className="w-3.5 h-3.5" />
                            <span>{t(lang, 'addToBag')}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onToggleFavorite(shoe.id)}
                            aria-label={`Remove ${shoe.name} from favorites`}
                            className="p-2 rounded-lg border border-slate-300 text-slate-500 hover:text-red-600 hover:border-red-300 bg-white cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 4: HELP CENTER (SIZING, POLICIES & INQUIRY SUPPORT) */}
          {activeTab === 'help' && (
            <div className="space-y-4 text-xs">
              <div className="p-4 rounded-xl bg-[#F6F6F3] border border-slate-200 space-y-2">
                <div className="flex items-center gap-2 font-bold text-slate-950 text-sm">
                  <Ruler className="w-4 h-4 text-blue-600" />
                  <span>{t(lang, 'helpSizingTitle')}</span>
                </div>
                <p className="text-slate-700 leading-relaxed">{t(lang, 'helpSizingDesc')}</p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 font-mono text-[11px] text-slate-700">
                  <div className="p-2 rounded-lg bg-white border border-slate-200">UK 3–4 · Youth</div>
                  <div className="p-2 rounded-lg bg-white border border-slate-200">UK 5–6 · Junior</div>
                  <div className="p-2 rounded-lg bg-white border border-slate-200">UK 7–8 · Standard</div>
                  <div className="p-2 rounded-lg bg-white border border-slate-200">UK 9–11 · Extended</div>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-[#F6F6F3] border border-slate-200 space-y-2.5">
                <div className="flex items-center gap-2 font-bold text-slate-950 text-sm">
                  <ShieldCheck className="w-4 h-4 text-blue-600" />
                  <span>{t(lang, 'helpPoliciesSummaryTitle')}</span>
                </div>
                <div className="space-y-2 text-slate-700 leading-relaxed">
                  <p>
                    <strong className="text-slate-950">{t(lang, 'shippingPolicy')}:</strong>{' '}
                    {lang === 'ml' ? config.shippingPolicyMl : config.shippingPolicyEn}
                  </p>
                  <p>
                    <strong className="text-slate-950">{t(lang, 'returnsPolicy')}:</strong>{' '}
                    {lang === 'ml' ? config.returnsPolicyMl : config.returnsPolicyEn}
                  </p>
                  <p>
                    <strong className="text-slate-950">{t(lang, 'privacyPolicy')}:</strong>{' '}
                    {lang === 'ml' ? config.privacyPolicyMl : config.privacyPolicyEn}
                  </p>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-white border border-slate-200 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-bold text-slate-950">
                      {t(lang, 'helpSupportTitle')}
                    </h3>
                    <p className="text-slate-600 mt-0.5">{t(lang, 'inquirySubtitle')}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenInquiries();
                    }}
                    className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold cursor-pointer whitespace-nowrap shrink-0"
                  >
                    {t(lang, 'navInquiry')}
                  </button>
                </div>

                {authUser && userInquiries.length > 0 && (
                  <div className="pt-3 border-t border-slate-200 space-y-2">
                    <p className="font-semibold text-slate-800">{t(lang, 'inquiryHistoryTitle')}</p>
                    {userInquiries.slice(0, 3).map((inq) => (
                      <div
                        key={inq.id}
                        className="p-2.5 rounded-lg bg-[#F6F6F3] border border-slate-200 space-y-1"
                      >
                        <div className="flex justify-between font-medium text-slate-900">
                          <span>{inq.topic}</span>
                          <span className="font-mono uppercase text-blue-700">{inq.status}</span>
                        </div>
                        <p className="text-slate-600 line-clamp-2">{inq.message}</p>
                        {inq.adminReply && (
                          <p className="text-emerald-800 bg-emerald-50 border border-emerald-200 rounded px-2 py-1">
                            {inq.adminReply}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
