import { ExternalLink, Mail, Navigation, Plus, Check, X, Sparkles } from 'lucide-react';
import type { Booth } from '../types/expo';

interface BoothDrawerProps {
  booth: Booth | null;
  inTour: boolean;
  onClose: () => void;
  onNavigate: (booth: Booth) => void;
  onToggleTour: (booth: Booth) => void;
}

export function BoothDrawer({
  booth,
  inTour,
  onClose,
  onNavigate,
  onToggleTour,
}: BoothDrawerProps) {
  if (!booth) return null;

  const statusColor =
    booth.status === 'Demo Live'
      ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
      : booth.status === 'Busy'
        ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
        : 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40';

  return (
    <aside className="w-full sm:w-96 bg-slate-900/90 backdrop-blur-xl border border-slate-700/70 rounded-2xl shadow-2xl p-4 sm:p-5 text-slate-100 pointer-events-auto">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="px-2 py-0.5 rounded-md bg-slate-800 border border-slate-700 font-mono text-xs font-bold text-cyan-300">
              {booth.id}
            </span>
            <span className={`px-2 py-0.5 rounded-full text-[11px] font-medium border ${statusColor}`}>
              {booth.status}
            </span>
            <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-slate-800 text-slate-300 border border-slate-700">
              {booth.tier}
            </span>
          </div>
          <h2 className="text-lg font-bold tracking-tight text-white">{booth.companyName}</h2>
          <p className="text-xs text-cyan-300/90 font-medium">{booth.category}</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          aria-label="Close booth details"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <p className="mt-3 text-xs leading-relaxed text-slate-300">{booth.description}</p>

      <div className="mt-3">
        <div className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold mb-1.5 flex items-center gap-1">
          <Sparkles className="w-3 h-3 text-cyan-400" /> Key Products
        </div>
        <div className="flex flex-wrap gap-1.5">
          {booth.products.map((prod) => (
            <span
              key={prod}
              className="px-2.5 py-1 rounded-lg bg-slate-800/90 border border-slate-700/80 text-xs text-slate-200"
            >
              {prod}
            </span>
          ))}
        </div>
      </div>

      <div className="mt-3 pt-3 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400">
        <a
          href={`mailto:${booth.contactEmail}`}
          className="inline-flex items-center gap-1.5 hover:text-cyan-300 transition-colors"
        >
          <Mail className="w-3.5 h-3.5" /> {booth.contactEmail}
        </a>
        <a
          href={booth.website}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 hover:text-cyan-300 transition-colors"
        >
          Website <ExternalLink className="w-3 h-3" />
        </a>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => onNavigate(booth)}
          className="flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold text-xs transition-colors shadow-lg shadow-cyan-500/20 cursor-pointer"
        >
          <Navigation className="w-3.5 h-3.5" /> Navigate Here
        </button>
        <button
          type="button"
          onClick={() => onToggleTour(booth)}
          className={`flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl font-semibold text-xs transition-colors border cursor-pointer ${
            inTour
              ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-300 hover:bg-emerald-500/30'
              : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-200'
          }`}
        >
          {inTour ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
          {inTour ? 'In Tour' : 'Add to Tour'}
        </button>
      </div>
    </aside>
  );
}
