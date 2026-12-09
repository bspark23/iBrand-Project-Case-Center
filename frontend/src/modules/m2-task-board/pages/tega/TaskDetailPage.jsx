// OWNER: Tega – task W2-02. See docs/tasks/week-2/W2-02-tega-task-form-and-detail.md
import { useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import Icon from '../../../../shared/ui/Icon.jsx';
import ConfirmDialog from '../../../../shared/ui/ConfirmDialog.jsx';
import PersonAvatar from '../../../../shared/ui/PersonAvatar.jsx';
import ClientAvatar from '../../../m1-projects/components/ClientAvatar.jsx';
import { formatDate, formatDateTime } from '../../../m1-projects/labels.js';
import TaskStatusBadge from '../../components/TaskStatusBadge.jsx';
import DueLabel from '../../components/DueLabel.jsx';
import { TASK_STATUSES } from '../../taskRules.js';
import { deleteTask, moveTask, useTask } from '../../taskStore.js';
import './TaskDetailPage.css';

// /tasks/:id – one task in full.
export default function TaskDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const task = useTask(id);
  const [askDelete, setAskDelete] = useState(false);
  const [flash, setFlash] = useState(location.state?.flash ?? null);
  const [error, setError] = useState(null);

  if (!task) {
    return (
      <div className="td-page td-not-found">
        <Icon name="alert" size={32} />
        <h2>Task not found</h2>
        <p className="muted">It may have been deleted or the link may be wrong.</p>
        <Link to="/tasks" className="btn btn-primary">Back to all tasks</Link>
      </div>
    );
  }

  function changeStatus(status) {
    if (status === task.status) return;
    try {
      moveTask(task.id, status);
      setError(null);
      const label = TASK_STATUSES.find((item) => item.value === status)?.label ?? status;
      setFlash(`Status changed to ${label}.`);
    } catch (err) {
      setFlash(null);
      setError(err.message);
    }
  }

  function handleDelete() {
    try {
      const projectId = task.project_id;
      deleteTask(task.id);
      navigate(`/tasks/board/${projectId}`, {
        replace: true,
        state: { flash: `"${task.title}" was deleted.` },
      });
    } catch (err) {
      setAskDelete(false);
      setError(err.message);
    }
  }

  const primary = task.project?.client?.brand_colors?.primary ?? '#e30613';
  const secondary = task.project?.client?.brand_colors?.secondary ?? '#111827';

  return (
    <div className="td-page">
      <Link to="/tasks" className="td-back">
        <Icon name="arrowLeft" size={16} />
        All tasks
      </Link>

      {flash && (
        <div className="alert alert-success td-alert" role="status">
          <Icon name="checkCircle" size={18} />
          <span>{flash}</span>
          <button type="button" className="td-alert-close" onClick={() => setFlash(null)} aria-label="Dismiss">
            <Icon name="x" size={14} />
          </button>
        </div>
      )}
      {error && (
        <div className="alert alert-error td-alert" role="alert">
          <Icon name="alert" size={18} />
          <span>{error}</span>
          <button type="button" className="td-alert-close" onClick={() => setError(null)} aria-label="Dismiss">
            <Icon name="x" size={14} />
          </button>
        </div>
      )}

      <div className="td-layout">
        <article className="td-main card">
          <header className="td-header">
            <div className="td-heading">
              <p className="eyebrow td-eyebrow">Task details</p>
              <h1>{task.title}</h1>
            </div>
            <TaskStatusBadge status={task.status} />
          </header>

          <section className="td-section" aria-label="Task details">
            <dl className="td-details">
              <div className="td-detail">
                <dt><Icon name="folder" size={16} />Project</dt>
                <dd>
                  <Link to={`/projects/${task.project_id}`} className="td-project-link">
                    <ClientAvatar client={task.project?.client} size={36} />
                    <span>
                      <strong>{task.project?.title ?? 'Unknown project'}</strong>
                      <small>{task.project?.client?.name ?? 'No client'}</small>
                    </span>
                    <Icon name="arrowRight" size={16} />
                  </Link>
                </dd>
              </div>

              <div className="td-detail">
                <dt><Icon name="users" size={16} />Assignee</dt>
                <dd>
                  {task.assignee ? (
                    <span className="td-person">
                      <PersonAvatar person={task.assignee} size={36} />
                      <span>
                        <strong>{task.assignee.display_name}</strong>
                        <small>{task.assignee.job_title || task.assignee.role}</small>
                      </span>
                    </span>
                  ) : (
                    <span className="td-person td-unassigned">
                      <PersonAvatar person={null} size={36} />
                      <span>
                        <strong>Unassigned</strong>
                        <small>No one assigned</small>
                      </span>
                    </span>
                  )}
                </dd>
              </div>

              <div className="td-detail">
                <dt><Icon name="calendar" size={16} />Due date</dt>
                <dd>
                  {task.due_date ? (
                    <div className="td-due">
                      <strong>{formatDate(task.due_date)}</strong>
                      <DueLabel task={task} />
                    </div>
                  ) : (
                    <span className="muted">No due date</span>
                  )}
                </dd>
              </div>

              <div className="td-detail">
                <dt><Icon name="activity" size={16} />Status</dt>
                <dd><TaskStatusBadge status={task.status} /></dd>
              </div>
            </dl>
          </section>

          <section className="td-history" aria-label="Task history">
            <h2>History</h2>
            <dl>
              <div>
                <dt>Created</dt>
                <dd>{formatDateTime(task.created_at)}</dd>
              </div>
              <div>
                <dt>Last changed</dt>
                <dd>{formatDateTime(task.updated_at)}</dd>
              </div>
            </dl>
          </section>
        </article>

        <aside className="td-sidebar">
          <section className="td-actions card">
            <p className="eyebrow td-eyebrow">Change status</p>
            <div className="td-status-actions" role="group" aria-label="Task status">
              {TASK_STATUSES.map((status) => (
                <button
                  type="button"
                  key={status.value}
                  className={`td-status-button td-status-${status.value} ${task.status === status.value ? 'is-current' : ''}`}
                  onClick={() => changeStatus(status.value)}
                  disabled={task.status === status.value}
                  aria-pressed={task.status === status.value}
                >
                  <span className="td-status-dot" aria-hidden="true" />
                  {status.label}
                  {task.status === status.value && <Icon name="check" size={15} />}
                </button>
              ))}
            </div>
          </section>

          <section
            className="td-project-card card"
            style={{ '--td-primary': primary, '--td-secondary': secondary }}
          >
            <div className="td-project-card-head">
              <ClientAvatar client={task.project?.client} size={40} />
              <div>
                <p>{task.project?.client?.name ?? 'No client'}</p>
                <strong>{task.project?.title ?? 'Unknown project'}</strong>
              </div>
            </div>
            <Link to={`/tasks/board/${task.project_id}`} className="btn td-board-link">
              <Icon name="kanban" size={16} />
              Open project board
            </Link>
          </section>

          <section className="td-admin-actions card">
            <Link to={`/tasks/${task.id}/edit`} className="btn td-edit-button">
              <Icon name="edit" size={16} />
              Edit task
            </Link>
            <button
              type="button"
              className="btn td-delete-button"
              onClick={() => setAskDelete(true)}
            >
              <Icon name="trash" size={16} />
              Delete
            </button>
          </section>
        </aside>
      </div>

      <ConfirmDialog
        open={askDelete}
        icon="trash"
        tone="danger"
        title="Delete this task?"
        confirmLabel="Delete task"
        onConfirm={handleDelete}
        onCancel={() => setAskDelete(false)}
      >
        "{task.title}" will be removed permanently. This can't be undone.
      </ConfirmDialog>
    </div>
  );
}
