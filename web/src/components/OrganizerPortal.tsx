import { useState } from 'react';
import { BarChart3, Building2, Check, Edit3, Users } from 'lucide-react';
import type { Booth, BoothStatus, BoothTier, ExpoEvent } from '../types/expo';

interface OrganizerPortalProps {
  event: ExpoEvent;
  onUpdateBooth: (updated: Booth) => void;
  onLocateBooth: (booth: Booth) => void;
}

export function OrganizerPortal({
  event,
  onUpdateBooth,
  onLocateBooth,
}: OrganizerPortalProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState('');
  const [draftStatus, setDraftStatus] = useState<BoothStatus>('Open');
  const [draftTier, setDraftTier] = useState<BoothTier>('Standard');

  const totalVisitors = event.booths.reduce((sum, b) => sum + b.visitorCount, 0);
  const liveDemos = event.booths.filter((b) => b.status === 'Demo Live').length;
  const sponsors = event.booths.filter((b) => b.tier === 'Sponsor').length;

  const startEdit = (b: Booth) => {
    setEditingId(b.id);
    setDraftName(b.companyName);
    setDraftStatus(b.status);
    setDraftTier(b.tier);
  };

  const saveEdit = (b: Booth) => {
    onUpdateBooth({
      ...b,
      companyName: draftName.trim() || b.companyName,
      status: draftStatus,
      tier: draftTier,
    });
    setEditingId(null);
  };

  return (
    <div className="w-full h-full overflow-y-auto bg-slate-950 p-6 pt-20 text-slate-100">
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-white">
              Organizer Management Portal
            </h1>
            <p className="text-sm text-slate-400">
              {event.name} · {event.venue} ({event.hallWidthMeters}m × {event.hallDepthMeters}m)
            </p>
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="p-4 rounded-2xl bg-slate-900/90 border border-slate-800 flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-cyan-500/15 text-cyan-400">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs text-slate-400">Allocated Booths</div>
              <div className="text-xl font-bold text-white">
                {event.booths.length} <span className="text-xs font-normal text-slate-400">({sponsors} Sponsors)</span>
              </div>
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-slate-900/90 border border-slate-800 flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-emerald-500/15 text-emerald-400">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs text-slate-400">Simulated Booth Visits</div>
              <div className="text-xl font-bold text-white">{totalVisitors.toLocaleString()}</div>
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-slate-900/90 border border-slate-800 flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-amber-500/15 text-amber-400">
              <BarChart3 className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs text-slate-400">Active Live Demos</div>
              <div className="text-xl font-bold text-white">{liveDemos}</div>
            </div>
          </div>
        </div>

        {/* Booth Table */}
        <div className="rounded-2xl bg-slate-900/90 border border-slate-800 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-900 border-b border-slate-800 text-slate-400 uppercase tracking-wider">
                <tr>
                  <th className="px-4 py-3">Booth</th>
                  <th className="px-4 py-3">Company</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Tier</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Visits</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {event.booths.map((b) => {
                  const isEditing = editingId === b.id;
                  return (
                    <tr key={b.id} className="hover:bg-slate-800/40 transition-colors">
                      <td className="px-4 py-3 font-mono font-bold text-cyan-300">{b.id}</td>
                      <td className="px-4 py-3 font-medium text-white">
                        {isEditing ? (
                          <input
                            type="text"
                            value={draftName}
                            onChange={(e) => setDraftName(e.target.value)}
                            className="bg-slate-800 border border-slate-600 rounded-lg px-2 py-1 text-xs text-white w-48"
                          />
                        ) : (
                          b.companyName
                        )}
                      </td>
                      <td className="px-4 py-3 text-slate-300">{b.category}</td>
                      <td className="px-4 py-3">
                        {isEditing ? (
                          <select
                            value={draftTier}
                            onChange={(e) => setDraftTier(e.target.value as BoothTier)}
                            className="bg-slate-800 border border-slate-600 rounded-lg px-2 py-1 text-xs text-white"
                          >
                            <option value="Standard">Standard</option>
                            <option value="Premium">Premium</option>
                            <option value="Sponsor">Sponsor</option>
                          </select>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full bg-slate-800 border border-slate-700 text-slate-300">
                            {b.tier}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {isEditing ? (
                          <select
                            value={draftStatus}
                            onChange={(e) => setDraftStatus(e.target.value as BoothStatus)}
                            className="bg-slate-800 border border-slate-600 rounded-lg px-2 py-1 text-xs text-white"
                          >
                            <option value="Open">Open</option>
                            <option value="Demo Live">Demo Live</option>
                            <option value="Busy">Busy</option>
                            <option value="Available">Available</option>
                          </select>
                        ) : (
                          <span className="text-slate-200">{b.status}</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-slate-300">{b.visitorCount}</td>
                      <td className="px-4 py-3 text-right space-x-2">
                        {isEditing ? (
                          <button
                            type="button"
                            onClick={() => saveEdit(b)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500 text-slate-950 font-semibold cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" /> Save
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => startEdit(b)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" /> Edit
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onLocateBooth(b)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-300 border border-cyan-500/30 cursor-pointer"
                        >
                          View on Map
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
