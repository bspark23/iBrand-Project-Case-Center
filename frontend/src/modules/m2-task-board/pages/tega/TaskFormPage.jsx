// OWNER: Tega – task W2-02 (built by Lead as reference implementation)
// /tasks/new          → create a task
// /tasks/:id/edit     → edit an existing task
//
// The form has 5 fields: title, project, assignee, status, due date.
// When a project is chosen the assignee picker shows only the team – the user
// picks a person or leaves it unassigned.

import { useState } from 'react';
import { useNavigate, useParams, useSearchParams, Link } from 'react-router-dom';
import Icon from '../../../../shared/ui/Icon.jsx';
import PersonAvatar from '../../../../shared/ui/PersonAvatar.jsx';
import ClientAvatar from '../../../m1-projects/components/ClientAvatar.jsx';
import { useProjects } from '../../../m1-projects/store.js';
import { useTeam } from '../../../../shared/teamStore.js';
import { createTask, updateTask, useTask } from '../../taskStore.js';
import { TASK_STATUSES, TASK_TITLE_MAX, todayISO, validateTask } from '../../taskRules.js';
import './TaskFormPage.css';

const QUICK_DATES = [
  { label: 'Today',    days: 0 },
  { label: 'Tomorrow', days: 1 },
  { label: '3 days',   days: 3 },
  { label: '1 week',   days: 7 },
  { label: '2 weeks',  days: 14 },
];

function addDays(n) {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
}

export default function TaskFormPage() {
  const { id } = useParams();                // present on /tasks/:id/edit
  const task = useTask(id ?? '');           // null when creating
  const isEdit = Boolean(id && task);

  if (id && !task) {
    // Task ID in URL but no matching task
    return (
      <div className="tf-page tf-not-found">
        <Icon name="alert" size={32} />
        <h2>Task not found</h2>
        <p className="muted">It may have been deleted.</p>
        <Link to="/tasks" className="btn btn-primary">Back to tasks</Link>
      </div>
    );
  }

  return <Form task={task} isEdit={isEdit} />;
}

function Form({ task, isEdit }) {
  const navigate   = useNavigate();
  const [params]   = useSearchParams();
  const projects   = useProjects();
  const team       = useTeam();

  // Seed form from existing task (edit) or query param ?project=<id> (new from board)
  const [values, setValues] = useState({
    title:       task?.title        ?? '',
    project_id:  task?.project_id   ?? params.get('project') ?? '',
    assignee_id: task?.assignee_id  ?? '',
    status:      task?.status       ?? 'todo',
    due_date:    task?.due_date     ?? '',
  });
  const [tried, setTried]   = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError]   = useState(null);

  const errors = validateTask(values, { projects, team });
  const show   = (f) => (tried ? errors[f] : undefined);
  const set    = (f) => (v) => setValues((prev) => ({ ...prev, [f]: v }));

  const selectedProject  = projects.find((p) => p.id === values.project_id) ?? null;

  async function submit(e) {
    e.preventDefault();
    setTried(true);
    if (Object.keys(errors).length) return;
    setSaving(true);
    setError(null);
    try {
      if (isEdit) {
        updateTask(task.id, values);
        navigate(`/tasks/${task.id}`);
      } else {
        const created = createTask(values);
        navigate(`/tasks/board/${created.project_id}`);
      }
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  }

  return (
    <div className="tf-page">
      {/* ---- Back link ---- */}
      <Link to={isEdit ? `/tasks/${task.id}` : '/tasks'} className="tf-back">
        <Icon name="arrowLeft" size={16} />
        {isEdit ? 'Back to task' : 'All tasks'}
      </Link>

      <div className="tf-layout">
        {/* ===== Main form ===== */}
        <form className="tf-form card" onSubmit={submit} noValidate>
          <header className="tf-form-head">
            <p className="eyebrow tf-eyebrow">
              {isEdit ? 'Edit task' : 'New task'}
            </p>
            <h1>{isEdit ? `Editing: ${task.title}` : 'Create a task'}</h1>
          </header>

          {/* Title */}
          <div className={`field ${show('title') ? 'has-error' : ''}`}>
            <div className="field-label">
              <label htmlFor="tf-title">Task title <span className="tf-required">*</span></label>
              <span className="field-counter">{values.title.trim().length}/{TASK_TITLE_MAX}</span>
            </div>
            <input
              id="tf-title"
              className="input tf-title-input"
              placeholder="e.g. Record client testimonial"
              value={values.title}
              maxLength={TASK_TITLE_MAX + 20}
              autoFocus
              onChange={(e) => set('title')(e.target.value)}
              aria-invalid={Boolean(show('title'))}
            />
            {show('title') && <p className="field-error">{show('title')}</p>}
          </div>

          {/* Project */}
          <div className={`field ${show('project_id') ? 'has-error' : ''}`}>
            <div className="field-label">
              <label htmlFor="tf-project">Project <span className="tf-required">*</span></label>
            </div>
            {projects.length === 0 ? (
              <p className="tf-no-data">
                <Icon name="alert" size={16} />
                No projects yet. <Link to="/projects/new">Create one first</Link>.
              </p>
            ) : (
              <div className="tf-project-grid">
                {projects.map((p) => (
                  <label
                    key={p.id}
                    className={`tf-project-opt ${values.project_id === p.id ? 'is-selected' : ''}`}
                  >
                    <input
                      type="radio"
                      name="project_id"
                      value={p.id}
                      checked={values.project_id === p.id}
                      onChange={() => { set('project_id')(p.id); set('assignee_id')(''); }}
                    />
                    <ClientAvatar client={p.client} size={28} />
                    <span>
                      <strong>{p.title}</strong>
                      <small>{p.client?.name ?? 'No client'}</small>
                    </span>
                  </label>
                ))}
              </div>
            )}
            {show('project_id') && <p className="field-error">{show('project_id')}</p>}
          </div>

          {/* Assignee – only shown when a project is selected */}
          {selectedProject && (
            <div className="field">
              <div className="field-label">
                <label>Assign to</label>
                <span className="field-counter">Optional</span>
              </div>
              {team.length === 0 ? (
                <p className="tf-no-data">
                  <Icon name="users" size={16} />
                  No team members yet. <Link to="/team">Add someone</Link> first.
                </p>
              ) : (
                <div className="tf-people">
                  {/* None option */}
                  <label className={`tf-person-opt ${values.assignee_id === '' ? 'is-selected' : ''}`}>
                    <input
                      type="radio"
                      name="assignee_id"
                      value=""
                      checked={values.assignee_id === ''}
                      onChange={() => set('assignee_id')('')}
                    />
                    <span className="tf-person-nobody">
                      <Icon name="user" size={18} />
                    </span>
                    <span>
                      <strong>No one</strong>
                      <small>Unassigned</small>
                    </span>
                  </label>

                  {team.map((m) => (
                    <label
                      key={m.id}
                      className={`tf-person-opt ${values.assignee_id === m.id ? 'is-selected' : ''}`}
                    >
                      <input
                        type="radio"
                        name="assignee_id"
                        value={m.id}
                        checked={values.assignee_id === m.id}
                        onChange={() => set('assignee_id')(m.id)}
                      />
                      <PersonAvatar person={m} size={32} />
                      <span>
                        <strong>{m.display_name}</strong>
                        <small>{m.job_title || m.role}</small>
                      </span>
                    </label>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Status */}
          <div className="field">
            <div className="field-label"><label>Status</label></div>
            <div className="tf-status-row">
              {TASK_STATUSES.map((s) => (
                <label
                  key={s.value}
                  className={`tf-status-opt tf-status-${s.value} ${values.status === s.value ? 'is-selected' : ''}`}
                >
                  <input
                    type="radio"
                    name="status"
                    value={s.value}
                    checked={values.status === s.value}
                    onChange={() => set('status')(s.value)}
                  />
                  <span className="tf-status-dot" aria-hidden="true" />
                  {s.label}
                </label>
              ))}
            </div>
          </div>

          {/* Due date */}
          <div className={`field ${show('due_date') ? 'has-error' : ''}`}>
            <div className="field-label">
              <label htmlFor="tf-due">Due date</label>
              <span className="field-counter">Optional</span>
            </div>
            <div className="tf-due-row">
              <input
                id="tf-due"
                type="date"
                className="input tf-due-input"
                value={values.due_date}
                min={todayISO()}
                onChange={(e) => set('due_date')(e.target.value)}
              />
              {values.due_date && (
                <button
                  type="button"
                  className="tf-due-clear"
                  onClick={() => set('due_date')('')}
                  aria-label="Clear due date"
                >
                  <Icon name="x" size={14} />
                  Clear
                </button>
              )}
            </div>
            <div className="tf-quick-dates">
              {QUICK_DATES.map(({ label, days }) => {
                const v = addDays(days);
                return (
                  <button
                    key={label}
                    type="button"
                    className={`tf-quick-btn ${values.due_date === v ? 'is-active' : ''}`}
                    onClick={() => set('due_date')(values.due_date === v ? '' : v)}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
            {show('due_date') && <p className="field-error">{show('due_date')}</p>}
          </div>

          {/* Global save error */}
          {error && (
            <div className="alert alert-error" role="alert">
              <Icon name="alert" size={18} />
              <span>{error}</span>
            </div>
          )}

          {/* Actions */}
          <div className="tf-actions">
            <Link to={isEdit ? `/tasks/${task.id}` : '/tasks'} className="btn">
              Cancel
            </Link>
            <button type="submit" className="btn btn-primary tf-submit" disabled={saving}>
              <Icon name={isEdit ? 'check' : 'plus'} size={16} />
              {saving ? 'Saving…' : isEdit ? 'Save changes' : 'Create task'}
            </button>
          </div>
        </form>

        {/* ===== Side preview ===== */}
        {selectedProject && (
          <aside className="tf-preview card">
            <p className="eyebrow tf-eyebrow">Preview</p>
            <div
              className="tf-preview-hero"
              style={{
                background: `linear-gradient(135deg, ${selectedProject.client?.brand_colors?.primary ?? '#e30613'}, ${selectedProject.client?.brand_colors?.secondary ?? '#111'})`,
              }}
            >
              <ClientAvatar client={selectedProject.client} size={40} />
              <div>
                <p className="tf-preview-client">{selectedProject.client?.name ?? 'No client'}</p>
                <p className="tf-preview-project">{selectedProject.title}</p>
              </div>
            </div>

            <div className="tf-preview-body">
              <p className="tf-preview-title">{values.title.trim() || <em>Task title</em>}</p>

              <dl className="tf-preview-meta">
                <div>
                  <dt>Assignee</dt>
                  <dd>
                    {values.assignee_id
                      ? (() => {
                          const m = team.find((t) => t.id === values.assignee_id);
                          return m
                            ? <span className="tf-preview-person"><PersonAvatar person={m} size={22} />{m.display_name}</span>
                            : '—';
                        })()
                      : <span className="muted">Unassigned</span>}
                  </dd>
                </div>
                <div>
                  <dt>Status</dt>
                  <dd>
                    <span className={`task-status-${values.status} tf-preview-status`}>
                      {TASK_STATUSES.find((s) => s.value === values.status)?.label}
                    </span>
                  </dd>
                </div>
                <div>
                  <dt>Due</dt>
                  <dd>
                    {values.due_date
                      ? new Date(values.due_date + 'T00:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })
                      : <span className="muted">No date</span>}
                  </dd>
                </div>
              </dl>
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}
