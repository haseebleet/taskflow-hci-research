import React from 'react';
import { Link } from 'react-router-dom';
import { useAdaptation } from '../context/AdaptationContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import TaskWorkspaceView from '../components/tasks/TaskWorkspaceView.jsx';
import { FlaskConical, Sliders } from 'lucide-react';

export default function WorkspacePage() {
  const { user } = useAuth();
  const { profile, classification, mode } = useAdaptation();

  return (
    <div className="space-y-6">
      {/* Transparent Adaptation Explanation Bar (workspace only — hidden during blind experiments) */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white px-5 py-3.5 shadow-sm">
        <div className="flex items-start gap-3">
          <div className="mt-0.5 rounded-lg bg-brand-50 p-2 text-brand-700">
            <Sliders className="h-4 w-4" />
          </div>
          <div>
            <div className="text-sm font-semibold text-slate-900">
              Active Workspace Mode: <span className="text-brand-700">{profile?.label || 'Static Baseline'}</span>
            </div>
            <p className="text-xs text-slate-600">
              {mode === 'static'
                ? 'Static baseline interface is active (no automatic layout adaptation).'
                : classification?.reason || profile?.description}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Link
            to="/profile"
            className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Preferences
          </Link>
          <Link
            to="/experiment"
            className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-700"
          >
            <FlaskConical className="h-3.5 w-3.5" />
            Launch Experiment Mode
          </Link>
        </div>
      </div>

      <TaskWorkspaceView
        profile={profile}
        headerTitle={`Welcome back, ${user?.name?.split(' ')[0] || 'User'}`}
        headerBadge={profile?.label}
      />
    </div>
  );
}
