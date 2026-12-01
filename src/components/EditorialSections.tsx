import React, { useState } from 'react';
import { ChevronDown, HelpCircle, ShieldCheck } from 'lucide-react';
import type { User } from 'firebase/auth';
import type { Language, ShoeGender, StoreConfig } from '../types';
import { t } from '../i18n';

interface EditorialSectionsProps {
  config: StoreConfig;
  lang: Language;
  authUser: User | null;
  vipJoined: boolean;
  onJoinVip: (preferredGender: ShoeGender) => Promise<void>;
  onOpenAuth: () => void;
  onOpenInquiry: () => void;
}

const FAQ_ITEMS_EN = [
  {
    q: 'Why does KINETIX SOLE sell only closed-toe shoes and zero slippers or sandals?',
    a: 'Every KINETIX SOLE chassis is engineered around heel lockdown, structured arch alignment, and multi-surface outsole geometry for boys and girls. Focusing exclusively on sneakers, running, gym, lifestyle, and court shoes guarantees uncompromised support.',
  },
  {
    q: 'How should I pick UK shoe sizes for Boys and Girls silhouettes?',
    a: 'All silhouettes follow standardized UK footwear lasts. Running and Sprint models fit true to athletic length; if you wear thick cushioned socks for court or gym sessions, your regular UK size gives locked-in midfoot stability.',
  },
  {
    q: 'How does the automatic 10% Bundle Discount work?',
    a: 'Whenever your Footwear Bag holds two or more pairs across any boys, girls, or unisex shoe style, a 10% Bundle Savings discount applies automatically before checkout.',
  },
  {
    q: 'Are size exchanges and returns supported if a fit feels slightly tight?',
    a: 'Yes. Unworn shoes in original studio packaging qualify for zero-fee size exchanges or returns within 14 days of delivery.',
  },
];

const FAQ_ITEMS_ML = [
  {
    q: 'എന്തുകൊണ്ടാണ് KINETIX SOLE ചെരിപ്പുകളില്ലാതെ ഷൂസുകൾ മാത്രം വിൽക്കുന്നത്?',
    a: 'ആൺകുട്ടികൾക്കും പെൺകുട്ടികൾക്കും മികച്ച ആർച്ച് സപ്പോർട്ടും ഗ്രിപ്പും നൽകുന്ന സ്നീക്കറുകൾ, റണ്ണിംഗ്, ജിം, ലൈഫ്‌സ്റ്റൈൽ, കോർട്ട് ഷൂസുകളിൽ മാത്രമാണ് ഞങ്ങൾ ശ്രദ്ധ കേന്ദ്രീകരിക്കുന്നത്.',
  },
  {
    q: 'ബോയ്‌സ് & ഗേൾസ് ഷൂസുകളുടെ UK സൈസ് എങ്ങനെ തിരഞ്ഞെടുക്കാം?',
    a: 'എല്ലാ ഷൂസുകളും സ്റ്റാൻഡേർഡ് UK അളവുകൾ പാലിക്കുന്നു. നിങ്ങളുടെ സാധാരണ UK സൈസ് തിരഞ്ഞെടുക്കാം.',
  },
  {
    q: '10% ബണ്ടിൽ കിഴിവ് എങ്ങനെയാണ് ലഭിക്കുക?',
    a: 'നിങ്ങളുടെ ബാഗിൽ രണ്ടോ അതിലധികമോ ജോഡി ഷൂസുകൾ ചേർക്കുമ്പോൾ ചെക്കൗട്ടിൽ 10% കിഴിവ് തനിയെ ലഭിക്കും.',
  },
  {
    q: 'സൈസ് മാറണമെങ്കിൽ എക്സ്ചേഞ്ച് സൗകര്യം ഉണ്ടോ?',
    a: 'ഉണ്ട്. ഉപയോഗിക്കാത്ത ഷൂസുകൾ ഡെലിവറി കഴിഞ്ഞ് 14 ദിവസത്തിനകം സൗജന്യമായി സൈസ് മാറ്റാവുന്നതാണ്.',
  },
];

export const EditorialSections: React.FC<EditorialSectionsProps> = ({
  config,
  lang,
  authUser,
  vipJoined,
  onJoinVip,
  onOpenAuth,
  onOpenInquiry,
}) => {
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [preferredGender, setPreferredGender] = useState<ShoeGender>('Unisex');
  const [vipBusy, setVipBusy] = useState(false);
  const [vipError, setVipError] = useState('');
  const [activePolicy, setActivePolicy] = useState<'shipping' | 'returns' | 'privacy'>('shipping');

  const faqs = lang === 'ml' ? FAQ_ITEMS_ML : FAQ_ITEMS_EN;

  const handleVipClick = async () => {
    setVipError('');
    if (!authUser) {
      onOpenAuth();
      return;
    }
    if (!authUser.emailVerified) {
      setVipError(t(lang, 'verifyEmailBanner'));
      return;
    }
    setVipBusy(true);
    try {
      await onJoinVip(preferredGender);
    } catch (err) {
      setVipError(err instanceof Error ? err.message : 'Unable to join right now.');
    } finally {
      setVipBusy(false);
    }
  };

  const policyText =
    activePolicy === 'shipping'
      ? lang === 'ml'
        ? config.shippingPolicyMl
        : config.shippingPolicyEn
      : activePolicy === 'returns'
        ? lang === 'ml'
          ? config.returnsPolicyMl
          : config.returnsPolicyEn
        : lang === 'ml'
          ? config.privacyPolicyMl
          : config.privacyPolicyEn;

  return (
    <div className="bg-[#F6F6F3] text-slate-950 border-t border-slate-200">
      {/* Brand Origin Story + FAQ Accordion */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12">
        <div className="lg:col-span-5 space-y-5">
          <p className="text-xs font-medium text-blue-700 tracking-wide">{config.brandName}</p>
          <h2 className="text-2xl sm:text-3xl font-bold font-display tracking-tight text-balance">
            {t(lang, 'originTitle')}
          </h2>
          <p className="text-sm text-slate-700 leading-relaxed">{config.originStory}</p>
          <p className="text-xs font-medium text-slate-500 pt-2 border-t border-slate-200">
            {config.usp}
          </p>
        </div>

        <div className="lg:col-span-7 space-y-3">
          <h3 className="text-lg font-bold font-display text-slate-950 mb-4">{t(lang, 'faqTitle')}</h3>
          {faqs.map((item, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div
                key={idx}
                className="rounded-xl bg-white border border-slate-200 overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                  className="w-full flex items-center justify-between gap-4 px-5 py-4 text-left text-sm font-semibold text-slate-950 hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  <span>{item.q}</span>
                  <ChevronDown
                    className={`w-4 h-4 text-slate-500 shrink-0 transition-transform duration-200 ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="px-5 pb-4 text-xs sm:text-sm text-slate-600 leading-relaxed border-t border-slate-100 pt-3">
                    {item.a}
                  </div>
                )}
              </div>
            );
          })}
          <div className="pt-2 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white border border-slate-200 px-5 py-4">
            <div className="text-xs text-slate-600">
              <span className="font-semibold text-slate-950 block">{t(lang, 'inquiryTitle')}</span>
              <span>{t(lang, 'inquirySubtitle')}</span>
            </div>
            <button
              type="button"
              onClick={onOpenInquiry}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-950 hover:bg-blue-700 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <HelpCircle className="w-3.5 h-3.5" />
              <span>{t(lang, 'inquirySubmit')}</span>
            </button>
          </div>
        </div>
      </section>

      {/* VIP Early Access Join Card */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-14">
        <div className="rounded-2xl bg-[#0B0F17] text-white p-7 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-7 space-y-2">
            <h3 className="text-xl sm:text-2xl font-bold font-display text-balance">
              {t(lang, 'vipTitle')}
            </h3>
            <p className="text-xs sm:text-sm text-slate-300 max-w-xl">{t(lang, 'vipSubtitle')}</p>
            {vipError && <p className="text-xs text-amber-300 pt-1">{vipError}</p>}
          </div>

          <div className="lg:col-span-5 flex flex-wrap items-center gap-3 lg:justify-end">
            <select
              value={preferredGender}
              onChange={(e) => setPreferredGender(e.target.value as ShoeGender)}
              aria-label="Preferred footwear collection"
              className="px-3 py-2.5 text-xs font-medium bg-white/10 border border-white/20 rounded-lg text-white focus:outline-none"
            >
              <option value="Unisex" className="text-slate-900">
                {t(lang, 'unisex')}
              </option>
              <option value="Boys" className="text-slate-900">
                {t(lang, 'boys')}
              </option>
              <option value="Girls" className="text-slate-900">
                {t(lang, 'girls')}
              </option>
            </select>

            <button
              type="button"
              disabled={vipBusy || vipJoined}
              onClick={() => void handleVipClick()}
              className="px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:bg-emerald-700 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {vipJoined
                ? t(lang, 'vipJoined')
                : authUser
                  ? vipBusy
                    ? 'Saving...'
                    : t(lang, 'vipButton')
                  : `${t(lang, 'signIn')} & ${t(lang, 'vipButton')}`}
            </button>
          </div>
        </div>
      </section>

      {/* Shipping, Returns & Privacy Policies */}
      <section
        id="policies"
        className="bg-white border-t border-slate-200 py-14"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="w-5 h-5 text-blue-600" />
              <h2 className="text-xl sm:text-2xl font-bold font-display">
                {t(lang, 'policiesTitle')}
              </h2>
            </div>

            <div className="flex items-center gap-1 p-1 rounded-lg bg-[#F6F6F3] border border-slate-200">
              {(['shipping', 'returns', 'privacy'] as const).map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setActivePolicy(key)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activePolicy === key
                      ? 'bg-slate-950 text-white'
                      : 'text-slate-600 hover:text-slate-950'
                  }`}
                >
                  {key === 'shipping'
                    ? t(lang, 'shippingPolicy')
                    : key === 'returns'
                      ? t(lang, 'returnsPolicy')
                      : t(lang, 'privacyPolicy')}
                </button>
              ))}
            </div>
          </div>

          <div className="p-6 rounded-xl bg-[#F6F6F3] border border-slate-200 text-sm text-slate-700 leading-relaxed">
            {policyText}
          </div>
        </div>
      </section>
    </div>
  );
};
