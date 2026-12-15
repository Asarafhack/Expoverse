import { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Clock,
  Footprints,
  Pause,
  Play,
  RotateCcw,
  Route,
  Trash2,
  X,
} from 'lucide-react';
import type { Booth, ComputedRoute } from '../types/expo';

interface NavigationHUDProps {
  route: ComputedRoute | null;
  tourBooths: Booth[];
  isSimulating: boolean;
  simRemainingMeters: number | null;
  simActiveStepIdx: number;
  onToggleSimulate: () => void;
  onResetSimulation: () => void;
  onOptimizeTour: () => void;
  onRemoveFromTour: (boothId: string) => void;
  onClearRoute: () => void;
}

export function NavigationHUD({
  route,
  tourBooths,
  isSimulating,
  simRemainingMeters,
  simActiveStepIdx,
  onToggleSimulate,
  onResetSimulation,
  onOptimizeTour,
  onRemoveFromTour,
  onClearRoute,
}: NavigationHUDProps) {
  const [collapsed, setCollapsed] = useState(false);

  if (!route && tourBooths.length === 0) return null;

  const displayDist =
    simRemainingMeters !== null
      ? Math.max(0, Math.round(simRemainingMeters * 10) / 10)
      : route?.totalDistanceMeters ?? 0;
  const displaySeconds = Math.max(0, Math.round(displayDist / 1.4));

  return (
    <div className="w-full sm:w-96 bg-slate-900/90 backdrop-blur-xl border border-slate-700/70 rounded-2xl shadow-2xl p-3.5 text-slate-100 pointer-events-auto max-h-[44vh] flex flex-col">
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-800">
        <div className="flex items-center gap-2 min-w-0">
          <div className="p-1.5 rounded-lg bg-cyan-500/20 text-cyan-300 shrink-0">
            <Route className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-200 truncate">
              {route ? 'Turn-by-Turn Wayfinding' : `Tour Queue (${tourBooths.length})`}
            </div>
            {route && (
              <div className="flex items-center gap-3 text-[11px] text-slate-400 mt-0.5">
                <span className="inline-flex items-center gap-1 text-cyan-300 font-semibold">
                  <Footprints className="w-3 h-3" /> {displayDist}m
                </span>
                <span className="inline-flex items-center gap-1">
                  <Clock className="w-3 h-3" /> ~{displaySeconds}s
                </span>
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
            aria-label={collapsed ? 'Expand navigation' : 'Collapse navigation'}
          >
            {collapsed ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={onClearRoute}
            className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
            aria-label="Clear navigation"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {!collapsed && (
        <>
          {/* Live Walk Simulator Controls */}
          {route && (
            <div className="py-2 border-b border-slate-800 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={onToggleSimulate}
                className={`flex-1 flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                  isSimulating
                    ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                    : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                }`}
              >
                {isSimulating ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                {isSimulating ? 'Pause Walk' : 'Simulate Walk'}
              </button>
              <button
                type="button"
                onClick={onResetSimulation}
                className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 cursor-pointer"
                title="Reset Walk Simulator"
                aria-label="Reset Walk Simulator"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Multi-Booth Tour Chips */}
          {tourBooths.length > 0 && (
            <div className="py-2 border-b border-slate-800 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-slate-400">
                  Multi-Booth Stops ({tourBooths.length})
                </span>
                <button
                  type="button"
                  onClick={onOptimizeTour}
                  className="px-2.5 py-1 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-[11px] font-bold transition-colors cursor-pointer"
                >
                  Optimize Tour Route
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {tourBooths.map((b) => (
                  <span
                    key={b.id}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-800 border border-slate-700 text-[11px] text-slate-200"
                  >
                    <span className="font-mono text-cyan-300">{b.id}</span>
                    <button
                      type="button"
                      onClick={() => onRemoveFromTour(b.id)}
                      className="text-slate-400 hover:text-rose-400"
                      aria-label={`Remove ${b.id}`}
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Step-by-Step Instructions */}
          {route && (
            <ol className="mt-2 space-y-1.5 overflow-y-auto pr-1 text-xs">
              {route.steps.map((step, i) => {
                const isActive = simRemainingMeters !== null && i === simActiveStepIdx;
                return (
                  <li
                    key={i}
                    className={`flex items-start gap-2.5 p-2 rounded-xl border transition-colors ${
                      isActive
                        ? 'bg-cyan-500/15 border-cyan-500/60'
                        : 'bg-slate-800/60 border-slate-800'
                    }`}
                  >
                    <span
                      className={`shrink-0 w-5 h-5 rounded-full font-bold text-[11px] flex items-center justify-center ${
                        isActive
                          ? 'bg-cyan-400 text-slate-950'
                          : 'bg-cyan-500/20 text-cyan-300'
                      }`}
                    >
                      {i + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="text-slate-200 leading-snug">{step.instruction}</div>
                      <div className="text-[10px] text-slate-400 mt-0.5">{step.distanceMeters}m</div>
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </>
      )}
    </div>
  );
}
