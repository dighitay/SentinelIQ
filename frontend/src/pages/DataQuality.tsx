import React, { useState, useEffect } from 'react';
import {
  Database, UploadCloud, CheckCircle2, AlertTriangle, FileText,
  RotateCcw, ShieldCheck, Activity, Layers, AlertCircle, Download, ArrowRightLeft
} from 'lucide-react';
import { PageIntroBanner } from '../components/PageIntroBanner';
import {
  fetchDataQualityScorecard, fetchDataQualityTrends, fetchBatches,
  fetchQuarantined, inspectFile, uploadDataset
} from '../services/api';

export const DataQuality: React.FC = () => {
  const [scorecard, setScorecard] = useState<any>(null);
  const [trends, setTrends] = useState<any[]>([]);
  const [batches, setBatches] = useState<any[]>([]);
  const [quarantined, setQuarantined] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Ingestion File State
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [inspectData, setInspectData] = useState<any | null>(null);
  const [columnMapping, setColumnMapping] = useState<Record<string, string>>({});
  const [previewMode, setPreviewMode] = useState<'standardized' | 'raw'>('standardized');
  const [uploadStatus, setUploadStatus] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  const loadData = async () => {
    try {
      setLoading(true);
      const [sc, tr, bt, qr] = await Promise.all([
        fetchDataQualityScorecard(),
        fetchDataQualityTrends(),
        fetchBatches(),
        fetchQuarantined()
      ]);
      setScorecard(sc);
      setTrends(tr);
      setBatches(bt);
      setQuarantined(qr);
    } catch (err) {
      console.error('Failed to load data quality data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setSelectedFile(file);
      setUploadStatus(null);
      try {
        const preview = await inspectFile(file);
        setInspectData(preview);
        setColumnMapping(preview?.suggested_mapping || {});
      } catch (err) {
        alert('File inspection failed: ' + String(err));
      }
    }
  };

  const handleProcessUpload = async () => {
    if (!selectedFile) return;
    try {
      setUploading(true);
      setUploadStatus('Validating schema and processing records...');
      const cleanMapping: Record<string, string> = {};
      Object.entries(columnMapping).forEach(([k, v]) => {
        if (v) cleanMapping[k] = v;
      });
      const result = await uploadDataset(selectedFile, 'Enterprise Security Feed Ingestion', cleanMapping);
      setUploadStatus(`Ingestion complete: ${result.accepted_records} accepted, ${result.rejected_records} quarantined.`);
      setSelectedFile(null);
      setInspectData(null);
      setColumnMapping({});
      loadData();
    } catch (err) {
      setUploadStatus('Upload error: ' + String(err));
    } finally {
      setUploading(false);
    }
  };

  const mappedValues = Object.values(columnMapping).filter(Boolean);
  const missingRequired = ['timestamp', 'event_type'].filter((req) => !columnMapping[req]);
  const unmappedSourceCols = (inspectData?.columns || []).filter((c: string) => !mappedValues.includes(c));
  const stdPreviewFields = ['event_id', 'timestamp', 'event_type', 'severity', 'username', 'source_ip', 'dest_ip', 'port', 'asset_id'];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-100 flex items-center gap-2">
            <Database className="w-5 h-5 text-teal-400" />
            Upload Files & Data Health Check
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Upload your own CSV or JSON spreadsheets. The system automatically checks for missing blanks, duplicates, and broken rows.
          </p>
        </div>

        <a
         href="https://sentineliq-backend-hf31.onrender.com/api/eda/report"
          className="flex items-center gap-2 px-3.5 py-2 rounded-lg bg-sentinel-850 border border-sentinel-700/60 hover:border-cyan-500/60 text-xs font-medium text-cyan-300 transition-colors self-start sm:self-auto"
        >
          <Download className="w-4 h-4" />
          <span>Download Quality & EDA Report</span>
        </a>
      </div>

      <PageIntroBanner
        title="How does the Data Health Check work?"
        plainEnglish="Before analyzing any file, SentinelIQ grades the file out of 100% across 5 simple checks: No Missing Info (Completeness), Proper Format (Validity), No Duplicates (Uniqueness), Matching Labels (Consistency), and Up-to-Date Dates (Timeliness). Bad rows are safely set aside in Quarantine."
        tip="You can test uploading files from the project's 'data' folder—try 'sample_malformed_logs.csv' to watch it automatically catch bad rows!"
      />

      {/* 5-Dimension Quality Scorecard Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="panel-glass rounded-xl p-3.5 border-t-2 border-t-cyan-400">
          <span className="text-[11px] font-semibold text-slate-400">Overall Grade</span>
          <p className="text-2xl font-bold text-cyan-300 mt-1">{scorecard?.overall_quality_score || 0}%</p>
          <span className="text-[11px] text-slate-500">Combined Score</span>
        </div>

        <div className="panel-glass rounded-xl p-3.5 border-t-2 border-t-teal-400">
          <span className="text-[11px] font-semibold text-slate-400">No Missing Info</span>
          <p className="text-2xl font-bold text-slate-100 mt-1">{scorecard?.completeness || 0}%</p>
          <span className="text-[11px] text-slate-500">Completeness</span>
        </div>

        <div className="panel-glass rounded-xl p-3.5 border-t-2 border-t-emerald-400">
          <span className="text-[11px] font-semibold text-slate-400">Proper Format</span>
          <p className="text-2xl font-bold text-slate-100 mt-1">{scorecard?.validity || 0}%</p>
          <span className="text-[11px] text-slate-500">Validity</span>
        </div>

        <div className="panel-glass rounded-xl p-3.5 border-t-2 border-t-indigo-400">
          <span className="text-[11px] font-semibold text-slate-400">No Duplicates</span>
          <p className="text-2xl font-bold text-slate-100 mt-1">{scorecard?.uniqueness || 0}%</p>
          <span className="text-[11px] text-slate-500">Uniqueness</span>
        </div>

        <div className="panel-glass rounded-xl p-3.5 border-t-2 border-t-amber-400">
          <span className="text-[11px] font-semibold text-slate-400">Matching Labels</span>
          <p className="text-2xl font-bold text-slate-100 mt-1">{scorecard?.consistency || 0}%</p>
          <span className="text-[11px] text-slate-500">Consistency</span>
        </div>

        <div className="panel-glass rounded-xl p-3.5 border-t-2 border-t-rose-400">
          <span className="text-[11px] font-semibold text-slate-400">Up-to-Date</span>
          <p className="text-2xl font-bold text-slate-100 mt-1">{scorecard?.timeliness || 0}%</p>
          <span className="text-[11px] text-slate-500">Timeliness</span>
        </div>
      </div>

      {/* Main File Ingestion Pipeline Panel */}
      <div className="panel-glass rounded-xl p-5 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-sentinel-700/60">
          <div>
            <h2 className="text-sm font-mono font-bold uppercase tracking-wider text-slate-200 flex items-center gap-2">
              <UploadCloud className="w-4 h-4 text-cyan-400" />
              Upload Security Logs (CSV / JSON)
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Supports authentication logs, Zeek/Suricata network flows, and EDR alerts.
            </p>
          </div>
          <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-sentinel-800 border border-sentinel-700/60 text-slate-300">
            ETL & Schema Validation
          </span>
        </div>

        {/* Drag/Upload Box */}
        <div className="border-2 border-dashed border-sentinel-700/80 hover:border-cyan-500/60 rounded-xl p-6 text-center transition-colors bg-sentinel-950/40">
          <input
            type="file"
            id="fileInput"
            accept=".csv,.json"
            onChange={handleFileChange}
            className="hidden"
          />
          <label htmlFor="fileInput" className="cursor-pointer flex flex-col items-center gap-2">
            <UploadCloud className="w-8 h-8 text-cyan-400 animate-bounce" />
            <span className="text-xs font-mono font-semibold text-slate-200">
              {selectedFile ? selectedFile.name : 'Click to select CSV or JSON log dataset'}
            </span>
            <span className="text-[10px] font-mono text-slate-500">
              Auto-detects headers, validates timestamps, and quarantines invalid records
            </span>
          </label>
        </div>

        {/* Preview & Mapping Table */}
        {inspectData && (
          <div className="p-4 rounded-lg bg-sentinel-850/90 border border-sentinel-700/60 space-y-3">
            <div className="flex items-center justify-between text-xs font-mono">
              <span className="text-cyan-400 font-bold">
                Detected: {inspectData.detected_rows} Rows | {inspectData.columns.length} Columns
              </span>
              <button
                onClick={handleProcessUpload}
                disabled={uploading}
                className="px-4 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs font-mono transition-colors disabled:opacity-50"
              >
                {uploading ? 'Processing & Validating...' : 'Confirm & Ingest Batch'}
              </button>
            </div>

            {/* Interactive Schema Column Mapping */}
            <div className="p-3.5 rounded-lg bg-sentinel-900/70 border border-sentinel-700/60 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
                  <ArrowRightLeft className="w-3.5 h-3.5 text-teal-400" />
                  Step 2: Schema Column Mapping (Original &rarr; Standardized)
                </span>
                <div className="flex items-center gap-2 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setPreviewMode('standardized')}
                    className={`px-2.5 py-1 rounded ${previewMode === 'standardized' ? 'bg-cyan-500 text-slate-950 font-bold' : 'bg-sentinel-850 text-slate-300'}`}
                  >
                    Standardized Preview
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewMode('raw')}
                    className={`px-2.5 py-1 rounded ${previewMode === 'raw' ? 'bg-cyan-500 text-slate-950 font-bold' : 'bg-sentinel-850 text-slate-300'}`}
                  >
                    Original Raw Preview
                  </button>
                </div>
              </div>

              {missingRequired.length > 0 && (
                <div className="p-2.5 rounded-lg bg-red-950/70 border border-red-700/70 text-xs text-red-300 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-red-400 flex-shrink-0" />
                  <span>
                    Missing required mapping for: <strong>{missingRequired.join(', ')}</strong>. Rows missing these fields will be quarantined.
                  </span>
                </div>
              )}

              {unmappedSourceCols.length > 0 && (
                <div className="p-2.5 rounded-lg bg-amber-950/50 border border-amber-700/60 text-xs text-amber-300">
                  Unmapped columns preserved in raw payload only: <strong>{unmappedSourceCols.join(', ')}</strong>
                </div>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-[11px]">
                {[
                  { key: 'event_id', label: 'Event ID' },
                  { key: 'timestamp', label: 'Timestamp *' },
                  { key: 'event_type', label: 'Event Type *' },
                  { key: 'category', label: 'Category' },
                  { key: 'severity', label: 'Severity' },
                  { key: 'username', label: 'Username' },
                  { key: 'source_ip', label: 'Source IP' },
                  { key: 'dest_ip', label: 'Destination IP' },
                  { key: 'port', label: 'Port' },
                  { key: 'asset_id', label: 'Asset / Host ID' },
                ].map((field) => (
                  <div key={field.key} className="space-y-1">
                    <label className="text-[10px] text-slate-400 block font-medium">{field.label}</label>
                    <select
                      value={columnMapping[field.key] || ''}
                      onChange={(e) => setColumnMapping({ ...columnMapping, [field.key]: e.target.value })}
                      className="w-full bg-sentinel-950 border border-sentinel-700 rounded px-2 py-1 text-[11px] text-slate-200 focus:outline-none focus:border-cyan-500"
                    >
                      <option value="">(Unmapped)</option>
                      {inspectData.columns.map((col: string) => (
                        <option key={col} value={col}>
                          {col} ({inspectData.data_types?.[col] || 'text'})
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
            </div>

            {/* Preview snippet (Standardized vs Raw) */}
            <div className="overflow-x-auto text-[11px] font-mono">
              {previewMode === 'standardized' ? (
                <table className="w-full text-left">
                  <thead className="text-cyan-300 border-b border-sentinel-700/60 bg-sentinel-900/60">
                    <tr>
                      {stdPreviewFields.map((f) => (
                        <th key={f} className="p-2">{f}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-sentinel-800">
                    {inspectData.preview.map((row: any, rIdx: number) => (
                      <tr key={rIdx}>
                        {stdPreviewFields.map((f) => {
                          const origCol = columnMapping[f];
                          const val = origCol ? row[origCol] : row[f];
                          const strVal = val !== undefined && val !== null ? String(val).trim() : '';
                          let hasTypeError = false;
                          if ((f === 'timestamp' || f === 'event_type') && !strVal) hasTypeError = true;
                          if (f === 'timestamp' && strVal && Number.isNaN(Date.parse(strVal))) hasTypeError = true;
                          if (f === 'port' && strVal && (!Number.isInteger(Number(strVal)) || Number(strVal) < 0 || Number(strVal) > 65535)) hasTypeError = true;

                          return (
                            <td
                              key={f}
                              className={`p-2 truncate max-w-[140px] ${hasTypeError ? 'bg-red-950/60 text-red-300 font-semibold' : 'text-slate-300'}`}
                              title={hasTypeError ? `Invalid or missing ${f}` : strVal}
                            >
                              {strVal !== '' ? strVal : <span className={hasTypeError ? 'text-red-400' : 'text-slate-600'}>{hasTypeError ? 'MISSING' : '—'}</span>}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <table className="w-full text-left">
                  <thead className="text-slate-400 border-b border-sentinel-700/60 bg-sentinel-900/60">
                    <tr>
                      {inspectData.columns.slice(0, 8).map((col: string) => (
                        <th key={col} className="p-2">{col}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-sentinel-800">
                    {inspectData.preview.map((row: any, rIdx: number) => (
                      <tr key={rIdx}>
                        {inspectData.columns.slice(0, 8).map((col: string) => (
                          <td key={col} className="p-2 text-slate-300 truncate max-w-[140px]">
                            {String(row[col] ?? '')}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        )}

        {uploadStatus && (
          <div className="p-3 rounded-lg bg-cyan-950/60 border border-cyan-800/80 text-xs font-mono text-cyan-300">
            {uploadStatus}
          </div>
        )}
      </div>

      {/* Column-Level Missing Value Analysis & Dimension Formulas */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="panel-glass rounded-xl p-5 space-y-3">
          <h2 className="text-sm font-bold text-slate-100">Missing Values by Column</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="text-slate-400 border-b border-sentinel-700/60 text-[11px] uppercase">
                <tr>
                  <th className="py-2">Column</th>
                  <th className="py-2 text-center">Required</th>
                  <th className="py-2 text-center">Missing</th>
                  <th className="py-2 text-right">% Missing</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sentinel-800">
                {(scorecard?.column_missing_counts || []).map((c: any) => (
                  <tr key={c.column}>
                    <td className="py-2 font-mono text-cyan-300">{c.column}</td>
                    <td className="py-2 text-center text-slate-400">{c.required ? 'Yes' : 'Optional'}</td>
                    <td className="py-2 text-center text-slate-200">{c.missing} / {c.total}</td>
                    <td className="py-2 text-right font-semibold text-slate-200">{c.pct_missing}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="panel-glass rounded-xl p-5 space-y-3">
          <h2 className="text-sm font-bold text-slate-100">How Quality Scores Are Calculated</h2>
          <div className="space-y-2 text-xs">
            {Object.entries(scorecard?.dimension_formulas || {}).map(([dim, formula]) => (
              <div key={dim} className="p-2.5 rounded-lg bg-sentinel-850/80 border border-sentinel-700/60">
                <span className="font-bold capitalize text-cyan-300">{dim}: </span>
                <span className="text-slate-300">{String(formula)}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom Dual Panels: Ingestion Batch History & Quarantined Records */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left: Ingestion History */}
        <div className="panel-glass rounded-xl p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-mono font-bold uppercase tracking-wider text-slate-200">
              Batch Ingestion Lineage
            </h2>
            <span className="text-[10px] font-mono text-slate-500">{batches.length} Batches</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-mono">
              <thead className="text-slate-400 border-b border-sentinel-700/60 text-[10px] uppercase">
                <tr>
                  <th className="py-2">Batch ID</th>
                  <th className="py-2">File</th>
                  <th className="py-2 text-center">Accepted</th>
                  <th className="py-2 text-center">Rejected</th>
                  <th className="py-2 text-right">Completeness</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sentinel-800">
                {batches.map((b) => (
                  <tr key={b.id} className="hover:bg-sentinel-850/40">
                    <td className="py-2 text-cyan-400 font-bold">{b.batch_id}</td>
                    <td className="py-2 text-slate-300 truncate max-w-[140px]">{b.filename}</td>
                    <td className="py-2 text-center text-emerald-400 font-bold">{b.accepted_records}</td>
                    <td className="py-2 text-center text-red-400 font-bold">{b.rejected_records}</td>
                    <td className="py-2 text-right text-slate-200">{b.completeness_score}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right: Quarantined Records */}
        <div className="panel-glass rounded-xl p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-mono font-bold uppercase tracking-wider text-slate-200 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-red-400" />
              Quarantined Records Inspector
            </h2>
            <div className="flex items-center gap-2">
              {quarantined.length > 0 && (
                <a
                  href="https://sentineliq-backend-hf31.onrender.com/api/ingestion/quarantined/export"
                  className="text-[10px] font-mono px-2 py-0.5 rounded bg-sentinel-850 hover:bg-sentinel-800 text-cyan-300 border border-sentinel-700 flex items-center gap-1"
                >
                  <Download className="w-3 h-3" />
                  <span>CSV</span>
                </a>
              )}
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-red-950 text-red-400 border border-red-800/60">
                {quarantined.length} Quarantined
              </span>
            </div>
          </div>

          <div className="space-y-2.5 max-h-72 overflow-y-auto">
            {quarantined.map((q) => (
              <div key={q.id} className="p-2.5 rounded-lg bg-sentinel-850/80 border border-sentinel-700/60 text-xs font-mono">
                <div className="flex items-center justify-between">
                  <span className="text-red-400 font-bold">Row #{q.row_index}: {q.reason}</span>
                  <span className="text-[10px] text-slate-500">{new Date(q.quarantined_at).toLocaleTimeString()}</span>
                </div>
                <pre className="mt-1.5 p-1.5 rounded bg-sentinel-950 text-[10px] text-slate-400 truncate">
                  {q.raw_record}
                </pre>
              </div>
            ))}
            {quarantined.length === 0 && (
              <p className="text-xs text-slate-500 font-mono text-center py-8">
                Zero quarantined records. Ingestion stream adheres to 100% schema integrity.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
