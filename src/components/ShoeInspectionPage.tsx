import React, { useEffect, useRef, useState } from 'react';
import { motion, useScroll, useTransform } from 'motion/react';
import { ArrowLeft, Check, Compass, Heart, HelpCircle, Layers, ShoppingBag, Star, Zap } from 'lucide-react';
import type { User } from 'firebase/auth';
import type { Language, Review, Shoe } from '../types';
import { t } from '../i18n';
import { formatMoney, resolveShoePalette } from '../utils/shoeVisual';
import { InteractiveShoe3DStage } from './InteractiveShoe3DStage';
import { CountdownTimer, ShoeImage } from './ShoeImage';

interface ShoeInspectionPageProps {
  shoe: Shoe;
  allShoes: Shoe[];
  reviews: Review[];
  currency: 'INR' | 'USD';
  lang: Language;
  authUser: User | null;
  favoriteIds: string[];
  onToggleFavorite: (shoeId: string) => void;
  onBack: () => void;
  onExploreMore: () => void;
  onAddToBag: (shoe: Shoe, size: string) => void;
  onBuyNow: (shoe: Shoe, size: string) => void;
  onInquireShoe: (shoe: Shoe) => void;
  onSelectShoePage: (shoe: Shoe) => void;
  onSubmitReview: (payload: {
    shoeId: string;
    rating: number;
    title: string;
    comment: string;
    fitFeedback: 'Runs Small' | 'True to Size' | 'Runs Large';
  }) => Promise<void>;
  onOpenAuth: () => void;
}

export const ShoeInspectionPage: React.FC<ShoeInspectionPageProps> = ({
  shoe,
  allShoes,
  reviews,
  currency,
  lang,
  authUser,
  favoriteIds,
  onToggleFavorite,
  onBack,
  onExploreMore,
  onAddToBag,
  onBuyNow,
  onInquireShoe,
  onSelectShoePage,
  onSubmitReview,
  onOpenAuth,
}) => {
  const isDynamicSlot = shoe.id.startsWith('slot_') || shoe.price <= 0;
  const [selectedSize, setSelectedSize] = useState('');
  const [activeSwatch, setActiveSwatch] = useState(shoe.colorway);
  const [addedFeedback, setAddedFeedback] = useState(false);

  const [rating, setRating] = useState(5);
  const [reviewTitle, setReviewTitle] = useState('');
  const [reviewComment, setReviewComment] = useState('');
  const [fitFeedback, setFitFeedback] = useState<'Runs Small' | 'True to Size' | 'Runs Large'>(
    'True to Size'
  );
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewError, setReviewError] = useState('');

  // Scroll-driven editorial zoom-in references (Upper Weave & Midsole Core chapters)
  const upperSectionRef = useRef<HTMLDivElement | null>(null);
  const midsoleSectionRef = useRef<HTMLDivElement | null>(null);

  const { scrollYProgress: upperProgress } = useScroll({
    target: upperSectionRef,
    offset: ['start end', 'end start'],
  });
  const upperScale = useTransform(upperProgress, [0, 0.48, 1], [1.0, 1.38, 1.1]);
  const upperTranslateX = useTransform(upperProgress, [0, 0.48, 1], [0, -24, 0]);
  const upperRotate = useTransform(upperProgress, [0, 0.5, 1], [-4, 2, -2]);

  const { scrollYProgress: midsoleProgress } = useScroll({
    target: midsoleSectionRef,
    offset: ['start end', 'end start'],
  });
  const midsoleScale = useTransform(midsoleProgress, [0, 0.48, 1], [1.02, 1.42, 1.12]);
  const midsoleTranslateY = useTransform(midsoleProgress, [0, 0.48, 1], [18, -28, 8]);
  const midsoleRotate = useTransform(midsoleProgress, [0, 0.5, 1], [5, -2, 3]);

  useEffect(() => {
    const first = shoe.sizes.find((s) => s.stock > 0)?.size || shoe.sizes[0]?.size || '';
    setSelectedSize(first);
    setActiveSwatch(shoe.colorway);
    setAddedFeedback(false);
    setReviewError('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [shoe.id, shoe.colorway]);

  const palette = resolveShoePalette(activeSwatch, shoe.style);
  const shoeReviews = reviews.filter((r) => r.shoeId === shoe.id);
  const avgRating =
    shoeReviews.length > 0
      ? (shoeReviews.reduce((sum, r) => sum + r.rating, 0) / shoeReviews.length).toFixed(1)
      : null;

  const fallbackBundles = allShoes
    .filter((s) => s.id !== shoe.id && s.status === 'active')
    .slice(0, 2);

  const handleAdd = () => {
    if (isDynamicSlot || !selectedSize) return;
    onAddToBag({ ...shoe, colorway: activeSwatch }, selectedSize);
    setAddedFeedback(true);
    window.setTimeout(() => setAddedFeedback(false), 1600);
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isDynamicSlot) return;
    setReviewError('');
    if (!authUser) {
      onOpenAuth();
      return;
    }
    if (!authUser.emailVerified) {
      setReviewError(t(lang, 'verifyEmailBanner'));
      return;
    }
    if (reviewTitle.trim().length < 2 || reviewComment.trim().length < 5) {
      setReviewError('Please enter a review title and at least 5 characters of feedback.');
      return;
    }
    setSubmittingReview(true);
    try {
      await onSubmitReview({
        shoeId: shoe.id,
        rating,
        title: reviewTitle.trim(),
        comment: reviewComment.trim(),
        fitFeedback,
      });
      setReviewTitle('');
      setReviewComment('');
    } catch (err) {
      setReviewError(err instanceof Error ? err.message : 'Unable to publish review.');
    } finally {
      setSubmittingReview(false);
    }
  };

  return (
    <div className="bg-[#070A10] text-white">
      {/* DARK EDITORIAL STUDIO HERO STAGE (Reference Showcase Style 00:19–00:27) */}
      <section className="relative overflow-hidden py-8 lg:py-12 border-b border-white/10">
        {/* Dynamic Color-Reactive Radial Studio Glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 left-1/3 w-[560px] h-[560px] rounded-full blur-[140px] opacity-25 transition-colors duration-700"
          style={{ backgroundColor: palette.upperPrimary }}
        />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 space-y-8">
          {/* Top Breadcrumb Bar */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-2 text-xs font-semibold text-slate-300 hover:text-white cursor-pointer whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>{t(lang, 'backToStorefront')}</span>
            </button>

            <div className="flex items-center gap-3 text-xs font-mono text-slate-400">
              <span>{shoe.brandLine}</span>
              <span aria-hidden="true">·</span>
              <span>{shoe.gender}</span>
              <span aria-hidden="true">·</span>
              <span>{shoe.style}</span>
              {shoe.buyerPlan && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-blue-300">{shoe.buyerPlan}</span>
                </>
              )}
            </div>
          </div>

          <div className="flex gap-4 lg:gap-8 items-stretch">
            {/* Vertical Brand Tag Rail (00:19–00:27 Editorial Styling) */}
            <div className="hidden md:flex flex-col items-center justify-between py-2 select-none shrink-0 border-r border-white/10 pr-4">
              <span
                className="text-[11px] font-mono tracking-[0.28em] text-slate-400 uppercase"
                style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}
              >
                {t(lang, 'verticalBrandTag')}
              </span>
              <span className="text-[10px] font-mono text-blue-400">01 / STUDIO</span>
            </div>

            {/* Hero 3D Stage + Contiguous Studio Purchase Module */}
            <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
              <div className="lg:col-span-7 space-y-4">
                <motion.div
                  animate={{ y: [0, -7, 0] }}
                  transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut' }}
                >
                  <InteractiveShoe3DStage
                    name={shoe.name}
                    style={shoe.style}
                    gender={shoe.gender}
                    colorway={shoe.colorway}
                    swatches={shoe.colorSwatches}
                    imageUrl={shoe.imageUrl}
                    specs={shoe.specs}
                    theme="dark"
                    autoTourDefault={true}
                    lang={lang}
                    onSwatchChange={setActiveSwatch}
                  />
                </motion.div>
              </div>

              <div className="lg:col-span-5 space-y-5">
                <div className="space-y-2">
                  <p className="text-xs font-mono uppercase tracking-[0.2em] text-blue-400">
                    {shoe.brandLine} · {shoe.gender}
                  </p>
                  <h1 className="text-3xl sm:text-5xl font-bold font-display leading-[1.03] tracking-tight text-balance">
                    {shoe.name}
                  </h1>
                  <p className="text-sm font-mono text-slate-300">{activeSwatch}</p>
                </div>

                {!isDynamicSlot ? (
                  <div className="flex flex-wrap items-baseline gap-3">
                    <span className="text-3xl font-bold font-mono tabular-nums text-white">
                      {formatMoney(shoe.price, currency)}
                    </span>
                    {shoe.regularPrice > shoe.price && (
                      <span className="text-base font-mono tabular-nums text-slate-500 line-through">
                        {formatMoney(shoe.regularPrice, currency)}
                      </span>
                    )}
                    {shoe.offerEndsAt && (
                      <span className="text-amber-300 font-medium">
                        <CountdownTimer endsAt={shoe.offerEndsAt} label={shoe.offerLabel} />
                      </span>
                    )}
                  </div>
                ) : (
                  <p className="text-xs font-mono text-blue-300 border border-blue-500/30 bg-blue-500/10 rounded-lg px-3.5 py-2.5">
                    {t(lang, 'dynamicSlotNotice')}
                  </p>
                )}

                <p className="text-sm text-slate-300 leading-relaxed">{shoe.description}</p>

                {/* UK Size Matrix for Active Live Shoes */}
                {!isDynamicSlot && (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-200">{t(lang, 'selectSize')}</span>
                      {selectedSize && (
                        <span className="font-mono tabular-nums text-slate-400">
                          {shoe.sizes.find((s) => s.size === selectedSize)?.stock ?? 0}{' '}
                          {t(lang, 'pairsReady')}
                        </span>
                      )}
                    </div>
                    <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                      {shoe.sizes.map((sz) => {
                        const disabled = sz.stock <= 0;
                        const active = selectedSize === sz.size;
                        return (
                          <button
                            key={sz.size}
                            type="button"
                            disabled={disabled}
                            onClick={() => setSelectedSize(sz.size)}
                            className={`py-2.5 px-3 text-xs font-mono tabular-nums rounded-lg border transition-colors ${
                              disabled
                                ? 'border-white/10 text-slate-600 line-through cursor-not-allowed'
                                : active
                                  ? 'bg-white text-slate-950 border-white font-semibold'
                                  : 'border-white/20 text-slate-200 hover:border-white/60 cursor-pointer'
                            }`}
                          >
                            {sz.size}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  {!isDynamicSlot ? (
                    <>
                      <button
                        type="button"
                        disabled={!selectedSize}
                        onClick={handleAdd}
                        className="w-full py-3 px-5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 disabled:opacity-40 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        {addedFeedback ? <Check className="w-4 h-4" /> : <ShoppingBag className="w-4 h-4" />}
                        <span>{addedFeedback ? t(lang, 'addedToBagFeedback') : t(lang, 'addToBag')}</span>
                      </button>

                      <button
                        type="button"
                        disabled={!selectedSize}
                        onClick={() =>
                          selectedSize && onBuyNow({ ...shoe, colorway: activeSwatch }, selectedSize)
                        }
                        className="w-full py-3 px-5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-40 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Zap className="w-4 h-4" />
                        <span>{t(lang, 'buyNow')}</span>
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={onExploreMore}
                      className="sm:col-span-2 w-full py-3 px-5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Compass className="w-4 h-4" />
                      <span>{t(lang, 'exploreMore')}</span>
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {!isDynamicSlot && (
                    <button
                      type="button"
                      onClick={() => onToggleFavorite(shoe.id)}
                      className={`w-full py-2.5 px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                        favoriteIds.includes(shoe.id)
                          ? 'border-red-500/70 bg-red-500/20 text-red-200'
                          : 'border-white/20 hover:border-white/50 bg-white/5 text-slate-100'
                      }`}
                    >
                      <Heart
                        className={`w-3.5 h-3.5 ${
                          favoriteIds.includes(shoe.id) ? 'fill-current text-red-400' : 'text-red-400'
                        }`}
                      />
                      <span>
                        {favoriteIds.includes(shoe.id) ? t(lang, 'removeFavorite') : t(lang, 'navFavorites')}
                      </span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => onInquireShoe(shoe)}
                    className="w-full py-2.5 px-3 rounded-xl border border-white/20 hover:border-white/50 bg-white/5 text-slate-100 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <HelpCircle className="w-3.5 h-3.5 text-blue-400" />
                    <span>{t(lang, 'inquireShoe')}</span>
                  </button>

                  {!isDynamicSlot && (
                    <button
                      type="button"
                      onClick={onExploreMore}
                      className="w-full py-2.5 px-3 rounded-xl border border-white/20 hover:border-white/50 bg-white/5 text-slate-100 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Compass className="w-3.5 h-3.5 text-blue-400" />
                      <span>{t(lang, 'exploreMore')}</span>
                    </button>
                  )}
                </div>

                {/* Spec Strip */}
                {shoe.specs && (
                  <div className="p-4 rounded-xl bg-white/[0.04] border border-white/10 space-y-2.5">
                    <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-blue-400">
                      {t(lang, 'techSpecsLabel') || 'TECH SPECS'}
                    </p>
                    <dl className="grid grid-cols-2 gap-3 text-xs">
                      <div>
                        <dt className="text-slate-400">{t(lang, 'upperLabel')}</dt>
                        <dd className="font-medium text-white mt-0.5">{shoe.specs.upper}</dd>
                      </div>
                      <div>
                        <dt className="text-slate-400">{t(lang, 'midsoleLabel')}</dt>
                        <dd className="font-medium text-white mt-0.5">{shoe.specs.midsole}</dd>
                      </div>
                      <div>
                        <dt className="text-slate-400">{t(lang, 'outsoleLabel')}</dt>
                        <dd className="font-medium text-white mt-0.5">{shoe.specs.outsole}</dd>
                      </div>
                      <div>
                        <dt className="text-slate-400">{t(lang, 'dropWeightLabel')}</dt>
                        <dd className="font-mono tabular-nums font-medium text-white mt-0.5">
                          {shoe.specs.drop} · {shoe.specs.weight}
                        </dd>
                      </div>
                    </dl>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SCROLL-DRIVEN ZOOM-IN CHAPTERS: UPPER WEAVE & MIDSOLE CUSHIONING (00:19–00:27) */}
      <section className="py-14 lg:py-20 bg-[#0B0F17] border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-20">
          {/* Chapter 01: Upper Material & Weave Scroll Zoom */}
          <div ref={upperSectionRef} className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-5 space-y-4">
              <p className="text-xs font-mono text-blue-400 tracking-[0.22em]">01 / UPPER CHASSIS</p>
              <h2 className="text-3xl sm:text-4xl font-bold font-display tracking-tight text-balance">
                {t(lang, 'showcaseUpperZoomTitle')}
              </h2>
              <p className="text-sm text-slate-300 leading-relaxed">
                {t(lang, 'showcaseUpperZoomDesc')}
              </p>
              <div className="pt-2 border-t border-white/10 text-xs font-mono text-slate-300 space-y-1">
                <div>{t(lang, 'upperLabel')}: {shoe.specs?.upper || 'Monofilament Engineered Knit'}</div>
                <div>{t(lang, 'dropWeightLabel')}: {shoe.specs?.weight || '248 g'}</div>
              </div>
            </div>

            <div className="lg:col-span-7 overflow-hidden rounded-2xl border border-white/15 bg-gradient-to-br from-[#131D30] to-[#080C14] aspect-[16/10] relative">
              <motion.div
                style={{ scale: upperScale, x: upperTranslateX, rotate: upperRotate }}
                className="w-full h-full flex items-center justify-center p-6"
              >
                <ShoeImage
                  src={shoe.imageUrl}
                  alt={`${shoe.name} upper zoom`}
                  className="w-full h-full"
                  imgClassName="w-full h-full object-contain drop-shadow-2xl"
                />
              </motion.div>
              <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between text-[11px] font-mono text-slate-300 bg-black/55 backdrop-blur-sm px-3.5 py-2 rounded-lg border border-white/10">
                <span>{shoe.specs?.upper || 'Breathable Monofilament Knit'}</span>
                <span className="text-blue-300">{activeSwatch}</span>
              </div>
            </div>
          </div>

          {/* Chapter 02: Midsole Cushioning & Outsole Traction Scroll Zoom */}
          <div ref={midsoleSectionRef} className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-7 lg:order-1 order-2 overflow-hidden rounded-2xl border border-white/15 bg-gradient-to-br from-[#11192A] to-[#070A10] aspect-[16/10] relative">
              <motion.div
                style={{ scale: midsoleScale, y: midsoleTranslateY, rotate: midsoleRotate }}
                className="w-full h-full flex items-center justify-center p-6"
              >
                <ShoeImage
                  src={shoe.imageUrl}
                  alt={`${shoe.name} midsole zoom`}
                  className="w-full h-full"
                  imgClassName="w-full h-full object-contain drop-shadow-2xl"
                />
              </motion.div>
              <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between text-[11px] font-mono text-slate-300 bg-black/55 backdrop-blur-sm px-3.5 py-2 rounded-lg border border-white/10">
                <span>{shoe.specs?.midsole || 'Dual-Density Kinetic Core'}</span>
                <span className="text-emerald-300">{shoe.specs?.drop || '7 mm'} Drop</span>
              </div>
            </div>

            <div className="lg:col-span-5 lg:order-2 order-1 space-y-4">
              <p className="text-xs font-mono text-blue-400 tracking-[0.22em]">02 / SOLE GEOMETRY</p>
              <h2 className="text-3xl sm:text-4xl font-bold font-display tracking-tight text-balance">
                {t(lang, 'showcaseMidsoleZoomTitle')}
              </h2>
              <p className="text-sm text-slate-300 leading-relaxed">
                {t(lang, 'showcaseMidsoleZoomDesc')}
              </p>
              <div className="pt-2 border-t border-white/10 text-xs font-mono text-slate-300 space-y-1">
                <div>{t(lang, 'midsoleLabel')}: {shoe.specs?.midsole || 'Dual-Density Kinetic EVA'}</div>
                <div>{t(lang, 'outsoleLabel')}: {shoe.specs?.outsole || 'Carbon Rubber'}</div>
              </div>
              <div className="flex flex-wrap gap-3 pt-2">
                {!isDynamicSlot && selectedSize && (
                  <button
                    type="button"
                    onClick={() => onBuyNow({ ...shoe, colorway: activeSwatch }, selectedSize)}
                    className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
                  >
                    <Zap className="w-4 h-4" />
                    <span>{t(lang, 'buyNow')}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={onExploreMore}
                  className="px-5 py-2.5 rounded-xl border border-white/25 hover:bg-white/10 text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
                >
                  <Compass className="w-4 h-4" />
                  <span>{t(lang, 'exploreMore')}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* RELATED PAIRS + VERIFIED REVIEWS (Light Contrast Studio Section) */}
      <section className="bg-white text-slate-950 py-12 lg:py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          {fallbackBundles.length > 0 && (
            <div className="space-y-4">
              <div>
                <h2 className="text-lg font-bold font-display text-slate-950">{t(lang, 'bundleTitle')}</h2>
                <p className="text-xs text-slate-600">{t(lang, 'bundleSubtitle')}</p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {fallbackBundles.map((b) => {
                  const bSize = b.sizes.find((s) => s.stock > 0)?.size || b.sizes[0]?.size || '';
                  return (
                    <div
                      key={b.id}
                      className="flex items-center gap-3 p-3.5 rounded-xl border border-slate-200 bg-[#F6F6F3]"
                    >
                      <div
                        onClick={() => onSelectShoePage(b)}
                        className="w-20 h-14 rounded-lg overflow-hidden shrink-0 cursor-pointer bg-[#EAE9E4]"
                      >
                        <ShoeImage src={b.imageUrl} alt={b.name} className="w-full h-full" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <button
                          type="button"
                          onClick={() => onSelectShoePage(b)}
                          className="text-sm font-semibold text-slate-900 truncate block w-full text-left cursor-pointer hover:underline"
                        >
                          {b.name}
                        </button>
                        <div className="text-xs font-mono tabular-nums text-slate-600">
                          {formatMoney(b.price, currency)} · {bSize}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={!bSize}
                        onClick={() => bSize && onAddToBag(b, bSize)}
                        className="px-3 py-1.5 rounded-lg bg-slate-950 text-white text-xs font-medium hover:bg-blue-700 transition-colors cursor-pointer shrink-0"
                      >
                        {t(lang, 'addPairPlus')}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {!isDynamicSlot && (
            <div className="pt-4 border-t border-slate-200 space-y-6">
              <div className="flex items-center gap-2.5">
                <Layers className="w-5 h-5 text-blue-600" />
                <div>
                  <h2 className="text-xl font-bold font-display text-slate-950">
                    {t(lang, 'reviewsTitle')}
                  </h2>
                  <p className="text-xs text-slate-600 mt-0.5">
                    {avgRating
                      ? `${avgRating} / 5.0 (${shoeReviews.length} ${t(lang, 'verifiedReviewsSuffix')})`
                      : t(lang, 'noReviewsYet')}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-7 space-y-3">
                  {shoeReviews.length === 0 ? (
                    <div className="p-5 rounded-xl border border-dashed border-slate-300 bg-[#F6F6F3] text-xs text-slate-500">
                      {t(lang, 'noReviewsYet')}
                    </div>
                  ) : (
                    shoeReviews.map((rev) => (
                      <div
                        key={rev.id}
                        className="p-4 rounded-xl bg-[#F6F6F3] border border-slate-200 space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 text-amber-500">
                            {Array.from({ length: rev.rating }).map((_, idx) => (
                              <Star key={idx} className="w-3.5 h-3.5 fill-current" />
                            ))}
                          </div>
                          <span className="text-[11px] text-slate-500">{rev.fitFeedback}</span>
                        </div>
                        <h3 className="text-sm font-semibold text-slate-900">{rev.title}</h3>
                        <p className="text-xs text-slate-600 leading-relaxed">{rev.comment}</p>
                        <p className="text-[11px] text-slate-400">
                          {t(lang, 'verifiedShopperLabel')} · {rev.authorName}
                        </p>
                      </div>
                    ))
                  )}
                </div>

                <form
                  onSubmit={(e) => void handleReviewSubmit(e)}
                  className="lg:col-span-5 p-5 rounded-xl bg-[#F6F6F3] border border-slate-200 space-y-3"
                >
                  <h3 className="text-sm font-semibold text-slate-950">{t(lang, 'writeReview')}</h3>
                  <div className="flex items-center gap-2">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setRating(star)}
                        className={`p-1 cursor-pointer ${
                          star <= rating ? 'text-amber-500' : 'text-slate-300'
                        }`}
                        aria-label={`Rate ${star} stars`}
                      >
                        <Star className="w-4 h-4 fill-current" />
                      </button>
                    ))}
                    <select
                      value={fitFeedback}
                      onChange={(e) =>
                        setFitFeedback(e.target.value as 'Runs Small' | 'True to Size' | 'Runs Large')
                      }
                      className="ml-auto px-2 py-1 text-xs border border-slate-200 rounded-md bg-white text-slate-700"
                    >
                      <option value="Runs Small">{t(lang, 'runsSmall')}</option>
                      <option value="True to Size">{t(lang, 'trueToSize')}</option>
                      <option value="Runs Large">{t(lang, 'runsLarge')}</option>
                    </select>
                  </div>
                  <input
                    type="text"
                    value={reviewTitle}
                    onChange={(e) => setReviewTitle(e.target.value)}
                    placeholder={t(lang, 'reviewHeadlinePlaceholder')}
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-900"
                  />
                  <textarea
                    rows={3}
                    value={reviewComment}
                    onChange={(e) => setReviewComment(e.target.value)}
                    placeholder={t(lang, 'reviewCommentPlaceholder')}
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-900"
                  />
                  {reviewError && <p className="text-xs text-red-600">{reviewError}</p>}
                  <button
                    type="submit"
                    disabled={submittingReview}
                    className="w-full py-2 px-4 rounded-lg bg-slate-950 hover:bg-slate-800 text-white text-xs font-medium transition-colors cursor-pointer"
                  >
                    {authUser ? (submittingReview ? t(lang, 'publishingLabel') : t(lang, 'submitReview')) : t(lang, 'signIn')}
                  </button>
                </form>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
