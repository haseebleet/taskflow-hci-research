import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { useAdaptation } from '../context/AdaptationContext.jsx';
import { apiFetch } from '../api/client.js';
import { Clock, Save, UserCheck } from 'lucide-react';

export default function ProfilePage() {
  const { user, updateProfile } = useAuth();
  const { profile, refreshProfile } = useAdaptation();

  const [name, setName] = useState(user?.name || '');
  const [expertise, setExpertise] = useState(user?.self_reported_expertise || 'intermediate');
  const [frequency, setFrequency] = useState(user?.usage_frequency_rating || 3);
  const [uiMode, setUiMode] = useState(user?.ui_mode_preference || 'adaptive');
  const [activity, setActivity] = useState([]);
  const [savedMsg, setSavedMsg] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    apiFetch('/auth/activity')
      .then((res) => setActivity(res.activity || []))
      .catch(() => {});
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setSavedMsg('');
    try {
      await updateProfile({
        name,
        self_reported_expertise: expertise,
        usage_frequency_rating: Number(frequency),
        ui_mode_preference: uiMode,
      });
      await refreshProfile();
      setSavedMsg('Profile and workspace adaptation preferences saved.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
      <div className="lg:col-span-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center gap-2.5">
            <UserCheck className="h-5 w-5 text-brand-600" />
            <h1 className="text-xl font-bold text-slate-900">Profile & Workspace Preferences</h1>
          </div>
          <p className="mt-1 text-sm text-slate-600">
            Configure your personal workspace settings. (Note: Experimental Mode independently assigns conditions via
            calibration and counterbalancing.)
          </p>

          {savedMsg && (
            <div role="status" className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">
              {savedMsg}
            </div>
          )}

          <form onSubmit={handleSave} className="mt-6 space-y-4">
            <div>
              <label htmlFor="prof-name" className="block text-sm font-semibold text-slate-800">
                Full Name
              </label>
              <input
                id="prof-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="prof-mode" className="block text-sm font-semibold text-slate-800">
                  Workspace Interface Mode
                </label>
                <select
                  id="prof-mode"
                  value={uiMode}
                  onChange={(e) => setUiMode(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="adaptive">Adaptive (Expertise-Based)</option>
                  <option value="static">Static (Fixed Baseline)</option>
                </select>
              </div>

              <div>
                <label htmlFor="prof-exp" className="block text-sm font-semibold text-slate-800">
                  Self-Reported Expertise
                </label>
                <select
                  id="prof-exp"
                  value={expertise}
                  onChange={(e) => setExpertise(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="novice">Novice</option>
                  <option value="intermediate">Intermediate</option>
                  <option value="expert">Expert</option>
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="prof-freq" className="block text-sm font-semibold text-slate-800">
                Usage Frequency Rating ({frequency}/5)
              </label>
              <input
                id="prof-freq"
                type="range"
                min={1}
                max={5}
                value={frequency}
                onChange={(e) => setFrequency(Number(e.target.value))}
                className="mt-1 w-full accent-brand-600"
              />
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-600">
              <strong>Current Resolved Profile:</strong> {profile?.label} — {profile?.description}
            </div>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
            >
              <Save className="h-4 w-4" />
              {saving ? 'Saving...' : 'Save Preferences'}
            </button>
          </form>
        </div>
      </div>

      {/* Activity History */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-center gap-2">
          <Clock className="h-5 w-5 text-slate-600" />
          <h2 className="text-base font-bold text-slate-900">Recent Activity History</h2>
        </div>
        <div className="mt-4 space-y-3">
          {activity.length === 0 ? (
            <p className="text-sm text-slate-500">No workspace activity recorded yet.</p>
          ) : (
            activity.map((item) => (
              <div key={item.id} className="rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs">
                <div className="font-semibold capitalize text-slate-800">{item.action.replaceAll('_', ' ')}</div>
                {item.task_title && <div className="mt-0.5 text-slate-600">{item.task_title}</div>}
                <div className="mt-1 text-[11px] text-slate-400">
                  {new Date(item.created_at).toLocaleString()}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
