import React, { useMemo } from 'react';
import { motion } from 'motion/react';
import { BellRing, CalendarClock, Check, HelpCircle } from 'lucide-react';
import { DYNAMIC_STUDIO_SLOTS } from '../data/catalogSeed';
import type { Language, Shoe, StoreConfig } from '../types';
import { t } from '../i18n';
import { InteractiveShoe3DStage } from './InteractiveShoe3DStage';
import { PWAInstallButton } from './PWAInstallBanner';

interface LaunchCountdownViewProps {
  config: StoreConfig;
  shoes: Shoe[];
  remainingMs: number | null;
  lang: Language;
  vipJoined: boolean;
  hasVerifiedAccount: boolean;
  onJoinVip: () => void;
  onOpenInquiry: () => void;
}

function pad2(value: number): string {
  return String(Math.max(0, value)).padStart(2, '0');
}

export const LaunchCountdownView: React.FC<LaunchCountdownViewProps> = ({
  config,
  shoes,
  remainingMs,
  lang,
  vipJoined,
  hasVerifiedAccount,
  onJoinVip,
  onOpenInquiry,
}) => {
  const previewShoe = useMemo(() => {
    const active = shoes.filter((s) => s.status === 'active');
    return active.find((s) => s.isHero) || active[0] || null;
  }, [shoes]);

  const fallbackSlot = DYNAMIC_STUDIO_SLOTS[0];

  const countdownParts = useMemo(() => {
    if (remainingMs === null || remainingMs <= 0) {
      return { days: '00', hours: '00', mins: '00', secs: '00' };
    }
    const totalSecs = Math.floor(remainingMs / 1000);
    const days = Math.floor(totalSecs / 86400);
    const hours = Math.floor((totalSecs % 86400) / 3600);
    const mins = Math.floor((totalSecs % 3600) / 60);
    const secs = totalSecs % 60;
    return {
      days: pad2(days),
      hours: pad2(hours),
      mins: pad2(mins),
      secs: pad2(secs),
    };
  }, [remainingMs]);

  const formattedDropDate = useMemo(() => {
    if (!config.launchAt) return '';
    try {
      const dt = new Date(config.launchAt);
      if (Number.isNaN(dt.getTime())) return '';
      return dt.toLocaleString(lang === 'ml' ? 'ml-IN' : 'en-IN', {
        dateStyle: 'medium',
        timeStyle: 'short',
      });
    } catch {
      return '';
    }
  }, [config.launchAt, lang]);

  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -12 }}
      transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
      className="bg-[#0B0F17] text-slate-100 border-b border-slate-800 py-10 sm:py-16"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
        {/* Left Column: Countdown Timer & Drop Editorial */}
        <div className="lg:col-span-6 space-y-6">
          <div className="flex flex-wrap items-center gap-2 text-xs text-blue-300 font-medium tracking-wide">
            <span>{t(lang, 'preLaunchEyebrow')}</span>
            <span aria-hidden="true">·</span>
            <span>{t(lang, 'shoesOnlyBadge')}</span>
          </div>

          <h1
            className="text-3xl sm:text-5xl font-bold font-display tracking-tight text-white leading-[1.08]"
            style={{ textWrap: 'balance' }}
          >
            {config.launchTitle || t(lang, 'preLaunchDefaultTitle')}
          </h1>

          <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-xl">
            {config.launchSubtitle || t(lang, 'preLaunchDefaultSubtitle')}
          </p>

          {/* Real-Time Countdown Matrix */}
          <div className="space-y-3 pt-1">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
              <span className="font-medium text-slate-200">{t(lang, 'preLaunchLiveIn')}</span>
              {formattedDropDate && (
                <span className="inline-flex items-center gap-1.5 font-mono text-slate-300">
                  <CalendarClock className="w-3.5 h-3.5 text-blue-400" />
                  <span>
                    {t(lang, 'preLaunchUnlockTime')}: {formattedDropDate}
                  </span>
                </span>
              )}
            </div>

            {remainingMs !== null ? (
              <div className="grid grid-cols-4 gap-3">
                {[
                  { value: countdownParts.days, label: t(lang, 'launchDays') },
                  { value: countdownParts.hours, label: t(lang, 'launchHours') },
                  { value: countdownParts.mins, label: t(lang, 'launchMins') },
                  { value: countdownParts.secs, label: t(lang, 'launchSecs') },
                ].map((unit) => (
                  <div
                    key={unit.label}
                    className="rounded-xl bg-[#121826] border border-slate-800 px-3 py-4 text-center"
                  >
                    <p className="text-2xl sm:text-4xl font-bold font-mono tabular-nums text-white tracking-tight">
                      {unit.value}
                    </p>
                    <p className="text-[11px] font-medium text-slate-400 mt-1">{unit.label}</p>
                  </div>
                ))}
              </div>
            ) : (
              <div className="rounded-xl bg-[#121826] border border-slate-800 px-5 py-4 text-sm text-slate-200">
                {t(lang, 'preLaunchDefaultSubtitle')}
              </div>
            )}
          </div>

          {/* Primary Pre-Launch Actions */}
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={onJoinVip}
              disabled={vipJoined}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:bg-emerald-700 text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {vipJoined ? (
                <Check className="w-4 h-4 shrink-0" />
              ) : (
                <BellRing className="w-4 h-4 shrink-0" />
              )}
              <span>
                {vipJoined
                  ? t(lang, 'vipJoined')
                  : hasVerifiedAccount
                    ? t(lang, 'notifyLaunchBtn')
                    : `${t(lang, 'notifyLaunchBtn')} · ${t(lang, 'signIn')}`}
              </span>
            </button>

            <button
              type="button"
              onClick={onOpenInquiry}
              className="inline-flex items-center gap-2 px-4 py-3 rounded-lg bg-[#121826] hover:bg-slate-800 border border-slate-700 text-slate-100 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <HelpCircle className="w-4 h-4 text-blue-400 shrink-0" />
              <span>{t(lang, 'navInquiry')}</span>
            </button>

            <PWAInstallButton lang={lang} variant="hero" />
          </div>
        </div>

        {/* Right Column: Live Interactive 3D Footwear Drop Stage */}
        <div className="lg:col-span-6">
          <div className="rounded-2xl bg-[#111726] border border-slate-800 overflow-hidden p-4 sm:p-6 space-y-3">
            <div className="flex items-center justify-between gap-3 text-xs text-slate-400">
              <span className="font-medium text-slate-200 truncate">
                {previewShoe ? previewShoe.name : fallbackSlot.title}
              </span>
              <span className="shrink-0">
                {previewShoe ? `${previewShoe.gender} · ${previewShoe.style}` : `${fallbackSlot.gender} · ${fallbackSlot.style}`}
              </span>
            </div>

            <InteractiveShoe3DStage
              name={previewShoe ? previewShoe.name : fallbackSlot.title}
              style={previewShoe ? previewShoe.style : fallbackSlot.style}
              gender={previewShoe ? previewShoe.gender : fallbackSlot.gender}
              colorway={previewShoe ? previewShoe.colorway : fallbackSlot.defaultColorway}
              swatches={previewShoe ? previewShoe.colorSwatches : fallbackSlot.swatches}
              imageUrl={previewShoe?.imageUrl}
              specs={previewShoe?.specs || fallbackSlot.specs}
              theme="dark"
              autoTourDefault
              lang={lang}
            />
          </div>
        </div>
      </div>
    </motion.section>
  );
};
