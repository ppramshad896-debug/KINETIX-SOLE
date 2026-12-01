import React, { useEffect, useState } from 'react';
import { CheckCircle2, Minus, Plus, ShieldCheck, ShoppingBag, Trash2, X } from 'lucide-react';
import type { User } from 'firebase/auth';
import type { CartItem, Language, Order, PaymentMethod, Shoe, StoreConfig, UserProfile } from '../types';
import { t } from '../i18n';
import { formatMoney } from '../utils/shoeVisual';
import { ShoeImage } from './ShoeImage';

interface CartDrawerProps {
  isOpen: boolean;
  initialStep?: 'bag' | 'checkout';
  items: CartItem[];
  allShoes: Shoe[];
  config: StoreConfig;
  lang: Language;
  authUser: User | null;
  userProfile?: UserProfile | null;
  onClose: () => void;
  onUpdateQty: (shoeId: string, size: string, delta: number) => void;
  onRemoveItem: (shoeId: string, size: string) => void;
  onAddToBag: (shoe: Shoe, size: string) => void;
  onPlaceOrder: (payload: {
    customerName: string;
    customerPhone: string;
    shippingAddress: string;
    postalCode: string;
    paymentMethod: PaymentMethod;
  }) => Promise<Order>;
  onOpenAuth: () => void;
  onResendVerification: () => Promise<void>;
  onRefreshVerification: () => Promise<void>;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({
  isOpen,
  initialStep = 'bag',
  items,
  allShoes,
  config,
  lang,
  authUser,
  userProfile,
  onClose,
  onUpdateQty,
  onRemoveItem,
  onAddToBag,
  onPlaceOrder,
  onOpenAuth,
  onResendVerification,
  onRefreshVerification,
}) => {
  const [step, setStep] = useState<'bag' | 'checkout' | 'confirmed'>(initialStep);
  const [customerName, setCustomerName] = useState(userProfile?.displayName || authUser?.displayName || '');
  const [customerPhone, setCustomerPhone] = useState(userProfile?.phone || '');
  const [shippingAddress, setShippingAddress] = useState(userProfile?.defaultAddress || '');
  const [postalCode, setPostalCode] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(config.paymentMethods[0] || 'UPI');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    setConfirmedOrder(null);
    if (!customerName && (userProfile?.displayName || authUser?.displayName)) {
      setCustomerName(userProfile?.displayName || authUser?.displayName || '');
    }
    if (!customerPhone && userProfile?.phone) {
      setCustomerPhone(userProfile.phone);
    }
    if (!shippingAddress && userProfile?.defaultAddress) {
      setShippingAddress(userProfile.defaultAddress);
    }
    if (initialStep === 'checkout' && items.length > 0) {
      setStep('checkout');
    } else {
      setStep('bag');
    }
  }, [isOpen, initialStep, userProfile]);

  if (!isOpen) return null;

  const totalPairs = items.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
  const bundleDiscount = totalPairs >= 2 ? Math.round(subtotal * 0.1) : 0;
  const afterDiscount = subtotal - bundleDiscount;
  const shippingFee =
    afterDiscount === 0 || afterDiscount >= config.freeShippingThreshold
      ? 0
      : config.standardShippingFee;
  const totalAmount = afterDiscount + shippingFee;

  const upsellCandidates = allShoes
    .filter((s) => s.status === 'active' && !items.some((i) => i.shoeId === s.id))
    .slice(0, 2);

  const handleCheckoutStart = () => {
    setError('');
    if (!authUser) {
      onOpenAuth();
      return;
    }
    if (!customerName && authUser.displayName) {
      setCustomerName(authUser.displayName);
    }
    setStep('checkout');
  };

  const handleConfirmOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!authUser) {
      onOpenAuth();
      return;
    }
    if (!authUser.emailVerified) {
      setError(t(lang, 'verifyEmailBanner'));
      return;
    }
    if (
      customerName.trim().length < 2 ||
      customerPhone.trim().length < 6 ||
      shippingAddress.trim().length < 8 ||
      postalCode.trim().length < 4
    ) {
      setError('Please complete full name, phone number, delivery address, and postal code.');
      return;
    }
    setSubmitting(true);
    try {
      const order = await onPlaceOrder({
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        shippingAddress: shippingAddress.trim(),
        postalCode: postalCode.trim(),
        paymentMethod,
      });
      setConfirmedOrder(order);
      setStep('confirmed');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to place order.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-sm">
      <div className="w-full max-w-lg bg-white text-slate-950 h-full flex flex-col shadow-2xl border-l border-slate-200">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="w-5 h-5 text-slate-900" />
            <h2 className="text-lg font-bold font-display">
              {step === 'checkout'
                ? t(lang, 'checkoutTitle')
                : step === 'confirmed'
                  ? t(lang, 'orderConfirmed')
                  : t(lang, 'cartTitle')}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => {
              setStep('bag');
              onClose();
            }}
            aria-label={t(lang, 'close')}
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {step === 'confirmed' && confirmedOrder ? (
            <div className="p-6 rounded-xl bg-[#F6F6F3] border border-slate-200 space-y-4">
              <div className="flex items-center gap-3 text-emerald-700">
                <CheckCircle2 className="w-6 h-6 shrink-0" />
                <div>
                  <p className="text-xs font-medium uppercase tracking-wider">
                    {t(lang, 'confirmedLabel')}
                  </p>
                  <h3 className="text-lg font-bold font-display text-slate-950">
                    {t(lang, 'orderNumberPrefix')}
                    {confirmedOrder.orderNumber}
                  </h3>
                </div>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                {t(lang, 'trackingCodeLabel')}:{' '}
                <span className="font-mono font-semibold text-slate-900">{confirmedOrder.trackingCode}</span>
                <br />
                {t(lang, 'paymentMethod')}:{' '}
                <span className="font-semibold text-slate-900">{confirmedOrder.paymentMethod}</span>
              </p>
              <div className="pt-3 border-t border-slate-200 flex items-center justify-between text-sm font-semibold">
                <span>{t(lang, 'total')}</span>
                <span className="font-mono tabular-nums">
                  {formatMoney(confirmedOrder.totalAmount, config.currency)}
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setStep('bag');
                  onClose();
                }}
                className="w-full py-2.5 rounded-lg bg-slate-950 text-white text-xs font-medium hover:bg-slate-800 cursor-pointer"
              >
                {t(lang, 'continueExploring')}
              </button>
            </div>
          ) : items.length === 0 ? (
            <div className="py-16 text-center space-y-3">
              <ShoppingBag className="w-10 h-10 text-slate-300 mx-auto" />
              <p className="text-sm text-slate-500">{t(lang, 'cartEmpty')}</p>
            </div>
          ) : step === 'bag' ? (
            <>
              {/* Free shipping bar */}
              <div className="p-3.5 rounded-lg bg-[#F6F6F3] border border-slate-200 text-xs text-slate-700">
                {afterDiscount >= config.freeShippingThreshold ? (
                  <span className="font-medium text-emerald-700">
                    {t(lang, 'freeShippingUnlocked')}
                  </span>
                ) : (
                  <span>
                    {t(lang, 'freeShippingMorePrefix')}{' '}
                    <span className="font-mono font-semibold">
                      {formatMoney(config.freeShippingThreshold - afterDiscount, config.currency)}
                    </span>{' '}
                    {t(lang, 'freeShippingMoreSuffix')}
                  </span>
                )}
              </div>

              {/* Cart Items */}
              <div className="space-y-3">
                {items.map((item) => (
                  <div
                    key={`${item.shoeId}-${item.size}`}
                    className="flex gap-3.5 p-3 rounded-xl border border-slate-200 bg-white"
                  >
                    <div className="w-20 h-16 rounded-lg overflow-hidden shrink-0 bg-[#EAE9E4]">
                      <ShoeImage src={item.imageUrl} alt={item.name} className="w-full h-full" />
                    </div>
                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="flex items-start justify-between gap-2">
                        <h4 className="text-sm font-semibold text-slate-950 truncate">{item.name}</h4>
                        <button
                          type="button"
                          onClick={() => onRemoveItem(item.shoeId, item.size)}
                          aria-label={`Remove ${item.name}`}
                          className="text-slate-400 hover:text-red-600 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                      <p className="text-xs text-slate-500">
                        {item.gender} · {item.size}
                      </p>
                      <div className="flex items-center justify-between pt-1">
                        <div className="inline-flex items-center border border-slate-200 rounded-md">
                          <button
                            type="button"
                            onClick={() => onUpdateQty(item.shoeId, item.size, -1)}
                            className="p-1.5 text-slate-600 hover:text-slate-950 cursor-pointer"
                            aria-label="Decrease quantity"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="px-2.5 text-xs font-mono tabular-nums">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => onUpdateQty(item.shoeId, item.size, 1)}
                            className="p-1.5 text-slate-600 hover:text-slate-950 cursor-pointer"
                            aria-label="Increase quantity"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                        <span className="text-sm font-semibold font-mono tabular-nums">
                          {formatMoney(item.unitPrice * item.quantity, config.currency)}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Bundle Upsell */}
              {upsellCandidates.length > 0 && (
                <div className="pt-4 border-t border-slate-200 space-y-2.5">
                  <p className="text-xs font-semibold text-slate-800">{t(lang, 'bundleTitle')}</p>
                  {upsellCandidates.map((u) => {
                    const sz = u.sizes.find((s) => s.stock > 0)?.size || u.sizes[0]?.size || '';
                    return (
                      <div
                        key={u.id}
                        className="flex items-center gap-3 p-2.5 rounded-lg bg-[#F6F6F3] border border-slate-200"
                      >
                        <div className="w-14 h-11 rounded overflow-hidden bg-[#EAE9E4] shrink-0">
                          <ShoeImage src={u.imageUrl} alt={u.name} className="w-full h-full" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-semibold text-slate-900 truncate">{u.name}</p>
                          <p className="text-[11px] font-mono tabular-nums text-slate-600">
                            {formatMoney(u.price, config.currency)} · {sz}
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={!sz}
                          onClick={() => sz && onAddToBag(u, sz)}
                          className="px-2.5 py-1.5 rounded-md bg-slate-950 text-white text-[11px] font-medium hover:bg-blue-700 cursor-pointer"
                        >
                          {t(lang, 'addPlus')}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          ) : (
            <form id="checkout-form" onSubmit={(e) => void handleConfirmOrder(e)} className="space-y-4">
              {authUser && !authUser.emailVerified && (
                <div className="p-3.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-2">
                  <p>{t(lang, 'verifyEmailBanner')}</p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => void onResendVerification()}
                      className="px-2.5 py-1 rounded bg-amber-900 text-white font-medium cursor-pointer"
                    >
                      {t(lang, 'resendVerification')}
                    </button>
                    <button
                      type="button"
                      onClick={() => void onRefreshVerification()}
                      className="px-2.5 py-1 rounded border border-amber-900 text-amber-900 font-medium cursor-pointer"
                    >
                      {t(lang, 'refreshVerification')}
                    </button>
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  {t(lang, 'fullName')}
                </label>
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-slate-950"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  {t(lang, 'phone')}
                </label>
                <input
                  type="tel"
                  required
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="+91 98765 43210"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-slate-950"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  {t(lang, 'address')}
                </label>
                <textarea
                  rows={2}
                  required
                  value={shippingAddress}
                  onChange={(e) => setShippingAddress(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-slate-950"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  {t(lang, 'postalCode')}
                </label>
                <input
                  type="text"
                  required
                  value={postalCode}
                  onChange={(e) => setPostalCode(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-slate-950"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  {t(lang, 'paymentMethod')}
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {config.paymentMethods.map((pm) => (
                    <button
                      key={pm}
                      type="button"
                      onClick={() => setPaymentMethod(pm)}
                      className={`py-2 px-3 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                        paymentMethod === pm
                          ? 'bg-slate-950 text-white border-slate-950'
                          : 'bg-white text-slate-700 border-slate-200 hover:border-slate-400'
                      }`}
                    >
                      {pm}
                    </button>
                  ))}
                </div>
              </div>

              {error && <p className="text-xs text-red-600">{error}</p>}
            </form>
          )}
        </div>

        {/* Footer Totals */}
        {items.length > 0 && step !== 'confirmed' && (
          <div className="p-6 border-t border-slate-200 bg-[#F6F6F3] space-y-3">
            <div className="space-y-1.5 text-xs text-slate-600">
              <div className="flex justify-between">
                <span>{t(lang, 'subtotal')}</span>
                <span className="font-mono tabular-nums">{formatMoney(subtotal, config.currency)}</span>
              </div>
              {bundleDiscount > 0 && (
                <div className="flex justify-between text-emerald-700 font-medium">
                  <span>{t(lang, 'bundleSavings')} (10%)</span>
                  <span className="font-mono tabular-nums">
                    -{formatMoney(bundleDiscount, config.currency)}
                  </span>
                </div>
              )}
              <div className="flex justify-between">
                <span>{t(lang, 'shippingFee')}</span>
                <span className="font-mono tabular-nums">
                  {shippingFee === 0 ? t(lang, 'free') : formatMoney(shippingFee, config.currency)}
                </span>
              </div>
              <div className="flex justify-between pt-2 border-t border-slate-200 text-sm font-bold text-slate-950">
                <span>{t(lang, 'total')}</span>
                <span className="font-mono tabular-nums">
                  {formatMoney(totalAmount, config.currency)}
                </span>
              </div>
            </div>

            {step === 'bag' ? (
              <button
                type="button"
                onClick={handleCheckoutStart}
                className="w-full py-3 px-4 rounded-xl bg-slate-950 hover:bg-blue-700 text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                {t(lang, 'checkoutNow')}
              </button>
            ) : (
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setStep('bag')}
                  className="px-4 py-3 rounded-xl border border-slate-300 text-xs font-medium text-slate-700 hover:bg-white cursor-pointer"
                >
                  {t(lang, 'backLabel')}
                </button>
                <button
                  type="submit"
                  form="checkout-form"
                  disabled={submitting}
                  className="flex-1 py-3 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:bg-slate-400 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>{submitting ? t(lang, 'confirmingOrder') : t(lang, 'placeOrder')}</span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
