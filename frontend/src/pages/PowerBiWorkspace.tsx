import React, { useState, useEffect } from 'react';
import {
  FileSpreadsheet, Download, Copy, CheckCircle,
  Code, Layers, GitBranch, Search, Terminal
} from 'lucide-react';
import { PageIntroBanner } from '../components/PageIntroBanner';
import { fetchPowerBiDocs, fetchPowerBiDataDictionary } from '../services/api';

export const PowerBiWorkspace: React.FC = () => {
  const [docs, setDocs] = useState<any | null>(null);
  const [dictionary, setDictionary] = useState<any | null>(null);
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const [copiedM, setCopiedM] = useState(false);
  const [dictSearch, setDictSearch] = useState('');
  const [tableFilter, setTableFilter] = useState('');

  useEffect(() => {
    fetchPowerBiDocs().then(setDocs);
    fetchPowerBiDataDictionary().then(setDictionary);
  }, []);

  const handleCopyDax = (formula: string, idx: number) => {
    navigator.clipboard.writeText(formula);
    setCopiedIdx(idx);
    setTimeout(() => setCopiedIdx(null), 2000);
  };

  const handleCopyM = (mCode: string) => {
    navigator.clipboard.writeText(mCode);
    setCopiedM(true);
    setTimeout(() => setCopiedM(false), 2000);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-xl font-bold text-slate-100 flex items-center gap-2">
          <FileSpreadsheet className="w-5 h-5 text-amber-400" />
          Power BI Reports & Spreadsheet Exports
        </h1>
        <p className="text-xs text-slate-400 mt-1">
          Download clean, organized CSV spreadsheet files ready to open in Excel or Microsoft Power BI, along with copy-paste formulas.
        </p>
      </div>

      <PageIntroBanner
        title="How to create charts in Microsoft Power BI"
        plainEnglish="1) Click any of the 4 download cards below to save clean CSV tables to your computer. 2) Open Power BI Desktop and choose 'Get Data -> Text/CSV'. 3) Follow the simple Connection Guide at the bottom right to link the tables together."
      />

      {/* Dataset CSV Direct Downloads */}
      <div className="panel-glass rounded-xl p-5 space-y-4">
        <h2 className="text-sm font-mono font-bold uppercase tracking-wider text-slate-200 flex items-center gap-2">
          <Download className="w-4 h-4 text-cyan-400" />
          Export Dimensional Datasets for Power BI (Star Schema)
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <a
           href="https://sentineliq-backend-hf31.onrender.com/api/powerbi/export/fact_security_events"
            className="p-4 rounded-lg bg-sentinel-850 hover:bg-sentinel-800 border border-sentinel-700/60 hover:border-cyan-500/60 transition-all flex items-center justify-between text-xs font-mono group"
          >
            <div>
              <span className="font-bold text-slate-200 block group-hover:text-cyan-400">
                fact_security_events.csv
              </span>
              <span className="text-[10px] text-slate-400">Fact Table (Events, Ports, IP)</span>
            </div>
            <Download className="w-4 h-4 text-slate-500 group-hover:text-cyan-400" />
          </a>

          <a
            href="https://sentineliq-backend-hf31.onrender.com/api/powerbi/export/dim_assets"
            className="p-4 rounded-lg bg-sentinel-850 hover:bg-sentinel-800 border border-sentinel-700/60 hover:border-cyan-500/60 transition-all flex items-center justify-between text-xs font-mono group"
          >
            <div>
              <span className="font-bold text-slate-200 block group-hover:text-cyan-400">
                dim_assets.csv
              </span>
              <span className="text-[10px] text-slate-400">Dimension Table (Hosts, Dept)</span>
            </div>
            <Download className="w-4 h-4 text-slate-500 group-hover:text-cyan-400" />
          </a>

          <a
            href="https://sentineliq-backend-hf31.onrender.com/api/powerbi/export/dim_vulnerabilities"
            className="p-4 rounded-lg bg-sentinel-850 hover:bg-sentinel-800 border border-sentinel-700/60 hover:border-cyan-500/60 transition-all flex items-center justify-between text-xs font-mono group"
          >
            <div>
              <span className="font-bold text-slate-200 block group-hover:text-cyan-400">
                dim_vulnerabilities.csv
              </span>
              <span className="text-[10px] text-slate-400">Dimension Table (CVEs, KEV)</span>
            </div>
            <Download className="w-4 h-4 text-slate-500 group-hover:text-cyan-400" />
          </a>

          <a
           href="https://sentineliq-backend-hf31.onrender.com/api/powerbi/export/bridge_asset_vulnerabilities"
            className="p-4 rounded-lg bg-sentinel-850 hover:bg-sentinel-800 border border-sentinel-700/60 hover:border-cyan-500/60 transition-all flex items-center justify-between text-xs font-mono group"
          >
            <div>
              <span className="font-bold text-slate-200 block group-hover:text-cyan-400">
                bridge_asset_vulns.csv
              </span>
              <span className="text-[10px] text-slate-400">Bridge Table (Host-to-CVE)</span>
            </div>
            <Download className="w-4 h-4 text-slate-500 group-hover:text-cyan-400" />
          </a>

          <a
           href="https://sentineliq-backend-hf31.onrender.com/api/powerbi/export/fact_incidents"
            className="p-4 rounded-lg bg-sentinel-850 hover:bg-sentinel-800 border border-sentinel-700/60 hover:border-cyan-500/60 transition-all flex items-center justify-between text-xs font-mono group"
          >
            <div>
              <span className="font-bold text-slate-200 block group-hover:text-cyan-400">
                fact_incidents.csv
              </span>
              <span className="text-[10px] text-slate-400">Fact Table (Risk, Priority)</span>
            </div>
            <Download className="w-4 h-4 text-slate-500 group-hover:text-cyan-400" />
          </a>
        </div>
      </div>

      {/* Star Schema Visual Diagram & Data Dictionary */}
      {dictionary && (
        <div className="panel-glass rounded-xl p-5 space-y-5">
          <div>
            <h2 className="text-sm font-bold text-slate-100 flex items-center gap-2">
              <Layers className="w-4 h-4 text-teal-400" />
              Interactive Star Schema Diagram &amp; Data Dictionary
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Verified relational star schema matching actual database primary/foreign keys, table granularity, and column nullability.
            </p>
          </div>

          {/* Visual Star Schema Diagram */}
          <div className="p-4 rounded-xl bg-sentinel-950/70 border border-sentinel-800 space-y-4">
            <div className="text-[11px] font-mono text-slate-400 uppercase tracking-wider">
              Star Schema Entity-Relationship Layout
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-center text-xs font-mono">
              {/* Left: Dimensions */}
              <div className="space-y-3">
                <div className="p-3 rounded-xl bg-sentinel-900 border-2 border-teal-500/70">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-teal-300">dim_assets</span>
                    <span className="text-[9px] px-1.5 py-0.5 rounded bg-teal-950 text-teal-300">DIMENSION</span>
                  </div>
                  <div className="text-[10px] text-slate-400 mt-1">PK: <strong className="text-slate-200">asset_id</strong></div>
                  <div className="text-[10px] text-slate-500">name, ip_address, asset_type, criticality</div>
                </div>

                <div className="p-3 rounded-xl bg-sentinel-900 border-2 border-teal-500/70">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-teal-300">dim_vulnerabilities</span>
                    <span className="text-[9px] px-1.5 py-0.5 rounded bg-teal-950 text-teal-300">DIMENSION</span>
                  </div>
                  <div className="text-[10px] text-slate-400 mt-1">PK: <strong className="text-slate-200">cve_id</strong></div>
                  <div className="text-[10px] text-slate-500">title, cvss_score, severity, is_cisa_kev</div>
                </div>
              </div>

              {/* Center: Cardinality Links */}
              <div className="space-y-2.5 text-center">
                {dictionary.relationships?.map((rel: any, idx: number) => (
                  <div key={idx} className="p-2.5 rounded-lg bg-sentinel-850 border border-sentinel-700/60">
                    <div className="flex items-center justify-center gap-1.5 text-cyan-400 font-bold text-[11px]">
                      <GitBranch className="w-3.5 h-3.5" />
                      <span>{rel.cardinality}</span>
                    </div>
                    <div className="text-[10px] text-slate-300 mt-0.5">{rel.from} &rarr; {rel.to}</div>
                  </div>
                ))}
              </div>

              {/* Right: Facts & Bridge */}
              <div className="space-y-3">
                <div className="p-3 rounded-xl bg-sentinel-900 border-2 border-cyan-500/70">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-cyan-300">fact_security_events</span>
                    <span className="text-[9px] px-1.5 py-0.5 rounded bg-cyan-950 text-cyan-300">FACT</span>
                  </div>
                  <div className="text-[10px] text-slate-400 mt-1">PK: <strong className="text-slate-200">event_id</strong> | FK: <strong className="text-amber-300">asset_id</strong></div>
                  <div className="text-[10px] text-slate-500">timestamp, event_type, severity, is_suspicious</div>
                </div>

                <div className="p-3 rounded-xl bg-sentinel-900 border-2 border-indigo-500/70">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-indigo-300">bridge_asset_vulnerabilities</span>
                    <span className="text-[9px] px-1.5 py-0.5 rounded bg-indigo-950 text-indigo-300">BRIDGE</span>
                  </div>
                  <div className="text-[10px] text-slate-400 mt-1">FK: <strong className="text-amber-300">asset_id, cve_id</strong></div>
                  <div className="text-[10px] text-slate-500">status (Unpatched / Mitigated / Patched)</div>
                </div>

                <div className="p-3 rounded-xl bg-sentinel-900 border-2 border-cyan-500/70">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-cyan-300">fact_incidents</span>
                    <span className="text-[9px] px-1.5 py-0.5 rounded bg-cyan-950 text-cyan-300">FACT (STANDALONE)</span>
                  </div>
                  <div className="text-[10px] text-slate-400 mt-1">PK: <strong className="text-slate-200">incident_id</strong></div>
                  <div className="text-[10px] text-slate-500">severity, priority, status, risk_score, created_at</div>
                </div>
              </div>
            </div>
          </div>

          {/* Searchable & Filterable Data Dictionary */}
          <div className="flex flex-col sm:flex-row gap-3 items-center">
            <div className="relative flex-1 w-full">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={dictSearch}
                onChange={(e) => setDictSearch(e.target.value)}
                placeholder="Search columns, keys, or descriptions..."
                className="w-full bg-sentinel-950 border border-sentinel-700 rounded-lg pl-9 pr-3 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-cyan-500"
              />
            </div>
            <select
              value={tableFilter}
              onChange={(e) => setTableFilter(e.target.value)}
              className="w-full sm:w-56 bg-sentinel-950 border border-sentinel-700 rounded-lg px-3 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-cyan-500"
            >
              <option value="">All Tables</option>
              {dictionary.tables?.map((t: any) => (
                <option key={t.table_name} value={t.table_name}>{t.table_name} ({t.role})</option>
              ))}
            </select>
          </div>

          {/* Filtered Table Definitions */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {dictionary.tables
              ?.filter((tbl: any) => !tableFilter || tbl.table_name === tableFilter)
              .map((tbl: any) => {
                const matchingCols = tbl.columns.filter((c: any) => {
                  if (!dictSearch.trim()) return true;
                  const q = dictSearch.toLowerCase();
                  return (
                    c.name.toLowerCase().includes(q) ||
                    c.description.toLowerCase().includes(q) ||
                    c.type.toLowerCase().includes(q)
                  );
                });
                if (matchingCols.length === 0) return null;

                return (
                  <div key={tbl.table_name} className="p-4 rounded-xl bg-sentinel-850/80 border border-sentinel-700/60 space-y-2.5 text-xs">
                    <div className="flex items-center justify-between border-b border-sentinel-700/60 pb-2">
                      <div>
                        <span className="font-mono font-bold text-cyan-300">{tbl.table_name}</span>
                        <p className="text-[11px] text-slate-400 mt-0.5">Grain: {tbl.grain}</p>
                      </div>
                      <span className="text-[10px] px-2 py-0.5 rounded bg-sentinel-950 border border-sentinel-700 text-teal-300 font-semibold">
                        {tbl.role}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400 font-mono">
                      PK: <strong className="text-slate-200">{tbl.primary_key}</strong>
                      {tbl.foreign_keys?.length > 0 && (
                        <span className="ml-3">FK: <strong className="text-amber-300">{tbl.foreign_keys.join(', ')}</strong></span>
                      )}
                    </div>
                    <div className="space-y-1.5">
                      {matchingCols.map((c: any) => (
                        <div key={c.name} className="flex items-start justify-between gap-3 text-[11px] py-1 border-b border-sentinel-800/60 last:border-0">
                          <div>
                            <span className="font-mono text-slate-200 font-semibold">{c.name}</span>
                            <span className={`ml-2 text-[9px] px-1.5 py-0.2 rounded ${c.nullable ? 'bg-slate-800 text-slate-400' : 'bg-cyan-950 text-cyan-300'}`}>
                              {c.nullable ? 'Nullable' : 'Not Null'}
                            </span>
                          </div>
                          <span className="text-slate-400 text-right">{c.description} <em className="text-slate-500">({c.type})</em></span>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
          </div>
        </div>
      )}

      {/* DAX Measures Library */}
      <div className="panel-glass rounded-xl p-5 space-y-4">
        <h2 className="text-sm font-mono font-bold uppercase tracking-wider text-slate-200 flex items-center gap-2">
          <Code className="w-4 h-4 text-amber-400" />
          Curated DAX Measures Library (Calculated Measures)
        </h2>

        <div className="space-y-3">
          {docs?.dax_measures?.map((m: any, idx: number) => (
            <div key={idx} className="p-3.5 rounded-lg bg-sentinel-850 border border-sentinel-700/60 space-y-2 text-xs font-mono">
              <div className="flex items-center justify-between">
                <div>
                  <span className="font-bold text-slate-100">{m.measure_name}</span>
                  <p className="text-[11px] text-slate-400 mt-0.5">{m.description}</p>
                </div>
                <button
                  onClick={() => handleCopyDax(m.dax_formula, idx)}
                  className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-sentinel-950 border border-sentinel-700 text-slate-300 hover:text-cyan-400 transition-colors"
                >
                  {copiedIdx === idx ? <CheckCircle className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedIdx === idx ? 'Copied' : 'Copy DAX'}</span>
                </button>
              </div>

              <pre className="p-2.5 rounded bg-sentinel-950 border border-sentinel-800 text-[11px] text-amber-300 overflow-x-auto">
                {m.dax_formula}
              </pre>
            </div>
          ))}
        </div>
      </div>

      {/* Power Query M-Script & Connection Guide */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="panel-glass rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-mono font-bold uppercase tracking-wider text-slate-200">
              Power Query M-Script
            </h2>
            <button
              onClick={() => handleCopyM(docs?.power_query_script || '')}
              className="flex items-center gap-1 px-2 py-0.5 rounded bg-sentinel-800 text-slate-300 hover:text-cyan-400 text-xs font-mono"
            >
              {copiedM ? <CheckCircle className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedM ? 'Copied' : 'Copy M-Code'}</span>
            </button>
          </div>
          <pre className="p-3 rounded-lg bg-sentinel-950 border border-sentinel-800 text-[11px] font-mono text-cyan-300 overflow-x-auto">
            {docs?.power_query_script}
          </pre>
        </div>

        <div className="panel-glass rounded-xl p-5 space-y-3">
          <h2 className="text-sm font-mono font-bold uppercase tracking-wider text-slate-200">
            Connection &amp; Batch Refresh Instructions
          </h2>
          <div className="text-xs font-mono text-slate-300 space-y-2 whitespace-pre-line p-3 rounded-lg bg-sentinel-950/70 border border-sentinel-800">
            {docs?.connection_guide}
          </div>
          <div className="p-3 rounded-lg bg-sentinel-950 border border-sentinel-800 text-[11px] font-mono text-teal-300 flex items-center gap-2">
            <Terminal className="w-4 h-4 flex-shrink-0" />
            <span>Batch Refresh CLI: <code>python powerbi/refresh_exports.py</code> (writes validated CSVs to <code>powerbi/exports/</code>)</span>
          </div>
        </div>
      </div>
    </div>
  );
};
