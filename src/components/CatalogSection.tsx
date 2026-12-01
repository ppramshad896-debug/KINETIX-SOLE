import React, { useEffect, useMemo, useState } from 'react';
import { Heart, Maximize2, Search, ShoppingBag, SlidersHorizontal, X } from 'lucide-react';
import type { Language, Shoe, ShoeGender, ShoeStyle } from '../types';
import { t } from '../i18n';
import { DYNAMIC_STUDIO_SLOTS } from '../data/catalogSeed';
import { buildStudioShoeVisual, formatMoney } from '../utils/shoeVisual';
import { CountdownTimer, ShoeImage } from './ShoeImage';

interface CatalogSectionProps {
  shoes: Shoe[];
  currency: 'INR' | 'USD';
  lang: Language;
  favoriteIds: string[];
  genderShortcut?: { gender: 'All' | ShoeGender; nonce: number } | null;
  onToggleFavorite: (shoeId: string) => void;
  onSelectShoe: (shoe: Shoe) => void;
  onInspectPage: (shoe: Shoe) => void;
  onQuickAdd: (shoe: Shoe, size: string) => void;
  onBuyNow: (shoe: Shoe, size: string) => void;
}

const STYLES: Array<'All' | ShoeStyle> = [
  'All',
  'Sneakers',
  'Running',
  'Gym & Training',
  'Lifestyle',
  'Court & Athletic',
];

const GENDERS: Array<'All' | ShoeGender> = ['All', 'Boys', 'Girls', 'Unisex'];

export const CatalogSection: React.FC<CatalogSectionProps> = ({
  shoes,
  currency,
  lang,
  favoriteIds,
  genderShortcut,
  onToggleFavorite,
  onSelectShoe,
  onInspectPage,
  onQuickAdd,
  onBuyNow,
}) => {
  const [search, setSearch] = useState('');
  const [genderFilter, setGenderFilter] = useState<'All' | ShoeGender>('All');
  const [styleFilter, setStyleFilter] = useState<'All' | ShoeStyle>('All');
  const [sizeFilter, setSizeFilter] = useState<string>('All');
  const [sortBy, setSortBy] = useState<'trending' | 'price-asc' | 'price-desc' | 'offers'>('trending');
  const [selectedSizesByShoe, setSelectedSizesByShoe] = useState<Record<string, string>>({});

  useEffect(() => {
    if (genderShortcut) {
      setGenderFilter(genderShortcut.gender);
    }
  }, [genderShortcut]);

  const activeShoes = useMemo(() => shoes.filter((s) => s.status === 'active'), [shoes]);

  const availableSizes = useMemo(() => {
    const set = new Set<string>();
    activeShoes.forEach((s) =>
      s.sizes.forEach((sz) => {
        if (sz.stock > 0) set.add(sz.size);
      })
    );
    return Array.from(set).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  }, [activeShoes]);

  const filteredShoes = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = activeShoes.filter((shoe) => {
      if (genderFilter !== 'All' && shoe.gender !== genderFilter) return false;
      if (styleFilter !== 'All' && shoe.style !== styleFilter) return false;
      if (
        sizeFilter !== 'All' &&
        !shoe.sizes.some((sz) => sz.size === sizeFilter && sz.stock > 0)
      ) {
        return false;
      }
      if (q) {
        const genderAlias =
          shoe.gender === 'Boys'
            ? 'boys men mens boy'
            : shoe.gender === 'Girls'
              ? 'girls women womens girl'
              : 'unisex boys men girls women';
        const hay = `${shoe.name} ${shoe.brandLine} ${shoe.style} ${shoe.gender} ${genderAlias} ${shoe.colorway} ${shoe.description}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'price-asc') return a.price - b.price;
      if (sortBy === 'price-desc') return b.price - a.price;
      if (sortBy === 'offers') {
        const discA = a.regularPrice > a.price ? (a.regularPrice - a.price) / a.regularPrice : 0;
        const discB = b.regularPrice > b.price ? (b.regularPrice - b.price) / b.regularPrice : 0;
        return discB - discA;
      }
      return Number(b.isTrending) - Number(a.isTrending);
    });
  }, [activeShoes, genderFilter, styleFilter, sizeFilter, search, sortBy]);

  const clearAllFilters = () => {
    setSearch('');
    setGenderFilter('All');
    setStyleFilter('All');
    setSizeFilter('All');
    setSortBy('trending');
  };

  return (
    <section id="catalog" className="bg-white text-slate-950 py-14 lg:py-20 border-t border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <h2 className="text-2xl sm:text-4xl font-bold font-display tracking-tight text-balance">
              {t(lang, 'catalogTitle')}
            </h2>
            <p className="text-sm text-slate-600">{t(lang, 'catalogSubtitle')}</p>
          </div>

          <div className="text-xs font-mono tabular-nums text-slate-500">
            {filteredShoes.length} / {activeShoes.length} {t(lang, 'silhouettesLabel')}
          </div>
        </div>

        {/* Search & Filter Toolbar */}
        <div className="space-y-4 p-4 sm:p-5 rounded-xl bg-[#F6F6F3] border border-slate-200/80">
          <div className="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t(lang, 'searchPlaceholder')}
                className="w-full pl-10 pr-9 py-2.5 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-slate-900"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
                  aria-label="Clear search"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 p-1 bg-white border border-slate-200 rounded-lg">
                {GENDERS.map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setGenderFilter(g)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      genderFilter === g
                        ? 'bg-slate-950 text-white'
                        : 'text-slate-600 hover:text-slate-950'
                    }`}
                  >
                    {g === 'All'
                      ? t(lang, 'allGenders')
                      : g === 'Boys'
                        ? t(lang, 'boys')
                        : g === 'Girls'
                          ? t(lang, 'girls')
                          : t(lang, 'unisex')}
                  </button>
                ))}
              </div>

              <select
                value={sizeFilter}
                onChange={(e) => setSizeFilter(e.target.value)}
                aria-label="Filter by size"
                className="px-3 py-2 text-xs font-medium bg-white border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:border-slate-900 cursor-pointer"
              >
                <option value="All">{t(lang, 'allSizes')}</option>
                {availableSizes.map((sz) => (
                  <option key={sz} value={sz}>
                    {sz}
                  </option>
                ))}
              </select>

              <div className="flex items-center gap-1.5 bg-white border border-slate-200 rounded-lg px-2.5 py-2">
                <SlidersHorizontal className="w-3.5 h-3.5 text-slate-500" />
                <select
                  value={sortBy}
                  onChange={(e) =>
                    setSortBy(e.target.value as 'trending' | 'price-asc' | 'price-desc' | 'offers')
                  }
                  aria-label="Sort shoes"
                  className="text-xs font-medium bg-transparent text-slate-800 focus:outline-none cursor-pointer"
                >
                  <option value="trending">{t(lang, 'sortTrending')}</option>
                  <option value="price-asc">{t(lang, 'sortPriceAsc')}</option>
                  <option value="price-desc">{t(lang, 'sortPriceDesc')}</option>
                  <option value="offers">{t(lang, 'sortOffers')}</option>
                </select>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            {STYLES.map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStyleFilter(st)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  styleFilter === st
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'bg-white text-slate-700 border-slate-200 hover:border-slate-400'
                }`}
              >
                {st === 'All' ? t(lang, 'allStyles') : st}
              </button>
            ))}
          </div>
        </div>

        {/* Product Grid OR Clean Dynamic Slide Slots when Catalog is Empty */}
        {activeShoes.length === 0 ? (
          <div className="space-y-6">
            <div className="p-6 rounded-xl border border-dashed border-slate-300 bg-[#F6F6F3] text-center space-y-1.5">
              <h3 className="text-base font-semibold font-display text-slate-950">
                {t(lang, 'emptyCatalogTitle')}
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 max-w-2xl mx-auto">
                {t(lang, 'emptyCatalogSubtitle')}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {DYNAMIC_STUDIO_SLOTS.map((slot) => (
                <article
                  key={slot.slotId}
                  className="flex flex-col justify-between bg-[#F6F6F3] border border-dashed border-slate-300 rounded-xl overflow-hidden"
                >
                  <div>
                    <div className="aspect-[4/3] bg-[#EAE9E4]">
                      <ShoeImage
                        src={buildStudioShoeVisual(
                          slot.title,
                          slot.style,
                          slot.gender,
                          slot.defaultColorway
                        )}
                        alt={slot.title}
                        className="w-full h-full opacity-80"
                      />
                    </div>
                    <div className="p-5 space-y-1.5">
                      <p className="text-[11px] font-mono text-blue-700">
                        {slot.brandLine} · {slot.gender} · {slot.style}
                      </p>
                      <h4 className="text-base font-semibold font-display text-slate-900">
                        {slot.title}
                      </h4>
                      <p className="text-xs text-slate-600 leading-relaxed">{slot.summary}</p>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </div>
        ) : filteredShoes.length === 0 ? (
          <div className="py-16 text-center border border-dashed border-slate-300 rounded-xl space-y-3">
            <p className="text-sm text-slate-600">{t(lang, 'noMatchingShoes')}</p>
            <button
              type="button"
              onClick={clearAllFilters}
              className="px-4 py-2 text-xs font-medium bg-slate-950 text-white rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
            >
              {t(lang, 'clearFilters')}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredShoes.map((shoe) => {
              const firstAvailableSize =
                shoe.sizes.find((s) => s.stock > 0)?.size || shoe.sizes[0]?.size || '';
              const chosenSize = selectedSizesByShoe[shoe.id] || firstAvailableSize;
              const stockRemaining = shoe.sizes.reduce((sum, s) => sum + s.stock, 0);
              const isOutOfStock = stockRemaining <= 0;

              return (
                <article
                  key={shoe.id}
                  className="group flex flex-col justify-between bg-[#F6F6F3] border border-slate-200/90 rounded-xl overflow-hidden transition-transform duration-200 hover:-translate-y-1"
                >
                  <div>
                    <div
                      onClick={() => onInspectPage(shoe)}
                      className="relative aspect-[4/3] bg-[#EAE9E4] cursor-pointer overflow-hidden"
                    >
                      <ShoeImage
                        src={shoe.imageUrl}
                        alt={`${shoe.name} ${shoe.colorway}`}
                        className="w-full h-full"
                        imgClassName="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleFavorite(shoe.id);
                        }}
                        aria-label={
                          favoriteIds.includes(shoe.id)
                            ? `Remove ${shoe.name} from favorites`
                            : `Save ${shoe.name} to favorites`
                        }
                        className={`absolute top-3 left-3 p-2 rounded-lg border transition-colors cursor-pointer ${
                          favoriteIds.includes(shoe.id)
                            ? 'bg-red-600 border-red-600 text-white'
                            : 'bg-white/90 border-slate-200 text-slate-700 hover:text-red-600'
                        }`}
                      >
                        <Heart
                          className={`w-3.5 h-3.5 ${
                            favoriteIds.includes(shoe.id) ? 'fill-current' : ''
                          }`}
                        />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onInspectPage(shoe);
                        }}
                        aria-label={`Open 3D inspection page for ${shoe.name}`}
                        className="absolute top-3 right-3 px-2.5 py-1 rounded-md bg-slate-950/80 text-white text-[11px] font-medium inline-flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                      >
                        <Maximize2 className="w-3 h-3" />
                        <span>{t(lang, 'tour3dLabel')}</span>
                      </button>
                    </div>

                    <div className="p-5 space-y-2.5">
                      <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                        <span className="truncate">
                          {shoe.gender} · {shoe.style}
                          {shoe.buyerPlan && shoe.buyerPlan !== 'Standard Retail'
                            ? ` · ${shoe.buyerPlan}`
                            : ''}
                        </span>
                        {shoe.isTrending && !shoe.offerEndsAt && (
                          <span className="font-medium text-blue-700 shrink-0">Trending</span>
                        )}
                        {shoe.offerEndsAt && (
                          <span className="text-amber-700 font-medium shrink-0">
                            <CountdownTimer endsAt={shoe.offerEndsAt} compact />
                          </span>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => onSelectShoe(shoe)}
                        className="text-left block w-full cursor-pointer"
                      >
                        <h3 className="text-base font-semibold font-display text-slate-950 group-hover:text-blue-700 transition-colors truncate">
                          {shoe.name}
                        </h3>
                      </button>

                      <p className="text-xs text-slate-600 truncate">{shoe.colorway}</p>

                      <div className="flex items-baseline gap-2.5 pt-1">
                        <span className="text-base font-semibold font-mono tabular-nums text-slate-950">
                          {formatMoney(shoe.price, currency)}
                        </span>
                        {shoe.regularPrice > shoe.price && (
                          <span className="text-xs font-mono tabular-nums text-slate-400 line-through">
                            {formatMoney(shoe.regularPrice, currency)}
                          </span>
                        )}
                        <span className="ml-auto text-[11px] font-medium text-slate-500">
                          {isOutOfStock
                            ? t(lang, 'outOfStock')
                            : stockRemaining <= 8
                              ? t(lang, 'lowStock')
                              : t(lang, 'inStock')}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Quick Size + Add & Buy Now Actions */}
                  <div className="px-5 pb-5 pt-2 border-t border-slate-200/70 flex items-center gap-2">
                    <select
                      value={chosenSize}
                      onChange={(e) =>
                        setSelectedSizesByShoe((prev) => ({
                          ...prev,
                          [shoe.id]: e.target.value,
                        }))
                      }
                      aria-label={`Select size for ${shoe.name}`}
                      className="px-2 py-2 text-xs font-mono tabular-nums bg-white border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:border-slate-900 cursor-pointer"
                    >
                      {shoe.sizes.map((sz) => (
                        <option key={sz.size} value={sz.size} disabled={sz.stock <= 0}>
                          {sz.size} {sz.stock <= 0 ? '(Out)' : ''}
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      disabled={isOutOfStock || !chosenSize}
                      onClick={() => chosenSize && onQuickAdd(shoe, chosenSize)}
                      className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-2 rounded-lg bg-slate-950 hover:bg-slate-800 disabled:bg-slate-300 text-white text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <ShoppingBag className="w-3.5 h-3.5 shrink-0" />
                      <span>{t(lang, 'addToBag')}</span>
                    </button>

                    <button
                      type="button"
                      disabled={isOutOfStock || !chosenSize}
                      onClick={() => chosenSize && onBuyNow(shoe, chosenSize)}
                      className="px-3 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      {t(lang, 'buyNow')}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
};
