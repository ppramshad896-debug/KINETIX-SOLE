import React from 'react';
import { Package, Truck, X } from 'lucide-react';
import type { User } from 'firebase/auth';
import type { Language, Order } from '../types';
import { t } from '../i18n';
import { formatMoney } from '../utils/shoeVisual';

interface OrdersModalProps {
  isOpen: boolean;
  orders: Order[];
  currency: 'INR' | 'USD';
  lang: Language;
  authUser: User | null;
  onClose: () => void;
  onCancelOrder: (orderId: string) => Promise<void>;
  onOpenAuth: () => void;
}

const STEPS = ['placed', 'confirmed', 'packed', 'shipped', 'delivered'] as const;

export const OrdersModal: React.FC<OrdersModalProps> = ({
  isOpen,
  orders,
  currency,
  lang,
  authUser,
  onClose,
  onCancelOrder,
  onOpenAuth,
}) => {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={t(lang, 'orderHistoryTitle')}
    >
      <div className="w-full max-w-3xl max-h-[88vh] overflow-y-auto rounded-2xl bg-white text-slate-950 shadow-2xl border border-slate-200">
        <div className="sticky top-0 bg-white z-10 flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <div className="flex items-center gap-2.5">
            <Truck className="w-5 h-5 text-blue-600" />
            <h2 className="text-lg font-bold font-display">{t(lang, 'orderHistoryTitle')}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t(lang, 'close')}
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          {!authUser ? (
            <div className="py-12 text-center space-y-3">
              <p className="text-sm text-slate-600">{t(lang, 'signInOrdersPrompt')}</p>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenAuth();
                }}
                className="px-4 py-2 rounded-lg bg-slate-950 text-white text-xs font-semibold hover:bg-blue-700 cursor-pointer"
              >
                {t(lang, 'signIn')}
              </button>
            </div>
          ) : orders.length === 0 ? (
            <div className="py-12 text-center space-y-2 border border-dashed border-slate-300 rounded-xl">
              <Package className="w-8 h-8 text-slate-300 mx-auto" />
              <p className="text-sm text-slate-500">{t(lang, 'noOrdersYet')}</p>
            </div>
          ) : (
            orders.map((order) => {
              const stepIdx = STEPS.indexOf(
                order.fulfillmentStatus as (typeof STEPS)[number]
              );
              return (
                <div
                  key={order.id}
                  className="p-5 rounded-xl border border-slate-200 bg-[#F6F6F3] space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-bold font-mono text-slate-950">
                        {t(lang, 'orderNumberPrefix')}
                        {order.orderNumber}
                      </p>
                      <p className="text-xs text-slate-500">
                        {t(lang, 'trackingCodeLabel')}:{' '}
                        <span className="font-mono text-slate-800">{order.trackingCode}</span> ·{' '}
                        {order.paymentMethod} ({order.paymentStatus})
                      </p>
                    </div>
                    <div className="text-right">
                      <span className="text-base font-bold font-mono tabular-nums text-slate-950">
                        {formatMoney(order.totalAmount, currency)}
                      </span>
                      <p className="text-xs font-medium capitalize text-blue-700">
                        {order.fulfillmentStatus}
                      </p>
                    </div>
                  </div>

                  {order.fulfillmentStatus !== 'cancelled' && (
                    <div className="grid grid-cols-5 gap-1.5 pt-1">
                      {STEPS.map((st, idx) => (
                        <div key={st} className="space-y-1">
                          <div
                            className={`h-1.5 rounded-full ${
                              idx <= stepIdx ? 'bg-blue-600' : 'bg-slate-200'
                            }`}
                          />
                          <p className="text-[10px] capitalize text-slate-600 truncate">{st}</p>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="space-y-1.5 pt-2 border-t border-slate-200/80 text-xs">
                    {order.items.map((item, idx) => (
                      <div key={idx} className="flex justify-between text-slate-700">
                        <span>
                          {item.name} ({item.size}) × {item.quantity}
                        </span>
                        <span className="font-mono tabular-nums">
                          {formatMoney(item.unitPrice * item.quantity, currency)}
                        </span>
                      </div>
                    ))}
                  </div>

                  {order.fulfillmentStatus === 'placed' && (
                    <div className="pt-1 flex justify-end">
                      <button
                        type="button"
                        onClick={() => void onCancelOrder(order.id)}
                        className="px-3 py-1.5 rounded-lg border border-red-200 text-red-700 hover:bg-red-50 text-xs font-medium cursor-pointer"
                      >
                        {t(lang, 'cancelOrder')}
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
