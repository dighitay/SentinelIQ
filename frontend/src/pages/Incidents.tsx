import React, { useState, useEffect } from 'react';
import {
  AlertTriangle, Clock, User, ShieldCheck, Plus, MessageSquare,
  ChevronRight, Calendar, ArrowUpRight, CheckCircle2, Shield
} from 'lucide-react';
import { SeverityBadge } from '../components/SeverityBadge';
import { PageIntroBanner } from '../components/PageIntroBanner';
import { fetchIncidents, fetchIncidentTimeline, addIncidentNote, updateIncidentStatus } from '../services/api';

export const Incidents: React.FC = () => {
  const [incidents, setIncidents] = useState<any[]>([]);
  const [selectedIncidentId, setSelectedIncidentId] = useState<string | null>(null);
  const [timelineData, setTimelineData] = useState<any | null>(null);
  const [newNote, setNewNote] = useState('');
  const [loading, setLoading] = useState(true);
  const [submittingNote, setSubmittingNote] = useState(false);

  const loadIncidents = async () => {
    try {
      setLoading(true);
      const data = await fetchIncidents();
      setIncidents(data);
      if (data.length > 0 && !selectedIncidentId) {
        setSelectedIncidentId(data[0].incident_id);
      }
    } catch (err) {
      console.error('Failed to load incidents:', err);
    } finally {
      setLoading(false);
    }
  };

  const loadTimeline = async (id: string) => {
    try {
      const res = await fetchIncidentTimeline(id);
      setTimelineData(res);
    } catch (err) {
      console.error('Failed to load timeline:', err);
    }
  };

  useEffect(() => {
    loadIncidents();
  }, []);

  useEffect(() => {
    if (selectedIncidentId) {
      loadTimeline(selectedIncidentId);
    }
  }, [selectedIncidentId]);

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNote.trim() || !selectedIncidentId) return;
    try {
      setSubmittingNote(true);
      await addIncidentNote(selectedIncidentId, newNote.trim());
      setNewNote('');
      await loadTimeline(selectedIncidentId);
    } catch (err) {
      alert('Failed to add note: ' + String(err));
    } finally {
      setSubmittingNote(false);
    }
  };

  const handleStatusChange = async (newStatus: string) => {
    if (!selectedIncidentId) return;
    try {
      await updateIncidentStatus(selectedIncidentId, newStatus);
      await loadIncidents();
      await loadTimeline(selectedIncidentId);
    } catch (err) {
      alert('Failed to update status: ' + String(err));
    }
  };

  const currentIncident = incidents.find((i) => i.incident_id === selectedIncidentId);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-xl font-bold text-slate-100 flex items-center gap-2">
          <AlertTriangle className="w-5 h-5 text-amber-400" />
          Security Cases & Story Timeline
        </h1>
        <p className="text-xs text-slate-400 mt-1">
          Review open security cases, see the exact step-by-step order of what happened, and save your investigation notes.
        </p>
      </div>

      <PageIntroBanner
        title="How to use Security Cases"
        plainEnglish="Select any case on the left to view its full timeline on the right—showing what happened first, second, and last. You can write notes at the bottom and change the status to 'Investigating', 'Mitigated' (fixed), or 'Closed'."
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Incidents Queue */}
        <div className="panel-glass rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-sentinel-700/60">
            <span className="text-xs font-mono font-bold uppercase text-slate-300">
              Active Triage Queue ({incidents.length})
            </span>
          </div>

          <div className="space-y-2.5 max-h-[calc(100vh-18rem)] overflow-y-auto">
            {incidents.map((inc) => {
              const isSelected = inc.incident_id === selectedIncidentId;
              return (
                <div
                  key={inc.id}
                  onClick={() => setSelectedIncidentId(inc.incident_id)}
                  className={`p-3.5 rounded-lg border cursor-pointer transition-all ${
                    isSelected
                      ? 'bg-sentinel-800 border-cyan-500/80 shadow-[0_0_12px_rgba(6,182,212,0.15)]'
                      : 'bg-sentinel-850/70 border-sentinel-700/60 hover:border-slate-500'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-mono font-bold text-cyan-400">{inc.incident_id}</span>
                    <SeverityBadge severity={inc.severity} size="sm" />
                  </div>
                  <p className="text-xs font-medium text-slate-200 mt-1 line-clamp-1">{inc.title}</p>
                  <div className="flex items-center justify-between text-[10px] font-mono text-slate-400 mt-2">
                    <span className="px-1.5 py-0.5 rounded bg-sentinel-950 border border-sentinel-800 text-slate-300">
                      {inc.status}
                    </span>
                    <span>Risk: <strong className="text-amber-400">{inc.risk_score}</strong></span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Column (2 cols): Selected Incident Timeline & Dossier */}
        <div className="lg:col-span-2 space-y-5">
          {currentIncident && (
            <div className="panel-glass rounded-xl p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-3 border-b border-sentinel-700/60">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono text-cyan-400 font-bold">{currentIncident.incident_id}</span>
                    <SeverityBadge severity={currentIncident.severity} size="sm" />
                    <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-amber-950 text-amber-300 border border-amber-800">
                      Priority: {currentIncident.priority}
                    </span>
                  </div>
                  <h2 className="text-base font-bold text-slate-100 mt-1">{currentIncident.title}</h2>
                  <p className="text-xs text-slate-400 mt-1">{currentIncident.description}</p>
                </div>

                {/* Status Switcher */}
                <div className="flex items-center gap-2 text-xs font-mono">
                  <select
                    value={currentIncident.status}
                    onChange={(e) => handleStatusChange(e.target.value)}
                    className="bg-sentinel-950 border border-sentinel-700 rounded-lg px-2.5 py-1.5 text-xs font-mono text-slate-200 focus:outline-none focus:border-cyan-500"
                  >
                    <option value="Open">Status: Open</option>
                    <option value="Investigating">Status: Investigating</option>
                    <option value="Mitigated">Status: Mitigated</option>
                    <option value="Closed">Status: Closed</option>
                  </select>
                </div>
              </div>

              {/* MITRE ATT&CK Badges */}
              {currentIncident.mitre_tactics?.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <span className="text-[10px] uppercase font-mono text-slate-500 mr-1">MITRE Tactics:</span>
                  {currentIncident.mitre_tactics.map((tac: string) => (
                    <span
                      key={tac}
                      className="text-[10px] font-mono px-2 py-0.5 rounded bg-cyan-950/80 border border-cyan-800/60 text-cyan-300"
                    >
                      {tac}
                    </span>
                  ))}
                </div>
              )}

              {/* Chronological Event Timeline */}
              <div className="pt-2">
                <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-slate-300 mb-3">
                  Reconstructed Attack Timeline ({timelineData?.timeline?.length || 0} Events)
                </h3>

                <div className="space-y-3 relative before:absolute before:inset-0 before:left-3.5 before:w-0.5 before:bg-sentinel-700/60">
                  {timelineData?.timeline?.map((ev: any, idx: number) => (
                    <div key={idx} className="relative flex items-start gap-4 pl-8 text-xs font-mono">
                      <div className="absolute left-2 top-1.5 w-3 h-3 rounded-full bg-cyan-500 ring-4 ring-sentinel-900" />
                      <div className="flex-1 p-3 rounded-lg bg-sentinel-850/80 border border-sentinel-700/60 space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-slate-100">{ev.event_type}</span>
                          <span className="text-[10px] text-slate-500">
                            {new Date(ev.timestamp).toLocaleTimeString()}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-400">
                          {ev.username && <span>User: <strong className="text-slate-300">{ev.username}</strong></span>}
                          {ev.source_ip && <span>Src IP: <strong className="text-slate-300">{ev.source_ip}</strong></span>}
                          {ev.asset_id && <span>Host: <strong className="text-cyan-300">{ev.asset_id}</strong></span>}
                        </div>

                        <div className="pt-1 flex items-center gap-2 text-[10px]">
                          <span className="px-1.5 py-0.2 rounded bg-indigo-950 text-indigo-300 border border-indigo-800">
                            {ev.tactic}
                          </span>
                          <span className="text-slate-400">{ev.technique}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                  {(!timelineData?.timeline || timelineData.timeline.length === 0) && (
                    <p className="text-xs text-slate-500 font-mono py-4 pl-8">
                      No linked security events in this incident container.
                    </p>
                  )}
                </div>
              </div>

              {/* Investigation Notes & Dossier Log */}
              <div className="pt-4 border-t border-sentinel-700/60 space-y-3">
                <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                  <MessageSquare className="w-3.5 h-3.5 text-cyan-400" />
                  Investigator Notes & Chain-of-Custody Log
                </h3>

                <form onSubmit={handleAddNote} className="flex gap-2">
                  <input
                    type="text"
                    value={newNote}
                    onChange={(e) => setNewNote(e.target.value)}
                    placeholder="Record analysis note, host containment timestamp, or triage finding..."
                    className="flex-1 bg-sentinel-950 border border-sentinel-700 rounded-lg px-3 py-1.5 text-xs font-mono text-slate-100 placeholder-slate-500 focus:outline-none focus:border-cyan-500"
                  />
                  <button
                    type="submit"
                    disabled={submittingNote || !newNote.trim()}
                    className="px-3.5 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs font-mono transition-colors disabled:opacity-50"
                  >
                    Add Note
                  </button>
                </form>

                <div className="space-y-2 max-h-48 overflow-y-auto">
                  {timelineData?.notes?.map((n: any) => (
                    <div key={n.id} className="p-2.5 rounded bg-sentinel-850/80 border border-sentinel-700/40 text-xs font-mono">
                      <div className="flex items-center justify-between text-[10px] text-slate-400">
                        <span className="text-cyan-400 font-bold">{n.author}</span>
                        <span>{new Date(n.created_at).toLocaleString()}</span>
                      </div>
                      <p className="text-slate-200 mt-1">{n.note}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
