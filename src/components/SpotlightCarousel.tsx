import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Maximize2, ShoppingBag, Zap } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type { Language, Shoe } from '../types';
import { t } from '../i18n';
import { DYNAMIC_STUDIO_SLOTS, type DynamicStudioSlot } from '../data/catalogSeed';
import { buildStudioShoeVisual, formatMoney } from '../utils/shoeVisual';
import { InteractiveShoe3DStage } from './InteractiveShoe3DStage';
import { CountdownTimer, ShoeImage } from './ShoeImage';
import { PWAInstallButton } from './PWAInstallBanner';

interface SpotlightCarouselProps {
  shoes: Shoe[];
  currency: 'INR' | 'USD';
  lang: Language;
  onSelectShoe: (shoe: Shoe) => void;
  onInspectPage: (shoe: Shoe) => void;
  onInspectSlot?: (slot: DynamicStudioSlot) => void;
  onQuickAdd: (shoe: Shoe, size: string) => void;
  onBuyNow: (shoe: Shoe, size: string) => void;
  onExploreCatalog: () => void;
}

export const SpotlightCarousel: React.FC<SpotlightCarouselProps> = ({
  shoes,
  currency,
  lang,
  onSelectShoe,
  onInspectPage,
  onInspectSlot,
  onQuickAdd,
  onBuyNow,
  onExploreCatalog,
}) => {
  const spotlights = shoes.filter((s) => s.status === 'active' && s.isHero);
  const liveItems =
    spotlights.length > 0 ? spotlights : shoes.filter((s) => s.status === 'active').slice(0, 6);
  const hasLiveShoes = liveItems.length > 0;
  const totalSlides = hasLiveShoes ? liveItems.length : DYNAMIC_STUDIO_SLOTS.length;

  const [activeIndex, setActiveIndex] = useState(0);
  const [selectedSize, setSelectedSize] = useState<string>('');
  const [spraySwatch, setSpraySwatch] = useState<string>('');

  const safeIndex = totalSlides > 0 ? activeIndex % totalSlides : 0;
  const prevIndex = totalSlides > 1 ? (safeIndex - 1 + totalSlides) % totalSlides : 0;
  const nextIndex = totalSlides > 1 ? (safeIndex + 1) % totalSlides : 0;
  const currentShoe = hasLiveShoes ? liveItems[safeIndex] : null;
  const currentSlot = !hasLiveShoes ? DYNAMIC_STUDIO_SLOTS[safeIndex] : null;

  const prevNeighbor = hasLiveShoes
    ? liveItems[prevIndex]
    : DYNAMIC_STUDIO_SLOTS[prevIndex];
  const nextNeighbor = hasLiveShoes
    ? liveItems[nextIndex]
    : DYNAMIC_STUDIO_SLOTS[nextIndex];

  useEffect(() => {
    if (currentShoe) {
      const firstAvailable =
        currentShoe.sizes.find((s) => s.stock > 0)?.size || currentShoe.sizes[0]?.size || '';
      setSelectedSize(firstAvailable);
      setSpraySwatch(currentShoe.colorway);
    } else if (currentSlot) {
      setSelectedSize('');
      setSpraySwatch(currentSlot.defaultColorway);
    }
  }, [currentShoe?.id, currentSlot?.slotId]);

  const handlePrev = () => setActiveIndex((i) => (i - 1 + totalSlides) % totalSlides);
  const handleNext = () => setActiveIndex((i) => (i + 1) % totalSlides);

  const activeTheme =
    currentShoe?.visualTheme ||
    currentSlot?.visualTheme ||
    'from-[#0F1E3D] via-[#121B2E] to-[#0B0F17]';

  const discountPct =
    currentShoe && currentShoe.regularPrice > currentShoe.price
      ? Math.round(((currentShoe.regularPrice - currentShoe.price) / currentShoe.regularPrice) * 100)
      : 0;

  return (
    <section
      id="spotlight"
      className={`relative overflow-hidden bg-gradient-to-br ${activeTheme} text-white transition-colors duration-700`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 pb-12 lg:py-14">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          {/* Editorial Slide Narrative */}
          <div className="lg:col-span-5 space-y-5 z-10">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300 tracking-wide">
              <span>{t(lang, 'shoesOnlyBadge')}</span>
            </div>

            {currentShoe ? (
              <>
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-xs text-blue-300 font-medium tracking-wider">
                    <span>{currentShoe.brandLine}</span>
                    <span aria-hidden="true">·</span>
                    <span>{currentShoe.gender}</span>
                    <span aria-hidden="true">·</span>
                    <span>{currentShoe.style}</span>
                  </div>
                  <h1 className="text-[clamp(2.2rem,3.8vw,3.5rem)] font-bold font-display leading-[1.04] tracking-tight text-balance">
                    {currentShoe.name}
                  </h1>
                  <p className="text-xs font-mono text-slate-300">
                    {spraySwatch || currentShoe.colorway}
                  </p>
                </div>

                <p className="text-sm sm:text-base text-slate-200/90 leading-relaxed max-w-xl">
                  {currentShoe.description}
                </p>

                <div className="flex flex-wrap items-baseline gap-4 pt-1">
                  <span className="text-2xl sm:text-3xl font-semibold font-mono tabular-nums text-white">
                    {formatMoney(currentShoe.price, currency)}
                  </span>
                  {currentShoe.regularPrice > currentShoe.price && (
                    <span className="text-base font-mono tabular-nums text-slate-400 line-through">
                      {formatMoney(currentShoe.regularPrice, currency)}
                    </span>
                  )}
                  {discountPct > 0 && (
                    <span className="text-xs font-mono font-medium text-emerald-300">
                      Save {discountPct}%
                    </span>
                  )}
                  {currentShoe.offerEndsAt && (
                    <span className="text-amber-300">
                      <CountdownTimer endsAt={currentShoe.offerEndsAt} label={currentShoe.offerLabel} />
                    </span>
                  )}
                </div>

                {/* Quick Size Selector */}
                <div className="space-y-2">
                  <div className="text-xs text-slate-300 font-medium">{t(lang, 'selectSize')}</div>
                  <div className="flex flex-wrap gap-2">
                    {currentShoe.sizes.map((sz) => {
                      const disabled = sz.stock <= 0;
                      const active = selectedSize === sz.size;
                      return (
                        <button
                          key={sz.size}
                          type="button"
                          disabled={disabled}
                          onClick={() => setSelectedSize(sz.size)}
                          className={`px-3 py-1.5 text-xs font-mono tabular-nums rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                            disabled
                              ? 'border-white/10 text-slate-500 line-through cursor-not-allowed'
                              : active
                                ? 'bg-white text-slate-950 border-white font-semibold'
                                : 'border-white/20 text-slate-200 hover:border-white/50 cursor-pointer'
                          }`}
                        >
                          {sz.size}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() =>
                      selectedSize &&
                      onQuickAdd({ ...currentShoe, colorway: spraySwatch || currentShoe.colorway }, selectedSize)
                    }
                    disabled={!selectedSize}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <ShoppingBag className="w-4 h-4 shrink-0" />
                    <span>{t(lang, 'addToBag')}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      selectedSize &&
                      onBuyNow({ ...currentShoe, colorway: spraySwatch || currentShoe.colorway }, selectedSize)
                    }
                    disabled={!selectedSize}
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-white hover:bg-slate-100 text-slate-950 text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Zap className="w-4 h-4 shrink-0 text-blue-600" />
                    <span>{t(lang, 'buyNow')}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onInspectPage(currentShoe)}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-white/25 hover:bg-white/10 text-sm font-medium text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Maximize2 className="w-3.5 h-3.5 shrink-0" />
                    <span>{t(lang, 'openSlidePage')}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onSelectShoe(currentShoe)}
                    className="px-3 py-2 text-xs font-medium text-slate-300 hover:text-white underline underline-offset-4 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    {t(lang, 'viewDetails')}
                  </button>

                  <PWAInstallButton lang={lang} variant="hero" />
                </div>
              </>
            ) : (
              currentSlot && (
                <>
                  <div className="space-y-2">
                    <div className="flex items-center gap-2 text-xs text-blue-300 font-medium tracking-wider">
                      <span>{currentSlot.brandLine}</span>
                      <span aria-hidden="true">·</span>
                      <span>{currentSlot.gender}</span>
                      <span aria-hidden="true">·</span>
                      <span>{currentSlot.style}</span>
                    </div>
                    <h1 className="text-[clamp(2.1rem,3.6vw,3.3rem)] font-bold font-display leading-[1.06] tracking-tight text-balance">
                      {currentSlot.title}
                    </h1>
                    <p className="text-xs font-mono text-slate-300">
                      {spraySwatch || currentSlot.defaultColorway}
                    </p>
                  </div>

                  <p className="text-sm sm:text-base text-slate-200/90 leading-relaxed max-w-xl">
                    {currentSlot.summary}
                  </p>

                  <dl className="grid grid-cols-2 gap-3 p-3.5 rounded-xl bg-white/5 border border-white/10 text-xs">
                    <div>
                      <dt className="text-slate-400">Upper Chassis</dt>
                      <dd className="text-white font-medium mt-0.5">{currentSlot.specs.upper}</dd>
                    </div>
                    <div>
                      <dt className="text-slate-400">Midsole / Outsole</dt>
                      <dd className="text-white font-medium mt-0.5">{currentSlot.specs.midsole}</dd>
                    </div>
                  </dl>

                  <div className="flex flex-wrap items-center gap-3 pt-2">
                    <button
                      type="button"
                      onClick={onExploreCatalog}
                      className="px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      {t(lang, 'heroExplore')}
                    </button>

                    {onInspectSlot && (
                      <button
                        type="button"
                        onClick={() => onInspectSlot(currentSlot)}
                        className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-white/25 hover:bg-white/10 text-sm font-medium text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <Maximize2 className="w-3.5 h-3.5 shrink-0" />
                        <span>{t(lang, 'openSlidePage')}</span>
                      </button>
                    )}

                    <PWAInstallButton lang={lang} variant="hero" />
                  </div>
                </>
              )
            )}
          </div>

          {/* Interactive 3D Stage + Auto-Tour + Spray Swatches + Slide Navigation */}
          <div className="lg:col-span-7 space-y-3">
            <AnimatePresence mode="wait">
              <motion.div
                key={currentShoe?.id || currentSlot?.slotId}
                initial={{ opacity: 0, x: 24 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -24 }}
                transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
              >
                <InteractiveShoe3DStage
                  name={currentShoe?.name || currentSlot?.title || 'KINETIX SOLE'}
                  style={currentShoe?.style || currentSlot?.style || 'Sneakers'}
                  gender={currentShoe?.gender || currentSlot?.gender || 'Boys'}
                  colorway={currentShoe?.colorway || currentSlot?.defaultColorway || 'Cobalt / Chalk'}
                  swatches={currentShoe?.colorSwatches || currentSlot?.swatches}
                  imageUrl={currentShoe?.imageUrl}
                  specs={currentShoe?.specs || currentSlot?.specs}
                  theme="dark"
                  autoTourDefault={true}
                  lang={lang}
                  onSwatchChange={setSpraySwatch}
                />
              </motion.div>
            </AnimatePresence>

            {/* Slide Switcher Controls */}
            <div className="flex items-center justify-between pt-1">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handlePrev}
                  aria-label={t(lang, 'spotlightPrevious')}
                  className="p-2 rounded-lg border border-white/20 bg-white/8 hover:bg-white/15 text-white transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={handleNext}
                  aria-label={t(lang, 'spotlightNext')}
                  className="p-2 rounded-lg border border-white/20 bg-white/8 hover:bg-white/15 text-white transition-colors cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
                <span className="ml-2 text-xs font-mono tabular-nums text-slate-300">
                  Slide {String(safeIndex + 1).padStart(2, '0')} / {String(totalSlides).padStart(2, '0')}
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                {Array.from({ length: totalSlides }).map((_, idx) => (
                  <button
                    key={idx}
                    type="button"
                    aria-label={`Slide ${idx + 1}`}
                    onClick={() => setActiveIndex(idx)}
                    className={`h-1.5 rounded-full transition-all cursor-pointer ${
                      idx === safeIndex ? 'w-7 bg-white' : 'w-2.5 bg-white/30 hover:bg-white/60'
                    }`}
                  />
                ))}
              </div>
            </div>

            {/* 3D Angled Neighboring Shoe Pedestals */}
            {totalSlides > 1 && prevNeighbor && nextNeighbor && (
              <div className="grid grid-cols-2 gap-3 pt-1" style={{ perspective: '950px' }}>
                {[
                  {
                    dir: 'prev' as const,
                    targetIndex: prevIndex,
                    label: t(lang, 'spotlightNeighborPrev'),
                    item: prevNeighbor,
                    tiltStyle: { transform: 'rotateY(10deg) scale(0.98)' },
                  },
                  {
                    dir: 'next' as const,
                    targetIndex: nextIndex,
                    label: t(lang, 'spotlightNeighborNext'),
                    item: nextNeighbor,
                    tiltStyle: { transform: 'rotateY(-10deg) scale(0.98)' },
                  },
                ].map(({ dir, targetIndex, label, item, tiltStyle }) => {
                  const isShoe = 'price' in item;
                  const title = isShoe ? item.name : item.title;
                  const sub = isShoe
                    ? `${item.gender} · ${formatMoney(item.price, currency)}`
                    : `${item.gender} · ${item.style}`;
                  const imgSrc = isShoe
                    ? item.imageUrl
                    : buildStudioShoeVisual(item.title, item.style, item.gender, item.defaultColorway);

                  return (
                    <button
                      key={`${dir}-${targetIndex}`}
                      type="button"
                      onClick={() => setActiveIndex(targetIndex)}
                      style={tiltStyle}
                      className="group flex items-center gap-3 p-2.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/15 text-left transition-transform duration-300 hover:scale-[1.01] cursor-pointer"
                    >
                      <div className="w-16 h-12 rounded-lg overflow-hidden bg-[#0E1628] border border-white/10 shrink-0">
                        <ShoeImage
                          src={imgSrc}
                          alt={title}
                          className="w-full h-full"
                          imgClassName="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-[10px] font-mono uppercase tracking-wider text-blue-300 truncate">
                          {label}
                        </p>
                        <p className="text-xs font-semibold text-white truncate">{title}</p>
                        <p className="text-[11px] font-mono text-slate-300 truncate">{sub}</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
