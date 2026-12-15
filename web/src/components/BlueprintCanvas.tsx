import { useEffect, useRef } from 'react';
import { Download } from 'lucide-react';
import type { Booth, ComputedRoute, ExpoEvent } from '../types/expo';
import type { LiveUserPose } from './MapTwin';

interface BlueprintCanvasProps {
  event: ExpoEvent;
  selectedBoothId: string | null;
  highlightedBoothIds: Set<string> | null;
  route: ComputedRoute | null;
  liveUserPose: LiveUserPose | null;
  onSelectBooth: (booth: Booth) => void;
}

export function BlueprintCanvas({
  event,
  selectedBoothId,
  highlightedBoothIds,
  route,
  liveUserPose,
  onSelectBooth,
}: BlueprintCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const transformRef = useRef({ scale: 10, offsetX: 80, offsetY: 80 });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const parent = canvas.parentElement;
    if (!parent) return;

    const dpr = window.devicePixelRatio || 1;
    const width = parent.clientWidth;
    const height = parent.clientHeight;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.scale(dpr, dpr);

    // Fit 100m x 60m hall cleanly with CAD margin
    const padX = 110;
    const padY = 110;
    const scale = Math.min(
      (width - padX * 2) / event.hallWidthMeters,
      (height - padY * 2) / event.hallDepthMeters
    );
    const offsetX = (width - event.hallWidthMeters * scale) / 2;
    const offsetY = (height - event.hallDepthMeters * scale) / 2;
    transformRef.current = { scale, offsetX, offsetY };

    const toPx = (mx: number, my: number) => ({
      x: offsetX + mx * scale,
      // Invert Y so North (+Y) is up on the architectural sheet
      y: offsetY + (event.hallDepthMeters - my) * scale,
    });

    // Blueprint Navy Background
    ctx.fillStyle = '#0a192f';
    ctx.fillRect(0, 0, width, height);

    // 1m Minor Grid + 5m Major Grid
    for (let x = 0; x <= event.hallWidthMeters; x += 1) {
      const pTop = toPx(x, event.hallDepthMeters);
      const pBot = toPx(x, 0);
      ctx.beginPath();
      ctx.moveTo(pTop.x, pTop.y);
      ctx.lineTo(pBot.x, pBot.y);
      ctx.strokeStyle = x % 5 === 0 ? 'rgba(56, 189, 248, 0.22)' : 'rgba(56, 189, 248, 0.07)';
      ctx.lineWidth = x % 5 === 0 ? 1 : 0.5;
      ctx.stroke();

      if (x % 10 === 0) {
        ctx.fillStyle = '#64748b';
        ctx.font = '10px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`${x}m`, pBot.x, pBot.y + 14);
      }
    }

    for (let y = 0; y <= event.hallDepthMeters; y += 1) {
      const pLeft = toPx(0, y);
      const pRight = toPx(event.hallWidthMeters, y);
      ctx.beginPath();
      ctx.moveTo(pLeft.x, pLeft.y);
      ctx.lineTo(pRight.x, pRight.y);
      ctx.strokeStyle = y % 5 === 0 ? 'rgba(56, 189, 248, 0.22)' : 'rgba(56, 189, 248, 0.07)';
      ctx.lineWidth = y % 5 === 0 ? 1 : 0.5;
      ctx.stroke();

      if (y % 10 === 0) {
        ctx.fillStyle = '#64748b';
        ctx.font = '10px monospace';
        ctx.textAlign = 'right';
        ctx.fillText(`${y}m`, pLeft.x - 8, pLeft.y + 3);
      }
    }

    // Hall Outer Structural Wall
    const hallTL = toPx(0, event.hallDepthMeters);
    const hallBR = toPx(event.hallWidthMeters, 0);
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(hallTL.x, hallTL.y, hallBR.x - hallTL.x, hallBR.y - hallTL.y);

    // Architectural Dimension Callouts (100.0m x 60.0m)
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 11px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`◄────────── ${event.hallWidthMeters.toFixed(1)}m HALL WIDTH ──────────►`, (hallTL.x + hallBR.x) / 2, hallTL.y - 14);

    // Central Boulevard & Aisle Callouts
    const cbTL = toPx(47, 58);
    const cbBR = toPx(53, 2);
    ctx.fillStyle = 'rgba(56, 189, 248, 0.06)';
    ctx.fillRect(cbTL.x, cbTL.y, cbBR.x - cbTL.x, cbBR.y - cbTL.y);
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 1;
    ctx.strokeRect(cbTL.x, cbTL.y, cbBR.x - cbTL.x, cbBR.y - cbTL.y);
    ctx.setLineDash([]);

    ctx.save();
    ctx.translate((cbTL.x + cbBR.x) / 2, (cbTL.y + cbBR.y) / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.fillStyle = 'rgba(148, 163, 184, 0.65)';
    ctx.font = 'bold 11px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('CENTRAL BOULEVARD (6.0m)', 0, 4);
    ctx.restore();

    // Entrance Swing Doors at (50, 2)
    const ent = toPx(50, 0);
    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(ent.x - 14, ent.y, 14, -Math.PI / 2, 0);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(ent.x + 14, ent.y, 14, Math.PI, Math.PI * 1.5);
    ctx.stroke();
    ctx.fillStyle = '#22d3ee';
    ctx.font = 'bold 10px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('MAIN ENTRANCE (6.0m)', ent.x, ent.y + 28);

    // Fire Exit Markers
    for (const fx of [
      { x: 2, y: 30, label: 'FIRE EXIT W' },
      { x: 98, y: 30, label: 'FIRE EXIT E' },
    ]) {
      const fp = toPx(fx.x, fx.y);
      ctx.fillStyle = '#f43f5e';
      ctx.font = 'bold 9px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(fx.label, fp.x, fp.y);
    }

    // Booths Technical Linework
    for (const b of event.booths) {
      const tl = toPx(b.bounds.minX, b.bounds.maxY);
      const br = toPx(b.bounds.maxX, b.bounds.minY);
      const bw = br.x - tl.x;
      const bh = br.y - tl.y;
      const isSelected = b.id === selectedBoothId;
      const isDimmed = highlightedBoothIds ? !highlightedBoothIds.has(b.id) : false;

      ctx.fillStyle = isSelected
        ? 'rgba(34, 211, 238, 0.28)'
        : isDimmed
          ? 'rgba(30, 41, 59, 0.4)'
          : 'rgba(56, 189, 248, 0.1)';
      ctx.fillRect(tl.x, tl.y, bw, bh);

      ctx.strokeStyle = isSelected ? '#22d3ee' : isDimmed ? '#475569' : '#38bdf8';
      ctx.lineWidth = isSelected ? 2.2 : 1.1;
      ctx.strokeRect(tl.x, tl.y, bw, bh);

      // Door tick
      const door = toPx(b.doorX, b.doorY);
      ctx.fillStyle = '#22d3ee';
      ctx.beginPath();
      ctx.arc(door.x, door.y, 2, 0, Math.PI * 2);
      ctx.fill();

      // Booth ID Label
      ctx.fillStyle = isSelected ? '#ffffff' : '#e2e8f0';
      ctx.font = `bold ${b.tier === 'Sponsor' ? 11 : 9}px monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(b.id, tl.x + bw / 2, tl.y + bh / 2);
    }

    // Active A* Route
    if (route && route.meterPoints.length >= 2) {
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 3;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      route.meterPoints.forEach((pt, i) => {
        const px = toPx(pt.x, pt.y);
        if (i === 0) ctx.moveTo(px.x, px.y);
        else ctx.lineTo(px.x, px.y);
      });
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Live Moving Phone Indicator + GPS Accuracy Radius Circle
    if (liveUserPose) {
      const up = toPx(liveUserPose.x, liveUserPose.y);
      const accRadiusPx = 2.5 * scale;
      ctx.fillStyle = 'rgba(56, 189, 248, 0.18)';
      ctx.beginPath();
      ctx.arc(up.x, up.y, accRadiusPx, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(up.x, up.y, accRadiusPx, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#0ea5e9';
      ctx.beginPath();
      ctx.arc(up.x, up.y, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // CAD Title Block (Bottom-Right)
    ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1;
    ctx.fillRect(width - 280, height - 68, 260, 50);
    ctx.strokeRect(width - 280, height - 68, 260, 50);
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 11px monospace';
    ctx.textAlign = 'left';
    ctx.fillText('EXPOVERSE CAD · FUT-BIX 2026', width - 268, height - 48);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '10px monospace';
    ctx.fillText('SCALE 1:1m · GRID 1m/5m · HALL A', width - 268, height - 30);
  }, [event, selectedBoothId, highlightedBoothIds, route, liveUserPose]);

  const handleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
    const { scale, offsetX, offsetY } = transformRef.current;
    const mx = (px - offsetX) / scale;
    const my = event.hallDepthMeters - (py - offsetY) / scale;

    const hit = event.booths.find(
      (b) =>
        mx >= b.bounds.minX &&
        mx <= b.bounds.maxX &&
        my >= b.bounds.minY &&
        my <= b.bounds.maxY
    );
    if (hit) onSelectBooth(hit);
  };

  const handleDownload = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement('a');
    link.download = `${event.id}-cad-blueprint.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  return (
    <div className="relative w-full h-full bg-[#0a192f]">
      <canvas
        ref={canvasRef}
        onClick={handleClick}
        className="w-full h-full cursor-crosshair"
      />
      <button
        type="button"
        onClick={handleDownload}
        className="fixed top-20 right-4 z-20 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-sky-500/50 text-xs font-bold text-sky-300 shadow-xl cursor-pointer"
      >
        <Download className="w-4 h-4" /> Download Blueprint (PNG)
      </button>
    </div>
  );
}
