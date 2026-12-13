import React, { useState, useEffect } from 'react';
import { FileText, ShieldCheck, Clock, User, Terminal, RefreshCw } from 'lucide-react';
import { PageIntroBanner } from '../components/PageIntroBanner';
import { fetchAuditLogs } from '../services/api';

export const AuditLogs: React.FC = () => {
  const [logs, setLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const loadLogs = async () => {
    try {
      setLoading(true);
      const data = await fetchAuditLogs();
      setLogs(data);
    } catch (err) {
      console.error('Failed to load audit logs:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLogs();
  }, []);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-100 flex items-center gap-2">
            <FileText className="w-5 h-5 text-indigo-400" />
            App Activity History (Audit Log)
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            A permanent, tamper-proof log of actions performed inside SentinelIQ (file uploads, test simulations, and searches).
          </p>
        </div>

        <button
          onClick={loadLogs}
          className="flex items-center gap-2 px-3.5 py-1.5 rounded-lg bg-sentinel-850 border border-sentinel-700/60 hover:border-cyan-500/60 text-xs font-medium text-slate-200"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh History</span>
        </button>
      </div>

      <PageIntroBanner
        title="Why keep an App Activity History?"
        plainEnglish="For accountability and transparency, SentinelIQ automatically writes down every file upload, search query, and attack simulation run inside this app along with the exact time."
      />

      {/* Logs Table */}
      <div className="panel-glass rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs font-mono">
            <thead className="bg-sentinel-850/90 text-slate-400 uppercase text-[11px] border-b border-sentinel-700/60">
              <tr>
                <th className="py-3 px-4">Action</th>
                <th className="py-3 px-4">Entity Type</th>
                <th className="py-3 px-4">Entity ID</th>
                <th className="py-3 px-4">Operator</th>
                <th className="py-3 px-4">Source IP</th>
                <th className="py-3 px-4">Timestamp (UTC)</th>
                <th className="py-3 px-4">Payload Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sentinel-800">
              {logs.map((l) => (
                <tr key={l.id} className="hover:bg-sentinel-850/40">
                  <td className="py-3 px-4 font-bold text-cyan-400">{l.action}</td>
                  <td className="py-3 px-4 text-slate-300">{l.entity_type || '-'}</td>
                  <td className="py-3 px-4 text-slate-400">{l.entity_id || '-'}</td>
                  <td className="py-3 px-4 text-slate-200">{l.user_email}</td>
                  <td className="py-3 px-4 text-slate-400">{l.ip_address}</td>
                  <td className="py-3 px-4 text-slate-500">
                    {new Date(l.timestamp).toUTCString()}
                  </td>
                  <td className="py-3 px-4 max-w-xs truncate text-[10px] text-slate-400">
                    {JSON.stringify(l.details)}
                  </td>
                </tr>
              ))}
              {logs.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-500">
                    No audit records logged yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
