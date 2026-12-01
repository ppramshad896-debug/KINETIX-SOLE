import React, { useEffect, useState } from 'react';
import { CheckCircle2, HelpCircle, Send, X } from 'lucide-react';
import type { User } from 'firebase/auth';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type { Inquiry, InquiryTopic, Language, Shoe } from '../types';
import { t } from '../i18n';
import { assertFootwearOnly } from '../utils/shoeVisual';

interface InquiryModalProps {
  isOpen: boolean;
  initialShoe: Shoe | null;
  shoes: Shoe[];
  userInquiries: Inquiry[];
  lang: Language;
  authUser: User | null;
  onClose: () => void;
}

const TOPICS: InquiryTopic[] = [
  'Size & Fit',
  'Stock & Availability',
  'Order & Partner Query',
  'Custom Shoe Request',
];

export const InquiryModal: React.FC<InquiryModalProps> = ({
  isOpen,
  initialShoe,
  shoes,
  userInquiries,
  lang,
  authUser,
  onClose,
}) => {
  const [customerName, setCustomerName] = useState(authUser?.displayName || '');
  const [contact, setContact] = useState(authUser?.email || '');
  const [topic, setTopic] = useState<InquiryTopic>('Size & Fit');
  const [selectedShoeId, setSelectedShoeId] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submittedId, setSubmittedId] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    setSubmittedId('');
    if (authUser?.displayName && !customerName) {
      setCustomerName(authUser.displayName);
    }
    if (authUser?.email && !contact) {
      setContact(authUser.email);
    }
    if (initialShoe) {
      setSelectedShoeId(initialShoe.id);
    } else {
      setSelectedShoeId('');
    }
  }, [isOpen, initialShoe?.id, authUser]);

  if (!isOpen) return null;

  const activeShoes = shoes.filter((s) => s.status === 'active');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const cleanName = customerName.trim();
    const cleanContact = contact.trim();
    const cleanMsg = message.trim();

    if (cleanName.length < 2) {
      setError('Please enter your full name (at least 2 characters).');
      return;
    }
    if (cleanContact.length < 4) {
      setError('Please provide a valid email address or phone number.');
      return;
    }
    if (cleanMsg.length < 5) {
      setError('Please describe your question in at least 5 characters.');
      return;
    }

    try {
      assertFootwearOnly(cleanName, topic, cleanMsg);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Shoes-only inquiries supported.');
      return;
    }

    const matchedShoe = activeShoes.find((s) => s.id === selectedShoeId);
    const id = `inq_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    const userId = authUser ? authUser.uid : 'guest';

    const payload: Record<string, unknown> = {
      id,
      userId,
      customerName: cleanName.slice(0, 100),
      contact: cleanContact.slice(0, 160),
      topic,
      message: cleanMsg.slice(0, 1500),
      status: 'new',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    if (matchedShoe) {
      payload.shoeId = matchedShoe.id;
      payload.shoeName = matchedShoe.name.slice(0, 120);
    }

    setSubmitting(true);
    try {
      await setDoc(doc(db, 'inquiries', id), payload);

      void fetch('/api/analytics/event', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'inquiry',
          title: `New Inquiry: ${topic}`,
          message: `${cleanName} (${cleanContact})${matchedShoe ? ` · ${matchedShoe.name}` : ''}`,
        }),
      }).catch(() => {});

      setSubmittedId(id);
      setMessage('');
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.CREATE, `inquiries/${id}`);
      } catch (wrapped) {
        setError(wrapped instanceof Error ? wrapped.message : 'Unable to send inquiry.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={t(lang, 'inquiryTitle')}
    >
      <div className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white text-slate-950 border border-slate-200 shadow-2xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 sticky top-0 bg-white z-10">
          <div className="flex items-center gap-2.5">
            <HelpCircle className="w-5 h-5 text-blue-600" />
            <div>
              <h2 className="text-base font-bold font-display">{t(lang, 'inquiryTitle')}</h2>
              <p className="text-[11px] text-slate-500">{t(lang, 'inquirySubtitle')}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t(lang, 'close')}
            className="p-2 rounded-lg text-slate-400 hover:text-slate-950 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          {submittedId ? (
            <div className="p-5 rounded-xl bg-emerald-50 border border-emerald-200 space-y-3">
              <div className="flex items-center gap-2.5 text-emerald-800">
                <CheckCircle2 className="w-5 h-5 shrink-0" />
                <h3 className="text-sm font-bold">{t(lang, 'inquirySuccessTitle')}</h3>
              </div>
              <p className="text-xs text-emerald-900 leading-relaxed">
                {t(lang, 'inquirySuccessBody')}{' '}
                <span className="font-mono font-semibold">{submittedId.toUpperCase()}</span>.
              </p>
              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setSubmittedId('')}
                  className="px-4 py-2 rounded-lg bg-emerald-800 text-white text-xs font-medium cursor-pointer"
                >
                  Ask Another Question
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-lg border border-emerald-300 text-emerald-900 text-xs font-medium cursor-pointer"
                >
                  {t(lang, 'close')}
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    {t(lang, 'inquiryNameLabel')}
                  </label>
                  <input
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Alex Morgan"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-slate-950"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    {t(lang, 'inquiryContactLabel')}
                  </label>
                  <input
                    type="text"
                    required
                    value={contact}
                    onChange={(e) => setContact(e.target.value)}
                    placeholder="email@example.com / +91..."
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-slate-950"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    {t(lang, 'inquiryTopicLabel')}
                  </label>
                  <select
                    value={topic}
                    onChange={(e) => setTopic(e.target.value as InquiryTopic)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-slate-950"
                  >
                    {TOPICS.map((tp) => (
                      <option key={tp} value={tp}>
                        {tp}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    {t(lang, 'inquiryShoeLabel')}
                  </label>
                  <select
                    value={selectedShoeId}
                    onChange={(e) => setSelectedShoeId(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-slate-950"
                  >
                    <option value="">{t(lang, 'inquiryGeneralOption')}</option>
                    {activeShoes.map((shoe) => (
                      <option key={shoe.id} value={shoe.id}>
                        {shoe.name} ({shoe.gender})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  {t(lang, 'inquiryMessageLabel')}
                </label>
                <textarea
                  rows={4}
                  required
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Share UK size details, arch fit preference, stock question, or custom shoe note..."
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-slate-950"
                />
              </div>

              {error && <p className="text-xs text-red-600">{error}</p>}

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:bg-slate-400 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Send className="w-4 h-4" />
                <span>{submitting ? t(lang, 'inquirySending') : t(lang, 'inquirySubmit')}</span>
              </button>
            </form>
          )}

          {authUser && userInquiries.length > 0 && (
            <div className="pt-4 border-t border-slate-200 space-y-2.5">
              <h3 className="text-xs font-semibold text-slate-800 uppercase tracking-wider">
                {t(lang, 'inquiryHistoryTitle')}
              </h3>
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {userInquiries.map((inq) => (
                  <div
                    key={inq.id}
                    className="p-3 rounded-lg bg-[#F6F6F3] border border-slate-200 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-900">
                        {inq.topic}
                        {inq.shoeName ? ` · ${inq.shoeName}` : ''}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-semibold uppercase ${
                          inq.status === 'resolved'
                            ? 'bg-emerald-100 text-emerald-800'
                            : inq.status === 'replied'
                              ? 'bg-blue-100 text-blue-800'
                              : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {inq.status}
                      </span>
                    </div>
                    <p className="text-slate-600">{inq.message}</p>
                    {inq.adminReply && (
                      <p className="text-slate-800 bg-white border border-slate-200 rounded p-2 mt-1">
                        <span className="font-semibold">Studio Reply:</span> {inq.adminReply}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
