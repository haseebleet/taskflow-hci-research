import React from 'react';
import ModalDialog from '../common/ModalDialog.jsx';
import { CategoryBadge, PriorityBadge, StatusBadge } from '../common/Badges.jsx';
import { Calendar, CheckCircle2, Edit3, Trash2 } from 'lucide-react';

export default function TaskDetailModal({ task, open, onClose, onEdit, onDelete, onQuickUpdate }) {
  if (!task) return null;

  return (
    <ModalDialog open={open} onClose={onClose} title={task.title} subtitle="Task Details & Quick Actions">
      <div className="space-y-5">
        <div className="flex flex-wrap items-center gap-2">
          <PriorityBadge priority={task.priority} />
          <StatusBadge status={task.status} />
          <CategoryBadge category={task.category} />
          {task.due_date && (
            <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
              <Calendar className="h-3.5 w-3.5" />
              Due {String(task.due_date).slice(0, 10)}
            </span>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">Description</h2>
          <p className="mt-1.5 whitespace-pre-wrap text-sm text-slate-800">
            {task.description || 'No description provided for this task.'}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="detail-priority" className="block text-xs font-semibold uppercase text-slate-500">
              Quick Priority Update
            </label>
            <select
              id="detail-priority"
              value={task.priority}
              onChange={(e) => onQuickUpdate(task.id, { priority: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="urgent">Urgent</option>
            </select>
          </div>
          <div>
            <label htmlFor="detail-status" className="block text-xs font-semibold uppercase text-slate-500">
              Quick Status Update
            </label>
            <select
              id="detail-status"
              value={task.status}
              onChange={(e) => onQuickUpdate(task.id, { status: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
            >
              <option value="todo">To Do</option>
              <option value="in_progress">In Progress</option>
              <option value="completed">Completed</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4">
          <button
            type="button"
            onClick={() => {
              onDelete(task);
              onClose();
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm font-medium text-rose-700 hover:bg-rose-100"
          >
            <Trash2 className="h-4 w-4" />
            Delete Task
          </button>

          <div className="flex items-center gap-2">
            {task.status !== 'completed' && (
              <button
                type="button"
                onClick={() => onQuickUpdate(task.id, { status: 'completed' })}
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-700 hover:bg-emerald-100"
              >
                <CheckCircle2 className="h-4 w-4" />
                Mark Completed
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                onClose();
                onEdit(task);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700"
            >
              <Edit3 className="h-4 w-4" />
              Edit Task
            </button>
          </div>
        </div>
      </div>
    </ModalDialog>
  );
}
