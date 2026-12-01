import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { Pause, Play, RotateCw, Sparkles } from 'lucide-react';
import type { Language, ShoeGender, ShoeSpecs, ShoeStyle } from '../types';
import { t } from '../i18n';
import { getShoeSwatches, resolveShoePalette } from '../utils/shoeVisual';

interface InteractiveShoe3DStageProps {
  name: string;
  style: ShoeStyle;
  gender: ShoeGender;
  colorway: string;
  swatches?: string[];
  imageUrl?: string;
  specs?: ShoeSpecs;
  theme?: 'dark' | 'light';
  autoTourDefault?: boolean;
  compact?: boolean;
  lang: Language;
  onSwatchChange?: (colorway: string) => void;
}

interface TourZone {
  id: string;
  title: string;
  zoom: number;
  panX: number;
  panY: number;
  yaw: number;
  pitch: number;
  detail: (specs?: ShoeSpecs) => string;
}

const TOUR_ZONES: TourZone[] = [
  {
    id: 'upper',
    title: 'Upper Material & Weave',
    zoom: 1.38,
    panX: 10,
    panY: 8,
    yaw: -18,
    pitch: 8,
    detail: (s) => s?.upper || 'Breathable Monofilament Knit & Structured Overlays',
  },
  {
    id: 'lacing',
    title: 'Lacing & Collar Lock',
    zoom: 1.44,
    panX: 34,
    panY: 22,
    yaw: -36,
    pitch: 12,
    detail: () => 'Anatomical Heel Lock Collar & High-Tensile Lacing Matrix',
  },
  {
    id: 'midsole',
    title: 'Midsole Cushion Core',
    zoom: 1.4,
    panX: -6,
    panY: -22,
    yaw: 16,
    pitch: -5,
    detail: (s) =>
      `${s?.midsole || 'Dual-Density Kinetic Foam'} · Drop ${s?.drop || '7 mm'}`,
  },
  {
    id: 'outsole',
    title: 'Outsole Tread & Grip',
    zoom: 1.36,
    panX: -18,
    panY: -26,
    yaw: 148,
    pitch: -22,
    detail: (s) => s?.outsole || 'High-Abrasion Multi-Surface Carbon Rubber',
  },
  {
    id: 'silhouette',
    title: 'Full Fit & Durability',
    zoom: 1.04,
    panX: 0,
    panY: 0,
    yaw: -12,
    pitch: 6,
    detail: (s) => `Weight ${s?.weight || '248 g'} · Closed-Toe Support Certified`,
  },
];

const ShoeVectorLayers: React.FC<{
  colorway: string;
  style: ShoeStyle;
  gender: ShoeGender;
  yaw: number;
  theme?: 'dark' | 'light';
}> = ({ colorway, style, gender, yaw, theme = 'dark' }) => {
  const palette = resolveShoePalette(colorway, style);
  const isHigh = style === 'Court & Athletic';
  const isRunner = style === 'Running';
  const normalizedYaw = ((yaw % 360) + 360) % 360;
  const showingSoleSide = normalizedYaw > 105 && normalizedYaw < 255;

  const collarPath = isHigh
    ? 'C 146 150 156 96 176 90 C 194 86 212 108 232 132'
    : 'C 142 162 158 122 184 126 C 202 128 214 146 238 156';

  const midsolePath = isRunner
    ? 'M 86 242 C 138 258 286 264 414 238 C 430 234 436 220 426 210 C 378 216 254 224 102 214 C 90 220 82 232 86 242 Z'
    : 'M 90 240 C 148 252 296 256 416 238 C 428 236 432 222 422 212 C 366 218 242 222 104 214 C 92 220 86 230 90 240 Z';

  const gradSuffix = palette.upperPrimary.replace(/[^a-zA-Z0-9]/g, '');

  return (
    <svg viewBox="0 0 520 350" className="w-full h-full select-none">
      <defs>
        <linearGradient id={`up_${gradSuffix}`} x1="0%" y1="0%" x2="100%" y2="85%">
          <stop offset="0%" stopColor={palette.upperPrimary} />
          <stop offset="60%" stopColor={palette.upperSecondary} />
          <stop offset="100%" stopColor={palette.upperPrimary} />
        </linearGradient>
        <linearGradient id={`sole_${gradSuffix}`} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#E2E8F0" />
          <stop offset="50%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#CBD5E1" />
        </linearGradient>
        <linearGradient id={`sw_${gradSuffix}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={palette.accent} />
          <stop offset="100%" stopColor="#FFFFFF" />
        </linearGradient>
        <radialGradient id="pedestalShadow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#000000" stopOpacity="0.62" />
          <stop offset="100%" stopColor="#000000" stopOpacity="0" />
        </radialGradient>
      </defs>

      <ellipse cx="260" cy="276" rx="176" ry="15" fill="url(#pedestalShadow)" />

      {showingSoleSide ? (
        /* Sole / Underside Traction Geometry when rotated past ~105° */
        <g transform="translate(0, 12)">
          <path
            d="M 96 176 C 112 114 256 116 422 178 C 408 236 258 234 96 176 Z"
            fill={palette.outsole}
            stroke={palette.upperSecondary}
            strokeWidth="2.5"
          />
          <path
            d="M 134 176 Q 256 148 384 176 Q 256 206 134 176 Z"
            fill={palette.midsole}
            opacity="0.92"
          />
          <g stroke={palette.accent} strokeWidth="3.5" strokeLinecap="round">
            <line x1="142" y1="144" x2="164" y2="162" />
            <line x1="170" y1="140" x2="192" y2="158" />
            <line x1="316" y1="140" x2="342" y2="158" />
            <line x1="346" y1="146" x2="372" y2="164" />
            <line x1="142" y1="208" x2="164" y2="192" />
            <line x1="170" y1="212" x2="192" y2="196" />
            <line x1="316" y1="212" x2="342" y2="196" />
            <line x1="346" y1="206" x2="372" y2="190" />
          </g>
          <text
            x="260"
            y="181"
            textAnchor="middle"
            fontSize="11"
            fontWeight="700"
            letterSpacing="3"
            fill={palette.upperPrimary}
          >
            KINETIX GRIP SOLE
          </text>
        </g>
      ) : (
        /* Sculpted Minimalist Nike-Inspired Aerodynamic Silhouette */
        <g transform="translate(6, -12) rotate(-6 260 205)">
          <path
            d={`M 98 216 C 102 184 114 162 128 156 ${collarPath} C 264 160 288 154 318 164 C 366 176 410 194 426 212 C 428 218 422 222 412 222 L 102 222 Z`}
            fill={`url(#up_${gradSuffix})`}
            stroke="#FFFFFF"
            strokeOpacity="0.22"
            strokeWidth="1.4"
          />
          {/* Heel Stabilizer Wing */}
          <path
            d="M 102 218 C 108 178 128 156 154 152 L 194 218 Z"
            fill={palette.upperPrimary}
            opacity="0.92"
          />
          {/* Breathable Engineered Knit Vamp */}
          <path
            d="M 244 164 C 304 168 358 180 398 206 L 260 214 Z"
            fill={palette.upperSecondary}
            opacity="0.72"
          />
          {/* Micro Knit Texture Lines */}
          <g stroke="#FFFFFF" strokeOpacity="0.18" strokeWidth="1.1">
            <line x1="258" y1="176" x2="344" y2="188" />
            <line x1="250" y1="186" x2="366" y2="198" />
            <line x1="242" y1="196" x2="386" y2="207" />
          </g>
          {/* Tapered Kinetic Speed Swoop */}
          <path
            d="M 152 198 C 194 210 264 196 368 184 C 282 208 216 226 146 212 C 136 210 138 194 152 198 Z"
            fill={`url(#sw_${gradSuffix})`}
          />
          {/* Rocker Midsole + Air/PEBA Cushion Chamber */}
          <path
            d={midsolePath}
            fill={`url(#sole_${gradSuffix})`}
            stroke="#0F172A"
            strokeOpacity="0.2"
            strokeWidth="1.2"
          />
          <rect
            x="128"
            y="227"
            width="54"
            height="11"
            rx="5.5"
            fill={palette.accent}
            opacity="0.9"
          />
          <rect x="132" y="229" width="46" height="4" rx="2" fill="#FFFFFF" opacity="0.45" />
          {/* Outsole Carbon Plate */}
          <path
            d="M 88 242 C 148 258 292 264 422 238 L 418 247 C 290 272 148 268 92 251 Z"
            fill={palette.outsole}
          />
          {/* Precision Lacing Matrix */}
          <g stroke="#F8FAFC" strokeWidth="2.8" strokeLinecap="round" opacity="0.95">
            <line x1="234" y1="149" x2="256" y2="158" />
            <line x1="250" y1="154" x2="274" y2="164" />
            <line x1="268" y1="159" x2="292" y2="169" />
            <line x1="286" y1="165" x2="310" y2="174" />
          </g>
          {/* Rim Specular Highlight */}
          <path
            d="M 128 158 C 154 140 198 134 240 156"
            fill="none"
            stroke="#FFFFFF"
            strokeOpacity="0.42"
            strokeWidth="1.2"
            strokeLinecap="round"
          />
        </g>
      )}

      <text
        x="24"
        y="30"
        fontSize="10"
        fontWeight="600"
        letterSpacing="2.2"
        fill={theme === 'dark' ? '#94A3B8' : '#475569'}
      >
        {gender.toUpperCase()} · {style.toUpperCase()}
      </text>
    </svg>
  );
};

export const InteractiveShoe3DStage: React.FC<InteractiveShoe3DStageProps> = ({
  name,
  style,
  gender,
  colorway,
  swatches,
  imageUrl,
  specs,
  theme = 'dark',
  autoTourDefault = true,
  compact = false,
  lang,
  onSwatchChange,
}) => {
  const availableSwatches = useMemo(
    () => getShoeSwatches(colorway, swatches),
    [colorway, swatches]
  );

  const [activeColorway, setActiveColorway] = useState(colorway);
  const [prevColorway, setPrevColorway] = useState<string | null>(null);
  const [sprayKey, setSprayKey] = useState(0);

  const [yaw, setYaw] = useState(-14);
  const [pitch, setPitch] = useState(6);
  const [autoSpin, setAutoSpin] = useState(false);

  const [tourActive, setTourActive] = useState(autoTourDefault);
  const [tourIndex, setTourIndex] = useState(0);

  const draggingRef = useRef(false);
  const lastXRef = useRef(0);
  const lastYRef = useRef(0);
  const vxRef = useRef(0);
  const vyRef = useRef(0);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    setActiveColorway(colorway);
    setPrevColorway(null);
  }, [colorway]);

  useEffect(() => {
    setTourActive(autoTourDefault);
    setTourIndex(0);
  }, [name, autoTourDefault]);

  // Hands-free Automatic Material Quality Tour
  useEffect(() => {
    if (!tourActive) return;
    const id = window.setInterval(() => {
      setTourIndex((prev) => (prev + 1) % TOUR_ZONES.length);
    }, 3200);
    return () => window.clearInterval(id);
  }, [tourActive]);

  // Sync camera angles smoothly when auto-tour steps advance
  useEffect(() => {
    if (!tourActive) return;
    const zone = TOUR_ZONES[tourIndex];
    setYaw(zone.yaw);
    setPitch(zone.pitch);
  }, [tourActive, tourIndex]);

  // Optional smooth auto-spin when user toggles spin (and tour is off)
  useEffect(() => {
    if (!autoSpin || tourActive) return;
    let frame = 0;
    const tick = () => {
      if (!draggingRef.current) {
        setYaw((y) => y + 0.45);
      }
      frame = window.requestAnimationFrame(tick);
    };
    frame = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frame);
  }, [autoSpin, tourActive]);

  useEffect(() => {
    return () => {
      if (rafRef.current) window.cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const currentZone = tourActive ? TOUR_ZONES[tourIndex] : null;
  const activeZoom = currentZone ? currentZone.zoom : 1;
  const activePanX = currentZone ? currentZone.panX : 0;
  const activePanY = currentZone ? currentZone.panY : 0;

  const isExternalPhoto = Boolean(
    imageUrl && !imageUrl.startsWith('data:image/svg+xml')
  );

  const yieldToUser = () => {
    setTourActive(false);
    setAutoSpin(false);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    // Yield control immediately without fighting the user's touch/drag gesture
    yieldToUser();
    if (rafRef.current) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore if capture unavailable
    }
    draggingRef.current = true;
    lastXRef.current = e.clientX;
    lastYRef.current = e.clientY;
    vxRef.current = 0;
    vyRef.current = 0;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    const dx = e.clientX - lastXRef.current;
    const dy = e.clientY - lastYRef.current;
    lastXRef.current = e.clientX;
    lastYRef.current = e.clientY;

    vxRef.current = dx * 0.65;
    vyRef.current = dy * 0.25;
    setYaw((prev) => prev + dx * 0.72);
    if (e.pointerType === 'mouse' || Math.abs(dy) > 2) {
      setPitch((prev) => Math.max(-28, Math.min(28, prev - dy * 0.35)));
    }
  };

  const handlePointerUp = () => {
    if (!draggingRef.current) return;
    draggingRef.current = false;

    const coast = () => {
      if (Math.abs(vxRef.current) < 0.08 && Math.abs(vyRef.current) < 0.05) {
        rafRef.current = null;
        return;
      }
      setYaw((prev) => prev + vxRef.current);
      setPitch((prev) => Math.max(-28, Math.min(28, prev - vyRef.current * 0.5)));
      vxRef.current *= 0.93;
      vyRef.current *= 0.88;
      rafRef.current = window.requestAnimationFrame(coast);
    };
    rafRef.current = window.requestAnimationFrame(coast);
  };

  const handleSelectSwatch = (nextSwatch: string) => {
    if (nextSwatch === activeColorway) return;
    yieldToUser();
    setPrevColorway(activeColorway);
    setActiveColorway(nextSwatch);
    setSprayKey((k) => k + 1);
    onSwatchChange?.(nextSwatch);
    window.setTimeout(() => {
      setPrevColorway(null);
    }, 820);
  };

  const activePalette = resolveShoePalette(activeColorway, style);

  const stageBg =
    theme === 'dark'
      ? 'bg-gradient-to-br from-[#0A0F1A] via-[#0F172A] to-[#060911] border-white/15 text-white'
      : 'bg-gradient-to-br from-[#F6F6F3] via-[#EEEDE7] to-[#E2E0D8] border-slate-200 text-slate-900';

  const uiTextMuted = theme === 'dark' ? 'text-slate-300' : 'text-slate-600';

  return (
    <div className="space-y-3 select-none">
      {/* 3D Interactive Stage Canvas (pan-y keeps vertical mobile scroll responsive) */}
      <div
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onTouchStart={yieldToUser}
        onWheel={yieldToUser}
        className={`relative rounded-2xl border overflow-hidden cursor-grab active:cursor-grabbing touch-pan-y ${stageBg} ${
          compact ? 'h-[260px] sm:h-[310px]' : 'h-[320px] sm:h-[400px]'
        }`}
        style={{ perspective: '1200px' }}
        aria-label={`${name} interactive 3D inspection stage`}
      >
        {/* Dynamic Studio Rim Spotlight behind Shoe */}
        {theme === 'dark' && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-35 transition-colors duration-700"
            style={{
              background: `radial-gradient(circle at 52% 48%, ${activePalette.upperPrimary}55 0%, transparent 64%)`,
            }}
          />
        )}

        {/* Top Stage HUD: Material Tour Pill + Drag Hint */}
        <div className="absolute top-3 inset-x-3 z-20 flex items-center justify-between gap-2 pointer-events-none">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white/10 border border-white/15 text-white text-[11px] font-medium backdrop-blur-sm">
            <Sparkles className="w-3 h-3 text-blue-400" />
            <span>
              {tourActive && currentZone ? currentZone.title : t(lang, 'dragRotateHint')}
            </span>
          </div>

          <div className="flex items-center gap-1.5 pointer-events-auto">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setTourActive((v) => !v);
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white/90 hover:bg-white text-slate-950 text-[11px] font-semibold shadow-sm cursor-pointer"
            >
              {tourActive ? (
                <>
                  <Pause className="w-3 h-3" />
                  <span>{t(lang, 'pauseTour')}</span>
                </>
              ) : (
                <>
                  <Play className="w-3 h-3" />
                  <span>{t(lang, 'resumeTour')}</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setTourActive(false);
                setAutoSpin((s) => !s);
              }}
              aria-label="Toggle 360 auto-spin"
              className={`p-1.5 rounded-md border text-[11px] shadow-sm cursor-pointer ${
                autoSpin && !tourActive
                  ? 'bg-blue-600 text-white border-blue-600'
                  : 'bg-white/90 text-slate-800 border-slate-200 hover:bg-white'
              }`}
            >
              <RotateCw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Animated 3D Transform + Auto-Zoom Camera Wrapper */}
        <motion.div
          animate={{
            scale: activeZoom,
            x: `${activePanX}%`,
            y: `${activePanY}%`,
            rotateY: Math.sin((yaw * Math.PI) / 180) * 26,
            rotateX: pitch,
          }}
          transition={
            draggingRef.current
              ? { duration: 0.05, ease: 'linear' }
              : { duration: 0.72, ease: [0.16, 1, 0.3, 1] }
          }
          className="relative w-full h-full flex items-center justify-center p-4"
          style={{ transformStyle: 'preserve-3d' }}
        >
          {/* Base / Previous Layer (visible underneath during directional spray sweep) */}
          {isExternalPhoto ? (
            <div className="relative w-full h-full rounded-xl overflow-hidden flex items-center justify-center">
              <img
                src={imageUrl}
                alt={`${name} ${activeColorway}`}
                draggable={false}
                className="w-full h-full object-contain drop-shadow-2xl"
              />
              {/* Color-reactive mist glaze when user swaps spray swatches on external photo */}
              <div
                className="absolute inset-0 pointer-events-none mix-blend-color opacity-35 transition-colors duration-700"
                style={{ backgroundColor: activePalette.upperPrimary }}
              />
            </div>
          ) : (
            <div className="relative w-full h-full flex items-center justify-center">
              <div className="w-full h-full">
                <ShoeVectorLayers
                  colorway={prevColorway || activeColorway}
                  style={style}
                  gender={gender}
                  yaw={yaw}
                  theme={theme}
                />
              </div>

              {/* Directional Spray-Paint Wipe Overlay Layer */}
              {prevColorway && (
                <motion.div
                  key={`reveal_${sprayKey}`}
                  initial={{ clipPath: 'inset(0 100% 0 0)' }}
                  animate={{ clipPath: 'inset(0 0% 0 0)' }}
                  transition={{ duration: 0.72, ease: [0.16, 1, 0.3, 1] }}
                  className="absolute inset-0 w-full h-full pointer-events-none"
                >
                  <ShoeVectorLayers
                    colorway={activeColorway}
                    style={style}
                    gender={gender}
                    yaw={yaw}
                    theme={theme}
                  />
                </motion.div>
              )}
            </div>
          )}
        </motion.div>

        {/* Directional Aerosol Spray Mist Beam & Mist Droplets */}
        {sprayKey > 0 && prevColorway && (
          <motion.div
            key={`beam_${sprayKey}`}
            initial={{ x: '-20%', opacity: 0 }}
            animate={{ x: '115%', opacity: [0, 0.95, 0.95, 0] }}
            transition={{ duration: 0.74, ease: [0.16, 1, 0.3, 1] }}
            className="absolute inset-y-0 left-0 w-28 pointer-events-none z-20 flex items-center"
          >
            <div
              className="w-full h-[85%] rounded-full blur-2xl opacity-75"
              style={{
                background: `radial-gradient(circle, ${activePalette.upperPrimary} 0%, ${activePalette.accent} 45%, transparent 75%)`,
              }}
            />
            <div className="absolute inset-y-10 left-12 w-1 bg-white/70 blur-[2px]" />
          </motion.div>
        )}

        {/* Bottom Floating Callout Bar for Active Tour Zone or Angle Info */}
        <div className="absolute bottom-3 inset-x-3 z-20 flex items-end justify-between gap-2 pointer-events-none">
          <div className="px-3 py-1.5 rounded-lg bg-slate-950/85 text-white text-[11px] max-w-[76%] backdrop-blur-sm">
            {currentZone ? (
              <span>{currentZone.detail(specs)}</span>
            ) : (
              <span>
                {activeColorway} · Yaw {Math.round(((yaw % 360) + 360) % 360)}°
              </span>
            )}
          </div>

          <div className="flex items-center gap-1 pointer-events-auto">
            {TOUR_ZONES.map((z, idx) => (
              <button
                key={z.id}
                type="button"
                aria-label={`Inspect ${z.title}`}
                onClick={(e) => {
                  e.stopPropagation();
                  setTourIndex(idx);
                  setTourActive(true);
                }}
                className={`h-1.5 rounded-full transition-all cursor-pointer ${
                  tourActive && tourIndex === idx
                    ? 'w-5 bg-blue-600'
                    : 'w-2 bg-slate-400/70 hover:bg-slate-700'
                }`}
              />
            ))}
          </div>
        </div>
      </div>

      {/* Angle Presets + Spray-Paint Swatch Picker */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className={`text-[11px] font-medium mr-1 ${uiTextMuted}`}>
            {t(lang, 'sprayColorLabel')}:
          </span>
          {availableSwatches.map((swatch) => {
            const p = resolveShoePalette(swatch, style);
            const selected = swatch === activeColorway;
            return (
              <button
                key={swatch}
                type="button"
                title={swatch}
                aria-label={`Spray colorway ${swatch}`}
                onClick={() => handleSelectSwatch(swatch)}
                className={`w-6 h-6 rounded-full border-2 flex items-center justify-center transition-transform cursor-pointer ${
                  selected
                    ? 'scale-110 border-blue-500 ring-2 ring-blue-500/30'
                    : 'border-white/70 hover:scale-105'
                }`}
                style={{
                  background: `linear-gradient(135deg, ${p.upperPrimary} 55%, ${p.accent} 55%)`,
                }}
              />
            );
          })}
        </div>

        <div className="flex items-center gap-1 text-[11px]">
          {[
            { label: 'Side', y: -12, p: 4 },
            { label: '3/4', y: -38, p: 10 },
            { label: 'Heel', y: 42, p: 8 },
            { label: 'Sole', y: 150, p: -20 },
          ].map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => {
                setTourActive(false);
                setAutoSpin(false);
                setYaw(preset.y);
                setPitch(preset.p);
              }}
              className={`px-2 py-1 rounded border font-mono transition-colors cursor-pointer ${
                theme === 'dark'
                  ? 'border-white/20 text-slate-200 hover:bg-white/10'
                  : 'border-slate-300 text-slate-700 hover:bg-slate-200/70'
              }`}
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
