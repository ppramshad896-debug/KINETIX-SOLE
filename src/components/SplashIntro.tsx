import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';

interface SplashIntroProps {
  onComplete: () => void;
}

export const SplashIntro: React.FC<SplashIntroProps> = ({ onComplete }) => {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const fadeDelay = reduced ? 320 : 2850;
    const doneDelay = reduced ? 520 : 3350;

    const fadeTimer = window.setTimeout(() => setVisible(false), fadeDelay);
    const doneTimer = window.setTimeout(() => onComplete(), doneDelay);

    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(doneTimer);
    };
  }, [onComplete]);

  const handleSkip = () => {
    setVisible(false);
    window.setTimeout(() => onComplete(), 320);
  };

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="kinetix-splash"
          initial={{ opacity: 1 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, scale: 1.03 }}
          transition={{ duration: 0.48, ease: [0.16, 1, 0.3, 1] }}
          className="fixed inset-0 z-[90] bg-[#0B0F17] text-white flex flex-col items-center justify-center overflow-hidden px-6"
          role="dialog"
          aria-label="KINETIX SOLE Opening Animation"
        >
          {/* Subtle Ambient Radial Glow */}
          <motion.div
            aria-hidden="true"
            initial={{ opacity: 0, scale: 0.7 }}
            animate={{ opacity: [0, 0.55, 0.35], scale: [0.7, 1.15, 1] }}
            transition={{ duration: 2.6, ease: 'easeOut' }}
            className="absolute w-[560px] h-[560px] rounded-full bg-blue-600/20 blur-[120px] pointer-events-none"
          />

          {/* Horizontal Kinetic Sweep Line */}
          <motion.div
            aria-hidden="true"
            initial={{ scaleX: 0, opacity: 0 }}
            animate={{ scaleX: [0, 1, 1], opacity: [0, 0.6, 0.14] }}
            transition={{ duration: 2.2, ease: [0.16, 1, 0.3, 1] }}
            className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-px bg-gradient-to-r from-transparent via-blue-400 to-transparent origin-left pointer-events-none"
          />

          {/* Skip Button */}
          <button
            type="button"
            onClick={handleSkip}
            className="absolute top-6 right-6 px-3.5 py-1.5 rounded-lg border border-white/15 bg-white/5 hover:bg-white/15 text-xs font-medium text-slate-300 hover:text-white transition-colors cursor-pointer"
          >
            Skip Intro
          </button>

          <div className="relative z-10 flex flex-col items-center text-center max-w-xl">
            {/* Minimalist Nike-Inspired Aerodynamic Shoe Outline + Geometric Emblem */}
            <motion.svg
              viewBox="0 0 460 220"
              className="w-72 sm:w-96 h-auto mb-3 overflow-visible"
              aria-hidden="true"
              initial={{ rotate: -5, scale: 0.92 }}
              animate={{ rotate: -2, scale: 1 }}
              transition={{ duration: 1.7, ease: [0.16, 1, 0.3, 1] }}
            >
              <defs>
                <linearGradient id="splashStroke" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#60A5FA" />
                  <stop offset="50%" stopColor="#F8FAFC" />
                  <stop offset="100%" stopColor="#3B82F6" />
                </linearGradient>
                <linearGradient id="splashSwoop" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#3B82F6" />
                  <stop offset="100%" stopColor="#FFFFFF" />
                </linearGradient>
              </defs>

              {/* Minimalist Geometric Studio Ring Behind Heel */}
              <motion.circle
                cx="148"
                cy="112"
                r="62"
                fill="none"
                stroke="#3B82F6"
                strokeOpacity="0.22"
                strokeWidth="1"
                initial={{ pathLength: 0, opacity: 0 }}
                animate={{ pathLength: 1, opacity: 1 }}
                transition={{ duration: 1.4, ease: 'easeOut' }}
              />

              {/* Sculpted Aerodynamic Upper Line */}
              <motion.path
                d="M 64 148 C 68 114 82 88 102 82 C 118 52 144 48 168 62 C 186 72 204 80 232 82 C 288 86 346 100 390 128 C 398 134 396 144 384 146 L 68 148 Z"
                fill="none"
                stroke="url(#splashStroke)"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                initial={{ pathLength: 0, opacity: 0.15 }}
                animate={{ pathLength: 1, opacity: 1 }}
                transition={{ duration: 1.45, ease: [0.16, 1, 0.3, 1] }}
              />

              {/* Signature Tapered Kinetic Speed Swoop */}
              <motion.path
                d="M 118 124 C 166 138 238 122 336 106 C 254 134 186 150 112 138 Z"
                fill="url(#splashSwoop)"
                initial={{ opacity: 0, scaleX: 0 }}
                animate={{ opacity: 0.95, scaleX: 1 }}
                transition={{ duration: 0.85, delay: 0.65, ease: [0.16, 1, 0.3, 1] }}
              />

              {/* Sculpted Rocker Midsole + Cushion Chamber Outline */}
              <motion.path
                d="M 56 155 C 128 174 268 176 394 152 L 390 163 C 266 188 128 186 60 166 Z"
                fill="none"
                stroke="#E2E8F0"
                strokeWidth="1.9"
                strokeLinecap="round"
                initial={{ pathLength: 0, opacity: 0 }}
                animate={{ pathLength: 1, opacity: 0.92 }}
                transition={{ duration: 1.1, delay: 0.35, ease: [0.16, 1, 0.3, 1] }}
              />

              {/* Translucent Air Pod Cushion Highlight */}
              <motion.rect
                x="96"
                y="153"
                width="44"
                height="9"
                rx="4.5"
                fill="#60A5FA"
                initial={{ opacity: 0 }}
                animate={{ opacity: 0.85 }}
                transition={{ duration: 0.5, delay: 1.05 }}
              />
            </motion.svg>

            {/* Brand Mark Typography Reveal */}
            <motion.div
              initial={{ opacity: 0, y: 18, letterSpacing: '0.32em' }}
              animate={{ opacity: 1, y: 0, letterSpacing: '0.14em' }}
              transition={{ duration: 0.9, delay: 0.65, ease: [0.16, 1, 0.3, 1] }}
              className="text-4xl sm:text-6xl font-bold font-display text-white tracking-wider"
            >
              KINETIX SOLE
            </motion.div>

            <motion.p
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, delay: 1.15, ease: 'easeOut' }}
              className="mt-3 text-xs sm:text-sm font-mono uppercase tracking-[0.26em] text-blue-300"
            >
              Boys &amp; Girls Footwear Studio · 2027
            </motion.p>

            {/* Precision Progress Bar */}
            <div className="mt-8 w-52 sm:w-64 h-[2px] bg-white/15 rounded-full overflow-hidden">
              <motion.div
                initial={{ scaleX: 0 }}
                animate={{ scaleX: 1 }}
                transition={{ duration: 2.7, ease: [0.22, 1, 0.36, 1] }}
                className="w-full h-full bg-gradient-to-r from-blue-500 via-white to-blue-400 origin-left"
              />
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
