// Tasks: the jobs on each project's board.
//
//   POST   /api/projects/:id/tasks   add a task to a project
//   PATCH  /api/tasks/:id            change one task
//   DELETE /api/tasks/:id            delete one task
//   POST   /api/tasks/reorder        move several tasks at once (drag and drop)
//
// Each board column is numbered 0, 1, 2 ... (the `position`). When a card moves,
// the app works out the new numbers and sends them all in one reorder request.
// The whole reorder is saved together or not at all.

import { Router } from 'express';
import { db } from '../../db/database.js';
import { taskOut } from '../../db/mappers.js';
import { HttpError } from '../../utils/httpError.js';
import { newId, nowIso, text, oneOf, dateText, requireUuid, invalid } from '../../utils/validate.js';
import { findProject } from '../projects/projects.routes.js';

export const TASK_STATUSES = ['todo', 'in_progress', 'done'];

export const listTasks = () =>
  db.prepare('SELECT * FROM tasks ORDER BY status, position').all().map(taskOut);

function findTask(id) {
  const row = db.prepare('SELECT * FROM tasks WHERE id = ?').get(id);
  if (!row) throw new HttpError(404, 'NOT_FOUND', 'Task not found. It may have been deleted.');
  return row;
}

// Empty assignee is allowed (unassigned). Otherwise the person must be on the team.
function readAssignee(value) {
  if (!value) return null;
  requireUuid(value, 'Person');
  if (!db.prepare('SELECT id FROM team_members WHERE id = ?').get(value)) {
    throw invalid('This person is no longer on the team.');
  }
  return value.toLowerCase();
}

function readTask(body) {
  return {
    title: text(body.title, 'Task title', { max: 120 }),
    status: oneOf(body.status ?? 'todo', TASK_STATUSES, 'status'),
    due_date: dateText(body.due_date, 'Due date', { required: false }),
    assignee_id: readAssignee(body.assignee_id),
  };
}

const router = Router();

router.post('/projects/:id/tasks', (req, res) => {
  const projectId = requireUuid(req.params.id, 'Project');
  findProject(projectId);
  const values = readTask(req.body);

  // A new task goes to the bottom of its column unless a position is given.
  const { next } = db
    .prepare('SELECT COUNT(*) AS next FROM tasks WHERE project_id = ? AND status = ?')
    .get(projectId, values.status);
  const position = Number.isInteger(req.body.position) ? req.body.position : next;

  const id = newId(req.body.id);
  const now = nowIso();
  db.prepare(
    `INSERT INTO tasks (id, project_id, assignee_id, title, status, due_date, position, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(id, projectId, values.assignee_id, values.title, values.status, values.due_date, position, now, now);

  res.status(201).json(taskOut(findTask(id)));
});

router.patch('/tasks/:id', (req, res) => {
  const id = requireUuid(req.params.id, 'Task');
  const existing = findTask(id);
  const values = readTask(req.body);
  const position = Number.isInteger(req.body.position) ? req.body.position : existing.position;

  db.prepare(
    `UPDATE tasks SET title = ?, status = ?, due_date = ?, assignee_id = ?, position = ?, updated_at = ?
     WHERE id = ?`
  ).run(values.title, values.status, values.due_date, values.assignee_id, position, nowIso(), id);

  res.json(taskOut(findTask(id)));
});

router.delete('/tasks/:id', (req, res) => {
  const id = requireUuid(req.params.id, 'Task');
  findTask(id);
  db.prepare('DELETE FROM tasks WHERE id = ?').run(id);
  res.status(204).end();
});

// Body: { changes: [{ id, status, position }, ...] }
router.post('/tasks/reorder', (req, res) => {
  const changes = Array.isArray(req.body.changes) ? req.body.changes : [];
  if (changes.length === 0) return res.json({ updated: 0 });
  if (changes.length > 500) throw invalid('Too many tasks to move at once.');

  const update = db.prepare('UPDATE tasks SET status = ?, position = ?, updated_at = ? WHERE id = ?');
  const now = nowIso();

  db.exec('BEGIN');
  try {
    for (const change of changes) {
      const id = requireUuid(change.id, 'Task');
      const status = oneOf(change.status, TASK_STATUSES, 'status');
      if (!Number.isInteger(change.position) || change.position < 0) throw invalid('Position must be 0 or more.');

      const result = update.run(status, change.position, now, id);
      if (result.changes !== 1) throw new HttpError(404, 'NOT_FOUND', 'A task in this move no longer exists.');
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  res.json({ updated: changes.length });
});

export default router;
