import { Search, X } from 'lucide-react';
import type { Booth, BoothCategory } from '../types/expo';

const CATEGORIES: Array<BoothCategory | 'All'> = [
  'All',
  'AI & Robotics',
  'FinTech',
  'Cloud & Cybersecurity',
  'CleanTech',
  'SaaS & Enterprise',
];

interface SearchOverlayProps {
  query: string;
  onQueryChange: (q: string) => void;
  activeCategory: BoothCategory | 'All';
  onCategoryChange: (cat: BoothCategory | 'All') => void;
  results: Booth[];
  onSelectBooth: (booth: Booth) => void;
}

export function SearchOverlay({
  query,
  onQueryChange,
  activeCategory,
  onCategoryChange,
  results,
  onSelectBooth,
}: SearchOverlayProps) {
  const showDropdown = query.trim().length > 0;

  return (
    <div className="w-full max-w-md space-y-2 pointer-events-auto">
      <div className="relative flex items-center bg-slate-900/85 backdrop-blur-xl border border-slate-700/70 rounded-2xl shadow-2xl px-3.5 py-2.5">
        <Search className="w-4 h-4 text-cyan-400 shrink-0 mr-2.5" />
        <input
          type="text"
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
          placeholder="Search company, booth (A-04), or product..."
          className="w-full bg-transparent text-sm text-slate-100 placeholder-slate-400 focus:outline-none"
        />
        {query && (
          <button
            type="button"
            onClick={() => onQueryChange('')}
            className="p-1 text-slate-400 hover:text-slate-200 rounded-lg"
            aria-label="Clear search"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Category Filter Chips */}
      <div className="flex flex-wrap gap-1.5">
        {CATEGORIES.map((cat) => {
          const active = activeCategory === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => onCategoryChange(cat)}
              className={`px-2.5 py-1 rounded-full text-xs font-medium transition-all backdrop-blur-md border ${
                active
                  ? 'bg-cyan-500 text-slate-950 border-cyan-400 shadow-lg shadow-cyan-500/20'
                  : 'bg-slate-900/75 text-slate-300 border-slate-700/60 hover:border-slate-500'
              }`}
            >
              {cat}
            </button>
          );
        })}
      </div>

      {/* Live Search Dropdown */}
      {showDropdown && (
        <div className="bg-slate-900/95 backdrop-blur-xl border border-slate-700/70 rounded-2xl shadow-2xl max-h-64 overflow-y-auto divide-y divide-slate-800/80">
          {results.length === 0 ? (
            <div className="p-4 text-xs text-slate-400 text-center">
              No booths matched "{query}".
            </div>
          ) : (
            results.slice(0, 8).map((b) => (
              <button
                key={b.id}
                type="button"
                onClick={() => onSelectBooth(b)}
                className="w-full text-left px-3.5 py-2.5 hover:bg-slate-800/70 transition-colors flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-slate-100 truncate">
                    {b.companyName}
                  </div>
                  <div className="text-xs text-slate-400 truncate">
                    {b.category} · {b.tagline}
                  </div>
                </div>
                <span className="shrink-0 px-2 py-0.5 rounded-md bg-slate-800 border border-slate-700 text-xs font-mono text-cyan-300">
                  {b.id}
                </span>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}
