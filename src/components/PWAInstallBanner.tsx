import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Loader2,
  MoreVertical,
  PlusSquare,
  Share,
  WifiOff,
  X,
} from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';
import type { Language } from '../types';
import { t } from '../i18n';

interface PWAInstallButtonProps {
  lang: Language;
  variant?: 'hero' | 'header' | 'menu';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ lang, variant = 'hero' }) => {
  const { isInstallable, isInstalled, isIOS, installStatus, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [feedback, setFeedback] = useState('');

  useEffect(() => {
    if (!feedback) return;
    const timer = window.setTimeout(() => setFeedback(''), 3600);
    return () => window.clearTimeout(timer);
  }, [feedback]);

  const handleClick = async () => {
    if (isInstalled || installStatus === 'installing') return;
    if (isInstallable) {
      const outcome = await install();
      if (outcome === 'accepted') {
        setFeedback(t(lang, 'installSuccessFeedback'));
        return;
      }
      if (outcome === 'dismissed') {
        setFeedback(t(lang, 'installPromptDismissed'));
        return;
      }
    }
    setShowGuide(true);
  };

  if (isInstalled) {
    return (
      <span
        className={`inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 font-medium ${
          variant === 'hero'
            ? 'px-4 py-2.5 text-sm rounded-lg bg-emerald-500/15 text-emerald-300 border border-emerald-400/30'
            : variant === 'header'
              ? 'px-2.5 py-1.5 text-xs rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200'
              : 'w-full justify-center px-3.5 py-2 text-xs rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200'
        }`}
      >
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
        <span>{t(lang, 'appInstalled')}</span>
      </span>
    );
  }

  const isBusy = installStatus === 'installing';

  const buttonClasses =
    variant === 'hero'
      ? 'px-4 py-2.5 text-sm rounded-lg bg-white/15 hover:bg-white/25 text-white border border-white/30 backdrop-blur-sm'
      : variant === 'header'
        ? 'px-3 py-1.5 text-xs rounded-md bg-blue-600 hover:bg-blue-700 text-white font-semibold'
        : 'w-full justify-center px-3.5 py-2.5 text-xs rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold';

  return (
    <>
      <button
        type="button"
        disabled={isBusy}
        onClick={() => void handleClick()}
        aria-label={t(lang, 'installApp')}
        className={`inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 font-medium transition-colors cursor-pointer disabled:opacity-70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 ${buttonClasses}`}
      >
        {isBusy ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
        ) : (
          <Download className="w-3.5 h-3.5 shrink-0" />
        )}
        <span>{isBusy ? t(lang, 'installingApp') : t(lang, 'installApp')}</span>
      </button>

      {feedback && (
        <div
          role="status"
          className="fixed bottom-5 left-5 z-50 flex items-center gap-2 rounded-lg bg-slate-950 text-white px-4 py-2.5 text-xs font-medium shadow-xl border border-slate-700"
        >
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label={t(lang, 'iosInstallTitle')}
          onClick={() => setShowGuide(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-white text-slate-950 p-6 shadow-2xl border border-slate-200 space-y-5"
          >
            {/* App Preview Identity Card */}
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3.5">
                <img
                  src="/pwa-192x192.png"
                  alt="KINETIX SOLE App Icon"
                  className="w-12 h-12 rounded-xl border border-slate-200 shadow-sm shrink-0"
                />
                <div>
                  <h3 className="text-base font-bold font-display text-slate-950">
                    {t(lang, 'iosInstallTitle')}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {t(lang, 'installModalSubtitle')}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="p-2 rounded-lg text-slate-500 hover:text-slate-950 hover:bg-slate-100 cursor-pointer shrink-0"
                aria-label={t(lang, 'close')}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Visual Step-by-Step Guide */}
            <ol className="space-y-3">
              {isIOS ? (
                <>
                  <li className="flex items-center gap-3 p-3.5 rounded-xl bg-[#F6F6F3] border border-slate-200">
                    <span className="w-6 h-6 rounded-full bg-slate-950 text-white text-xs font-mono font-bold flex items-center justify-center shrink-0">
                      1
                    </span>
                    <div className="w-9 h-9 rounded-lg bg-white border border-slate-200 flex items-center justify-center shrink-0">
                      <Share className="w-4 h-4 text-blue-600" />
                    </div>
                    <span className="text-xs sm:text-sm font-medium text-slate-800 leading-snug">
                      {t(lang, 'installStep1Ios')}
                    </span>
                  </li>
                  <li className="flex items-center gap-3 p-3.5 rounded-xl bg-[#F6F6F3] border border-slate-200">
                    <span className="w-6 h-6 rounded-full bg-slate-950 text-white text-xs font-mono font-bold flex items-center justify-center shrink-0">
                      2
                    </span>
                    <div className="w-9 h-9 rounded-lg bg-white border border-slate-200 flex items-center justify-center shrink-0">
                      <PlusSquare className="w-4 h-4 text-blue-600" />
                    </div>
                    <span className="text-xs sm:text-sm font-medium text-slate-800 leading-snug">
                      {t(lang, 'installStep2Ios')}
                    </span>
                  </li>
                  <li className="flex items-center gap-3 p-3.5 rounded-xl bg-[#F6F6F3] border border-slate-200">
                    <span className="w-6 h-6 rounded-full bg-slate-950 text-white text-xs font-mono font-bold flex items-center justify-center shrink-0">
                      3
                    </span>
                    <div className="w-9 h-9 rounded-lg bg-white border border-slate-200 flex items-center justify-center shrink-0">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    </div>
                    <span className="text-xs sm:text-sm font-medium text-slate-800 leading-snug">
                      {t(lang, 'installStep3Ios')}
                    </span>
                  </li>
                </>
              ) : (
                <>
                  <li className="flex items-center gap-3 p-3.5 rounded-xl bg-[#F6F6F3] border border-slate-200">
                    <span className="w-6 h-6 rounded-full bg-slate-950 text-white text-xs font-mono font-bold flex items-center justify-center shrink-0">
                      1
                    </span>
                    <div className="w-9 h-9 rounded-lg bg-white border border-slate-200 flex items-center justify-center shrink-0">
                      <MoreVertical className="w-4 h-4 text-blue-600" />
                    </div>
                    <span className="text-xs sm:text-sm font-medium text-slate-800 leading-snug">
                      {t(lang, 'installStep1Browser')}
                    </span>
                  </li>
                  <li className="flex items-center gap-3 p-3.5 rounded-xl bg-[#F6F6F3] border border-slate-200">
                    <span className="w-6 h-6 rounded-full bg-slate-950 text-white text-xs font-mono font-bold flex items-center justify-center shrink-0">
                      2
                    </span>
                    <div className="w-9 h-9 rounded-lg bg-white border border-slate-200 flex items-center justify-center shrink-0">
                      <Download className="w-4 h-4 text-blue-600" />
                    </div>
                    <span className="text-xs sm:text-sm font-medium text-slate-800 leading-snug">
                      {t(lang, 'installStep2Browser')}
                    </span>
                  </li>
                  <li className="flex items-center gap-3 p-3.5 rounded-xl bg-[#F6F6F3] border border-slate-200">
                    <span className="w-6 h-6 rounded-full bg-slate-950 text-white text-xs font-mono font-bold flex items-center justify-center shrink-0">
                      3
                    </span>
                    <div className="w-9 h-9 rounded-lg bg-white border border-slate-200 flex items-center justify-center shrink-0">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    </div>
                    <span className="text-xs sm:text-sm font-medium text-slate-800 leading-snug">
                      {t(lang, 'installStep3Browser')}
                    </span>
                  </li>
                </>
              )}
            </ol>

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full py-2.5 px-4 rounded-xl bg-slate-950 hover:bg-slate-800 text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              {t(lang, 'gotIt')}
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineBanner: React.FC<{ lang: Language }> = ({ lang }) => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-lg bg-amber-600 px-3.5 py-2 text-xs font-medium text-white shadow-lg">
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>{t(lang, 'offlineBanner')}</span>
    </div>
  );
};
