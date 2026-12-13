import React, { useState, useEffect } from 'react';
import {
  Terminal, Play, Database, AlertTriangle,
  Clock, BookOpen, Download
} from 'lucide-react';
import { PageIntroBanner } from '../components/PageIntroBanner';
import { fetchSqlSamples, executeSqlQuery } from '../services/api';

export const SqlWorkspace: React.FC = () => {
  const [samples, setSamples] = useState<any[]>([]);
  const [query, setQuery] = useState('');
  const [result, setResult] = useState<any | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchSqlSamples().then((data) => {
      setSamples(data);
      if (data.length > 0) {
        setQuery(data[0].sql);
      }
    });
  }, []);

  const handleExecute = async () => {
    if (!query.trim()) return;
    try {
      setLoading(true);
      setError(null);
      const res = await executeSqlQuery(query.trim());
      setResult(res);
    } catch (err: any) {
      setError(err.message || 'SQL query failed');
      setResult(null);
    } finally {
      setLoading(false);
    }
  };

  const handleSelectSample = (sampleSql: string) => {
    setQuery(sampleSql);
    setError(null);
  };

  const handleExportCsv = () => {
    if (!result || !result.columns?.length) return;
    const escapeCell = (val: any) => {
      const s = String(val ?? '');
      return `"${s.replace(/"/g, '""')}"`;
    };
    const header = result.columns.map(escapeCell).join(',');
    const body = result.rows.map((r: any) => result.columns.map((c: string) => escapeCell(r[c])).join(',')).join('\n');
    const blob = new Blob([`${header}\n${body}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'sentineliq_sql_results.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-xl font-bold text-slate-100 flex items-center gap-2">
          <Terminal className="w-5 h-5 text-cyan-400" />
          Ask Questions About Your Data (SQL Search)
        </h1>
        <p className="text-xs text-slate-400 mt-1">
          Pick one of the ready-made questions below and click "Run Query" to get instant answers from the database—no coding required.
        </p>
      </div>

      <PageIntroBanner
        title="Don't know SQL? No problem!"
        plainEnglish="Just click any of the pre-built question buttons below (such as 'Failed vs Successful Logins per User') and click 'Run Query'. This workspace is strictly read-only, so you can never accidentally delete or break any data."
      />

      {/* Pre-built Questions Bar */}
      <div className="panel-glass rounded-xl p-4 space-y-2">
        <span className="text-xs font-mono font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
          <BookOpen className="w-4 h-4 text-cyan-400" />
          Curated Analytical Questions
        </span>
        <div className="flex flex-wrap gap-2 pt-1">
          {samples.map((s) => (
            <button
              key={s.id}
              onClick={() => handleSelectSample(s.sql)}
              className="text-xs font-mono px-3 py-1.5 rounded-lg bg-sentinel-850 hover:bg-sentinel-800 border border-sentinel-700/60 text-slate-300 hover:text-cyan-300 transition-colors"
            >
              {s.name}
            </button>
          ))}
        </div>
      </div>

      {/* SQL Editor Panel */}
      <div className="panel-glass rounded-xl p-5 space-y-3">
        <div className="flex items-center justify-between pb-2 border-b border-sentinel-700/60">
          <div className="flex items-center gap-2 text-xs font-mono text-slate-400">
            <Database className="w-4 h-4 text-teal-400" />
            <span>Target Engine: <strong>SQLite / PostgreSQL Relational Database</strong></span>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-950 text-emerald-400 border border-emerald-800">
              READ-ONLY ENFORCED
            </span>
            <button
              onClick={handleExecute}
              disabled={loading || !query.trim()}
              className="flex items-center gap-2 px-4 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs font-mono transition-colors disabled:opacity-50"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>{loading ? 'Executing...' : 'Run Query'}</span>
            </button>
          </div>
        </div>

        <textarea
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          rows={7}
          className="w-full bg-sentinel-950 font-mono text-xs text-cyan-300 p-4 rounded-lg border border-sentinel-700 focus:outline-none focus:border-cyan-500 selection:bg-cyan-900"
          placeholder="SELECT * FROM security_events WHERE is_suspicious = 1 LIMIT 20;"
        />

        {error && (
          <div className="p-3 rounded-lg bg-red-950/80 border border-red-800 text-xs font-mono text-red-300 flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-red-400 flex-shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}
      </div>

      {/* Query Results Table */}
      {result && (
        <div className="panel-glass rounded-xl overflow-hidden space-y-3 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-slate-400 pb-2 border-b border-sentinel-700/60">
            <span>Returned <strong className="text-slate-100">{result.row_count}</strong> rows</span>
            <div className="flex items-center gap-3">
              <span className="flex items-center gap-1.5 text-cyan-400">
                <Clock className="w-3.5 h-3.5" />
                <span>Execution Time: {result.execution_time_ms} ms</span>
              </span>
              {result.rows?.length > 0 && (
                <button
                  onClick={handleExportCsv}
                  className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-sentinel-850 hover:bg-sentinel-800 border border-sentinel-700 text-cyan-300 transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export CSV</span>
                </button>
              )}
            </div>
          </div>

          <div className="overflow-x-auto max-h-96">
            <table className="w-full text-left text-xs font-mono">
              <thead className="bg-sentinel-850 text-slate-400 uppercase text-[10px] sticky top-0">
                <tr>
                  {result.columns.map((col: string) => (
                    <th key={col} className="p-2.5 border-b border-sentinel-700">{col}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-sentinel-800">
                {result.rows.map((row: any, rIdx: number) => (
                  <tr key={rIdx} className="hover:bg-sentinel-850/50">
                    {result.columns.map((col: string) => (
                      <td key={col} className="p-2.5 text-slate-300 truncate max-w-[200px]">
                        {String(row[col] ?? '')}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
