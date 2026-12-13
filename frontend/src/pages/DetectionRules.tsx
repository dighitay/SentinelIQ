import React, { useState, useEffect } from 'react';
import {
  Sliders, Plus, CheckCircle, XCircle, ShieldAlert,
  Save, RefreshCw, X
} from 'lucide-react';
import { SeverityBadge } from '../components/SeverityBadge';
import { PageIntroBanner } from '../components/PageIntroBanner';
import { fetchRules, createRule, toggleRule } from '../services/api';

export const DetectionRules: React.FC = () => {
  const [rules, setRules] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);

  // New Rule Form
  const [newRule, setNewRule] = useState({
    rule_code: '',
    name: '',
    description: '',
    event_type: 'Failed Login',
    threshold: 3,
    time_window_mins: 15,
    severity: 'High',
    mitre_technique: 'T1110 - Brute Force',
    mitre_tactic: 'Credential Access',
    recommended_action: '',
  });

  const loadRules = async () => {
    try {
      setLoading(true);
      const data = await fetchRules();
      setRules(data);
    } catch (err) {
      console.error('Failed to load rules:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRules();
  }, []);

  const handleToggle = async (ruleId: number) => {
    try {
      await toggleRule(ruleId);
      await loadRules();
    } catch (err) {
      alert('Failed to toggle rule: ' + String(err));
    }
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await createRule(newRule);
      setShowCreateModal(false);
      setNewRule({
        rule_code: '',
        name: '',
        description: '',
        event_type: 'Failed Login',
        threshold: 3,
        time_window_mins: 15,
        severity: 'High',
        mitre_technique: 'T1110 - Brute Force',
        mitre_tactic: 'Credential Access',
        recommended_action: '',
      });
      await loadRules();
    } catch (err) {
      alert('Failed to create rule: ' + String(err));
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-100 flex items-center gap-2">
            <Sliders className="w-5 h-5 text-cyan-400" />
            Automatic Warning Rules
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Control which safety checks run automatically, turn rules on or off with one click, or add your own threshold rule.
          </p>
        </div>

        <button
          onClick={() => setShowCreateModal(true)}
          className="flex items-center gap-2 px-4 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs transition-colors"
        >
          <Plus className="w-4 h-4" />
          <span>Add New Rule</span>
        </button>
      </div>

      <PageIntroBanner
        title="How do Warning Rules work?"
        plainEnglish="Each rule acts like an automatic alarm—for example, 'Warn me if someone has 3 or more Failed Logins within 15 minutes'. Click 'Enabled' or 'Disabled' in the table to switch any rule on or off."
      />

      {/* Rules Table */}
      <div className="panel-glass rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs font-mono">
            <thead className="bg-sentinel-850/90 text-slate-400 uppercase text-[11px] border-b border-sentinel-700/60">
              <tr>
                <th className="py-3 px-4">Rule Code</th>
                <th className="py-3 px-4">Rule Name</th>
                <th className="py-3 px-4">Event Type</th>
                <th className="py-3 px-4">Threshold</th>
                <th className="py-3 px-4">Severity</th>
                <th className="py-3 px-4">MITRE Technique</th>
                <th className="py-3 px-4 text-center">Active Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sentinel-800">
              {rules.map((r) => (
                <tr key={r.id} className="hover:bg-sentinel-850/40">
                  <td className="py-3 px-4 font-bold text-cyan-400">{r.rule_code}</td>
                  <td className="py-3 px-4 text-slate-200 font-medium">{r.name}</td>
                  <td className="py-3 px-4 text-slate-300">{r.event_type}</td>
                  <td className="py-3 px-4 text-slate-300">
                    &ge; {r.threshold} in {r.time_window_mins}m
                  </td>
                  <td className="py-3 px-4">
                    <SeverityBadge severity={r.severity} size="sm" />
                  </td>
                  <td className="py-3 px-4 text-indigo-300">{r.mitre_technique || '-'}</td>
                  <td className="py-3 px-4 text-center">
                    <button
                      onClick={() => handleToggle(r.id)}
                      className={`px-2.5 py-1 rounded text-[11px] font-mono transition-colors ${
                        r.is_active
                          ? 'bg-emerald-950 text-emerald-300 border border-emerald-800'
                          : 'bg-sentinel-800 text-slate-400 border border-sentinel-700'
                      }`}
                    >
                      {r.is_active ? 'Enabled' : 'Disabled'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create Rule Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
          <div className="panel-glass rounded-xl w-full max-w-xl border border-sentinel-600 shadow-2xl p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-sentinel-700/60">
              <h2 className="text-sm font-mono font-bold uppercase tracking-wider text-slate-100 flex items-center gap-2">
                <Plus className="w-4 h-4 text-cyan-400" />
                Define Custom Detection Rule
              </h2>
              <button
                onClick={() => setShowCreateModal(false)}
                className="text-slate-400 hover:text-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="space-y-3 text-xs font-mono">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-slate-400 block mb-1">Rule Code</label>
                  <input
                    type="text"
                    required
                    value={newRule.rule_code}
                    onChange={(e) => setNewRule({ ...newRule, rule_code: e.target.value })}
                    placeholder="e.g. RULE_LATERAL_SMB_05"
                    className="w-full bg-sentinel-950 border border-sentinel-700 rounded-lg p-2 text-slate-200 focus:outline-none focus:border-cyan-500"
                  />
                </div>
                <div>
                  <label className="text-slate-400 block mb-1">Rule Name</label>
                  <input
                    type="text"
                    required
                    value={newRule.name}
                    onChange={(e) => setNewRule({ ...newRule, name: e.target.value })}
                    placeholder="e.g. Unusual Lateral SMB Pipeline"
                    className="w-full bg-sentinel-950 border border-sentinel-700 rounded-lg p-2 text-slate-200 focus:outline-none focus:border-cyan-500"
                  />
                </div>
              </div>

              <div>
                <label className="text-slate-400 block mb-1">Description</label>
                <textarea
                  rows={2}
                  value={newRule.description}
                  onChange={(e) => setNewRule({ ...newRule, description: e.target.value })}
                  placeholder="Explains the threat hypothesis and triggered condition..."
                  className="w-full bg-sentinel-950 border border-sentinel-700 rounded-lg p-2 text-slate-200 focus:outline-none focus:border-cyan-500"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="text-slate-400 block mb-1">Threshold</label>
                  <input
                    type="number"
                    min={1}
                    value={newRule.threshold}
                    onChange={(e) => setNewRule({ ...newRule, threshold: parseInt(e.target.value) || 1 })}
                    className="w-full bg-sentinel-950 border border-sentinel-700 rounded-lg p-2 text-slate-200 focus:outline-none focus:border-cyan-500"
                  />
                </div>
                <div>
                  <label className="text-slate-400 block mb-1">Window (Mins)</label>
                  <input
                    type="number"
                    min={1}
                    value={newRule.time_window_mins}
                    onChange={(e) => setNewRule({ ...newRule, time_window_mins: parseInt(e.target.value) || 1 })}
                    className="w-full bg-sentinel-950 border border-sentinel-700 rounded-lg p-2 text-slate-200 focus:outline-none focus:border-cyan-500"
                  />
                </div>
                <div>
                  <label className="text-slate-400 block mb-1">Severity</label>
                  <select
                    value={newRule.severity}
                    onChange={(e) => setNewRule({ ...newRule, severity: e.target.value })}
                    className="w-full bg-sentinel-950 border border-sentinel-700 rounded-lg p-2 text-slate-200 focus:outline-none focus:border-cyan-500"
                  >
                    <option value="Critical">Critical</option>
                    <option value="High">High</option>
                    <option value="Medium">Medium</option>
                    <option value="Low">Low</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-slate-400 block mb-1">MITRE Technique</label>
                  <input
                    type="text"
                    value={newRule.mitre_technique}
                    onChange={(e) => setNewRule({ ...newRule, mitre_technique: e.target.value })}
                    placeholder="e.g. T1021 - Remote Services"
                    className="w-full bg-sentinel-950 border border-sentinel-700 rounded-lg p-2 text-slate-200 focus:outline-none focus:border-cyan-500"
                  />
                </div>
                <div>
                  <label className="text-slate-400 block mb-1">MITRE Tactic</label>
                  <input
                    type="text"
                    value={newRule.mitre_tactic}
                    onChange={(e) => setNewRule({ ...newRule, mitre_tactic: e.target.value })}
                    placeholder="e.g. Lateral Movement"
                    className="w-full bg-sentinel-950 border border-sentinel-700 rounded-lg p-2 text-slate-200 focus:outline-none focus:border-cyan-500"
                  />
                </div>
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 rounded-lg bg-sentinel-850 hover:bg-sentinel-800 text-slate-300 font-mono text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold font-mono text-xs"
                >
                  Save & Enable Rule
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
