import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Edit3,
  Eye,
  Filter,
  Keyboard,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Zap,
} from 'lucide-react';
import { apiFetch } from '../../api/client.js';
import { CategoryBadge, NoviceTooltip, PriorityBadge, StatusBadge } from '../common/Badges.jsx';
import TaskFormModal from './TaskFormModal.jsx';
import TaskDetailModal from './TaskDetailModal.jsx';
import ModalDialog from '../common/ModalDialog.jsx';

/**
 * Unified TaskFlow Workspace component.
 * Renders identically-capable functionality across:
 * - Static (Control)
 * - Adaptive: Novice
 * - Adaptive: Intermediate
 * - Adaptive: Expert
 *
 * Accepts optional `sessionId` and `experimentHooks` so the exact same UI and
 * telemetry logic run in both normal Workspace Mode and Experimental Mode.
 */
export default function TaskWorkspaceView({
  profile,
  sessionId = null,
  headerTitle = 'TaskFlow Workspace',
  headerBadge = null,
  experimentHooks = null,
}) {
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState(null);

  // Filters & sorting
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [priority, setPriority] = useState('all');
  const [status, setStatus] = useState('all');
  const [sort, setSort] = useState('created_desc');
  const [showMoreFilters, setShowMoreFilters] = useState(false);

  // Modals & selection
  const [formOpen, setFormOpen] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [detailTask, setDetailTask] = useState(null);
  const [selectedIds, setSelectedIds] = useState([]);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);

  // Expert quick-create inline state
  const [quickTitle, setQuickTitle] = useState('');
  const [quickPriority, setQuickPriority] = useState('medium');
  const [quickCategory, setQuickCategory] = useState('work');

  const searchInputRef = useRef(null);
  const quickInputRef = useRef(null);

  const isNovice = profile?.profile === 'novice';
  const isExpert = profile?.profile === 'expert';
  const isIntermediate = profile?.profile === 'intermediate';
  const isStatic = !profile || profile.profile === 'static' || profile.profile === 'neutral';

  const notify = (text, tone = 'success') => {
    setFeedback({ text, tone });
    setTimeout(() => setFeedback(null), 3500);
  };

  const trackInteraction = () => {
    experimentHooks?.onInteraction?.();
  };

  const fetchTasks = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (sessionId) params.set('session_id', String(sessionId));
      if (search.trim()) params.set('search', search.trim());
      if (category !== 'all') params.set('category', category);
      if (priority !== 'all') params.set('priority', priority);
      if (status !== 'all') params.set('status', status);
      if (sort) params.set('sort', sort);

      const data = await apiFetch(`/tasks?${params.toString()}`);
      setTasks(data.tasks || []);
      experimentHooks?.onTasksLoaded?.(data.tasks || [], { search, category, priority, status, sort });
    } catch (err) {
      notify(err.message || 'Failed to load tasks.', 'error');
    } finally {
      setLoading(false);
    }
  }, [sessionId, search, category, priority, status, sort]);

  useEffect(() => {
    fetchTasks();
  }, [fetchTasks]);

  // Keyboard shortcuts for Expert & Intermediate adaptive profiles
  useEffect(() => {
    if (!profile?.enableKeyboardShortcuts) return;

    const handleKeyDown = (e) => {
      const tag = e.target?.tagName?.toLowerCase();
      const inInput = tag === 'input' || tag === 'textarea' || tag === 'select';
      if (inInput) return;

      if (e.key === '/') {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if ((e.key === 'n' || e.key === 'N') && isExpert) {
        e.preventDefault();
        quickInputRef.current?.focus();
      } else if (e.key === '?' && isExpert) {
        e.preventDefault();
        setShortcutsOpen((prev) => !prev);
      } else if (e.key === 'Escape') {
        setSelectedIds([]);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [profile?.enableKeyboardShortcuts, isExpert]);

  const stats = useMemo(() => {
    const total = tasks.length;
    const completed = tasks.filter((t) => t.status === 'completed').length;
    const inProgress = tasks.filter((t) => t.status === 'in_progress').length;
    const urgent = tasks.filter((t) => t.priority === 'urgent' && t.status !== 'completed').length;
    return { total, completed, inProgress, active: total - completed, urgent };
  }, [tasks]);

  const handleSaveTask = async (payload) => {
    trackInteraction();
    if (editingTask) {
      const res = await apiFetch(`/tasks/${editingTask.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ ...payload, session_id: sessionId || undefined }),
      });
      notify(isNovice ? `Saved changes to "${res.task.title}" successfully!` : `Updated "${res.task.title}".`);
      experimentHooks?.onTaskMutated?.('update', res.task);
    } else {
      const res = await apiFetch('/tasks', {
        method: 'POST',
        body: JSON.stringify({ ...payload, session_id: sessionId || undefined }),
      });
      notify(isNovice ? `Great! Task "${res.task.title}" has been added.` : `Created "${res.task.title}".`);
      experimentHooks?.onTaskMutated?.('create', res.task);
    }
    setEditingTask(null);
    await fetchTasks();
  };

  const handleQuickCreate = async (e) => {
    e.preventDefault();
    trackInteraction();
    if (!quickTitle.trim()) {
      notify('Enter a task title to quick-create.', 'error');
      experimentHooks?.onError?.('missed_field', 'Submitted quick-create bar with empty title');
      return;
    }
    try {
      const res = await apiFetch('/tasks', {
        method: 'POST',
        body: JSON.stringify({
          title: quickTitle.trim(),
          priority: quickPriority,
          category: quickCategory,
          status: 'todo',
          session_id: sessionId || undefined,
        }),
      });
      setQuickTitle('');
      notify(`Added "${res.task.title}".`);
      experimentHooks?.onTaskMutated?.('create', res.task);
      await fetchTasks();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleQuickUpdate = async (taskId, patch) => {
    trackInteraction();
    try {
      const res = await apiFetch(`/tasks/${taskId}`, {
        method: 'PATCH',
        body: JSON.stringify({ ...patch, session_id: sessionId || undefined }),
      });
      if (detailTask?.id === taskId) {
        setDetailTask(res.task);
      }
      notify(`Updated "${res.task.title}".`);
      experimentHooks?.onTaskMutated?.('update', res.task);
      await fetchTasks();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleDeleteTask = async (task) => {
    trackInteraction();
    try {
      await apiFetch(`/tasks/${task.id}${sessionId ? `?session_id=${sessionId}` : ''}`, {
        method: 'DELETE',
      });
      notify(`Deleted "${task.title}".`);
      setSelectedIds((prev) => prev.filter((id) => id !== task.id));
      experimentHooks?.onTaskMutated?.('delete', task);
      await fetchTasks();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleBulkAction = async (action, value = null) => {
    if (selectedIds.length === 0) return;
    trackInteraction();
    try {
      await apiFetch('/tasks/bulk', {
        method: 'POST',
        body: JSON.stringify({
          task_ids: selectedIds,
          action,
          value,
          session_id: sessionId || undefined,
        }),
      });
      notify(`Bulk ${action} applied to ${selectedIds.length} task(s).`);
      setSelectedIds([]);
      experimentHooks?.onTaskMutated?.(`bulk_${action}`, { count: selectedIds.length, value });
      await fetchTasks();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleOpenDetail = (task) => {
    trackInteraction();
    setDetailTask(task);
    experimentHooks?.onTaskOpened?.(task, search);
  };

  const toggleSelect = (id) => {
    trackInteraction();
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const toggleSelectAll = () => {
    trackInteraction();
    if (selectedIds.length === tasks.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(tasks.map((t) => t.id));
    }
  };

  return (
    <div className="space-y-5">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className={`${isExpert ? 'text-xl' : 'text-2xl'} font-bold tracking-tight text-slate-900`}>
              {headerTitle}
            </h1>
            {headerBadge && (
              <span className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-3 py-0.5 text-xs font-semibold text-brand-700">
                <Sparkles className="h-3.5 w-3.5" />
                {headerBadge}
              </span>
            )}
          </div>
          {isNovice && (
            <p className="mt-1 text-sm text-slate-600">
              Your workspace is arranged with clear labels and guided controls so every action is easy to find.
            </p>
          )}
        </div>

        <div className="flex items-center gap-2.5">
          {isExpert && (
            <button
              type="button"
              onClick={() => setShortcutsOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Keyboard className="h-3.5 w-3.5" />
              Shortcuts <kbd className="rounded bg-slate-100 px-1 text-[11px]">?</kbd>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              trackInteraction();
              setEditingTask(null);
              setFormOpen(true);
            }}
            className={`inline-flex items-center gap-2 rounded-xl bg-brand-600 font-semibold text-white shadow-sm hover:bg-brand-700 ${
              isNovice ? 'px-5 py-3 text-base' : isExpert ? 'px-3.5 py-1.5 text-xs' : 'px-4 py-2 text-sm'
            }`}
          >
            <Plus className={isNovice ? 'h-5 w-5' : 'h-4 w-4'} />
            {isNovice ? 'Create New Task' : 'New Task'}
          </button>
        </div>
      </div>

      {/* Novice Helpful Guidance Banner */}
      {profile?.showGuidanceBanners && (
        <div className="rounded-2xl border border-brand-200 bg-brand-50/70 p-4 text-sm text-brand-900">
          <strong className="font-semibold">Quick Guide:</strong> Click <strong>Create New Task</strong> to add a
          task step-by-step. Use the <strong>Search</strong> box or <strong>Category</strong> dropdown to find tasks,
          and click any task's buttons to view details, complete, edit, or delete it.
        </div>
      )}

      {/* Accessible Live Feedback Toast */}
      {feedback && (
        <div
          role="status"
          aria-live="polite"
          className={`rounded-xl border px-4 py-2.5 text-sm font-medium ${
            feedback.tone === 'error'
              ? 'border-rose-200 bg-rose-50 text-rose-800'
              : 'border-emerald-200 bg-emerald-50 text-emerald-800'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Summary Stats — Adapted Density */}
      {isExpert ? (
        <div className="flex flex-wrap items-center gap-4 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs">
          <div>
            <span className="text-slate-500">Total:</span>{' '}
            <strong className="text-slate-900">{stats.total}</strong>
          </div>
          <div>
            <span className="text-slate-500">Active:</span>{' '}
            <strong className="text-indigo-700">{stats.active}</strong>
          </div>
          <div>
            <span className="text-slate-500">In Progress:</span>{' '}
            <strong className="text-sky-700">{stats.inProgress}</strong>
          </div>
          <div>
            <span className="text-slate-500">Completed:</span>{' '}
            <strong className="text-emerald-700">{stats.completed}</strong>
          </div>
          <div>
            <span className="text-slate-500">Urgent Open:</span>{' '}
            <strong className="text-rose-700">{stats.urgent}</strong>
          </div>
        </div>
      ) : (
        <div className={`grid gap-4 ${isNovice ? 'grid-cols-1 sm:grid-cols-3' : 'grid-cols-2 lg:grid-cols-4'}`}>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">Total Tasks</div>
            <div className="mt-1 text-2xl font-bold text-slate-900">{stats.total}</div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">Active Tasks</div>
            <div className="mt-1 text-2xl font-bold text-indigo-700">{stats.active}</div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">Completed</div>
            <div className="mt-1 text-2xl font-bold text-emerald-700">{stats.completed}</div>
          </div>
          {!isNovice && (
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">Urgent Open</div>
              <div className="mt-1 text-2xl font-bold text-rose-700">{stats.urgent}</div>
            </div>
          )}
        </div>
      )}

      {/* Expert Mode: Inline Quick Task Creation Bar */}
      {isExpert && (
        <form
          onSubmit={handleQuickCreate}
          className="grid grid-cols-1 gap-2 rounded-xl border border-brand-200 bg-brand-50/40 p-2.5 sm:grid-cols-2 lg:flex lg:items-center"
        >
          <div className="flex items-center gap-2 sm:col-span-2 lg:flex-1">
            <Zap className="h-4 w-4 shrink-0 text-brand-600" />
            <input
              ref={quickInputRef}
              type="text"
              value={quickTitle}
              onChange={(e) => setQuickTitle(e.target.value)}
              placeholder="Quick create task (press N to focus, Enter to add)..."
              aria-label="Quick create task title"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 lg:py-1.5"
            />
          </div>
          <select
            aria-label="Quick create category"
            value={quickCategory}
            onChange={(e) => setQuickCategory(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-medium text-slate-800 lg:w-auto lg:py-1.5"
          >
            <option value="work">Work</option>
            <option value="study">Study</option>
            <option value="research">Research</option>
            <option value="personal">Personal</option>
            <option value="other">Other</option>
          </select>
          <select
            aria-label="Quick create priority"
            value={quickPriority}
            onChange={(e) => setQuickPriority(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-medium text-slate-800 lg:w-auto lg:py-1.5"
          >
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
            <option value="urgent">Urgent</option>
          </select>
          <button
            type="submit"
            className="w-full rounded-lg bg-brand-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-brand-700 sm:col-span-2 lg:w-auto lg:py-1.5"
          >
            Quick Add
          </button>
        </form>
      )}

      {/* Toolbar: Search, Filters, Sorting */}
      <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm sm:p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:flex lg:flex-wrap lg:items-end">
          {/* Search */}
          <div className="sm:col-span-2 lg:min-w-[240px] lg:flex-1">
            <label htmlFor="workspace-search" className="block text-xs font-semibold text-slate-600">
              Search Tasks
              <NoviceTooltip text="Type any word from a task title to find it immediately." show={profile?.showTooltips} />
            </label>
            <div className="relative mt-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                ref={searchInputRef}
                id="workspace-search"
                type="search"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  trackInteraction();
                }}
                placeholder={isExpert ? 'Search tasks (press /)...' : 'Search by title or description...'}
                className={`w-full rounded-xl border border-slate-300 pl-9 pr-3 text-slate-900 ${
                  isNovice ? 'py-2.5 text-base' : 'py-2 text-sm'
                }`}
              />
            </div>
          </div>

          {/* Category */}
          <div>
            <label htmlFor="filter-category" className="block text-xs font-semibold text-slate-600">
              Category
              <NoviceTooltip text="Show only tasks in a specific category such as Research or Study." show={profile?.showTooltips} />
            </label>
            <select
              id="filter-category"
              value={category}
              onChange={(e) => {
                setCategory(e.target.value);
                trackInteraction();
                experimentHooks?.onFilterChange?.('category', e.target.value);
              }}
              className={`mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 text-slate-900 lg:w-auto ${
                isNovice ? 'py-2.5 text-base' : 'py-2 text-sm'
              }`}
            >
              <option value="all">All Categories</option>
              <option value="work">Work</option>
              <option value="study">Study</option>
              <option value="research">Research</option>
              <option value="personal">Personal</option>
              <option value="other">Other</option>
            </select>
          </div>

          {/* Sort */}
          <div>
            <label htmlFor="sort-tasks" className="block text-xs font-semibold text-slate-600">
              Sort By
              <NoviceTooltip text="Reorder tasks, for example putting Urgent & High priority tasks at the top." show={profile?.showTooltips} />
            </label>
            <select
              id="sort-tasks"
              value={sort}
              onChange={(e) => {
                setSort(e.target.value);
                trackInteraction();
                experimentHooks?.onSortChange?.(e.target.value);
              }}
              className={`mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 text-slate-900 lg:w-auto ${
                isNovice ? 'py-2.5 text-base' : 'py-2 text-sm'
              }`}
            >
              <option value="created_desc">Newest First</option>
              <option value="priority_desc">Priority (Highest First)</option>
              <option value="priority_asc">Priority (Lowest First)</option>
              <option value="due_asc">Due Date (Soonest)</option>
              <option value="title_asc">Title (A–Z)</option>
            </select>
          </div>

          {/* Priority & Status: visible by default for Static/Intermediate/Expert, collapsible for Novice */}
          {(profile?.showAdvancedFilters || showMoreFilters) && (
            <>
              <div>
                <label htmlFor="filter-priority" className="block text-xs font-semibold text-slate-600">
                  Priority
                </label>
                <select
                  id="filter-priority"
                  value={priority}
                  onChange={(e) => {
                    setPriority(e.target.value);
                    trackInteraction();
                    experimentHooks?.onFilterChange?.('priority', e.target.value);
                  }}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 lg:w-auto"
                >
                  <option value="all">All Priorities</option>
                  <option value="urgent">Urgent</option>
                  <option value="high">High</option>
                  <option value="medium">Medium</option>
                  <option value="low">Low</option>
                </select>
              </div>

              <div>
                <label htmlFor="filter-status" className="block text-xs font-semibold text-slate-600">
                  Status
                </label>
                <select
                  id="filter-status"
                  value={status}
                  onChange={(e) => {
                    setStatus(e.target.value);
                    trackInteraction();
                    experimentHooks?.onFilterChange?.('status', e.target.value);
                  }}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 lg:w-auto"
                >
                  <option value="all">All Statuses</option>
                  <option value="todo">To Do</option>
                  <option value="in_progress">In Progress</option>
                  <option value="completed">Completed</option>
                </select>
              </div>
            </>
          )}

          {isNovice && (
            <button
              type="button"
              onClick={() => setShowMoreFilters((prev) => !prev)}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 sm:col-span-2 lg:w-auto"
            >
              <Filter className="h-4 w-4" />
              {showMoreFilters ? 'Fewer Filters' : 'More Filters'}
              {showMoreFilters ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            </button>
          )}
        </div>

        {/* Expert & Intermediate Quick Filter Chips */}
        {profile?.showQuickFilterChips && (
          <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-3">
            <span className="mr-1 text-xs font-medium text-slate-500">Quick Filters:</span>
            {[
              { label: 'All', apply: () => { setCategory('all'); setPriority('all'); setStatus('all'); } },
              { label: 'Research', apply: () => { setCategory('research'); experimentHooks?.onFilterChange?.('category', 'research'); } },
              { label: 'Study', apply: () => { setCategory('study'); experimentHooks?.onFilterChange?.('category', 'study'); } },
              { label: 'Work', apply: () => { setCategory('work'); experimentHooks?.onFilterChange?.('category', 'work'); } },
              { label: 'Urgent', apply: () => { setPriority('urgent'); experimentHooks?.onFilterChange?.('priority', 'urgent'); } },
              { label: 'Completed', apply: () => { setStatus('completed'); experimentHooks?.onFilterChange?.('status', 'completed'); } },
            ].map((chip) => (
              <button
                key={chip.label}
                type="button"
                onClick={() => {
                  trackInteraction();
                  chip.apply();
                }}
                className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700"
              >
                {chip.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Bulk Action Bar for Expert / Intermediate */}
      {profile?.showBulkOperations && selectedIds.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-brand-200 bg-brand-50 px-4 py-2.5 text-sm">
          <span className="font-semibold text-brand-900">{selectedIds.length} task(s) selected</span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleBulkAction('status', 'completed')}
              className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              Mark Completed
            </button>
            <button
              type="button"
              onClick={() => handleBulkAction('priority', 'urgent')}
              className="rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700"
            >
              Set Urgent
            </button>
            <button
              type="button"
              onClick={() => handleBulkAction('delete')}
              className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
            >
              Delete Selected
            </button>
            <button
              type="button"
              onClick={() => setSelectedIds([])}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700"
            >
              Clear
            </button>
          </div>
        </div>
      )}

      {/* Task List Area — Distinct Presentation per Profile */}
      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          Loading tasks...
        </div>
      ) : tasks.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <p className="text-base font-semibold text-slate-800">No tasks match your current filters</p>
          <p className="mt-1 text-sm text-slate-500">
            Try clearing your search or filters, or create a new task.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setCategory('all');
              setPriority('all');
              setStatus('all');
            }}
            className="mt-4 rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Reset Filters
          </button>
        </div>
      ) : isExpert ? (
        /* EXPERT COMPACT VIEW: Responsive stacked cards on small screens, high-density table on md+ */
        <>
          <div className="space-y-2.5 md:hidden">
            {tasks.map((task) => (
              <div key={task.id} className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2.5">
                    <input
                      type="checkbox"
                      className="mt-1"
                      aria-label={`Select ${task.title}`}
                      checked={selectedIds.includes(task.id)}
                      onChange={() => toggleSelect(task.id)}
                    />
                    <div>
                      <button
                        type="button"
                        onClick={() => handleOpenDetail(task)}
                        className="text-left text-sm font-semibold text-slate-900 hover:text-brand-700 hover:underline"
                      >
                        {task.title}
                      </button>
                      {task.description && (
                        <p className="mt-0.5 text-xs text-slate-500 line-clamp-1">{task.description}</p>
                      )}
                    </div>
                  </div>
                  <CategoryBadge category={task.category} />
                </div>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
                  <div className="flex items-center gap-1.5">
                    <select
                      aria-label={`Priority for ${task.title}`}
                      value={task.priority}
                      onChange={(e) => handleQuickUpdate(task.id, { priority: e.target.value })}
                      className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs font-medium capitalize"
                    >
                      <option value="low">low</option>
                      <option value="medium">medium</option>
                      <option value="high">high</option>
                      <option value="urgent">urgent</option>
                    </select>
                    <select
                      aria-label={`Status for ${task.title}`}
                      value={task.status}
                      onChange={(e) => handleQuickUpdate(task.id, { status: e.target.value })}
                      className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs font-medium"
                    >
                      <option value="todo">To Do</option>
                      <option value="in_progress">In Progress</option>
                      <option value="completed">Completed</option>
                    </select>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleOpenDetail(task)}
                      aria-label={`View ${task.title}`}
                      className="rounded p-1.5 text-slate-500 hover:bg-slate-100"
                    >
                      <Eye className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        trackInteraction();
                        setEditingTask(task);
                        setFormOpen(true);
                      }}
                      aria-label={`Edit ${task.title}`}
                      className="rounded p-1.5 text-slate-500 hover:bg-slate-100"
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteTask(task)}
                      aria-label={`Delete ${task.title}`}
                      className="rounded p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-700"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="hidden overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm md:block">
            <table className="w-full border-collapse text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                <tr>
                  <th scope="col" className="w-10 px-3 py-2.5">
                    <input
                      type="checkbox"
                      aria-label="Select all tasks"
                      checked={selectedIds.length === tasks.length && tasks.length > 0}
                      onChange={toggleSelectAll}
                    />
                  </th>
                  <th scope="col" className="px-3 py-2.5">Task</th>
                  <th scope="col" className="px-3 py-2.5">Category</th>
                  <th scope="col" className="px-3 py-2.5">Priority</th>
                  <th scope="col" className="px-3 py-2.5">Status</th>
                  <th scope="col" className="px-3 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {tasks.map((task) => (
                  <tr key={task.id} className="hover:bg-slate-50/80">
                    <td className="px-3 py-2">
                      <input
                        type="checkbox"
                        aria-label={`Select ${task.title}`}
                        checked={selectedIds.includes(task.id)}
                        onChange={() => toggleSelect(task.id)}
                      />
                    </td>
                    <td className="px-3 py-2">
                      <button
                        type="button"
                        onClick={() => handleOpenDetail(task)}
                        className="text-left font-medium text-slate-900 hover:text-brand-700 hover:underline"
                      >
                        {task.title}
                      </button>
                      {task.description && (
                        <p className="max-w-xl truncate text-xs text-slate-500">{task.description}</p>
                      )}
                    </td>
                    <td className="px-3 py-2">
                      <CategoryBadge category={task.category} />
                    </td>
                    <td className="px-3 py-2">
                      <select
                        aria-label={`Priority for ${task.title}`}
                        value={task.priority}
                        onChange={(e) => handleQuickUpdate(task.id, { priority: e.target.value })}
                        className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs font-medium capitalize text-slate-800"
                      >
                        <option value="low">low</option>
                        <option value="medium">medium</option>
                        <option value="high">high</option>
                        <option value="urgent">urgent</option>
                      </select>
                    </td>
                    <td className="px-3 py-2">
                      <select
                        aria-label={`Status for ${task.title}`}
                        value={task.status}
                        onChange={(e) => handleQuickUpdate(task.id, { status: e.target.value })}
                        className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-800"
                      >
                        <option value="todo">To Do</option>
                        <option value="in_progress">In Progress</option>
                        <option value="completed">Completed</option>
                      </select>
                    </td>
                    <td className="px-3 py-2 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleOpenDetail(task)}
                          title="View details"
                          aria-label={`View ${task.title}`}
                          className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            trackInteraction();
                            setEditingTask(task);
                            setFormOpen(true);
                          }}
                          title="Edit task"
                          aria-label={`Edit ${task.title}`}
                          className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-brand-700"
                        >
                          <Edit3 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteTask(task)}
                          title="Delete task"
                          aria-label={`Delete ${task.title}`}
                          className="rounded p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-700"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : (
        /* NOVICE (1-col spacious, max-w-4xl readable width) OR STATIC / INTERMEDIATE (2-col on md, 3-col on 2xl) */
        <div
          className={`grid gap-4 ${
            isNovice ? 'mx-auto max-w-4xl grid-cols-1' : 'grid-cols-1 md:grid-cols-2 2xl:grid-cols-3'
          }`}
        >
          {tasks.map((task) => (
            <article
              key={task.id}
              className={`flex flex-col justify-between rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:border-slate-300 ${
                isNovice ? 'p-5' : 'p-4'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    {isIntermediate && (
                      <input
                        type="checkbox"
                        className="mt-1"
                        aria-label={`Select ${task.title}`}
                        checked={selectedIds.includes(task.id)}
                        onChange={() => toggleSelect(task.id)}
                      />
                    )}
                    <div>
                      <button
                        type="button"
                        onClick={() => handleOpenDetail(task)}
                        className={`text-left font-semibold text-slate-900 hover:text-brand-700 hover:underline ${
                          isNovice ? 'text-lg' : 'text-base'
                        }`}
                      >
                        {task.title}
                      </button>
                      <p className="mt-1 text-sm text-slate-600 line-clamp-2">
                        {task.description || 'No description added.'}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <PriorityBadge priority={task.priority} />
                  <StatusBadge status={task.status} />
                  <CategoryBadge category={task.category} />
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                <div className="flex items-center gap-2">
                  <select
                    aria-label={`Change priority for ${task.title}`}
                    value={task.priority}
                    onChange={(e) => handleQuickUpdate(task.id, { priority: e.target.value })}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-medium capitalize text-slate-700"
                  >
                    <option value="low">Priority: Low</option>
                    <option value="medium">Priority: Medium</option>
                    <option value="high">Priority: High</option>
                    <option value="urgent">Priority: Urgent</option>
                  </select>

                  <select
                    aria-label={`Change status for ${task.title}`}
                    value={task.status}
                    onChange={(e) => handleQuickUpdate(task.id, { status: e.target.value })}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-medium text-slate-700"
                  >
                    <option value="todo">To Do</option>
                    <option value="in_progress">In Progress</option>
                    <option value="completed">Completed</option>
                  </select>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleOpenDetail(task)}
                    className={`inline-flex items-center gap-1 rounded-lg border border-slate-200 font-medium text-slate-700 hover:bg-slate-50 ${
                      isNovice ? 'px-3 py-1.5 text-sm' : 'px-2.5 py-1 text-xs'
                    }`}
                  >
                    <Eye className="h-3.5 w-3.5" />
                    Details
                  </button>
                  {isNovice && task.status !== 'completed' && (
                    <button
                      type="button"
                      onClick={() => handleQuickUpdate(task.id, { status: 'completed' })}
                      className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-sm font-medium text-emerald-700 hover:bg-emerald-100"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Complete
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      trackInteraction();
                      setEditingTask(task);
                      setFormOpen(true);
                    }}
                    className={`inline-flex items-center gap-1 rounded-lg border border-slate-200 font-medium text-slate-700 hover:bg-slate-50 ${
                      isNovice ? 'px-3 py-1.5 text-sm' : 'px-2.5 py-1 text-xs'
                    }`}
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteTask(task)}
                    className={`inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 font-medium text-rose-700 hover:bg-rose-100 ${
                      isNovice ? 'px-3 py-1.5 text-sm' : 'px-2.5 py-1 text-xs'
                    }`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Task Form Modal (Guided for Novice, Standard otherwise) */}
      <TaskFormModal
        open={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditingTask(null);
        }}
        onSubmit={handleSaveTask}
        initialTask={editingTask}
        guidedMode={isNovice}
        onValidationError={(type, details) => experimentHooks?.onError?.(type, details)}
      />

      {/* Task Detail Modal */}
      <TaskDetailModal
        task={detailTask}
        open={Boolean(detailTask)}
        onClose={() => setDetailTask(null)}
        onEdit={(task) => {
          setEditingTask(task);
          setFormOpen(true);
        }}
        onDelete={handleDeleteTask}
        onQuickUpdate={handleQuickUpdate}
      />

      {/* Expert Keyboard Shortcuts Cheat-sheet */}
      <ModalDialog
        open={shortcutsOpen}
        onClose={() => setShortcutsOpen(false)}
        title="Expert Keyboard Shortcuts"
        subtitle="Available in Adaptive Expert Mode for rapid navigation"
      >
        <ul className="space-y-2.5 text-sm text-slate-700">
          <li className="flex items-center justify-between border-b border-slate-100 pb-2">
            <span>Focus Quick Task Create bar</span>
            <kbd className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold">N</kbd>
          </li>
          <li className="flex items-center justify-between border-b border-slate-100 pb-2">
            <span>Focus Search input</span>
            <kbd className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold">/</kbd>
          </li>
          <li className="flex items-center justify-between border-b border-slate-100 pb-2">
            <span>Clear bulk selection</span>
            <kbd className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold">Esc</kbd>
          </li>
          <li className="flex items-center justify-between">
            <span>Toggle this shortcut guide</span>
            <kbd className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold">?</kbd>
          </li>
        </ul>
      </ModalDialog>
    </div>
  );
}
