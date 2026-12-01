import React, { useRef } from 'react';
import { motion, useScroll, useTransform } from 'motion/react';
import type { Language, Shoe } from '../types';
import { t } from '../i18n';
import { DYNAMIC_STUDIO_SLOTS } from '../data/catalogSeed';
import { buildStudioShoeVisual, formatMoney } from '../utils/shoeVisual';
import { ShoeImage } from './ShoeImage';

interface ScrollShowcaseProps {
  shoes: Shoe[];
  currency: 'INR' | 'USD';
  lang: Language;
  onSelectShoe: (shoe: Shoe) => void;
}

const ShowcaseRow: React.FC<{
  shoe: Shoe;
  index: number;
  currency: 'INR' | 'USD';
  lang: Language;
  onSelectShoe: (shoe: Shoe) => void;
}> = ({ shoe, index, currency, lang, onSelectShoe }) => {
  const rowRef = useRef<HTMLDivElement | null>(null);
  const { scrollYProgress } = useScroll({
    target: rowRef,
    offset: ['start end', 'end start'],
  });

  const isEven = index % 2 === 0;
  const rotate = useTransform(scrollYProgress, [0, 0.5, 1], isEven ? [-7, 0, 5] : [7, 0, -5]);
  const translateY = useTransform(scrollYProgress, [0, 0.5, 1], [28, 0, -24]);
  const scale = useTransform(scrollYProgress, [0, 0.5, 1], [0.94, 1.02, 0.96]);

  return (
    <div
      ref={rowRef}
      className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center py-10 border-t border-slate-200/80"
    >
      <div className={`lg:col-span-6 ${isEven ? 'lg:order-1' : 'lg:order-2'}`}>
        <motion.div
          style={{ rotate, y: translateY, scale }}
          onClick={() => onSelectShoe(shoe)}
          className="relative aspect-[4/3] rounded-2xl overflow-hidden bg-[#EAE9E4] border border-slate-200 cursor-pointer shadow-sm"
        >
          <ShoeImage
            src={shoe.imageUrl}
            alt={shoe.name}
            className="w-full h-full"
            imgClassName="w-full h-full object-cover"
          />
        </motion.div>
      </div>

      <div className={`lg:col-span-6 space-y-4 ${isEven ? 'lg:order-2' : 'lg:order-1'}`}>
        <div className="flex items-center gap-2 text-xs text-slate-500 font-medium">
          <span className="font-mono tabular-nums">0{index + 1}</span>
          <span aria-hidden="true">·</span>
          <span>{shoe.gender}</span>
          <span aria-hidden="true">·</span>
          <span>{shoe.style}</span>
          <span aria-hidden="true">·</span>
          <span>{shoe.colorway}</span>
        </div>

        <h3 className="text-2xl sm:text-3xl font-bold font-display text-slate-950 tracking-tight text-balance">
          {shoe.name}
        </h3>

        <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-xl">
          {shoe.description}
        </p>

        {shoe.specs && (
          <dl className="grid grid-cols-2 sm:grid-cols-3 gap-4 pt-2 border-t border-slate-200 text-xs">
            <div>
              <dt className="text-slate-500">{t(lang, 'upperLabel')}</dt>
              <dd className="font-medium text-slate-900 mt-0.5">{shoe.specs.upper}</dd>
            </div>
            <div>
              <dt className="text-slate-500">{t(lang, 'midsoleLabel')}</dt>
              <dd className="font-medium text-slate-900 mt-0.5">{shoe.specs.midsole}</dd>
            </div>
            <div>
              <dt className="text-slate-500">{t(lang, 'dropWeightLabel')}</dt>
              <dd className="font-mono tabular-nums font-medium text-slate-900 mt-0.5">
                {shoe.specs.drop} · {shoe.specs.weight}
              </dd>
            </div>
          </dl>
        )}

        <div className="flex items-center gap-4 pt-2">
          {shoe.price > 0 && (
            <span className="text-xl font-semibold font-mono tabular-nums text-slate-950">
              {formatMoney(shoe.price, currency)}
            </span>
          )}
          <button
            type="button"
            onClick={() => onSelectShoe(shoe)}
            className="px-4 py-2 rounded-lg bg-slate-950 hover:bg-slate-800 text-white text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {t(lang, 'inspectSilhouette')}
          </button>
        </div>
      </div>
    </div>
  );
};

export const ScrollShowcase: React.FC<ScrollShowcaseProps> = ({
  shoes,
  currency,
  lang,
  onSelectShoe,
}) => {
  const liveFeatured = shoes.filter((s) => s.status === 'active').slice(0, 3);
  const featured: Shoe[] =
    liveFeatured.length > 0
      ? liveFeatured
      : DYNAMIC_STUDIO_SLOTS.map((slot) => ({
          id: slot.slotId,
          name: slot.title,
          brandLine: slot.brandLine,
          style: slot.style,
          gender: slot.gender,
          description: slot.summary,
          colorway: slot.defaultColorway,
          colorSwatches: slot.swatches,
          price: 0,
          regularPrice: 0,
          imageUrl: buildStudioShoeVisual(
            slot.title,
            slot.style,
            slot.gender,
            slot.defaultColorway
          ),
          visualTheme: slot.visualTheme,
          isTrending: false,
          isHero: true,
          totalStock: 0,
          sizes: [],
          specs: slot.specs,
          status: 'active',
          source: 'curated',
        }));

  return (
    <section id="collections" className="bg-[#F6F6F3] text-slate-950 py-14 lg:py-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl mb-8 space-y-2">
          <p className="text-xs font-medium text-blue-700 tracking-wide">{t(lang, 'showcaseEyebrow')}</p>
          <h2 className="text-2xl sm:text-4xl font-bold font-display tracking-tight text-balance">
            {t(lang, 'showcaseTitle')}
          </h2>
        </div>

        <div>
          {featured.map((shoe, idx) => (
            <ShowcaseRow
              key={shoe.id}
              shoe={shoe}
              index={idx}
              currency={currency}
              lang={lang}
              onSelectShoe={onSelectShoe}
            />
          ))}
        </div>
      </div>
    </section>
  );
};
