// OWNER: Samuel – task W2-01. See docs/tasks/week-2/W2-01-samuel-task-board.md
//
// /tasks/board/:projectId – the Kanban board for one project.
//
// How the board works, in plain steps:
//   1. useProjectTasks() gives this project's tasks in board order.
//   2. Each column shows the tasks whose status matches it, after the search and person filters.
//   3. Dragging a card: dragover works out where the card would land (the drop marker),
//      drop calls moveTask() with the column and the position.
//   4. A card's "Move to" menu does the same without dragging (for phones and keyboards).
//   5. The quick-add box at the bottom of a column creates a task in that column.
//   6. Every change is shown at once and saved in the background by taskStore.js.

import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useProject } from '../../../m1-projects/store.js';
import { useTeam } from '../../../../shared/teamStore.js';
import Icon from '../../../../shared/ui/Icon.jsx';
import PersonAvatar from '../../../../shared/ui/PersonAvatar.jsx';
import { moveTask, createTask, updateTask, useProjectTasks } from '../../taskStore.js';
import { TASK_STATUSES, dueState } from '../../taskRules.js';
import DueDatePicker from '../../components/DueDatePicker.jsx';
import './BoardPage.css';

// Each column has its own colour, so the three can be told apart at a glance.
const COLUMN_STYLE = {
  todo: { accent: '#64748b', label: 'Waiting to start' },
  in_progress: { accent: '#2563eb', label: 'Being worked on' },
  done: { accent: '#059669', label: 'Finished' },
};

export default function BoardPage() {
  const { projectId } = useParams();
  const project = useProject(projectId);
  const tasks = useProjectTasks(projectId);
  const team = useTeam();

  const [personFilter, setPersonFilter] = useState(null); // null = everyone
  const [search, setSearch] = useState('');
  const [drafts, setDrafts] = useState({});
  const [draggedId, setDraggedId] = useState(null);
  const [drop, setDrop] = useState(null); // { status, beforeId }  beforeId null = end of column
  const [error, setError] = useState('');

  // Board numbers at the top.
  const stats = useMemo(() => {
    const done = tasks.filter((t) => t.status === 'done').length;
    return {
      total: tasks.length,
      done,
      percent: tasks.length ? Math.round((done / tasks.length) * 100) : 0,
      overdue: tasks.filter((t) => dueState(t)?.key === 'overdue').length,
      unassigned: tasks.filter((t) => !t.assignee_id).length,
    };
  }, [tasks]);

  // Only the cards that pass the search and person filters are drawn.
  const visible = (status) => {
    const q = search.trim().toLowerCase();
    return tasks.filter((task) => {
      if (task.status !== status) return false;
      if (q && !task.title.toLowerCase().includes(q)) return false;
      if (personFilter) return task.assignee_id === personFilter;
      return true;
    });
  };

  if (!project) {
    return (
      <main className="page board-page">
        <Link to="/tasks/board" className="board-back">
          <Icon name="arrowLeft" size={16} />
          Back to boards
        </Link>
        <section className="board-missing card">
          <h1>Project not found</h1>
          <p className="muted">It may have been deleted.</p>
        </section>
      </main>
    );
  }

  // Works out where a dragged card would land, based on the mouse position.
  // Returns the column index (counting all tasks in the column except the dragged one)
  // and the id of the card the new card would go in front of.
  function dropSpot(event, status) {
    const cards = Array.from(event.currentTarget.querySelectorAll('[data-task-id]'));
    const others = tasks.filter((t) => t.status === status && t.id !== draggedId);

    for (const card of cards) {
      const id = card.dataset.taskId;
      if (id === draggedId) continue;
      const rect = card.getBoundingClientRect();
      if (event.clientY < rect.top + rect.height / 2) {
        return { index: others.findIndex((t) => t.id === id), beforeId: id };
      }
    }
    return { index: others.length, beforeId: null };
  }

  function handleDragOver(event, status) {
    event.preventDefault();
    if (!draggedId) return;
    const spot = dropSpot(event, status);
    setDrop({ status, beforeId: spot.beforeId, index: spot.index });
  }

  function handleDrop(event, status) {
    event.preventDefault();
    const id = draggedId || event.dataTransfer.getData('text/plain');
    if (!id) return;
    const spot = dropSpot(event, status);
    try {
      moveTask(id, status, spot.index);
      setError('');
    } catch (err) {
      setError(err.message || 'Could not move the task.');
    } finally {
      setDraggedId(null);
      setDrop(null);
    }
  }

  function addTask(event, status) {
    event.preventDefault();
    const title = (drafts[status] ?? '').trim();
    if (!title) return;
    try {
      createTask({ project_id: projectId, title, assignee_id: null, status, due_date: null });
      setDrafts((current) => ({ ...current, [status]: '' }));
      setError('');
    } catch (err) {
      setError(err.message || 'Could not create the task.');
    }
  }

  function moveFromMenu(task, status) {
    try {
      moveTask(task.id, status);
      setError('');
    } catch (err) {
      setError(err.message);
    }
  }

  const filtering = Boolean(search) || personFilter !== null;

  return (
    <main className="page board-page">
      <Link to="/tasks/board" className="board-back">
        <Icon name="arrowLeft" size={16} />
        Back to boards
      </Link>

      <header className="board-header">
        <div className="board-title">
          <p className="eyebrow">{project.client?.name ?? 'No client'}</p>
          <h1>{project.title}</h1>
          <Link to={`/projects/${project.id}`} className="board-project-link">
            Open project <Icon name="arrowRight" size={14} />
          </Link>
        </div>

        <div className="board-stats" aria-label="Board summary">
          <div className="board-stat">
            <strong>{stats.total}</strong>
            <span>tasks</span>
          </div>
          <div className="board-stat board-stat-progress">
            <div className="board-progress" aria-hidden="true"><span style={{ width: `${stats.percent}%` }} /></div>
            <span>{stats.percent}% done</span>
          </div>
          <div className={`board-stat ${stats.overdue ? 'is-late' : ''}`}>
            <strong>{stats.overdue}</strong>
            <span>overdue</span>
          </div>
          <div className="board-stat">
            <strong>{stats.unassigned}</strong>
            <span>unassigned</span>
          </div>
        </div>
      </header>

      <section className="board-toolbar" aria-label="Find and filter tasks">
        <label className="board-search">
          <Icon name="search" size={16} />
          <input
            type="search"
            placeholder="Find a task"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Find a task"
          />
        </label>

        {team.length > 0 && (
          <div className="board-people" role="group" aria-label="Show tasks for">
            <button
              type="button"
              className={`board-person ${personFilter === null ? 'is-selected' : ''}`}
              onClick={() => setPersonFilter(null)}
            >
              Everyone
            </button>
            {team.map((person) => (
              <button
                key={person.id}
                type="button"
                className={`board-person ${personFilter === person.id ? 'is-selected' : ''}`}
                aria-pressed={personFilter === person.id}
                title={`Show ${person.display_name}'s tasks`}
                onClick={() => setPersonFilter((current) => (current === person.id ? null : person.id))}
              >
                <PersonAvatar person={person} size={24} />
                <span>{person.display_name.split(' ')[0]}</span>
              </button>
            ))}
          </div>
        )}

        {filtering && (
          <button type="button" className="board-clear" onClick={() => { setSearch(''); setPersonFilter(null); }}>
            Clear filters
          </button>
        )}
      </section>

      {error && (
        <div className="alert alert-error board-alert" role="alert">
          <Icon name="alert" size={18} />
          <span>{error}</span>
        </div>
      )}

      <section className="board-columns" aria-label="Project task board">
        {TASK_STATUSES.map((status) => {
          const cards = visible(status.value);
          const style = COLUMN_STYLE[status.value];
          const columnTotal = tasks.filter((t) => t.status === status.value).length;
          const isOver = drop?.status === status.value;

          return (
            <section
              key={status.value}
              className={`board-column ${isOver ? 'is-over' : ''}`}
              style={{ '--accent': style.accent }}
              onDragOver={(event) => handleDragOver(event, status.value)}
              onDragLeave={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget)) setDrop(null);
              }}
              onDrop={(event) => handleDrop(event, status.value)}
            >
              <header className="board-column-head">
                <span className="board-column-dot" aria-hidden="true" />
                <div>
                  <h2>{status.label}</h2>
                  <span className="board-column-note">{style.label}</span>
                </div>
                <span className="board-count">{columnTotal}</span>
              </header>

              <div className="board-cards">
                {cards.length === 0 && (
                  <p className="board-empty">
                    {columnTotal === 0 ? 'No tasks here' : 'No tasks match the filters'}
                  </p>
                )}

                {cards.map((task) => (
                  <div key={task.id}>
                    {isOver && drop.beforeId === task.id && <div className="board-marker" />}
                    <article
                      data-task-id={task.id}
                      className={`board-card ${draggedId === task.id ? 'is-dragging' : ''}`}
                      draggable
                      onDragStart={(event) => {
                        setDraggedId(task.id);
                        event.dataTransfer.effectAllowed = 'move';
                        event.dataTransfer.setData('text/plain', task.id);
                      }}
                      onDragEnd={() => {
                        setDraggedId(null);
                        setDrop(null);
                      }}
                    >
                      <div className="board-card-top">
                        <Link to={`/tasks/${task.id}`} className="board-card-title" draggable={false}>
                          {task.title}
                        </Link>
                        <label className="board-move">
                          <span className="sr-only">Move "{task.title}" to</span>
                          <select
                            value={task.status}
                            onChange={(e) => moveFromMenu(task, e.target.value)}
                            aria-label={`Move ${task.title} to`}
                          >
                            {TASK_STATUSES.map((s) => (
                              <option key={s.value} value={s.value}>{s.label}</option>
                            ))}
                          </select>
                        </label>
                      </div>

                      <div className="board-card-foot">
                        <span className="board-card-person">
                          <PersonAvatar person={task.assignee} size={24} />
                          <span>{task.assignee?.display_name ?? 'Unassigned'}</span>
                        </span>
                        <DueDatePicker
                          task={task}
                          onSave={(date) => {
                            try {
                              updateTask(task.id, {
                                title: task.title,
                                status: task.status,
                                assignee_id: task.assignee_id,
                                due_date: date,
                              });
                            } catch (err) {
                              setError(err.message);
                            }
                          }}
                        />
                      </div>
                    </article>
                  </div>
                ))}

                {isOver && drop.beforeId === null && <div className="board-marker" />}
              </div>

              <form className="board-add" onSubmit={(event) => addTask(event, status.value)}>
                <Icon name="plus" size={15} />
                <input
                  aria-label={`New task in ${status.label}`}
                  placeholder="Add a task"
                  value={drafts[status.value] ?? ''}
                  onChange={(event) => setDrafts((current) => ({ ...current, [status.value]: event.target.value }))}
                />
              </form>
            </section>
          );
        })}
      </section>

      <p className="board-hint">Tip: drag a card to another column, or use its menu to move it.</p>
    </main>
  );
}
