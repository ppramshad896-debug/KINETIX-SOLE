import React, { useEffect, useState } from 'react';
import { MessageSquare, Send, X } from 'lucide-react';
import type { Language, Shoe, StoreConfig } from '../types';
import { t } from '../i18n';

interface AssistantDrawerProps {
  isOpen: boolean;
  shoes: Shoe[];
  config: StoreConfig;
  lang: Language;
  onClose: () => void;
}

interface ChatMessage {
  role: 'user' | 'assistant';
  text: string;
}

export const AssistantDrawer: React.FC<AssistantDrawerProps> = ({
  isOpen,
  shoes,
  config,
  lang,
  onClose,
}) => {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: 'assistant',
      text:
        lang === 'ml'
          ? 'നമസ്കാരം! KINETIX SOLE ഫുട്ട്‌വെയർ സ്പെഷ്യലിസ്റ്റിലേക്ക് സ്വാഗതം. ബോയ്‌സ് & ഗേൾസ് ഷൂസ്, സൈസ്, അല്ലെങ്കിൽ ഓർഡർ നയങ്ങളെക്കുറിച്ച് ചോദിക്കൂ.'
          : 'Welcome to KINETIX SOLE. Ask about boys & girls shoe sizing, running vs. court fit, active offers, or shipping and return policies.',
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setMessages((prev) => {
      if (prev.length === 1 && prev[0].role === 'assistant') {
        return [
          {
            role: 'assistant',
            text:
              lang === 'ml'
                ? 'നമസ്കാരം! KINETIX SOLE ഫുട്ട്‌വെയർ സ്പെഷ്യലിസ്റ്റിലേക്ക് സ്വാഗതം. ബോയ്‌സ് & ഗേൾസ് ഷൂസ്, സൈസ്, അല്ലെങ്കിൽ ഓർഡർ നയങ്ങളെക്കുറിച്ച് ചോദിക്കൂ.'
                : 'Welcome to KINETIX SOLE. Ask about boys & girls shoe sizing, running vs. court fit, active offers, or shipping and return policies.',
          },
        ];
      }
      return prev;
    });
  }, [lang]);

  if (!isOpen) return null;

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const prompt = input.trim();
    if (!prompt || loading) return;

    setMessages((prev) => [...prev, { role: 'user', text: prompt }]);
    setInput('');
    setLoading(true);

    try {
      const resp = await fetch('/api/ai/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: prompt,
          language: lang,
          currency: config.currency,
          catalogSummary: shoes
            .filter((s) => s.status === 'active')
            .slice(0, 20)
            .map((s) => ({
              name: s.name,
              style: s.style,
              gender: s.gender,
              price: s.price,
              colorway: s.colorway,
              sizes: s.sizes.filter((sz) => sz.stock > 0).map((sz) => sz.size),
            })),
          policiesSummary:
            lang === 'ml'
              ? `${config.shippingPolicyMl} ${config.returnsPolicyMl}`
              : `${config.shippingPolicyEn} ${config.returnsPolicyEn}`,
        }),
      });
      const data = (await resp.json()) as { reply?: string; error?: string };
      if (!resp.ok) {
        setMessages((prev) => [
          ...prev,
          { role: 'assistant', text: data.error || 'Unable to reach specialist right now.' },
        ]);
      } else {
        setMessages((prev) => [
          ...prev,
          { role: 'assistant', text: data.reply || 'Let me know which shoe style you prefer.' },
        ]);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', text: 'Connection issue while contacting Footwear Specialist.' },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/55 backdrop-blur-sm">
      <div className="w-full max-w-md bg-white text-slate-950 h-full flex flex-col shadow-2xl border-l border-slate-200">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 bg-[#0B0F17] text-white">
          <div className="flex items-center gap-2.5">
            <MessageSquare className="w-4 h-4 text-blue-400" />
            <div>
              <h2 className="text-sm font-bold font-display">{t(lang, 'aiAssistantTitle')}</h2>
              <p className="text-[11px] text-slate-400">{t(lang, 'assistantDeskSubtitle')}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t(lang, 'close')}
            className="p-2 rounded-lg text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-3 bg-[#F6F6F3]">
          {messages.map((msg, idx) => (
            <div
              key={idx}
              className={`max-w-[85%] rounded-xl px-4 py-3 text-xs leading-relaxed ${
                msg.role === 'user'
                  ? 'ml-auto bg-slate-950 text-white'
                  : 'bg-white border border-slate-200 text-slate-800'
              }`}
            >
              {msg.text}
            </div>
          ))}
          {loading && (
            <div className="max-w-[70%] rounded-xl px-4 py-3 text-xs bg-white border border-slate-200 text-slate-500">
              {t(lang, 'assistantThinking')}
            </div>
          )}
        </div>

        <form onSubmit={(e) => void handleSend(e)} className="p-4 border-t border-slate-200 bg-white flex gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={t(lang, 'aiAssistantPlaceholder')}
            className="flex-1 px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:border-slate-950"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{t(lang, 'aiAssistantSend')}</span>
          </button>
        </form>
      </div>
    </div>
  );
};
