import React, { useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  updateProfile,
} from 'firebase/auth';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { LogIn, MailCheck, UserPlus, X } from 'lucide-react';
import { auth, db, googleProvider } from '../firebase';
import type { Language } from '../types';
import { t } from '../i18n';

interface AuthModalProps {
  isOpen: boolean;
  initialMode?: 'signin' | 'register';
  lang: Language;
  onClose: () => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  initialMode = 'signin',
  lang,
  onClose,
}) => {
  const [mode, setMode] = useState<'signin' | 'register'>(initialMode);
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [preferredSize, setPreferredSize] = useState('UK 7');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [verificationSent, setVerificationSent] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setMode(initialMode);
      setError('');
      setVerificationSent(false);
    }
  }, [isOpen, initialMode]);

  if (!isOpen) return null;

  const ensureCustomerProfile = async (uid: string, name: string, mail: string, size?: string) => {
    await setDoc(
      doc(db, 'users', uid),
      {
        uid,
        displayName: name || 'KINETIX Shopper',
        email: mail,
        preferredSize: size || 'UK 7',
        language: lang,
        role: 'customer',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  };

  const handleGoogleSignIn = async () => {
    setError('');
    setLoading(true);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      await ensureCustomerProfile(
        cred.user.uid,
        cred.user.displayName || 'Shopper',
        cred.user.email || ''
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google Sign-In failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (mode === 'register') {
        if (displayName.trim().length < 2) {
          setError('Please enter your full name.');
          setLoading(false);
          return;
        }
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        await updateProfile(cred.user, { displayName: displayName.trim() });
        await sendEmailVerification(cred.user);
        await ensureCustomerProfile(
          cred.user.uid,
          displayName.trim(),
          cred.user.email || email.trim(),
          preferredSize
        );
        setVerificationSent(true);
      } else {
        await signInWithEmailAndPassword(auth, email.trim(), password);
        onClose();
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Authentication failed.';
      if (msg.includes('operation-not-allowed')) {
        setError(
          'Email/Password sign-in is not enabled yet in Firebase Console Authentication providers. Please use Google Sign-In or enable Email/Password in Firebase Console.'
        );
      } else {
        setError(msg);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={mode === 'signin' ? t(lang, 'signIn') : t(lang, 'register')}
    >
      <div className="w-full max-w-md rounded-2xl bg-white text-slate-950 p-6 sm:p-7 shadow-2xl border border-slate-200 space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold font-display">
              {mode === 'signin' ? t(lang, 'signIn') : t(lang, 'register')}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">{t(lang, 'authSubtitle')}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t(lang, 'close')}
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Separate Sign In / Register Switch */}
        <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#F6F6F3] border border-slate-200">
          <button
            type="button"
            onClick={() => {
              setMode('signin');
              setError('');
              setVerificationSent(false);
            }}
            className={`py-2 text-xs font-semibold rounded-md flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
              mode === 'signin' ? 'bg-slate-950 text-white' : 'text-slate-600 hover:text-slate-950'
            }`}
          >
            <LogIn className="w-3.5 h-3.5" />
            <span>{t(lang, 'signIn')}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError('');
              setVerificationSent(false);
            }}
            className={`py-2 text-xs font-semibold rounded-md flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
              mode === 'register' ? 'bg-slate-950 text-white' : 'text-slate-600 hover:text-slate-950'
            }`}
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>{t(lang, 'register')}</span>
          </button>
        </div>

        {verificationSent ? (
          <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 space-y-3 text-xs text-emerald-900">
            <div className="flex items-center gap-2 font-semibold">
              <MailCheck className="w-4 h-4" />
              <span>{t(lang, 'verificationSentTitle')}</span>
            </div>
            <p className="leading-relaxed">
              {t(lang, 'verificationSentBody')} (<strong>{email}</strong>)
            </p>
            <button
              type="button"
              onClick={async () => {
                await auth.currentUser?.reload();
                onClose();
              }}
              className="w-full py-2 rounded-lg bg-emerald-700 text-white font-semibold hover:bg-emerald-800 cursor-pointer"
            >
              {t(lang, 'refreshVerification')}
            </button>
          </div>
        ) : (
          <>
            <button
              type="button"
              disabled={loading}
              onClick={() => void handleGoogleSignIn()}
              className="w-full py-2.5 px-4 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-sm font-semibold text-slate-900 flex items-center justify-center gap-2.5 transition-colors cursor-pointer"
            >
              <span>{t(lang, 'continueWithGoogle')}</span>
            </button>

            <div className="flex items-center gap-3 text-[11px] text-slate-400">
              <div className="flex-1 h-px bg-slate-200" />
              <span>{t(lang, 'orUseEmail')}</span>
              <div className="flex-1 h-px bg-slate-200" />
            </div>

            <form onSubmit={(e) => void handleEmailAuth(e)} className="space-y-3">
              {mode === 'register' && (
                <>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      {t(lang, 'fullName')}
                    </label>
                    <input
                      type="text"
                      required
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="Aarav Nair"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-slate-950"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      {t(lang, 'preferredShoeSize')}
                    </label>
                    <select
                      value={preferredSize}
                      onChange={(e) => setPreferredSize(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-slate-950"
                    >
                      {['UK 3', 'UK 4', 'UK 5', 'UK 6', 'UK 7', 'UK 8', 'UK 9', 'UK 10', 'UK 11'].map(
                        (sz) => (
                          <option key={sz} value={sz}>
                            {sz}
                          </option>
                        )
                      )}
                    </select>
                  </div>
                </>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  {t(lang, 'emailLabel')}
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-slate-950"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  {t(lang, 'passwordLabel')}
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={t(lang, 'passwordPlaceholder')}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-slate-950"
                />
              </div>

              {error && <p className="text-xs text-red-600 leading-relaxed">{error}</p>}

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 rounded-xl bg-slate-950 hover:bg-blue-700 text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                {loading
                  ? t(lang, 'pleaseWait')
                  : mode === 'signin'
                    ? t(lang, 'signIn')
                    : t(lang, 'register')}
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
};
