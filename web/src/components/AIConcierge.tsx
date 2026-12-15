import { useState } from 'react';
import { Bot, Send, Sparkles, X } from 'lucide-react';
import type { Booth, ExpoEvent } from '../types/expo';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  booths?: Booth[];
}

interface AIConciergeProps {
  open: boolean;
  event: ExpoEvent;
  onClose: () => void;
  onSelectBooth: (booth: Booth) => void;
  onBuildTour: (booths: Booth[]) => void;
}

const SUGGESTIONS = [
  'Which booths focus on cybersecurity?',
  'Plan a 3-booth AI & Robotics tour',
  'Show me Sponsor Island booths',
];

function answerLocally(query: string, event: ExpoEvent): { text: string; booths: Booth[] } {
  const q = query.toLowerCase();

  if (q.includes('sponsor') || q.includes('anchor') || q.includes('island')) {
    const sponsors = event.booths.filter((b) => b.tier === 'Sponsor');
    return {
      text: `Here are the ${sponsors.length} Anchor Sponsor Island booths along the Central Boulevard:`,
      booths: sponsors,
    };
  }

  const categoryMap: Array<{ keywords: string[]; category: Booth['category'] }> = [
    { keywords: ['cyber', 'security', 'cloud', 'zero-trust', 'kubernetes'], category: 'Cloud & Cybersecurity' },
    { keywords: ['ai', 'robot', 'cobot', 'vision', 'drone', 'inference'], category: 'AI & Robotics' },
    { keywords: ['fintech', 'pay', 'finance', 'treasury', 'bank'], category: 'FinTech' },
    { keywords: ['clean', 'solar', 'energy', 'carbon', 'water', 'wind'], category: 'CleanTech' },
    { keywords: ['saas', 'crm', 'erp', 'enterprise', 'analytics'], category: 'SaaS & Enterprise' },
  ];

  for (const entry of categoryMap) {
    if (entry.keywords.some((k) => q.includes(k))) {
      const matched = event.booths.filter((b) => b.category === entry.category);
      const isTour = q.includes('tour') || q.includes('plan') || q.includes('3');
      const subset = isTour ? matched.slice(0, 3) : matched.slice(0, 5);
      return {
        text: isTour
          ? `I selected a ${subset.length}-booth ${entry.category} tour for you. Click any chip to fly there or launch the optimized tour:`
          : `Found ${matched.length} exhibitors in ${entry.category}. Top matches:`,
        booths: subset,
      };
    }
  }

  const textMatches = event.booths.filter(
    (b) =>
      b.companyName.toLowerCase().includes(q) ||
      b.id.toLowerCase().includes(q) ||
      b.tagline.toLowerCase().includes(q) ||
      b.products.some((p) => p.toLowerCase().includes(q))
  );

  if (textMatches.length > 0) {
    return {
      text: `Found ${textMatches.length} matching booth(s) for "${query}":`,
      booths: textMatches.slice(0, 4),
    };
  }

  return {
    text: `I can help you discover any of the ${event.booths.length} exhibitors at ${event.name}, locate facilities (Café, Keynote Stage, Restrooms), or build a multi-booth tour. Try asking about "AI & Robotics", "FinTech", or "Cybersecurity".`,
    booths: event.booths.filter((b) => b.tier === 'Sponsor').slice(0, 3),
  };
}

export function AIConcierge({
  open,
  event,
  onClose,
  onSelectBooth,
  onBuildTour,
}: AIConciergeProps) {
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<Message[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: `Hi! I'm your ExpoVerse AI Concierge for ${event.name}. Ask me about exhibitors, live demos, or ask me to plan a multi-booth tour.`,
    },
  ]);

  if (!open) return null;

  const sendQuery = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;

    const userMsg: Message = { id: `u-${Date.now()}`, role: 'user', text: trimmed };
    const reply = answerLocally(trimmed, event);
    const botMsg: Message = {
      id: `a-${Date.now() + 1}`,
      role: 'assistant',
      text: reply.text,
      booths: reply.booths,
    };
    setMessages((prev) => [...prev, userMsg, botMsg]);
    setInput('');
  };

  return (
    <aside className="w-full sm:w-96 h-[70vh] bg-slate-900/95 backdrop-blur-xl border border-slate-700/70 rounded-2xl shadow-2xl flex flex-col overflow-hidden pointer-events-auto">
      <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-cyan-500/20 text-cyan-300">
            <Bot className="w-4 h-4" />
          </div>
          <div>
            <div className="text-sm font-bold text-white">AI Exhibition Concierge</div>
            <div className="text-[11px] text-slate-400">Instant Exhibitor & Tour Assistant</div>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
          aria-label="Close AI Concierge"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {messages.map((m) => (
          <div
            key={m.id}
            className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
          >
            <div
              className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                m.role === 'user'
                  ? 'bg-cyan-500 text-slate-950 font-medium'
                  : 'bg-slate-800/90 text-slate-200 border border-slate-700/70'
              }`}
            >
              {m.text}
            </div>
            {m.booths && m.booths.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5 max-w-[92%]">
                {m.booths.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => onSelectBooth(b)}
                    className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-cyan-500/40 text-[11px] text-cyan-200 transition-colors cursor-pointer"
                  >
                    <span className="font-mono font-bold text-cyan-400 mr-1">{b.id}</span>
                    {b.companyName}
                  </button>
                ))}
                {m.booths.length >= 2 && (
                  <button
                    type="button"
                    onClick={() => onBuildTour(m.booths!)}
                    className="px-2.5 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-[11px] text-emerald-300 font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Sparkles className="w-3 h-3" /> Route All ({m.booths.length})
                  </button>
                )}
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="px-3 py-2 border-t border-slate-800/80 flex flex-wrap gap-1.5">
        {SUGGESTIONS.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => sendQuery(s)}
            className="px-2 py-1 rounded-full bg-slate-800 hover:bg-slate-700 text-[10px] text-slate-300 border border-slate-700 cursor-pointer"
          >
            {s}
          </button>
        ))}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendQuery(input);
        }}
        className="p-3 border-t border-slate-800 flex items-center gap-2"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about booths, categories, or tours..."
          className="flex-1 bg-slate-800/90 border border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-100 placeholder-slate-400 focus:outline-none focus:border-cyan-500"
        />
        <button
          type="submit"
          className="p-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 transition-colors cursor-pointer"
          aria-label="Send message"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </aside>
  );
}
