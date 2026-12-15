import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bot,
  Box,
  ChevronLeft,
  ChevronRight,
  Compass,
  Footprints,
  Globe,
  LayoutGrid,
  Map as MapIcon,
  Minus,
  Plus,
  Ruler,
} from 'lucide-react';
import { generateFutBixEvent } from './data/futbixDemo';
import { computeMultiStopRoute } from './engine/astarRouter';
import type { Booth, BoothCategory, ComputedRoute, ExpoEvent, Facility } from './types/expo';
import { MapTwin, type LiveUserPose } from './components/MapTwin';
import { RealisticVenue3D, type CameraViewMode } from './components/RealisticVenue3D';
import { BlueprintCanvas } from './components/BlueprintCanvas';
import { SearchOverlay } from './components/SearchOverlay';
import { BoothDrawer } from './components/BoothDrawer';
import { NavigationHUD } from './components/NavigationHUD';
import { AIConcierge } from './components/AIConcierge';
import { OrganizerPortal } from './components/OrganizerPortal';

const SIM_SPEED_MPS = 1.4;

export function App() {
  const [event, setEvent] = useState<ExpoEvent>(() => generateFutBixEvent());
  const [viewMode, setViewMode] = useState<'map' | 'organizer'>('map');
  const [mapEngine, setMapEngine] = useState<'realistic3d' | 'satellite' | 'blueprint'>('realistic3d');
  const [cameraViewMode, setCameraViewMode] = useState<CameraViewMode>('overview');
  const [query, setQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<BoothCategory | 'All'>('All');
  const [selectedBooth, setSelectedBooth] = useState<Booth | null>(null);
  const [cameraTargetBooth, setCameraTargetBooth] = useState<Booth | null>(null);
  const [tourBoothIds, setTourBoothIds] = useState<string[]>([]);
  const [route, setRoute] = useState<ComputedRoute | null>(null);
  const [aiOpen, setAiOpen] = useState(false);
  const [cameraCommand, setCameraCommand] = useState<
    | { type: 'flyToBooth'; booth: Booth; ts: number }
    | { type: 'recenter'; ts: number }
    | { type: 'zoom'; delta: number; ts: number }
    | null
  >(null);

  const [showSplash, setShowSplash] = useState(true);
  const [isSimulating, setIsSimulating] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setShowSplash(false), 1400);
    return () => clearTimeout(t);
  }, []);
  const [simDistanceMeters, setSimDistanceMeters] = useState(0);
  const [liveUserPose, setLiveUserPose] = useState<LiveUserPose | null>(null);
  const rafRef = useRef<number | null>(null);

  const filteredBooths = useMemo(() => {
    const q = query.trim().toLowerCase();
    return event.booths.filter((b) => {
      const catOk = activeCategory === 'All' || b.category === activeCategory;
      if (!catOk) return false;
      if (!q) return true;
      return (
        b.companyName.toLowerCase().includes(q) ||
        b.id.toLowerCase().includes(q) ||
        b.category.toLowerCase().includes(q) ||
        b.tagline.toLowerCase().includes(q) ||
        b.products.some((p) => p.toLowerCase().includes(q))
      );
    });
  }, [event.booths, query, activeCategory]);

  const highlightedIds = useMemo(() => {
    if (activeCategory === 'All' && query.trim() === '') return null;
    return new Set(filteredBooths.map((b) => b.id));
  }, [filteredBooths, activeCategory, query]);

  const tourBooths = useMemo(
    () =>
      tourBoothIds
        .map((id) => event.booths.find((b) => b.id === id))
        .filter((b): b is Booth => Boolean(b)),
    [tourBoothIds, event.booths]
  );

  useEffect(() => {
    if (!isSimulating || !route || route.meterPoints.length < 2) {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      return;
    }

    const pts = route.meterPoints;
    const segLengths: number[] = [];
    let totalLen = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const d = Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].y - pts[i].y);
      segLengths.push(d);
      totalLen += d;
    }

    let lastTime = performance.now();
    let currentDist = simDistanceMeters;

    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - lastTime) / 1000);
      lastTime = now;
      currentDist = Math.min(totalLen, currentDist + SIM_SPEED_MPS * dt);

      let acc = 0;
      let segIdx = 0;
      while (segIdx < segLengths.length - 1 && acc + segLengths[segIdx] < currentDist) {
        acc += segLengths[segIdx];
        segIdx++;
      }

      const a = pts[segIdx];
      const b = pts[segIdx + 1];
      const len = segLengths[segIdx] || 1;
      const t = Math.max(0, Math.min(1, (currentDist - acc) / len));
      const x = a.x + (b.x - a.x) * t;
      const y = a.y + (b.y - a.y) * t;
      const bearing = (Math.atan2(b.x - a.x, b.y - a.y) * 180) / Math.PI;

      setSimDistanceMeters(currentDist);
      setLiveUserPose({ x, y, bearing, followCamera: true });

      if (currentDist >= totalLen) {
        setIsSimulating(false);
        return;
      }
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [isSimulating, route]);

  const simRemainingMeters = useMemo(() => {
    if (!route || !liveUserPose) return null;
    return Math.max(0, route.totalDistanceMeters - simDistanceMeters);
  }, [route, liveUserPose, simDistanceMeters]);

  const simActiveStepIdx = useMemo(() => {
    if (!route || !liveUserPose) return 0;
    let acc = 0;
    for (let i = 0; i < route.steps.length; i++) {
      acc += route.steps[i].distanceMeters;
      if (simDistanceMeters <= acc) return i;
    }
    return Math.max(0, route.steps.length - 1);
  }, [route, liveUserPose, simDistanceMeters]);

  const resetSimulation = () => {
    setIsSimulating(false);
    setSimDistanceMeters(0);
    setLiveUserPose(null);
  };

  const handleSelectBooth = (booth: Booth) => {
    setSelectedBooth(booth);
    setCameraTargetBooth(booth);
    setViewMode('map');
    if (mapEngine === 'satellite') {
      setCameraCommand({ type: 'flyToBooth', booth, ts: Date.now() });
    }
  };

  const handleStepBooth = (delta: number) => {
    const idx = selectedBooth
      ? event.booths.findIndex((b) => b.id === selectedBooth.id)
      : -1;
    const nextIdx =
      idx === -1
        ? 0
        : (idx + delta + event.booths.length) % event.booths.length;
    const nextBooth = event.booths[nextIdx];
    setMapEngine('realistic3d');
    setCameraViewMode('street');
    handleSelectBooth(nextBooth);
  };

  const handleNavigateToBooth = (booth: Booth) => {
    resetSimulation();
    const computed = computeMultiStopRoute(event.graph, 'fac_fac-entrance', [
      { id: booth.id, nodeId: `door_${booth.id}`, label: `Booth ${booth.id} (${booth.companyName})` },
    ]);
    setRoute(computed);
  };

  const handleSelectFacility = (facility: Facility) => {
    if (facility.id === 'fac-entrance') {
      setCameraCommand({ type: 'recenter', ts: Date.now() });
      return;
    }
    resetSimulation();
    const computed = computeMultiStopRoute(event.graph, 'fac_fac-entrance', [
      { id: facility.id, nodeId: `fac_${facility.id}`, label: facility.name },
    ]);
    setRoute(computed);
  };

  const handleToggleTour = (booth: Booth) => {
    setTourBoothIds((prev) =>
      prev.includes(booth.id) ? prev.filter((id) => id !== booth.id) : [...prev, booth.id]
    );
  };

  const handleOptimizeTour = (customBooths?: Booth[]) => {
    const list = customBooths ?? tourBooths;
    if (list.length === 0) return;
    resetSimulation();
    if (customBooths) {
      setTourBoothIds(customBooths.map((b) => b.id));
    }
    const computed = computeMultiStopRoute(
      event.graph,
      'fac_fac-entrance',
      list.map((b) => ({
        id: b.id,
        nodeId: `door_${b.id}`,
        label: `Booth ${b.id} (${b.companyName})`,
      }))
    );
    setRoute(computed);
  };

  const handleUpdateBooth = (updated: Booth) => {
    setEvent((prev) => ({
      ...prev,
      booths: prev.booths.map((b) => (b.id === updated.id ? updated : b)),
    }));
    if (selectedBooth?.id === updated.id) {
      setSelectedBooth(updated);
    }
  };

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-slate-950 select-none">
      {/* Animated Launch Splash */}
      {showSplash && (
        <div className="fixed inset-0 z-50 bg-[#0a192f] flex flex-col items-center justify-center transition-opacity duration-500">
          <img
            src="/expoverse-logo.png"
            alt="ExpoVerse"
            className="w-24 h-24 rounded-3xl shadow-2xl shadow-cyan-500/30 animate-pulse"
          />
          <div className="mt-4 text-xl font-black tracking-[0.25em] text-white">
            EXPOVERSE
          </div>
          <div className="mt-1 text-xs text-cyan-400">
            Intelligent Exhibition Digital Twin
          </div>
        </div>
      )}

      {/* Top Floating Navigation Bar */}
      <header className="fixed top-3 left-3 right-3 z-30 flex items-center justify-between gap-3 pointer-events-none">
        <div className="pointer-events-auto flex items-center gap-3 px-3.5 py-2 rounded-2xl bg-slate-900/85 backdrop-blur-xl border border-slate-700/70 shadow-2xl">
          <img
            src="/expoverse-logo.png"
            alt="ExpoVerse Logo"
            className="w-8 h-8 rounded-xl object-cover shadow-lg shadow-cyan-500/20"
          />
          <div className="hidden sm:block">
            <div className="text-sm font-bold tracking-tight text-white leading-none">
              ExpoVerse
            </div>
            <div className="text-[11px] text-cyan-300/90 mt-0.5">{event.name}</div>
          </div>
        </div>

        <div className="pointer-events-auto flex items-center gap-2">
          <div className="flex items-center p-1 rounded-xl bg-slate-900/85 backdrop-blur-xl border border-slate-700/70 shadow-xl">
            <button
              type="button"
              onClick={() => setViewMode('map')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                viewMode === 'map'
                  ? 'bg-cyan-500 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <MapIcon className="w-3.5 h-3.5" /> Digital Twin
            </button>
            <button
              type="button"
              onClick={() => setViewMode('organizer')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                viewMode === 'organizer'
                  ? 'bg-cyan-500 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" /> Organizer
            </button>
          </div>

          <button
            type="button"
            onClick={() => setAiOpen((o) => !o)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border shadow-xl transition-all cursor-pointer ${
              aiOpen
                ? 'bg-cyan-500 text-slate-950 border-cyan-400'
                : 'bg-slate-900/85 backdrop-blur-xl text-cyan-300 border-slate-700/70 hover:border-cyan-500/60'
            }`}
          >
            <Bot className="w-4 h-4" /> AI Concierge
          </button>
        </div>
      </header>

      {viewMode === 'organizer' ? (
        <OrganizerPortal
          event={event}
          onUpdateBooth={handleUpdateBooth}
          onLocateBooth={handleSelectBooth}
        />
      ) : (
        <>
          {mapEngine === 'realistic3d' && (
            <RealisticVenue3D
              event={event}
              selectedBoothId={selectedBooth?.id ?? null}
              highlightedBoothIds={highlightedIds}
              route={route}
              viewMode={cameraViewMode}
              liveUserPose={liveUserPose}
              cameraTargetBooth={cameraTargetBooth}
              onSelectBooth={handleSelectBooth}
            />
          )}
          {mapEngine === 'satellite' && (
            <MapTwin
              event={event}
              selectedBoothId={selectedBooth?.id ?? null}
              highlightedBoothIds={highlightedIds}
              route={route}
              is3D={true}
              liveUserPose={liveUserPose}
              cameraCommand={cameraCommand}
              onSelectBooth={handleSelectBooth}
              onSelectFacility={handleSelectFacility}
            />
          )}
          {mapEngine === 'blueprint' && (
            <BlueprintCanvas
              event={event}
              selectedBoothId={selectedBooth?.id ?? null}
              highlightedBoothIds={highlightedIds}
              route={route}
              liveUserPose={liveUserPose}
              onSelectBooth={handleSelectBooth}
            />
          )}

          {/* Top-Left Search & Category Overlay */}
          <div className="fixed top-20 left-3 right-3 sm:right-auto z-20 pointer-events-none">
            <SearchOverlay
              query={query}
              onQueryChange={setQuery}
              activeCategory={activeCategory}
              onCategoryChange={setActiveCategory}
              results={filteredBooths}
              onSelectBooth={handleSelectBooth}
            />
          </div>

          {/* Bottom-Left Booth Drawer + Navigation HUD */}
          <div className="fixed bottom-3 left-3 right-3 sm:right-auto z-20 flex flex-col gap-2.5 pointer-events-none max-h-[calc(100vh-14.5rem)] overflow-y-auto">
            <NavigationHUD
              route={route}
              tourBooths={tourBooths}
              isSimulating={isSimulating}
              simRemainingMeters={simRemainingMeters}
              simActiveStepIdx={simActiveStepIdx}
              onToggleSimulate={() => {
                if (route && simDistanceMeters >= route.totalDistanceMeters) {
                  setSimDistanceMeters(0);
                }
                setIsSimulating((s) => !s);
              }}
              onResetSimulation={resetSimulation}
              onOptimizeTour={() => handleOptimizeTour()}
              onRemoveFromTour={(id) =>
                setTourBoothIds((prev) => prev.filter((item) => item !== id))
              }
              onClearRoute={() => {
                resetSimulation();
                setRoute(null);
                setTourBoothIds([]);
              }}
            />
            <BoothDrawer
              booth={selectedBooth}
              inTour={selectedBooth ? tourBoothIds.includes(selectedBooth.id) : false}
              onClose={() => setSelectedBooth(null)}
              onNavigate={handleNavigateToBooth}
              onToggleTour={handleToggleTour}
            />
          </div>

          {/* Right-Side AI Concierge */}
          {aiOpen && (
            <div className="fixed top-20 right-3 z-30 pointer-events-none">
              <AIConcierge
                open={aiOpen}
                event={event}
                onClose={() => setAiOpen(false)}
                onSelectBooth={handleSelectBooth}
                onBuildTour={(booths) => {
                  setAiOpen(false);
                  handleOptimizeTour(booths);
                }}
              />
            </div>
          )}

          {/* Bottom-Right Map Engine Switcher & Walk Controls */}
          <div className="fixed bottom-4 right-4 z-20 flex flex-col items-end gap-2 pointer-events-auto">
            {mapEngine === 'realistic3d' && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handleStepBooth(-1)}
                  className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl bg-slate-900/90 backdrop-blur-xl border border-slate-700/70 hover:border-cyan-500/60 text-xs font-semibold text-slate-200 shadow-xl cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" /> Prev
                </button>
                <button
                  type="button"
                  onClick={() => handleStepBooth(1)}
                  className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl bg-slate-900/90 backdrop-blur-xl border border-slate-700/70 hover:border-cyan-500/60 text-xs font-semibold text-slate-200 shadow-xl cursor-pointer"
                >
                  Next <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                setMapEngine('realistic3d');
                setCameraTargetBooth(null);
                setCameraViewMode((m) => (m === 'overview' ? 'street' : 'overview'));
              }}
              className="flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-bold shadow-2xl shadow-cyan-500/20 cursor-pointer"
            >
              <Footprints className="w-4 h-4" />
              {cameraViewMode === 'street' ? 'Bird’s-Eye Overview' : 'Enter Hall (Eye-Level)'}
            </button>

            <div className="flex items-center p-1 rounded-xl bg-slate-900/90 backdrop-blur-xl border border-slate-700/70 shadow-2xl gap-1">
              <button
                type="button"
                onClick={() => setMapEngine('realistic3d')}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                  mapEngine === 'realistic3d' ? 'bg-cyan-500 text-slate-950' : 'text-slate-300 hover:text-white'
                }`}
              >
                <Box className="w-3.5 h-3.5" /> 3D View
              </button>
              <button
                type="button"
                onClick={() => setMapEngine('satellite')}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                  mapEngine === 'satellite' ? 'bg-cyan-500 text-slate-950' : 'text-slate-300 hover:text-white'
                }`}
              >
                <Globe className="w-3.5 h-3.5" /> Satellite
              </button>
              <button
                type="button"
                onClick={() => setMapEngine('blueprint')}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                  mapEngine === 'blueprint' ? 'bg-cyan-500 text-slate-950' : 'text-slate-300 hover:text-white'
                }`}
              >
                <Ruler className="w-3.5 h-3.5" /> CAD Blueprint
              </button>
            </div>

            {mapEngine === 'satellite' && (
              <div className="flex flex-col rounded-xl bg-slate-900/90 backdrop-blur-xl border border-slate-700/70 shadow-2xl overflow-hidden">
                <button
                  type="button"
                  onClick={() =>
                    setCameraCommand({ type: 'zoom', delta: 0.8, ts: Date.now() })
                  }
                  className="p-2.5 text-slate-200 hover:bg-slate-800 border-b border-slate-800 cursor-pointer"
                  aria-label="Zoom in"
                >
                  <Plus className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setCameraCommand({ type: 'zoom', delta: -0.8, ts: Date.now() })
                  }
                  className="p-2.5 text-slate-200 hover:bg-slate-800 border-b border-slate-800 cursor-pointer"
                  aria-label="Zoom out"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setCameraCommand({ type: 'recenter', ts: Date.now() })}
                  className="p-2.5 text-cyan-300 hover:bg-slate-800 cursor-pointer"
                  title="Recenter Hall"
                  aria-label="Recenter Hall"
                >
                  <Compass className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}

export default App;
