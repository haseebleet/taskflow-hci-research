import React, { useCallback, useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  Database,
  Download,
  Edit3,
  RefreshCw,
  Settings,
  Sliders,
  Trash2,
} from 'lucide-react';
import { apiFetch, getStoredToken } from '../api/client.js';
import ModalDialog from '../components/common/ModalDialog.jsx';

export default function ResearcherDashboardPage() {
  const [tab, setTab] = useState('overview'); // 'overview' | 'participants' | 'rules' | 'logs'
  const [analytics, setAnalytics] = useState(null);
  const [rules, setRules] = useState(null);
  const [expConfig, setExpConfig] = useState(null);
  const [adaptationLogs, setAdaptationLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState(null);

  // Filters
  const [includeSynthetic, setIncludeSynthetic] = useState(false);
  const [expertiseFilter, setExpertiseFilter] = useState('all');
  const [conditionFilter, setConditionFilter] = useState('all');
  const [taskFilter, setTaskFilter] = useState('all');
  const [participantFilter, setParticipantFilter] = useState('all');

  // Override modal
  const [overrideTarget, setOverrideTarget] = useState(null);
  const [overrideGroup, setOverrideGroup] = useState('novice');
  const [overrideReason, setOverrideReason] = useState('');

  // Rules editor state
  const [rulesForm, setRulesForm] = useState({
    version_name: 'v1.1-custom',
    w_freq: 0.3,
    w_speed: 0.35,
    w_error: 0.35,
    novice_max: 45,
    expert_min: 75,
    fast_task_ms: 12000,
    slow_task_ms: 45000,
    max_expected_errors: 6,
    notes: '',
  });

  const notify = (text, tone = 'success') => {
    setBanner({ text, tone });
    setTimeout(() => setBanner(null), 4000);
  };

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        include_synthetic: String(includeSynthetic),
        expertise: expertiseFilter,
        condition: conditionFilter,
        task_code: taskFilter,
        participant_code: participantFilter,
      });

      const [aRes, rRes, cRes, lRes] = await Promise.all([
        apiFetch(`/researcher/analytics?${params.toString()}`),
        apiFetch('/expertise/rules'),
        apiFetch('/experiment/config'),
        apiFetch(`/researcher/adaptation-logs?include_synthetic=${includeSynthetic}`),
      ]);

      setAnalytics(aRes);
      setRules(rRes.rules);
      setExpConfig(cRes.config);
      setAdaptationLogs(lRes.logs || []);

      if (rRes.rules) {
        setRulesForm({
          version_name: rRes.rules.version_name || 'v1.0',
          w_freq: rRes.rules.weights_json?.usage_frequency ?? 0.3,
          w_speed: rRes.rules.weights_json?.speed ?? 0.35,
          w_error: rRes.rules.weights_json?.error_rate ?? 0.35,
          novice_max: rRes.rules.thresholds_json?.novice_max ?? 45,
          expert_min: rRes.rules.thresholds_json?.expert_min ?? 75,
          fast_task_ms: rRes.rules.thresholds_json?.fast_task_ms ?? 12000,
          slow_task_ms: rRes.rules.thresholds_json?.slow_task_ms ?? 45000,
          max_expected_errors: rRes.rules.thresholds_json?.max_expected_errors ?? 6,
          notes: rRes.rules.notes || '',
        });
      }
    } catch (err) {
      notify(err.message || 'Failed to load researcher data.', 'error');
    } finally {
      setLoading(false);
    }
  }, [includeSynthetic, expertiseFilter, conditionFilter, taskFilter, participantFilter]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleExportCsv = async (dataset) => {
    try {
      const res = await apiFetch(
        `/researcher/export/${dataset}?include_synthetic=${includeSynthetic}`,
        { rawResponse: true }
      );
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `taskflow_${dataset}_${includeSynthetic ? 'with_demo' : 'real_only'}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      notify(`Exported ${dataset}.csv`);
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleGenerateDemo = async () => {
    try {
      const res = await apiFetch('/researcher/demo-data/generate', { method: 'POST' });
      setIncludeSynthetic(true);
      notify(res.message);
      await loadAll();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleClearDemo = async () => {
    try {
      const res = await apiFetch('/researcher/demo-data', { method: 'DELETE' });
      notify(`Removed ${res.deleted} synthetic demo participant(s).`);
      await loadAll();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleSaveOverride = async (e) => {
    e.preventDefault();
    if (!overrideTarget || !overrideReason.trim()) return;
    try {
      await apiFetch(`/researcher/participants/${overrideTarget.id}/override`, {
        method: 'PATCH',
        body: JSON.stringify({
          assigned_expertise_group: overrideGroup,
          override_reason: overrideReason,
        }),
      });
      setOverrideTarget(null);
      setOverrideReason('');
      notify('Expertise classification overridden and logged.');
      await loadAll();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleSaveRules = async (e) => {
    e.preventDefault();
    try {
      await apiFetch('/expertise/rules', {
        method: 'PUT',
        body: JSON.stringify({
          version_name: rulesForm.version_name,
          weights_json: {
            usage_frequency: Number(rulesForm.w_freq),
            speed: Number(rulesForm.w_speed),
            error_rate: Number(rulesForm.w_error),
          },
          thresholds_json: {
            novice_max: Number(rulesForm.novice_max),
            expert_min: Number(rulesForm.expert_min),
            fast_task_ms: Number(rulesForm.fast_task_ms),
            slow_task_ms: Number(rulesForm.slow_task_ms),
            max_expected_errors: Number(rulesForm.max_expected_errors),
          },
          notes: rulesForm.notes,
        }),
      });
      notify('Expertise classification rules updated.');
      await loadAll();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleUpdateStudyConfig = async (patch) => {
    try {
      const res = await apiFetch('/researcher/experiment-config', {
        method: 'PUT',
        body: JSON.stringify(patch),
      });
      setExpConfig(res.config);
      notify('Experiment configuration updated.');
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const summary = analytics?.summary || {};
  const distData = [
    { group: 'Novice', count: analytics?.expertiseDistribution?.novice || 0 },
    { group: 'Intermediate', count: analytics?.expertiseDistribution?.intermediate || 0 },
    { group: 'Expert', count: analytics?.expertiseDistribution?.expert || 0 },
  ];

  const subjectiveData = (analytics?.conditionSummary || []).map((c) => ({
    condition: c.condition === 'static' ? 'Static UI' : 'Adaptive UI',
    SUS: c.avgSus,
    'NASA-TLX': c.avgNasaTlx,
    'Perceived Control': c.avgPerceivedControl,
  }));

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">HCI Researcher Dashboard</h1>
          <p className="mt-1 text-sm text-slate-600">
            Inspect anonymized study data, configure expertise rules, compare Static vs. Adaptive conditions, and export
            CSVs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => handleExportCsv('task_runs')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" />
            Task Runs CSV
          </button>
          <button
            type="button"
            onClick={() => handleExportCsv('questionnaires')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" />
            Questionnaires CSV
          </button>
          <button
            type="button"
            onClick={() => handleExportCsv('participants')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-brand-700"
          >
            <Download className="h-3.5 w-3.5" />
            Participants CSV
          </button>
        </div>
      </div>

      {/* Warning banner when viewing synthetic demo data */}
      {includeSynthetic && (
        <div className="flex items-center gap-3 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <AlertTriangle className="h-5 w-5 shrink-0 text-amber-600" />
          <div>
            <strong>Synthetic Demonstration Data Included:</strong> Charts currently include clearly flagged{' '}
            <code>DEMO-*</code> records for development/demo preview only. Never report synthetic records as real
            research findings.
          </div>
        </div>
      )}

      {banner && (
        <div
          role="status"
          className={`rounded-xl border px-4 py-2.5 text-sm font-medium ${
            banner.tone === 'error'
              ? 'border-rose-200 bg-rose-50 text-rose-800'
              : 'border-emerald-200 bg-emerald-50 text-emerald-800'
          }`}
        >
          {banner.text}
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex flex-col gap-3 border-b border-slate-200 pb-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex gap-2 overflow-x-auto pb-1 lg:pb-0">
          {[
            { id: 'overview', label: 'Analytics & Charts' },
            { id: 'participants', label: 'Participants & Overrides' },
            { id: 'rules', label: 'Expertise Rules & Study Config' },
            { id: 'logs', label: 'Adaptation Audit Log' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`shrink-0 whitespace-nowrap rounded-xl px-4 py-2 text-sm font-semibold transition ${
                tab === t.id
                  ? 'bg-brand-600 text-white shadow-sm'
                  : 'bg-white text-slate-700 hover:bg-slate-100'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700">
            <input
              type="checkbox"
              checked={includeSynthetic}
              onChange={(e) => setIncludeSynthetic(e.target.checked)}
            />
            Include Synthetic Demo Data
          </label>
          <button
            type="button"
            onClick={handleGenerateDemo}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Database className="h-3.5 w-3.5" />
            Seed Demo Data
          </button>
          <button
            type="button"
            onClick={handleClearDemo}
            className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-100"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Clear Demo
          </button>
          <button
            type="button"
            onClick={loadAll}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </button>
        </div>
      </div>

      {/* Filters Row */}
      {tab === 'overview' && (
        <div className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label htmlFor="f-exp" className="block text-xs font-semibold text-slate-500">
              Expertise Level
            </label>
            <select
              id="f-exp"
              value={expertiseFilter}
              onChange={(e) => setExpertiseFilter(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium"
            >
              <option value="all">All Levels</option>
              <option value="novice">Novice</option>
              <option value="intermediate">Intermediate</option>
              <option value="expert">Expert</option>
            </select>
          </div>
          <div>
            <label htmlFor="f-cond" className="block text-xs font-semibold text-slate-500">
              Interface Condition
            </label>
            <select
              id="f-cond"
              value={conditionFilter}
              onChange={(e) => setConditionFilter(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium"
            >
              <option value="all">Both Conditions</option>
              <option value="static">Static UI</option>
              <option value="adaptive">Adaptive UI</option>
            </select>
          </div>
          <div>
            <label htmlFor="f-task" className="block text-xs font-semibold text-slate-500">
              Task
            </label>
            <select
              id="f-task"
              value={taskFilter}
              onChange={(e) => setTaskFilter(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium"
            >
              <option value="all">All Tasks (T1–T8)</option>
              {['T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'T8'].map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="f-part" className="block text-xs font-semibold text-slate-500">
              Participant
            </label>
            <select
              id="f-part"
              value={participantFilter}
              onChange={(e) => setParticipantFilter(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium"
            >
              <option value="all">All Participants</option>
              {(analytics?.participants || []).map((p) => (
                <option key={p.id} value={p.anonymous_code}>
                  {p.anonymous_code}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}

      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
          Loading researcher analytics...
        </div>
      ) : tab === 'overview' ? (
        <div className="space-y-6">
          {/* KPI Cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="text-xs font-semibold uppercase text-slate-500">Active Participants</div>
              <div className="mt-1 text-2xl font-bold text-slate-900">{summary.totalParticipants || 0}</div>
              <div className="mt-0.5 text-xs text-slate-500">
                Real: {summary.realCount || 0} • Demo: {summary.syntheticCount || 0}
              </div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="text-xs font-semibold uppercase text-slate-500">Static vs. Adaptive Sessions</div>
              <div className="mt-1 text-2xl font-bold text-slate-900">
                {summary.staticSessions || 0} / {summary.adaptiveSessions || 0}
              </div>
              <div className="mt-0.5 text-xs text-slate-500">Success Rate: {summary.taskSuccessRatePct || 0}%</div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="text-xs font-semibold uppercase text-slate-500">Avg Task Time / Errors</div>
              <div className="mt-1 text-2xl font-bold text-slate-900">
                {summary.avgCompletionTimeSec || 0}s
              </div>
              <div className="mt-0.5 text-xs text-slate-500">Avg Errors/Task: {summary.avgErrorCount || 0}</div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="text-xs font-semibold uppercase text-slate-500">SUS / TLX / Control</div>
              <div className="mt-1 text-2xl font-bold text-brand-700">{summary.avgSus || 0}</div>
              <div className="mt-0.5 text-xs text-slate-500">
                TLX: {summary.avgNasaTlx || 0} • Control: {summary.avgPerceivedControl || 0}
              </div>
            </div>
          </div>

          {/* Charts Grid */}
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            {/* Task Completion Time by Task */}
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
              <h2 className="text-sm font-bold text-slate-900">
                Average Task Completion Time (Seconds) — Static vs. Adaptive
              </h2>
              <div className="mt-4 h-64 sm:h-72 2xl:h-80">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={analytics?.byTask || []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="taskCode" fontSize={12} />
                    <YAxis fontSize={12} />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="staticAvgSec" name="Static UI (s)" fill="#64748b" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="adaptiveAvgSec" name="Adaptive UI (s)" fill="#4f46e5" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Error Comparison by Task */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="text-sm font-bold text-slate-900">
                Average Errors per Task — Static vs. Adaptive
              </h2>
              <div className="mt-4 h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={analytics?.byTask || []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="taskCode" fontSize={12} />
                    <YAxis fontSize={12} />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="staticAvgErrors" name="Static Errors" fill="#f43f5e" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="adaptiveAvgErrors" name="Adaptive Errors" fill="#10b981" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Subjective Questionnaires Comparison */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="text-sm font-bold text-slate-900">
                Subjective Evaluation Scores (0–100): SUS, NASA-TLX, Perceived Control
              </h2>
              <div className="mt-4 h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={subjectiveData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="condition" fontSize={12} />
                    <YAxis domain={[0, 100]} fontSize={12} />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="SUS" fill="#4f46e5" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="NASA-TLX" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="Perceived Control" fill="#0ea5e9" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Participant Distribution */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="text-sm font-bold text-slate-900">Participant Distribution by Expertise Level</h2>
              <div className="mt-4 h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={distData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="group" fontSize={12} />
                    <YAxis allowDecimals={false} fontSize={12} />
                    <Tooltip />
                    <Bar dataKey="count" name="Participants" fill="#6366f1" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* 2x2 Condition x Expertise Matrix Table */}
          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-sm font-bold text-slate-900">
              Expertise × Interface Condition Matrix (Interaction Inspection)
            </h2>
            <table className="mt-3 w-full border-collapse text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 uppercase text-slate-500">
                <tr>
                  <th className="px-3 py-2.5">Expertise</th>
                  <th className="px-3 py-2.5">Condition</th>
                  <th className="px-3 py-2.5">Task Runs</th>
                  <th className="px-3 py-2.5">Avg Time (s)</th>
                  <th className="px-3 py-2.5">Avg Errors</th>
                  <th className="px-3 py-2.5">Success %</th>
                  <th className="px-3 py-2.5">SUS</th>
                  <th className="px-3 py-2.5">NASA-TLX</th>
                  <th className="px-3 py-2.5">Perceived Control</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(analytics?.comparisonMatrix || []).map((row) => (
                  <tr key={`${row.expertise}-${row.condition}`}>
                    <td className="px-3 py-2 font-semibold capitalize text-slate-800">{row.expertise}</td>
                    <td className="px-3 py-2 capitalize">{row.condition}</td>
                    <td className="px-3 py-2">{row.taskRuns}</td>
                    <td className="px-3 py-2">{row.avgDurationSec}</td>
                    <td className="px-3 py-2">{row.avgErrors}</td>
                    <td className="px-3 py-2">{row.successRatePct}%</td>
                    <td className="px-3 py-2 font-medium text-brand-700">{row.avgSus}</td>
                    <td className="px-3 py-2">{row.avgNasaTlx}</td>
                    <td className="px-3 py-2">{row.avgPerceivedControl}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : tab === 'participants' ? (
        /* PARTICIPANTS & OVERRIDE TABLE */
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-base font-bold text-slate-900">Enrolled Participants & Expertise Classification</h2>
          <table className="mt-4 w-full border-collapse text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 uppercase text-slate-500">
              <tr>
                <th className="px-3 py-2.5">Code</th>
                <th className="px-3 py-2.5">Type</th>
                <th className="px-3 py-2.5">Expertise Group</th>
                <th className="px-3 py-2.5">Score</th>
                <th className="px-3 py-2.5">Order</th>
                <th className="px-3 py-2.5">Classification Reason</th>
                <th className="px-3 py-2.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(analytics?.participants || []).length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-3 py-8 text-center text-slate-500">
                    No participants recorded yet. Run an Experiment Mode session or click "Seed Demo Data" to preview.
                  </td>
                </tr>
              ) : (
                analytics.participants.map((p) => (
                  <tr key={p.id} className={p.withdrawn ? 'opacity-50' : ''}>
                    <td className="px-3 py-2.5 font-mono font-semibold text-slate-900">{p.anonymous_code}</td>
                    <td className="px-3 py-2.5">
                      {p.withdrawn ? (
                        <span className="rounded bg-rose-100 px-2 py-0.5 text-rose-700">Withdrawn</span>
                      ) : p.is_synthetic_demo ? (
                        <span className="rounded bg-amber-100 px-2 py-0.5 text-amber-800">Synthetic Demo</span>
                      ) : (
                        <span className="rounded bg-emerald-100 px-2 py-0.5 text-emerald-800">Real</span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 font-semibold capitalize">
                      {p.assigned_expertise_group || 'Pending'}
                      {p.is_overridden && (
                        <span className="ml-1 rounded bg-indigo-100 px-1.5 py-0.5 text-[10px] text-indigo-700">
                          Overridden
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2.5">{p.classification_score ?? '—'}</td>
                    <td className="px-3 py-2.5 font-mono">{p.counterbalance_order}</td>
                    <td className="max-w-md px-3 py-2.5 text-slate-600">{p.classification_reason || '—'}</td>
                    <td className="px-3 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          setOverrideTarget(p);
                          setOverrideGroup(p.assigned_expertise_group || 'intermediate');
                          setOverrideReason(p.override_reason || '');
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        Override
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      ) : tab === 'rules' ? (
        /* RULES & STUDY CONFIGURATION */
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <form onSubmit={handleSaveRules} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center gap-2">
              <Sliders className="h-5 w-5 text-brand-600" />
              <h2 className="text-base font-bold text-slate-900">Configurable Expertise Model Rules</h2>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Active Version: <strong>{rules?.version_name}</strong>. Adjust weights and thresholds; changes are
              versioned and logged for full reproducibility.
            </p>

            <div className="mt-4 space-y-3 text-sm">
              <div>
                <label className="block text-xs font-semibold text-slate-700">Version Label</label>
                <input
                  type="text"
                  value={rulesForm.version_name}
                  onChange={(e) => setRulesForm((f) => ({ ...f, version_name: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Usage Weight</label>
                  <input
                    type="number"
                    step="0.05"
                    value={rulesForm.w_freq}
                    onChange={(e) => setRulesForm((f) => ({ ...f, w_freq: e.target.value }))}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Speed Weight</label>
                  <input
                    type="number"
                    step="0.05"
                    value={rulesForm.w_speed}
                    onChange={(e) => setRulesForm((f) => ({ ...f, w_speed: e.target.value }))}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Error Weight</label>
                  <input
                    type="number"
                    step="0.05"
                    value={rulesForm.w_error}
                    onChange={(e) => setRulesForm((f) => ({ ...f, w_error: e.target.value }))}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Novice Max Score (&lt;)</label>
                  <input
                    type="number"
                    value={rulesForm.novice_max}
                    onChange={(e) => setRulesForm((f) => ({ ...f, novice_max: e.target.value }))}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Expert Min Score (&gt;=)</label>
                  <input
                    type="number"
                    value={rulesForm.expert_min}
                    onChange={(e) => setRulesForm((f) => ({ ...f, expert_min: e.target.value }))}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Fast Task (ms)</label>
                  <input
                    type="number"
                    value={rulesForm.fast_task_ms}
                    onChange={(e) => setRulesForm((f) => ({ ...f, fast_task_ms: e.target.value }))}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Slow Task (ms)</label>
                  <input
                    type="number"
                    value={rulesForm.slow_task_ms}
                    onChange={(e) => setRulesForm((f) => ({ ...f, slow_task_ms: e.target.value }))}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Max Errors Ceiling</label>
                  <input
                    type="number"
                    value={rulesForm.max_expected_errors}
                    onChange={(e) => setRulesForm((f) => ({ ...f, max_expected_errors: e.target.value }))}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">Documentation Notes</label>
                <textarea
                  rows={2}
                  value={rulesForm.notes}
                  onChange={(e) => setRulesForm((f) => ({ ...f, notes: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 p-2 text-xs"
                />
              </div>

              <button
                type="submit"
                className="rounded-xl bg-brand-600 px-5 py-2 text-sm font-semibold text-white hover:bg-brand-700"
              >
                Save New Rule Version
              </button>
            </div>
          </form>

          {/* Study Config */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center gap-2">
              <Settings className="h-5 w-5 text-brand-600" />
              <h2 className="text-base font-bold text-slate-900">Experimental Procedure Configuration</h2>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Control experimental design mode, condition blinding, and NASA-TLX scoring method.
            </p>

            {expConfig && (
              <div className="mt-5 space-y-4 text-sm">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Experimental Design Mode</label>
                  <select
                    value={expConfig.design_mode}
                    onChange={(e) => handleUpdateStudyConfig({ design_mode: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="within_subject">Within-Subject (2×2 Mixed, Counterbalanced AB/BA)</option>
                    <option value="between_subject">Between-Subject (Single Condition per Participant)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">NASA-TLX Mode</label>
                  <select
                    value={expConfig.nasa_tlx_mode}
                    onChange={(e) => handleUpdateStudyConfig({ nasa_tlx_mode: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="raw">Raw NASA-TLX (Unweighted 6-Dimension Mean)</option>
                    <option value="weighted">Weighted NASA-TLX (Pairwise Weighted)</option>
                  </select>
                </div>

                <label className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <input
                    type="checkbox"
                    checked={Boolean(expConfig.blind_condition_labels)}
                    onChange={(e) => handleUpdateStudyConfig({ blind_condition_labels: e.target.checked })}
                  />
                  <span className="text-xs text-slate-700">
                    <strong>Blind Condition Labels:</strong> Show neutral "Interface A / Interface B" labels to
                    participants to prevent expectation bias.
                  </span>
                </label>
              </div>
            )}
          </div>
        </div>
      ) : (
        /* ADAPTATION AUDIT LOG */
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-base font-bold text-slate-900">Recorded Adaptation Decisions</h2>
          <table className="mt-4 w-full border-collapse text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 uppercase text-slate-500">
              <tr>
                <th className="px-3 py-2.5">Timestamp</th>
                <th className="px-3 py-2.5">Participant</th>
                <th className="px-3 py-2.5">Resulting Profile</th>
                <th className="px-3 py-2.5">Decision Rationale</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {adaptationLogs.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-3 py-8 text-center text-slate-500">
                    No adaptation logs recorded yet.
                  </td>
                </tr>
              ) : (
                adaptationLogs.map((l) => (
                  <tr key={l.id}>
                    <td className="whitespace-nowrap px-3 py-2 text-slate-500">
                      {new Date(l.created_at).toLocaleString()}
                    </td>
                    <td className="px-3 py-2 font-mono font-semibold">{l.anonymous_code || 'Workspace'}</td>
                    <td className="px-3 py-2 font-semibold capitalize text-brand-700">{l.resulting_profile}</td>
                    <td className="px-3 py-2 text-slate-700">{l.reason}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Override Classification Modal */}
      <ModalDialog
        open={Boolean(overrideTarget)}
        onClose={() => setOverrideTarget(null)}
        title={`Override Expertise — ${overrideTarget?.anonymous_code}`}
        subtitle="Documented overrides are recorded in the adaptation audit log."
      >
        <form onSubmit={handleSaveOverride} className="space-y-4">
          <div>
            <label className="block text-sm font-semibold text-slate-800">New Expertise Group</label>
            <select
              value={overrideGroup}
              onChange={(e) => setOverrideGroup(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="novice">Novice</option>
              <option value="intermediate">Intermediate</option>
              <option value="expert">Expert</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-semibold text-slate-800">Justification Reason *</label>
            <textarea
              required
              rows={3}
              value={overrideReason}
              onChange={(e) => setOverrideReason(e.target.value)}
              placeholder="Explain why this classification override is justified..."
              className="mt-1 w-full rounded-xl border border-slate-300 p-3 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setOverrideTarget(null)}
              className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700"
            >
              Save Override
            </button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}
