import React, { useEffect, useRef, useState } from 'react';
import { apiFetch } from '../api/client.js';
import TaskWorkspaceView from '../components/tasks/TaskWorkspaceView.jsx';
import PostConditionSurvey from '../components/questionnaires/PostConditionSurvey.jsx';
import { DEFAULT_PROFILES } from '../context/AdaptationContext.jsx';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  FlaskConical,
  LogOut,
  Play,
  ShieldCheck,
  SkipForward,
} from 'lucide-react';

/**
 * Evaluates whether the participant has satisfied the current standardized task's criteria.
 */
function checkTaskCriteria(verification, state) {
  if (!verification) return { ok: true };
  const tasks = state.tasks || [];
  const lower = (s) => String(s || '').toLowerCase();

  switch (verification.type) {
    case 'task_exists': {
      const match = tasks.find(
        (t) =>
          lower(t.title).includes(lower(verification.titleContains)) &&
          (!verification.priority || t.priority === verification.priority) &&
          (!verification.category || t.category === verification.category)
      );
      return match
        ? { ok: true }
        : {
            ok: false,
            errorType: 'wrong_action',
            hint: `Make sure you created a task containing "${verification.titleContains}" with priority "${verification.priority}" and category "${verification.category}".`,
          };
    }
    case 'task_priority': {
      const match = tasks.find(
        (t) => lower(t.title).includes(lower(verification.titleContains)) && t.priority === verification.priority
      );
      return match
        ? { ok: true }
        : {
            ok: false,
            errorType: 'wrong_action',
            hint: `Update "${verification.titleContains}" so its priority is set to "${verification.priority}".`,
          };
    }
    case 'task_status': {
      const match = tasks.find(
        (t) => lower(t.title).includes(lower(verification.titleContains)) && t.status === verification.status
      );
      return match
        ? { ok: true }
        : {
            ok: false,
            errorType: 'wrong_action',
            hint: `Change the status of "${verification.titleContains}" to "${verification.status}".`,
          };
    }
    case 'search_and_open': {
      const opened =
        state.lastOpenedTask &&
        lower(state.lastOpenedTask.title).includes(lower(verification.titleContains)) &&
        lower(state.lastOpenedSearch || '').trim().length > 0;
      return opened
        ? { ok: true }
        : {
            ok: false,
            errorType: 'navigation_error',
            hint: `Type "${verification.titleContains}" in the Search bar and click the task to open its details.`,
          };
    }
    case 'filter_category': {
      return state.filters?.category === verification.category
        ? { ok: true }
        : {
            ok: false,
            errorType: 'wrong_filter',
            hint: `Set the Category filter to "${verification.category}".`,
          };
    }
    case 'sort_by': {
      return state.filters?.sort === verification.sort
        ? { ok: true }
        : {
            ok: false,
            errorType: 'wrong_filter',
            hint: 'Set the Sort By dropdown to "Priority (Highest First)".',
          };
    }
    case 'task_description': {
      const match = tasks.find(
        (t) =>
          lower(t.title).includes(lower(verification.titleContains)) &&
          lower(t.description).includes(lower(verification.descriptionContains))
      );
      return match
        ? { ok: true }
        : {
            ok: false,
            errorType: 'missed_field',
            hint: `Edit "${verification.titleContains}" and include "${verification.descriptionContains}" in its description.`,
          };
    }
    case 'task_deleted': {
      const stillThere = tasks.some((t) => lower(t.title).includes(lower(verification.titleContains)));
      return !stillThere
        ? { ok: true }
        : {
            ok: false,
            errorType: 'wrong_action',
            hint: `Delete the task "${verification.titleContains}" from the list.`,
          };
    }
    default:
      return { ok: true };
  }
}

export default function ExperimentPortalPage() {
  // Stage: 'consent' | 'calibration' | 'between_calibration' | 'session_tasks' | 'session_survey' | 'feedback' | 'done' | 'withdrawn'
  const [stage, setStage] = useState('consent');
  const [config, setConfig] = useState(null);
  const [participant, setParticipant] = useState(null);

  // Consent & Intake form
  const [consentChecked, setConsentChecked] = useState(false);
  const [usageFreq, setUsageFreq] = useState(3);
  const [familiarity, setFamiliarity] = useState(3);
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);

  // Active session & tasks
  const [calibrationSession, setCalibrationSession] = useState(null);
  const [sessions, setSessions] = useState([]);
  const [activeSessionIndex, setActiveSessionIndex] = useState(0);
  const [currentTasks, setCurrentTasks] = useState([]);
  const [taskIdx, setTaskIdx] = useState(0);
  const [activeTaskRun, setActiveTaskRun] = useState(null);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [taskFeedback, setTaskFeedback] = useState(null);

  // Open feedback at the end
  const [openFeedback, setOpenFeedback] = useState('');

  // Telemetry refs (shared identically across Static and Adaptive conditions)
  const taskStartMsRef = useRef(0);
  const interactionCountRef = useRef(0);
  const errorCountRef = useRef(0);
  const workspaceStateRef = useRef({ tasks: [], filters: {}, lastOpenedTask: null, lastOpenedSearch: '' });

  useEffect(() => {
    apiFetch('/experiment/config')
      .then((res) => setConfig(res.config))
      .catch(() => {});
  }, []);

  // Live timer while a task run is active
  useEffect(() => {
    if (!activeTaskRun) return;
    const interval = setInterval(() => {
      setElapsedSec(Math.floor((Date.now() - taskStartMsRef.current) / 1000));
    }, 500);
    return () => clearInterval(interval);
  }, [activeTaskRun]);

  const startTaskRun = async (sessionId, participantId, taskDef) => {
    interactionCountRef.current = 0;
    errorCountRef.current = 0;
    workspaceStateRef.current.lastOpenedTask = null;
    workspaceStateRef.current.lastOpenedSearch = '';
    setTaskFeedback(null);

    const res = await apiFetch('/experiment/task-runs/start', {
      method: 'POST',
      body: JSON.stringify({
        session_id: sessionId,
        participant_id: participantId,
        task_code: taskDef.code,
        task_title: taskDef.title,
        task_instruction: taskDef.instruction,
      }),
    });
    taskStartMsRef.current = Date.now();
    setElapsedSec(0);
    setActiveTaskRun(res.taskRun);
  };

  const handleStartStudy = async (e) => {
    e.preventDefault();
    if (!consentChecked) {
      setFormError('Please confirm informed consent before proceeding.');
      return;
    }
    setFormError('');
    setBusy(true);
    try {
      const data = await apiFetch('/experiment/participants', {
        method: 'POST',
        body: JSON.stringify({
          consent_given: true,
          self_reported_usage_frequency: Number(usageFreq),
          self_reported_familiarity: Number(familiarity),
        }),
      });
      setParticipant(data.participant);
      setConfig(data.config);
      setCalibrationSession(data.calibrationSession);
      setCurrentTasks(data.calibrationTasks);
      setTaskIdx(0);
      setStage('calibration');
      await startTaskRun(data.calibrationSession.id, data.participant.id, data.calibrationTasks[0]);
    } catch (err) {
      setFormError(err.message || 'Could not start experimental session.');
    } finally {
      setBusy(false);
    }
  };

  const logErrorEvent = async (errorType, details) => {
    errorCountRef.current += 1;
    if (activeTaskRun) {
      await apiFetch(`/experiment/task-runs/${activeTaskRun.id}/error`, {
        method: 'POST',
        body: JSON.stringify({ error_type: errorType, details }),
      }).catch(() => {});
    }
  };

  const advanceAfterTask = async (success = true, skipNote = null) => {
    if (!activeTaskRun) return;
    const durationMs = Math.max(200, Date.now() - taskStartMsRef.current);
    const hadErrors = errorCountRef.current > 0;

    await apiFetch(`/experiment/task-runs/${activeTaskRun.id}/complete`, {
      method: 'POST',
      body: JSON.stringify({
        duration_ms: durationMs,
        success,
        interaction_count: interactionCountRef.current,
        error_count: errorCountRef.current,
        recovered_from_error: success && hadErrors,
        notes: skipNote,
      }),
    });
    setActiveTaskRun(null);

    const nextIdx = taskIdx + 1;
    if (nextIdx < currentTasks.length) {
      setTaskIdx(nextIdx);
      const activeSessId =
        stage === 'calibration' ? calibrationSession.id : sessions[activeSessionIndex].id;
      await startTaskRun(activeSessId, participant.id, currentTasks[nextIdx]);
      return;
    }

    // Finished all tasks in current block
    if (stage === 'calibration') {
      setBusy(true);
      try {
        const res = await apiFetch(`/experiment/participants/${participant.id}/complete-calibration`, {
          method: 'POST',
          body: JSON.stringify({ calibrationSessionId: calibrationSession.id }),
        });
        setParticipant(res.participant);
        setSessions(res.sessions);
        setActiveSessionIndex(0);
        setStage('between_calibration');
      } finally {
        setBusy(false);
      }
    } else if (stage === 'session_tasks') {
      const currentSess = sessions[activeSessionIndex];
      await apiFetch(`/experiment/sessions/${currentSess.id}/complete`, { method: 'POST' });
      setStage('session_survey');
    }
  };

  const handleVerifyTask = async () => {
    const taskDef = currentTasks[taskIdx];
    const check = checkTaskCriteria(taskDef?.verification, workspaceStateRef.current);
    if (!check.ok) {
      await logErrorEvent(check.errorType || 'wrong_action', check.hint);
      setTaskFeedback({ tone: 'error', text: `Not quite yet: ${check.hint}` });
      return;
    }
    setTaskFeedback({ tone: 'success', text: 'Task verified! Moving to next step...' });
    await advanceAfterTask(true);
  };

  const handleSkipTask = async () => {
    await logErrorEvent('abandoned', 'Participant skipped task');
    await advanceAfterTask(false, 'Skipped by participant');
  };

  const handleBeginCondition = async () => {
    const sess = sessions[activeSessionIndex];
    setBusy(true);
    try {
      const started = await apiFetch(`/experiment/sessions/${sess.id}/start`, { method: 'POST' });
      setCurrentTasks(started.tasks);
      setTaskIdx(0);
      setStage('session_tasks');
      await startTaskRun(sess.id, participant.id, started.tasks[0]);
    } finally {
      setBusy(false);
    }
  };

  const handleSurveyComplete = async () => {
    const nextSessIdx = activeSessionIndex + 1;
    if (nextSessIdx < sessions.length) {
      setActiveSessionIndex(nextSessIdx);
      setStage('between_calibration');
    } else {
      setStage('feedback');
    }
  };

  const handleSubmitFeedback = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await apiFetch(`/experiment/participants/${participant.id}/feedback`, {
        method: 'POST',
        body: JSON.stringify({ open_feedback: openFeedback }),
      });
      setStage('done');
    } finally {
      setBusy(false);
    }
  };

  const handleWithdraw = async () => {
    if (!participant) return;
    await apiFetch(`/experiment/participants/${participant.id}/withdraw`, {
      method: 'POST',
      body: JSON.stringify({ reason: 'Participant clicked Withdraw during session.' }),
    });
    setActiveTaskRun(null);
    setStage('withdrawn');
  };

  // Shared telemetry hooks passed into TaskWorkspaceView
  const experimentHooks = {
    onInteraction: () => {
      interactionCountRef.current += 1;
    },
    onError: (type, details) => {
      logErrorEvent(type, details);
    },
    onTasksLoaded: (loadedTasks, filters) => {
      workspaceStateRef.current.tasks = loadedTasks;
      workspaceStateRef.current.filters = filters;
    },
    onTaskOpened: (task, currentSearch) => {
      workspaceStateRef.current.lastOpenedTask = task;
      workspaceStateRef.current.lastOpenedSearch = currentSearch;
    },
    onFilterChange: (key, val) => {
      workspaceStateRef.current.filters = { ...workspaceStateRef.current.filters, [key]: val };
    },
    onSortChange: (val) => {
      workspaceStateRef.current.filters = { ...workspaceStateRef.current.filters, sort: val };
    },
  };

  const activeSession = sessions[activeSessionIndex];

  return (
    <div className="space-y-6">
      {/* Persistent Participant Status Bar once enrolled */}
      {participant && stage !== 'done' && stage !== 'withdrawn' && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-3 shadow-sm">
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 font-semibold text-brand-700">
              <FlaskConical className="h-4 w-4" />
              Participant: {participant.anonymous_code}
            </span>
            <span className="text-slate-600">
              Phase:{' '}
              <strong className="text-slate-900">
                {stage === 'calibration'
                  ? 'Baseline Warm-up'
                  : stage === 'between_calibration'
                  ? `Ready for ${activeSession?.blind_label || 'Next Interface'}`
                  : stage === 'session_tasks'
                  ? activeSession?.blind_label
                  : stage === 'session_survey'
                  ? `${activeSession?.blind_label} Survey`
                  : 'Final Feedback'}
              </strong>
            </span>
          </div>

          <button
            type="button"
            onClick={handleWithdraw}
            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
          >
            <LogOut className="h-3.5 w-3.5" />
            Withdraw from Study
          </button>
        </div>
      )}

      {/* STAGE 1: CONSENT & INTAKE */}
      {stage === 'consent' && (
        <div className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-brand-50 p-2.5 text-brand-700">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-slate-900">HCI Research Study — Informed Consent</h1>
              <p className="text-sm text-slate-600">
                {config?.study_title || 'Empirical Evaluation of Adaptive vs. Static User Interfaces'}
              </p>
            </div>
          </div>

          <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
            <strong>Ethics & Approval Notice:</strong>{' '}
            {config?.ethics_notice ||
              'Real participant data collection must only proceed after university/departmental ethics approval.'}
          </div>

          <div className="mt-5 space-y-3 text-sm text-slate-700">
            <p>
              <strong>Purpose:</strong> You will complete a short warm-up followed by everyday task-management
              activities (creating, filtering, sorting, editing, and deleting tasks) and brief usability questionnaires.
            </p>
            <p>
              <strong>Privacy & Anonymity:</strong> No personal identifying information is required. You will be
              assigned an anonymized code (e.g., <code>P-001</code>). Only task timings, interaction counts, error
              counts, and questionnaire scores are stored.
            </p>
            <p>
              <strong>Voluntary Participation:</strong> Participation is completely voluntary. You may click{' '}
              <strong>Withdraw from Study</strong> at any time, and your session data will be excluded from analysis.
            </p>
          </div>

          {formError && (
            <div role="alert" className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-700">
              {formError}
            </div>
          )}

          <form onSubmit={handleStartStudy} className="mt-6 space-y-5 border-t border-slate-100 pt-5">
            <div>
              <label htmlFor="intake-freq" className="block text-sm font-semibold text-slate-800">
                1. How frequently do you use digital task managers or productivity apps? ({usageFreq}/5)
              </label>
              <input
                id="intake-freq"
                type="range"
                min={1}
                max={5}
                value={usageFreq}
                onChange={(e) => setUsageFreq(Number(e.target.value))}
                className="mt-2 w-full accent-brand-600"
              />
              <div className="flex justify-between text-xs text-slate-500">
                <span>1 — Never / Rarely</span>
                <span>3 — Weekly</span>
                <span>5 — Daily Power User</span>
              </div>
            </div>

            <div>
              <label htmlFor="intake-fam" className="block text-sm font-semibold text-slate-800">
                2. How familiar are you with filtering, sorting, and keyboard shortcuts in web apps? ({familiarity}/5)
              </label>
              <input
                id="intake-fam"
                type="range"
                min={1}
                max={5}
                value={familiarity}
                onChange={(e) => setFamiliarity(Number(e.target.value))}
                className="mt-2 w-full accent-brand-600"
              />
              <div className="flex justify-between text-xs text-slate-500">
                <span>1 — Beginner</span>
                <span>3 — Comfortable</span>
                <span>5 — Very Experienced</span>
              </div>
            </div>

            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
              <input
                type="checkbox"
                checked={consentChecked}
                onChange={(e) => setConsentChecked(e.target.checked)}
                className="mt-1 h-4 w-4 rounded border-slate-300 text-brand-600"
              />
              <span className="text-sm text-slate-800">
                I have read the study information above, understand that my responses are anonymized, and voluntarily
                consent to participate.
              </span>
            </label>

            <button
              type="submit"
              disabled={busy}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-brand-600 px-5 py-3 text-sm font-semibold text-white shadow-sm hover:bg-brand-700 disabled:opacity-60"
            >
              <Play className="h-4 w-4" />
              {busy ? 'Preparing Session...' : 'Agree & Start Baseline Calibration'}
            </button>
          </form>
        </div>
      )}

      {/* STAGE 2 & 4: ACTIVE TASK RUNNER (Calibration or Experimental Condition) */}
      {(stage === 'calibration' || stage === 'session_tasks') && currentTasks[taskIdx] && (
        <div className="space-y-5">
          {/* Standardized Task Instruction Banner */}
          <div className="rounded-2xl border-2 border-brand-500 bg-white p-5 shadow-md">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="rounded-lg bg-brand-600 px-2.5 py-1 text-xs font-bold text-white">
                  Task {taskIdx + 1} of {currentTasks.length} ({currentTasks[taskIdx].code})
                </span>
                <h2 className="text-base font-bold text-slate-900">{currentTasks[taskIdx].title}</h2>
              </div>

              <div className="flex items-center gap-3 text-xs font-medium text-slate-600">
                <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2.5 py-1 font-mono">
                  <Clock className="h-3.5 w-3.5" />
                  {elapsedSec}s
                </span>
              </div>
            </div>

            <p className="mt-2.5 text-sm font-medium text-slate-800">{currentTasks[taskIdx].instruction}</p>

            {taskFeedback && (
              <div
                role="alert"
                className={`mt-3 rounded-xl border px-3.5 py-2 text-xs font-medium ${
                  taskFeedback.tone === 'error'
                    ? 'border-rose-200 bg-rose-50 text-rose-800'
                    : 'border-emerald-200 bg-emerald-50 text-emerald-800'
                }`}
              >
                {taskFeedback.text}
              </div>
            )}

            <div className="mt-4 flex flex-col gap-3 border-t border-slate-100 pt-3 sm:flex-row sm:items-center sm:justify-between">
              <span className="text-xs text-slate-500">
                Complete the action in the workspace below, then click <strong>Verify & Next Task</strong>.
              </span>
              <div className="flex w-full items-center gap-2 sm:w-auto">
                <button
                  type="button"
                  onClick={handleSkipTask}
                  className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 sm:flex-initial sm:py-1.5"
                >
                  <SkipForward className="h-3.5 w-3.5" />
                  Skip Task
                </button>
                <button
                  type="button"
                  onClick={handleVerifyTask}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-emerald-700 sm:flex-initial"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  Verify & Next Task
                </button>
              </div>
            </div>
          </div>

          <TaskWorkspaceView
            key={stage === 'calibration' ? `cal-${calibrationSession?.id}` : `sess-${activeSession?.id}`}
            profile={
              stage === 'calibration'
                ? DEFAULT_PROFILES.static
                : activeSession?.profileConfig || DEFAULT_PROFILES[activeSession?.active_ui_profile] || DEFAULT_PROFILES.static
            }
            sessionId={stage === 'calibration' ? calibrationSession?.id : activeSession?.id}
            headerTitle={stage === 'calibration' ? 'Baseline Warm-up Workspace' : activeSession?.blind_label || 'TaskFlow'}
            experimentHooks={experimentHooks}
          />
        </div>
      )}

      {/* STAGE 3: TRANSITION BEFORE EACH EXPERIMENTAL CONDITION */}
      {stage === 'between_calibration' && activeSession && (
        <div className="mx-auto max-w-xl rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-700">
            <Play className="h-6 w-6" />
          </div>
          <h2 className="mt-4 text-xl font-bold text-slate-900">
            Ready for {activeSession.blind_label}
          </h2>
          <p className="mt-2 text-sm text-slate-600">
            You will complete <strong>8 short task-management activities</strong> using{' '}
            <strong>{activeSession.blind_label}</strong>, followed by a brief usability survey. Work at your natural
            pace.
          </p>
          <button
            type="button"
            disabled={busy}
            onClick={handleBeginCondition}
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-brand-600 px-6 py-3 text-sm font-semibold text-white shadow-sm hover:bg-brand-700 disabled:opacity-60"
          >
            <Play className="h-4 w-4" />
            {busy ? 'Loading Tasks...' : `Start ${activeSession.blind_label}`}
          </button>
        </div>
      )}

      {/* STAGE 5: POST-CONDITION QUESTIONNAIRES */}
      {stage === 'session_survey' && activeSession && (
        <div className="mx-auto max-w-4xl">
          <PostConditionSurvey
            sessionId={activeSession.id}
            participantId={participant.id}
            interfaceCondition={activeSession.interface_condition}
            conditionLabel={activeSession.blind_label}
            onCompleted={handleSurveyComplete}
          />
        </div>
      )}

      {/* STAGE 6: OPTIONAL QUALITATIVE FEEDBACK */}
      {stage === 'feedback' && (
        <div className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
          <h2 className="text-xl font-bold text-slate-900">Final Qualitative Feedback (Optional)</h2>
          <p className="mt-1 text-sm text-slate-600">
            Did you notice any differences between the interfaces? Which one felt more natural or easier to control, and
            why?
          </p>
          <form onSubmit={handleSubmitFeedback} className="mt-5 space-y-4">
            <textarea
              rows={5}
              value={openFeedback}
              onChange={(e) => setOpenFeedback(e.target.value)}
              placeholder="Share any comments on layout, speed, ease of use, or perceived control..."
              className="w-full rounded-xl border border-slate-300 p-3.5 text-sm text-slate-900"
            />
            <button
              type="submit"
              disabled={busy}
              className="rounded-xl bg-brand-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
            >
              {busy ? 'Finishing...' : 'Complete Study'}
            </button>
          </form>
        </div>
      )}

      {/* STAGE 7: COMPLETION DEBRIEF */}
      {stage === 'done' && (
        <div className="mx-auto max-w-xl rounded-2xl border border-emerald-200 bg-white p-8 text-center shadow-sm">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
            <CheckCircle2 className="h-6 w-6" />
          </div>
          <h2 className="mt-4 text-2xl font-bold text-slate-900">Thank You for Participating!</h2>
          <p className="mt-2 text-sm text-slate-600">
            Your anonymized study session (<strong>{participant?.anonymous_code}</strong>) has been recorded. In this
            study, we compared a fixed Static interface against an expertise-based Adaptive interface.
          </p>
          <button
            type="button"
            onClick={() => {
              setParticipant(null);
              setSessions([]);
              setConsentChecked(false);
              setOpenFeedback('');
              setStage('consent');
            }}
            className="mt-6 rounded-xl border border-slate-300 px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Start Another Participant Session
          </button>
        </div>
      )}

      {/* WITHDRAWN */}
      {stage === 'withdrawn' && (
        <div className="mx-auto max-w-xl rounded-2xl border border-amber-200 bg-white p-8 text-center shadow-sm">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-amber-100 text-amber-700">
            <AlertTriangle className="h-6 w-6" />
          </div>
          <h2 className="mt-4 text-xl font-bold text-slate-900">Participation Withdrawn</h2>
          <p className="mt-2 text-sm text-slate-600">
            Your session has been marked as withdrawn and excluded from all research analytics and exports.
          </p>
          <button
            type="button"
            onClick={() => {
              setParticipant(null);
              setConsentChecked(false);
              setStage('consent');
            }}
            className="mt-6 rounded-xl border border-slate-300 px-5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Return to Consent Screen
          </button>
        </div>
      )}
    </div>
  );
}
