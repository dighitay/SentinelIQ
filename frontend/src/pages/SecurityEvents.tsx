import React, { useState, useEffect } from 'react';
import {
  Search, Filter, Download, ChevronLeft, ChevronRight, Eye, ShieldAlert, X,
  Terminal, Calendar, User, Server, HardDrive, RefreshCw
} from 'lucide-react';
import { SeverityBadge } from '../components/SeverityBadge';
import { PageIntroBanner } from '../components/PageIntroBanner';
import { fetchEvents, fetchEventDetail } from '../services/api';

export const SecurityEvents: React.FC = () => {
  const [events, setEvents] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);
  const [totalPages, setTotalPages] = useState(1);
  const [search, setSearch] = useState('');
  const [severity, setSeverity] = useState('');
  const [category, setCategory] = useState('');
  const [isSuspicious, setIsSuspicious] = useState<string>('');
  const [loading, setLoading] = useState(false);

  // Detail Modal State
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  const [eventDetail, setEventDetail] = useState<any | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const loadEvents = async () => {
    try {
      setLoading(true);
      const params: any = { page, page_size: pageSize };
      if (search) params.search = search;
      if (severity) params.severity = severity;
      if (category) params.category = category;
      if (isSuspicious !== '') params.is_suspicious = isSuspicious === 'true';

      const res = await fetchEvents(params);
      setEvents(res.items || []);
      setTotal(res.total || 0);
      setTotalPages(res.total_pages || 1);
    } catch (err) {
      console.error('Failed to load events:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadEvents();
  }, [page, severity, category, isSuspicious]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    loadEvents();
  };

  const handleOpenDetail = async (eventId: string) => {
    setSelectedEventId(eventId);
    try {
      setDetailLoading(true);
      const detail = await fetchEventDetail(eventId);
      setEventDetail(detail);
    } catch (err) {
      console.error('Failed to load event details:', err);
    } finally {
      setDetailLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-100 flex items-center gap-2">
            <ShieldAlert className="w-5 h-5 text-cyan-400" />
            Activity Log (All Recorded Logins & Actions)
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Browse, search, and filter every login attempt and network event recorded by the system.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <a
            href="https://sentineliq-backend-hf31.onrender.com/api/powerbi/export/fact_security_events"
            className="flex items-center gap-2 px-3.5 py-1.5 rounded-lg bg-sentinel-850 border border-sentinel-700/60 hover:border-cyan-500/60 text-xs font-mono text-slate-200 transition-colors"
          >
            <Download className="w-3.5 h-3.5 text-cyan-400" />
            <span>Export CSV</span>
          </a>

          <button
            onClick={loadEvents}
            className="p-1.5 rounded-lg bg-sentinel-850 border border-sentinel-700/60 text-slate-400 hover:text-cyan-400"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Filter Toolbar */}
      <PageIntroBanner
        title="What am I looking at?"
        plainEnglish="This is a searchable list of every digital event recorded—such as who logged in, which computer they used, and whether the action was safe or flagged as suspicious."
        tip="Click any row in the table to open full details and see why an activity was marked suspicious."
      />

      <div className="panel-glass rounded-xl p-4 flex flex-col md:flex-row items-center gap-3">
        <form onSubmit={handleSearchSubmit} className="flex-1 w-full relative">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by Event ID, Username, IP address, or Type..."
            className="w-full bg-sentinel-950/80 border border-sentinel-700/60 rounded-lg pl-9 pr-4 py-2 text-xs font-mono text-slate-100 placeholder-slate-500 focus:outline-none focus:border-cyan-500"
          />
        </form>

        <div className="flex items-center gap-2 w-full md:w-auto">
          {/* Severity Filter */}
          <select
            value={severity}
            onChange={(e) => { setSeverity(e.target.value); setPage(1); }}
            className="bg-sentinel-950/80 border border-sentinel-700/60 rounded-lg px-3 py-2 text-xs font-mono text-slate-200 focus:outline-none focus:border-cyan-500"
          >
            <option value="">All Severities</option>
            <option value="Critical">Critical</option>
            <option value="High">High</option>
            <option value="Medium">Medium</option>
            <option value="Low">Low</option>
          </select>

          {/* Category Filter */}
          <select
            value={category}
            onChange={(e) => { setCategory(e.target.value); setPage(1); }}
            className="bg-sentinel-950/80 border border-sentinel-700/60 rounded-lg px-3 py-2 text-xs font-mono text-slate-200 focus:outline-none focus:border-cyan-500"
          >
            <option value="">All Categories</option>
            <option value="Authentication">Authentication</option>
            <option value="Network">Network</option>
            <option value="System">System</option>
            <option value="Malware">Malware</option>
          </select>

          {/* Suspicious Filter */}
          <select
            value={isSuspicious}
            onChange={(e) => { setIsSuspicious(e.target.value); setPage(1); }}
            className="bg-sentinel-950/80 border border-sentinel-700/60 rounded-lg px-3 py-2 text-xs font-mono text-slate-200 focus:outline-none focus:border-cyan-500"
          >
            <option value="">All Statuses</option>
            <option value="true">Suspicious Only</option>
            <option value="false">Normal Telemetry</option>
          </select>
        </div>
      </div>

      {/* Events Data Table */}
      <div className="panel-glass rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs font-mono">
            <thead className="bg-sentinel-850/90 text-slate-400 uppercase text-[11px] border-b border-sentinel-700/60">
              <tr>
                <th className="py-3 px-4">Record ID</th>
                <th className="py-3 px-4">Date & Time</th>
                <th className="py-3 px-4">What Happened</th>
                <th className="py-3 px-4">Person (User)</th>
                <th className="py-3 px-4">From Address (IP)</th>
                <th className="py-3 px-4">Computer / Device</th>
                <th className="py-3 px-4">Risk Level</th>
                <th className="py-3 px-4 text-center">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sentinel-800">
              {events.map((e) => (
                <tr
                  key={e.id}
                  onClick={() => handleOpenDetail(e.event_id)}
                  className="hover:bg-sentinel-850/60 cursor-pointer transition-colors"
                >
                  <td className="py-3 px-4 text-cyan-400 font-bold">{e.event_id}</td>
                  <td className="py-3 px-4 text-slate-400">
                    {new Date(e.timestamp).toLocaleString()}
                  </td>
                  <td className="py-3 px-4 text-slate-200 font-medium">{e.event_type}</td>
                  <td className="py-3 px-4 text-slate-300">{e.username || '-'}</td>
                  <td className="py-3 px-4 text-slate-400">{e.source_ip || '-'}</td>
                  <td className="py-3 px-4 text-slate-300">
                    {e.asset_id ? (
                      <span className="px-1.5 py-0.5 rounded bg-sentinel-800 border border-sentinel-700/60 text-slate-300">
                        {e.asset_id}
                      </span>
                    ) : '-'}
                  </td>
                  <td className="py-3 px-4">
                    <SeverityBadge severity={e.severity} size="sm" />
                  </td>
                  <td className="py-3 px-4 text-center">
                    <button
                      onClick={(ev) => { ev.stopPropagation(); handleOpenDetail(e.event_id); }}
                      className="p-1 rounded hover:bg-sentinel-800 text-slate-400 hover:text-cyan-400"
                    >
                      <Eye className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
              {events.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-500">
                    No matching security events found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Bar */}
        <div className="p-4 border-t border-sentinel-700/60 bg-sentinel-850/60 flex items-center justify-between text-xs font-mono text-slate-400">
          <div>
            Showing <strong className="text-slate-200">{events.length}</strong> of{' '}
            <strong className="text-slate-200">{total}</strong> events (Page {page} of {totalPages})
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setPage((p) => Math.max(p - 1, 1))}
              disabled={page <= 1}
              className="p-1.5 rounded-lg bg-sentinel-800 border border-sentinel-700/60 disabled:opacity-40 hover:text-slate-200"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-2 text-slate-300">{page}</span>
            <button
              onClick={() => setPage((p) => Math.min(p + 1, totalPages))}
              disabled={page >= totalPages}
              className="p-1.5 rounded-lg bg-sentinel-800 border border-sentinel-700/60 disabled:opacity-40 hover:text-slate-200"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Event Detail Modal */}
      {selectedEventId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className="panel-glass rounded-xl w-full max-w-3xl max-h-[85vh] overflow-y-auto border border-sentinel-600 shadow-2xl p-6 space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-sentinel-700/60">
              <div className="flex items-center gap-3">
                <span className="text-sm font-mono font-bold text-cyan-400">{selectedEventId}</span>
                {eventDetail?.event && <SeverityBadge severity={eventDetail.event.severity} size="sm" />}
              </div>
              <button
                onClick={() => { setSelectedEventId(null); setEventDetail(null); }}
                className="p-1 rounded-lg hover:bg-sentinel-800 text-slate-400 hover:text-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {detailLoading ? (
              <div className="py-12 text-center font-mono text-xs text-slate-400 animate-pulse">
                Fetching event telemetry details...
              </div>
            ) : eventDetail?.event ? (
              <div className="space-y-4 text-xs font-mono">
                {/* Normalized Attributes Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  <div className="p-2.5 rounded bg-sentinel-850 border border-sentinel-700/40">
                    <span className="text-slate-500 block text-[10px] uppercase">Timestamp</span>
                    <span className="text-slate-200">{new Date(eventDetail.event.timestamp).toUTCString()}</span>
                  </div>
                  <div className="p-2.5 rounded bg-sentinel-850 border border-sentinel-700/40">
                    <span className="text-slate-500 block text-[10px] uppercase">Event Type</span>
                    <span className="text-slate-200 font-bold">{eventDetail.event.event_type}</span>
                  </div>
                  <div className="p-2.5 rounded bg-sentinel-850 border border-sentinel-700/40">
                    <span className="text-slate-500 block text-[10px] uppercase">Category</span>
                    <span className="text-slate-200">{eventDetail.event.category}</span>
                  </div>
                  <div className="p-2.5 rounded bg-sentinel-850 border border-sentinel-700/40">
                    <span className="text-slate-500 block text-[10px] uppercase">User Identity</span>
                    <span className="text-slate-200">{eventDetail.event.username || 'Unassigned'}</span>
                  </div>
                  <div className="p-2.5 rounded bg-sentinel-850 border border-sentinel-700/40">
                    <span className="text-slate-500 block text-[10px] uppercase">Source IP : Port</span>
                    <span className="text-slate-200">{eventDetail.event.source_ip || 'N/A'}:{eventDetail.event.port || '0'}</span>
                  </div>
                  <div className="p-2.5 rounded bg-sentinel-850 border border-sentinel-700/40">
                    <span className="text-slate-500 block text-[10px] uppercase">Target Asset</span>
                    <span className="text-slate-200">{eventDetail.event.asset_id || 'N/A'}</span>
                  </div>
                </div>

                {/* Related Detection Triggers */}
                {eventDetail.related_detections?.length > 0 && (
                  <div className="p-3 rounded-lg bg-red-950/40 border border-red-800/60">
                    <span className="text-red-400 font-bold uppercase text-[10px] tracking-wider block mb-1">
                      Correlated Detections
                    </span>
                    {eventDetail.related_detections.map((det: any) => (
                      <div key={det.id} className="mt-1 text-slate-300">
                        • <strong>{det.rule_name}</strong>: {det.explanation}
                      </div>
                    ))}
                  </div>
                )}

                {/* Raw JSON Payload */}
                <div>
                  <span className="text-slate-400 uppercase text-[10px] tracking-wider block mb-1">
                    Raw Evidence Payload (Audit Trail)
                  </span>
                  <pre className="p-3 rounded-lg bg-sentinel-950 border border-sentinel-800 text-[11px] text-cyan-300 overflow-x-auto">
                    {JSON.stringify(eventDetail.event.raw_payload || eventDetail.event, null, 2)}
                  </pre>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
};
