// OWNER: Samuel – task W2-01. See docs/tasks/week-2/W2-01-samuel-task-board.md
import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import Icon from '../../../../shared/ui/Icon.jsx';
import EmptyState from '../../../../shared/ui/EmptyState.jsx';
import ClientAvatar from '../../../m1-projects/components/ClientAvatar.jsx';
import { useProjects } from '../../../m1-projects/store.js';
import { useTasks } from '../../taskStore.js';
import { dueState } from '../../taskRules.js';
import './BoardPickerPage.css';

const STATUS_COLOR = {
  planning:  { bg: '#eff6ff', fg: '#2563eb', dot: '#3b82f6' },
  active:    { bg: '#f0fdf4', fg: '#16a34a', dot: '#22c55e' },
  delivered: { bg: '#ecfdf5', fg: '#059669', dot: '#10b981' },
  archived:  { bg: '#f8fafc', fg: '#64748b', dot: '#94a3b8' },
};
const STATUS_LABEL = { planning: 'Planning', active: 'Active', delivered: 'Delivered', archived: 'Archived' };

export default function BoardPickerPage() {
  const projects = useProjects();
  const tasks = useTasks();

  // Compute stats per project once
  const stats = useMemo(() => {
    const map = new Map();
    for (const p of projects) {
      const pt = tasks.filter((t) => t.project_id === p.id);
      const done = pt.filter((t) => t.status === 'done').length;
      const todo = pt.filter((t) => t.status === 'todo').length;
      const inProgress = pt.filter((t) => t.status === 'in_progress').length;
      const overdue = pt.filter((t) => dueState(t)?.key === 'overdue').length;
      const pct = pt.length ? Math.round((done / pt.length) * 100) : 0;
      map.set(p.id, { total: pt.length, done, todo, inProgress, overdue, pct });
    }
    return map;
  }, [projects, tasks]);

  // Global summary numbers
  const totals = useMemo(() => {
    const allTasks = tasks.length;
    const done = tasks.filter((t) => t.status === 'done').length;
    const overdue = tasks.filter((t) => dueState(t)?.key === 'overdue').length;
    const inProgress = tasks.filter((t) => t.status === 'in_progress').length;
    return { allTasks, done, overdue, inProgress };
  }, [tasks]);

  if (projects.length === 0) {
    return (
      <div className="bp-page">
        <BoardHeader />
        <EmptyState
          icon="kanban"
          title="No projects yet"
          action={<Link to="/projects/new" className="btn btn-primary">Create a project</Link>}
        >
          Create your first project to start using the task board.
        </EmptyState>
      </div>
    );
  }

  return (
    <div className="bp-page">
      <BoardHeader />

      {/* Global stats bar */}
      <div className="bp-stats">
        {[
          { label: 'Total tasks', value: totals.allTasks, icon: 'list', color: '#6366f1' },
          { label: 'In progress', value: totals.inProgress, icon: 'activity', color: '#2563eb' },
          { label: 'Completed', value: totals.done, icon: 'check', color: '#059669' },
          { label: 'Overdue', value: totals.overdue, icon: 'alert', color: '#dc2626', warn: totals.overdue > 0 },
        ].map(({ label, value, icon, color, warn }) => (
          <div key={label} className={`bp-stat ${warn ? 'bp-stat-warn' : ''}`} style={{ '--stat-color': color }}>
            <span className="bp-stat-icon"><Icon name={icon} size={18} /></span>
            <div>
              <strong>{value}</strong>
              <span>{label}</span>
            </div>
          </div>
        ))}
      </div>

      {/* Project cards grid */}
      <div className="bp-grid">
        {projects.map((project) => {
          const s = stats.get(project.id);
          const sc = STATUS_COLOR[project.status] ?? STATUS_COLOR.planning;
          const brand = project.client?.brand_colors?.primary ?? '#e30613';

          return (
            <Link
              key={project.id}
              to={`/tasks/board/${project.id}`}
              className="bp-card"
              style={{ '--bp-brand': brand }}
              aria-label={`Open ${project.title} board`}
            >
              {/* Top accent line uses client brand color */}
              <span className="bp-card-accent" aria-hidden="true" />

              {/* Client + status row */}
              <div className="bp-card-top">
                <span className="bp-card-client">
                  <ClientAvatar client={project.client} size={28} />
                  <span>{project.client?.name ?? 'No client'}</span>
                </span>
                <span className="bp-card-status" style={{ background: sc.bg, color: sc.fg }}>
                  <span className="bp-status-dot" style={{ background: sc.dot }} />
                  {STATUS_LABEL[project.status] ?? project.status}
                </span>
              </div>

              {/* Project title */}
              <h2 className="bp-card-title">{project.title}</h2>

              {/* Progress bar */}
              <div className="bp-card-progress">
                <div className="bp-bar">
                  <span style={{ width: `${s.pct}%` }} />
                </div>
                <span className="bp-bar-label">{s.pct}% done</span>
              </div>

              {/* Task counts */}
              <div className="bp-card-counts">
                <span>
                  <strong>{s.todo}</strong> to do
                </span>
                <span>
                  <strong>{s.inProgress}</strong> in progress
                </span>
                <span>
                  <strong>{s.done}</strong> done
                </span>
                {s.overdue > 0 && (
                  <span className="bp-overdue">
                    <Icon name="alert" size={12} />
                    {s.overdue} overdue
                  </span>
                )}
              </div>

              {/* CTA row */}
              <div className="bp-card-foot">
                <span>{s.total} {s.total === 1 ? 'task' : 'tasks'}</span>
                <span className="bp-open">
                  Open board
                  <Icon name="arrowRight" size={15} />
                </span>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}

function BoardHeader() {
  return (
    <header className="bp-header">
      <div>
        <p className="eyebrow bp-eyebrow">Task Board</p>
        <h1>Boards</h1>
        <p className="muted">Pick a project to manage its tasks.</p>
      </div>
    </header>
  );
}
