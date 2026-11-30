// OWNER: Lead – Team page.
//
// The page is a roster of everyone who can be given work.
//   - Cards show each person's role, email and workload (open and overdue tasks).
//   - Clicking a card opens a side panel with their details and their open tasks.
//   - The same panel is used to add a person and to edit one, so the flow stays the same.
//
// Data comes from the shared team store and the task store. Nothing is saved here directly.

import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import Icon from '../../shared/ui/Icon.jsx';
import EmptyState from '../../shared/ui/EmptyState.jsx';
import Drawer from '../../shared/ui/Drawer.jsx';
import ConfirmDialog from '../../shared/ui/ConfirmDialog.jsx';
import PersonAvatar from '../../shared/ui/PersonAvatar.jsx';
import {
  useTeam, addTeamMember, updateTeamMember, removeTeamMember, validateTeamMember, TEAM_ROLES, roleLabel, NAME_MAX,
} from '../../shared/teamStore.js';
import { useTasks } from '../m2-task-board/taskStore.js';
import { dueState } from '../m2-task-board/taskRules.js';
import DueLabel from '../m2-task-board/components/DueLabel.jsx';
import './team.css';

// What each role can do, shown under the role picker so the choice is clear.
const ROLE_HINTS = {
  intern: 'Works on assigned tasks and uploads files.',
  staff: 'Runs projects, clients and tasks day to day.',
  admin: 'Everything, including publishing case studies.',
};

export default function TeamPage() {
  const team = useTeam();
  const tasks = useTasks();
  const [roleFilter, setRoleFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [panel, setPanel] = useState(null); // null | { mode: 'new' } | { mode: 'view' | 'edit', id }
  const [removing, setRemoving] = useState(null);
  const [notice, setNotice] = useState(null);
  const [error, setError] = useState(null);

  // Workload for each person, worked out once per change to the tasks or the team.
  const workload = useMemo(() => {
    const map = new Map();
    team.forEach((m) => map.set(m.id, { open: 0, overdue: 0, done: 0, projects: new Set(), openTasks: [] }));
    tasks.forEach((t) => {
      const entry = t.assignee_id && map.get(t.assignee_id);
      if (!entry) return;
      if (t.status === 'done') {
        entry.done += 1;
        return;
      }
      entry.open += 1;
      entry.projects.add(t.project_id);
      entry.openTasks.push(t);
      if (dueState(t)?.key === 'overdue') entry.overdue += 1;
    });
    return map;
  }, [team, tasks]);

  const counts = useMemo(() => {
    const c = { all: team.length, intern: 0, staff: 0, admin: 0 };
    team.forEach((m) => { c[m.role] = (c[m.role] ?? 0) + 1; });
    return c;
  }, [team]);

  const visible = team.filter((m) => {
    if (roleFilter !== 'all' && m.role !== roleFilter) return false;
    const q = query.trim().toLowerCase();
    return !q || m.display_name.toLowerCase().includes(q) || m.email.toLowerCase().includes(q);
  });

  const openMember = panel?.id ? team.find((m) => m.id === panel.id) : null;

  function closePanel() {
    setPanel(null);
    setError(null);
  }

  function remove() {
    try {
      removeTeamMember(removing.id);
      setNotice(`${removing.display_name} was removed. Their tasks are now unassigned.`);
    } catch (err) {
      setError(err.message);
    }
    setRemoving(null);
    closePanel();
  }

  return (
    <div className="page team-page">
      <header className="team-hero">
        <div>
          <p className="eyebrow">Internal Desk</p>
          <h1>Team</h1>
          <p className="team-hero-text">
            The people who take on work. Give anyone on this list a task from the Task Board.
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setPanel({ mode: 'new' })}>
          <Icon name="plus" size={16} />
          Add person
        </button>
      </header>

      <section className="team-roles" aria-label="Filter by role">
        {[{ value: 'all', label: 'Everyone' }, ...TEAM_ROLES].map((role) => (
          <button
            key={role.value}
            type="button"
            className={`role-chip ${roleFilter === role.value ? 'is-active' : ''}`}
            onClick={() => setRoleFilter(role.value)}
            aria-pressed={roleFilter === role.value}
          >
            {role.label}
            <span>{counts[role.value] ?? 0}</span>
          </button>
        ))}

        <label className="team-search">
          <Icon name="search" size={16} />
          <input
            type="search"
            placeholder="Search by name or email"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Search team"
          />
        </label>
      </section>

      {notice && (
        <div className="alert alert-success" role="status">
          <Icon name="check" size={18} />
          <span>{notice}</span>
          <button type="button" className="alert-close" onClick={() => setNotice(null)} aria-label="Dismiss">
            <Icon name="x" size={16} />
          </button>
        </div>
      )}
      {error && (
        <div className="alert alert-error" role="alert">
          <Icon name="alert" size={18} />
          <span>{error}</span>
        </div>
      )}

      {team.length === 0 ? (
        <EmptyState
          icon="users"
          title="No one on the team yet"
          action={
            <button type="button" className="btn btn-primary" onClick={() => setPanel({ mode: 'new' })}>
              <Icon name="plus" size={16} />
              Add the first person
            </button>
          }
        >
          Add the staff and interns who work on projects. You can give them tasks once they're here.
        </EmptyState>
      ) : visible.length === 0 ? (
        <EmptyState icon="search" title="No one matches" action={<button type="button" className="btn" onClick={() => { setQuery(''); setRoleFilter('all'); }}>Clear filters</button>}>
          Try a different name, or pick Everyone.
        </EmptyState>
      ) : (
        <ul className="team-grid">
          {visible.map((m) => {
            const w = workload.get(m.id);
            return (
              <li key={m.id}>
                <button type="button" className={`pass role-${m.role}`} onClick={() => setPanel({ mode: 'view', id: m.id })}>
                  <span className="pass-strip" aria-hidden="true" />
                  <span className="pass-top">
                    <PersonAvatar person={m} size={52} />
                    <span className="pass-id">
                      <strong>{m.display_name}</strong>
                      <span className="muted">{m.email}</span>
                    </span>
                  </span>
                  <span className="pass-meta">
                    <span className={`role-pill role-pill-${m.role}`}>{roleLabel(m.role)}</span>
                    <span className="muted">{w.projects.size} {w.projects.size === 1 ? 'project' : 'projects'}</span>
                  </span>
                  <span className="pass-load">
                    <span><strong>{w.open}</strong> open</span>
                    <span className={w.overdue ? 'is-late' : ''}><strong>{w.overdue}</strong> overdue</span>
                    <span><strong>{w.done}</strong> done</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <Drawer
        open={Boolean(panel)}
        onClose={closePanel}
        subtitle={panel?.mode === 'new' ? 'New team member' : openMember ? roleLabel(openMember.role) : ''}
        title={panel?.mode === 'new' ? 'Add a person' : openMember?.display_name ?? 'Person not found'}
        footer={panel?.mode === 'view' && openMember ? (
          <>
            <button type="button" className="btn btn-danger-quiet" onClick={() => setRemoving(openMember)}>
              <Icon name="trash" size={16} />
              Remove
            </button>
            <button type="button" className="btn btn-primary" onClick={() => setPanel({ mode: 'edit', id: openMember.id })}>
              <Icon name="edit" size={16} />
              Edit details
            </button>
          </>
        ) : null}
      >
        {panel?.mode === 'new' && (
          <MemberForm key="new" onDone={(text) => { setNotice(text); closePanel(); }} onCancel={closePanel} />
        )}
        {panel?.mode === 'edit' && openMember && (
          <MemberForm
            key={openMember.id}
            member={openMember}
            onDone={(text) => { setNotice(text); setPanel({ mode: 'view', id: openMember.id }); }}
            onCancel={() => setPanel({ mode: 'view', id: openMember.id })}
          />
        )}
        {panel?.mode === 'view' && openMember && (
          <MemberDetails member={openMember} work={workload.get(openMember.id)} />
        )}
        {panel && panel.mode !== 'new' && !openMember && (
          <p className="muted">This person was removed.</p>
        )}
      </Drawer>

      <ConfirmDialog
        open={Boolean(removing)}
        tone="danger"
        icon="trash"
        title={`Remove ${removing?.display_name}?`}
        confirmLabel="Remove"
        onConfirm={remove}
        onCancel={() => setRemoving(null)}
      >
        Their tasks stay on the board, but show as Unassigned.
      </ConfirmDialog>
    </div>
  );
}

// The details view inside the side panel.
function MemberDetails({ member, work }) {
  // Sort a copy, so the shared list is not changed by the screen.
  const open = [...work.openTasks].sort((a, b) => (a.due_date ?? '9').localeCompare(b.due_date ?? '9'));
  return (
    <div className="member-details">
      <div className="member-card">
        <PersonAvatar person={member} size={72} />
        <div>
          <span className={`role-pill role-pill-${member.role}`}>{roleLabel(member.role)}</span>
          <a className="member-mail" href={`mailto:${member.email}`}>{member.email}</a>
        </div>
      </div>

      <div className="member-numbers">
        <div><strong>{work.open}</strong><span>Open</span></div>
        <div className={work.overdue ? 'is-late' : ''}><strong>{work.overdue}</strong><span>Overdue</span></div>
        <div><strong>{work.done}</strong><span>Done</span></div>
        <div><strong>{work.projects.size}</strong><span>Projects</span></div>
      </div>

      <h3 className="member-subhead">Open tasks</h3>
      {open.length === 0 ? (
        <p className="muted">Nothing open right now.</p>
      ) : (
        <ul className="member-tasks">
          {open.map((task) => (
            <li key={task.id}>
              <Link to={`/tasks/${task.id}`} className="member-task">
                <span className="member-task-title">{task.title}</span>
                <span className="muted">{task.project?.title}</span>
                <DueLabel task={task} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// Add or edit a person. Same fields and styles as the rest of the app.
function MemberForm({ member, onDone, onCancel }) {
  const isEdit = Boolean(member);
  const [values, setValues] = useState({
    display_name: member?.display_name ?? '',
    email: member?.email ?? '',
    role: member?.role ?? 'intern',
  });
  const [tried, setTried] = useState(false);
  const [error, setError] = useState(null);

  const errors = validateTeamMember(values, { editingId: member?.id });
  const show = (name) => (tried ? errors[name] : undefined);
  const set = (name) => (e) => setValues((v) => ({ ...v, [name]: e.target.value }));

  function submit(e) {
    e.preventDefault();
    setTried(true);
    if (Object.keys(errors).length) return;
    try {
      const saved = isEdit ? updateTeamMember(member.id, values) : addTeamMember(values);
      onDone(isEdit ? 'Changes saved.' : `${saved.display_name} was added to the team.`);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <form className="member-form" onSubmit={submit} noValidate id="member-form">
      <div className={`field ${show('display_name') ? 'has-error' : ''}`}>
        <div className="field-label">
          <label htmlFor="member-name">Full name</label>
          <span className="field-counter">{values.display_name.trim().length}/{NAME_MAX}</span>
        </div>
        <input id="member-name" className="input" maxLength={NAME_MAX + 10} value={values.display_name} onChange={set('display_name')} aria-invalid={Boolean(show('display_name'))} />
        {show('display_name') && <p className="field-error">{show('display_name')}</p>}
      </div>

      <div className={`field ${show('email') ? 'has-error' : ''}`}>
        <div className="field-label"><label htmlFor="member-email">Email</label></div>
        <input id="member-email" className="input" type="email" placeholder="name@ibrand.com" value={values.email} onChange={set('email')} aria-invalid={Boolean(show('email'))} />
        {show('email') && <p className="field-error">{show('email')}</p>}
      </div>

      <fieldset className="field">
        <legend>Role</legend>
        <div className="role-picker">
          {TEAM_ROLES.map((r) => (
            <label key={r.value} className={`role-option ${values.role === r.value ? 'is-selected' : ''}`}>
              <input type="radio" name="role" value={r.value} checked={values.role === r.value} onChange={set('role')} />
              <strong>{r.label}</strong>
              <span>{ROLE_HINTS[r.value]}</span>
            </label>
          ))}
        </div>
      </fieldset>

      {error && (
        <div className="alert alert-error" role="alert">
          <Icon name="alert" size={18} />
          <span>{error}</span>
        </div>
      )}

      <div className="member-form-actions">
        <button type="button" className="btn" onClick={onCancel}>Cancel</button>
        <button type="submit" className="btn btn-primary">
          <Icon name="check" size={16} />
          {isEdit ? 'Save changes' : 'Add person'}
        </button>
      </div>
    </form>
  );
}
