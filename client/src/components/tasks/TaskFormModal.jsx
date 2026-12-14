import React, { useEffect, useState } from 'react';
import ModalDialog from '../common/ModalDialog.jsx';
import { Info } from 'lucide-react';

export default function TaskFormModal({
  open,
  onClose,
  onSubmit,
  initialTask = null,
  guidedMode = false,
  onValidationError,
}) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState('medium');
  const [category, setCategory] = useState('work');
  const [status, setStatus] = useState('todo');
  const [dueDate, setDueDate] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setTitle(initialTask?.title || '');
      setDescription(initialTask?.description || '');
      setPriority(initialTask?.priority || 'medium');
      setCategory(initialTask?.category || 'work');
      setStatus(initialTask?.status || 'todo');
      setDueDate(initialTask?.due_date ? String(initialTask.due_date).slice(0, 10) : '');
      setError('');
    }
  }, [open, initialTask]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!title.trim()) {
      const msg = 'Please enter a task title before saving.';
      setError(msg);
      onValidationError?.('missed_field', 'Submitted task form with empty title');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      await onSubmit({
        title: title.trim(),
        description: description.trim(),
        priority,
        category,
        status,
        due_date: dueDate || null,
      });
      onClose();
    } catch (err) {
      setError(err.message || 'Could not save task.');
      onValidationError?.('validation_error', err.message || 'Task save error');
    } finally {
      setSubmitting(false);
    }
  };

  const isEdit = Boolean(initialTask);

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title={isEdit ? 'Edit Task' : guidedMode ? 'Guided Task Creation' : 'Create New Task'}
      subtitle={
        guidedMode
          ? 'Follow the labeled steps below. Only the Task Title is required.'
          : 'Enter task details and save to your list.'
      }
      maxWidth={guidedMode ? 'max-w-xl' : 'max-w-lg'}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {guidedMode && (
          <div className="flex items-start gap-2.5 rounded-xl border border-brand-100 bg-brand-50/70 p-3 text-sm text-brand-800">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
            <span>
              <strong>Tip:</strong> Give your task a clear action title, pick a category and priority, then click{' '}
              <strong>{isEdit ? 'Save Changes' : 'Create Task'}</strong>.
            </span>
          </div>
        )}

        {error && (
          <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
            {error}
          </div>
        )}

        <div>
          <label htmlFor="task-title" className="block text-sm font-semibold text-slate-800">
            {guidedMode ? 'Step 1: Task Title *' : 'Title *'}
          </label>
          {guidedMode && (
            <p className="mt-0.5 text-xs text-slate-500">Example: "Submit Ethics Form" or "Book Usability Lab"</p>
          )}
          <input
            id="task-title"
            type="text"
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Enter task title..."
            className={`mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 text-slate-900 shadow-sm focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 ${
              guidedMode ? 'py-3 text-base' : 'py-2 text-sm'
            }`}
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="task-priority" className="block text-sm font-semibold text-slate-800">
              {guidedMode ? 'Step 2: Priority Level' : 'Priority'}
            </label>
            <select
              id="task-priority"
              value={priority}
              onChange={(e) => setPriority(e.target.value)}
              className={`mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 text-slate-900 shadow-sm ${
                guidedMode ? 'py-3 text-base' : 'py-2 text-sm'
              }`}
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="urgent">Urgent</option>
            </select>
          </div>

          <div>
            <label htmlFor="task-category" className="block text-sm font-semibold text-slate-800">
              {guidedMode ? 'Step 3: Category' : 'Category'}
            </label>
            <select
              id="task-category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className={`mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 text-slate-900 shadow-sm ${
                guidedMode ? 'py-3 text-base' : 'py-2 text-sm'
              }`}
            >
              <option value="work">Work</option>
              <option value="study">Study</option>
              <option value="research">Research</option>
              <option value="personal">Personal</option>
              <option value="other">Other</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="task-status" className="block text-sm font-semibold text-slate-800">
              {guidedMode ? 'Step 4: Status' : 'Status'}
            </label>
            <select
              id="task-status"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className={`mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 text-slate-900 shadow-sm ${
                guidedMode ? 'py-3 text-base' : 'py-2 text-sm'
              }`}
            >
              <option value="todo">To Do</option>
              <option value="in_progress">In Progress</option>
              <option value="completed">Completed</option>
            </select>
          </div>

          <div>
            <label htmlFor="task-due" className="block text-sm font-semibold text-slate-800">
              Due Date (Optional)
            </label>
            <input
              id="task-due"
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className={`mt-1.5 w-full rounded-xl border border-slate-300 px-3 text-slate-900 shadow-sm ${
                guidedMode ? 'py-3 text-base' : 'py-2 text-sm'
              }`}
            />
          </div>
        </div>

        <div>
          <label htmlFor="task-desc" className="block text-sm font-semibold text-slate-800">
            {guidedMode ? 'Step 5: Description / Notes (Optional)' : 'Description'}
          </label>
          <textarea
            id="task-desc"
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Add details, links, or status notes..."
            className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 shadow-sm focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20"
          />
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
          <button
            type="button"
            onClick={onClose}
            className={`rounded-xl border border-slate-300 font-medium text-slate-700 hover:bg-slate-50 ${
              guidedMode ? 'px-5 py-2.5 text-base' : 'px-4 py-2 text-sm'
            }`}
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className={`rounded-xl bg-brand-600 font-semibold text-white shadow-sm hover:bg-brand-700 disabled:opacity-60 ${
              guidedMode ? 'px-6 py-2.5 text-base' : 'px-4 py-2 text-sm'
            }`}
          >
            {submitting ? 'Saving...' : isEdit ? 'Save Changes' : 'Create Task'}
          </button>
        </div>
      </form>
    </ModalDialog>
  );
}
