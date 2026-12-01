import React, { useEffect, useState } from 'react';
import { Check, Heart, HelpCircle, Layers, Maximize2, ShoppingBag, Star, X, Zap } from 'lucide-react';
import type { User } from 'firebase/auth';
import type { Language, Review, Shoe } from '../types';
import { t } from '../i18n';
import { formatMoney } from '../utils/shoeVisual';
import { InteractiveShoe3DStage } from './InteractiveShoe3DStage';
import { CountdownTimer, ShoeImage } from './ShoeImage';

interface ProductDetailModalProps {
  shoe: Shoe | null;
  allShoes: Shoe[];
  reviews: Review[];
  currency: 'INR' | 'USD';
  lang: Language;
  authUser: User | null;
  favoriteIds: string[];
  onToggleFavorite: (shoeId: string) => void;
  onClose: () => void;
  onInspectPage: (shoe: Shoe) => void;
  onAddToBag: (shoe: Shoe, size: string) => void;
  onBuyNow: (shoe: Shoe, size: string) => void;
  onInquireShoe: (shoe: Shoe) => void;
  onSelectShoe: (shoe: Shoe) => void;
  onSubmitReview: (payload: {
    shoeId: string;
    rating: number;
    title: string;
    comment: string;
    fitFeedback: 'Runs Small' | 'True to Size' | 'Runs Large';
  }) => Promise<void>;
  onOpenAuth: () => void;
}

export const ProductDetailModal: React.FC<ProductDetailModalProps> = ({
  shoe,
  allShoes,
  reviews,
  currency,
  lang,
  authUser,
  favoriteIds,
  onToggleFavorite,
  onClose,
  onInspectPage,
  onAddToBag,
  onBuyNow,
  onInquireShoe,
  onSelectShoe,
  onSubmitReview,
  onOpenAuth,
}) => {
  const [selectedSize, setSelectedSize] = useState('');
  const [activeSwatch, setActiveSwatch] = useState('');
  const [rating, setRating] = useState(5);
  const [reviewTitle, setReviewTitle] = useState('');
  const [reviewComment, setReviewComment] = useState('');
  const [fitFeedback, setFitFeedback] = useState<'Runs Small' | 'True to Size' | 'Runs Large'>(
    'True to Size'
  );
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewError, setReviewError] = useState('');
  const [addedFeedback, setAddedFeedback] = useState(false);

  useEffect(() => {
    if (!shoe) return;
    const first = shoe.sizes.find((s) => s.stock > 0)?.size || shoe.sizes[0]?.size || '';
    setSelectedSize(first);
    setActiveSwatch(shoe.colorway);
    setAddedFeedback(false);
    setReviewError('');
  }, [shoe?.id]);

  if (!shoe) return null;

  const shoeReviews = reviews.filter((r) => r.shoeId === shoe.id);
  const avgRating =
    shoeReviews.length > 0
      ? (shoeReviews.reduce((sum, r) => sum + r.rating, 0) / shoeReviews.length).toFixed(1)
      : null;

  const bundleShoes = (shoe.bundleIds || [])
    .map((id) => allShoes.find((s) => s.id === id && s.status === 'active'))
    .filter((s): s is Shoe => Boolean(s));
  const fallbackBundles =
    bundleShoes.length > 0
      ? bundleShoes
      : allShoes
          .filter((s) => s.id !== shoe.id && s.status === 'active')
          .slice(0, 2);

  const handleAdd = () => {
    if (!selectedSize) return;
    onAddToBag({ ...shoe, colorway: activeSwatch || shoe.colorway }, selectedSize);
    setAddedFeedback(true);
    window.setTimeout(() => setAddedFeedback(false), 1600);
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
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
      setReviewError(err instanceof Error ? err.message : 'Unable to submit review.');
    } finally {
      setSubmittingReview(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-3 sm:p-6 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={shoe.name}
    >
      <div className="relative w-full max-w-5xl max-h-[92vh] overflow-y-auto rounded-2xl bg-white text-slate-950 shadow-2xl border border-slate-200">
        <button
          type="button"
          onClick={onClose}
          aria-label={t(lang, 'close')}
          className="sticky top-4 float-right mr-4 mt-4 z-20 p-2 rounded-lg bg-white/90 border border-slate-200 text-slate-600 hover:text-slate-950 shadow-sm cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 p-6 sm:p-8">
          {/* Left Interactive 3D Stage + Technical Specs */}
          <div className="lg:col-span-6 space-y-5">
            <InteractiveShoe3DStage
              name={shoe.name}
              style={shoe.style}
              gender={shoe.gender}
              colorway={shoe.colorway}
              swatches={shoe.colorSwatches}
              imageUrl={shoe.imageUrl}
              specs={shoe.specs}
              theme="light"
              autoTourDefault={true}
              compact={true}
              lang={lang}
              onSwatchChange={setActiveSwatch}
            />

            {shoe.specs && (
              <div className="rounded-xl bg-[#F6F6F3] border border-slate-200 p-5 space-y-3">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-800">
                  <Layers className="w-4 h-4 text-blue-600" />
                  <span>{t(lang, 'constructionBreakdown')}</span>
                </div>
                <dl className="grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <dt className="text-slate-500">{t(lang, 'upperLabel')}</dt>
                    <dd className="font-medium text-slate-900 mt-0.5">{shoe.specs.upper}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">{t(lang, 'midsoleLabel')}</dt>
                    <dd className="font-medium text-slate-900 mt-0.5">{shoe.specs.midsole}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">{t(lang, 'outsoleLabel')}</dt>
                    <dd className="font-medium text-slate-900 mt-0.5">{shoe.specs.outsole}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">{t(lang, 'dropWeightLabel')}</dt>
                    <dd className="font-mono tabular-nums font-medium text-slate-900 mt-0.5">
                      {shoe.specs.drop} · {shoe.specs.weight}
                    </dd>
                  </div>
                </dl>
              </div>
            )}
          </div>

          {/* Right Purchase Module */}
          <div className="lg:col-span-6 space-y-5">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs text-slate-500 font-medium">
                  <span>{shoe.brandLine}</span>
                  <span aria-hidden="true">·</span>
                  <span>{shoe.gender}</span>
                  <span aria-hidden="true">·</span>
                  <span>{shoe.style}</span>
                </div>
                <button
                  type="button"
                  onClick={() => onInspectPage(shoe)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline cursor-pointer"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                  <span>{t(lang, 'openSlidePage')}</span>
                </button>
              </div>

              <h2 className="text-2xl sm:text-3xl font-bold font-display tracking-tight">
                {shoe.name}
              </h2>
              <p className="text-sm text-blue-700 font-medium">{activeSwatch || shoe.colorway}</p>
            </div>

            <div className="flex flex-wrap items-baseline gap-3">
              <span className="text-2xl font-bold font-mono tabular-nums text-slate-950">
                {formatMoney(shoe.price, currency)}
              </span>
              {shoe.regularPrice > shoe.price && (
                <span className="text-base font-mono tabular-nums text-slate-400 line-through">
                  {formatMoney(shoe.regularPrice, currency)}
                </span>
              )}
              {shoe.offerEndsAt && (
                <span className="text-amber-700 font-medium">
                  <CountdownTimer endsAt={shoe.offerEndsAt} label={shoe.offerLabel} />
                </span>
              )}
            </div>

            <p className="text-sm text-slate-700 leading-relaxed">{shoe.description}</p>

            {/* Size Matrix */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-800">{t(lang, 'selectSize')}</span>
                {selectedSize && (
                  <span className="font-mono tabular-nums text-slate-500">
                    {shoe.sizes.find((s) => s.size === selectedSize)?.stock ?? 0} {t(lang, 'pairsReady')}
                  </span>
                )}
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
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
                          ? 'border-slate-200 text-slate-300 line-through cursor-not-allowed'
                          : active
                            ? 'bg-slate-950 text-white border-slate-950 font-semibold'
                            : 'border-slate-200 text-slate-800 hover:border-slate-500 cursor-pointer'
                      }`}
                    >
                      {sz.size}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                disabled={!selectedSize}
                onClick={handleAdd}
                className="w-full py-3 px-5 rounded-xl bg-slate-950 hover:bg-slate-800 disabled:bg-slate-300 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
              >
                {addedFeedback ? <Check className="w-4 h-4" /> : <ShoppingBag className="w-4 h-4" />}
                <span>{addedFeedback ? t(lang, 'addedToBagFeedback') : t(lang, 'addToBag')}</span>
              </button>

              <button
                type="button"
                disabled={!selectedSize}
                onClick={() =>
                  selectedSize &&
                  onBuyNow({ ...shoe, colorway: activeSwatch || shoe.colorway }, selectedSize)
                }
                className="w-full py-3 px-5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Zap className="w-4 h-4" />
                <span>{t(lang, 'buyNow')}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => onToggleFavorite(shoe.id)}
                className={`w-full py-2.5 px-4 rounded-xl border text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                  favoriteIds.includes(shoe.id)
                    ? 'border-red-500 bg-red-50 text-red-700'
                    : 'border-slate-300 hover:border-slate-900 bg-[#F6F6F3] text-slate-900'
                }`}
              >
                <Heart
                  className={`w-4 h-4 ${
                    favoriteIds.includes(shoe.id) ? 'fill-current text-red-600' : 'text-red-500'
                  }`}
                />
                <span>
                  {favoriteIds.includes(shoe.id) ? t(lang, 'removeFavorite') : t(lang, 'addFavorite')}
                </span>
              </button>

              <button
                type="button"
                onClick={() => onInquireShoe(shoe)}
                className="w-full py-2.5 px-4 rounded-xl border border-slate-300 hover:border-slate-900 bg-[#F6F6F3] text-slate-900 text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <HelpCircle className="w-4 h-4 text-blue-600" />
                <span>{t(lang, 'inquireShoe')}</span>
              </button>
            </div>

            {/* Bundle & Save Upsells */}
            {fallbackBundles.length > 0 && (
              <div className="pt-4 border-t border-slate-200 space-y-3">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">{t(lang, 'bundleTitle')}</h3>
                  <p className="text-xs text-slate-500">{t(lang, 'bundleSubtitle')}</p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {fallbackBundles.map((b) => {
                    const bSize = b.sizes.find((s) => s.stock > 0)?.size || b.sizes[0]?.size || '';
                    return (
                      <div
                        key={b.id}
                        className="flex items-center gap-3 p-2.5 rounded-lg border border-slate-200 bg-[#F6F6F3]"
                      >
                        <div
                          onClick={() => onSelectShoe(b)}
                          className="w-16 h-12 rounded-md overflow-hidden shrink-0 cursor-pointer bg-[#EAE9E4]"
                        >
                          <ShoeImage src={b.imageUrl} alt={b.name} className="w-full h-full" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <button
                            type="button"
                            onClick={() => onSelectShoe(b)}
                            className="text-xs font-semibold text-slate-900 truncate block w-full text-left cursor-pointer hover:underline"
                          >
                            {b.name}
                          </button>
                          <div className="text-[11px] font-mono tabular-nums text-slate-600">
                            {formatMoney(b.price, currency)} · {bSize}
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={!bSize}
                          onClick={() => bSize && onAddToBag(b, bSize)}
                          className="px-2.5 py-1.5 rounded-md bg-slate-950 text-white text-[11px] font-medium hover:bg-blue-700 transition-colors cursor-pointer shrink-0"
                        >
                          {t(lang, 'addPairPlus')}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Verified Reviews Section */}
        <div className="px-6 sm:px-8 pb-8 pt-6 border-t border-slate-200 bg-[#F6F6F3]/60 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="text-lg font-bold font-display text-slate-950">
                {t(lang, 'reviewsTitle')}
              </h3>
              <p className="text-xs text-slate-600">
                {avgRating
                  ? `${avgRating} / 5.0 (${shoeReviews.length} ${t(lang, 'verifiedReviewsSuffix')})`
                  : t(lang, 'noReviewsYet')}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 space-y-3">
              {shoeReviews.length === 0 ? (
                <div className="p-5 rounded-xl border border-dashed border-slate-300 bg-white text-xs text-slate-500">
                  {t(lang, 'noReviewsYet')}
                </div>
              ) : (
                shoeReviews.map((rev) => (
                  <div
                    key={rev.id}
                    className="p-4 rounded-xl bg-white border border-slate-200 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-amber-500">
                        {Array.from({ length: rev.rating }).map((_, idx) => (
                          <Star key={idx} className="w-3.5 h-3.5 fill-current" />
                        ))}
                      </div>
                      <span className="text-[11px] text-slate-500">{rev.fitFeedback}</span>
                    </div>
                    <h4 className="text-sm font-semibold text-slate-900">{rev.title}</h4>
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
              className="lg:col-span-5 p-5 rounded-xl bg-white border border-slate-200 space-y-3"
            >
              <h4 className="text-sm font-semibold text-slate-950">{t(lang, 'writeReview')}</h4>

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
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-slate-900"
              />
              <textarea
                rows={3}
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
                placeholder={t(lang, 'reviewCommentPlaceholder')}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-slate-900"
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
      </div>
    </div>
  );
};
