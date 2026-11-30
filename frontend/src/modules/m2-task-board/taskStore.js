// Tasks on every project's board.
//
// Reading (React hooks, they update by themselves):
//   useTasks()                 every task, each with .project and .assignee
//   useProjectTasks(projectId) one project's tasks, in board order
//   useTask(id)                one task with .project and .assignee, or null
//
// Changing (each throws an Error with a readable message if a rule blocks it):
//   createTask(values)               -> new task
//   updateTask(id, values)           -> updated task
//   moveTask(id, toStatus, toIndex)  -> moves a card (drag and drop); other cards shift to make room
//   deleteTask(id)
//
// Column positions: inside each column the tasks are numbered 0, 1, 2 ...
// When a card moves, every card whose number changed is sent to the server in one
// request, so the board stays in order even after a refresh.

import { useMemo } from 'react';
import { useData, getData, commit } from '../../shared/dataStore.js';
import { api } from '../../shared/api.js';
import { newId, nowIso } from '../../shared/ids.js';
import { useProjects, getProjects } from '../m1-projects/store.js';
import { useTeam, getTeam } from '../../shared/teamStore.js';
import { TASK_STATUSES, validateTask } from './taskRules.js';

const byPosition = (a, b) => a.position - b.position;
const statusOrder = (status) => TASK_STATUSES.findIndex((s) => s.value === status);

// Adds .project and .assignee to each task. Tasks whose project is gone are hidden.
function useJoined(list) {
  const projects = useProjects();
  const team = useTeam();
  return useMemo(() => {
    const projectById = new Map(projects.map((p) => [p.id, p]));
    const memberById = new Map(team.map((m) => [m.id, m]));
    return list
      .filter((t) => projectById.has(t.project_id))
      .map((t) => ({
        ...t,
        project: projectById.get(t.project_id),
        assignee: memberById.get(t.assignee_id) ?? null,
      }));
  }, [list, projects, team]);
}

// ---------- Reading ----------

export function useTasks() {
  const { tasks } = useData();
  return useJoined(tasks);
}

export function useProjectTasks(projectId) {
  const { tasks } = useData();
  const own = useMemo(
    () =>
      tasks
        .filter((t) => t.project_id === projectId)
        .sort((a, b) => statusOrder(a.status) - statusOrder(b.status) || byPosition(a, b)),
    [tasks, projectId]
  );
  return useJoined(own);
}

export function useTask(id) {
  const { tasks } = useData();
  const one = useMemo(() => tasks.filter((t) => t.id === id), [tasks, id]);
  return useJoined(one)[0] ?? null;
}

// ---------- Helpers ----------

function checkOrThrow(values) {
  const errors = validateTask(values, { projects: getProjects(), team: getTeam() });
  const first = Object.values(errors)[0];
  if (first) throw new Error(first);
}

function clean(values) {
  return {
    title: values.title.trim().replace(/\s+/g, ' '),
    status: values.status,
    due_date: values.due_date || null,
    assignee_id: values.assignee_id || null,
  };
}

// Gives the tasks in one column the numbers 0, 1, 2 ... in their current order.
function renumberColumn(list, projectId, status) {
  const column = list.filter((t) => t.project_id === projectId && t.status === status).sort(byPosition);
  const numbers = new Map(column.map((t, index) => [t.id, index]));
  return list.map((t) => (numbers.has(t.id) ? { ...t, position: numbers.get(t.id) } : t));
}

// The tasks whose column or number changed, in the form the server expects.
function changedRows(before, after) {
  const previous = new Map(before.map((t) => [t.id, t]));
  return after
    .filter((t) => {
      const old = previous.get(t.id);
      return old && (old.status !== t.status || old.position !== t.position);
    })
    .map((t) => ({ id: t.id, status: t.status, position: t.position }));
}

// Takes a card out and puts it back at a new spot. Returns the whole new task list.
function placeTask(list, id, toStatus, toIndex) {
  const task = list.find((t) => t.id === id);
  const others = list.filter((t) => t.id !== id);

  const column = others.filter((t) => t.project_id === task.project_id && t.status === toStatus).sort(byPosition);
  const index = Math.max(0, Math.min(Number.isInteger(toIndex) ? toIndex : column.length, column.length));
  column.splice(index, 0, { ...task, status: toStatus });

  const numbers = new Map(column.map((t, i) => [t.id, { ...t, position: i }]));
  let next = others.map((t) => numbers.get(t.id) ?? t);
  next = [...next, numbers.get(id)];

  if (task.status !== toStatus) next = renumberColumn(next, task.project_id, task.status);
  return next.map((t) => (t.id === id && task.status !== toStatus ? { ...t, updated_at: nowIso() } : t));
}

// ---------- Changing ----------

export function createTask(values) {
  checkOrThrow(values);
  const data = clean(values);
  const state = getData();
  const column = state.tasks.filter((t) => t.project_id === values.project_id && t.status === data.status);

  const now = nowIso();
  const task = {
    id: newId(),
    project_id: values.project_id,
    ...data,
    position: column.length, // bottom of the column
    created_at: now,
    updated_at: now,
  };
  commit({ tasks: [...state.tasks, task] }, () => api.post(`/api/projects/${task.project_id}/tasks`, task));
  return task;
}

export function updateTask(id, values) {
  const existing = getData().tasks.find((t) => t.id === id);
  if (!existing) throw new Error('Task not found. It may have been deleted.');
  checkOrThrow({ ...values, project_id: existing.project_id });

  const data = clean(values);
  const moved = data.status !== existing.status;
  const updated = { ...existing, ...data, updated_at: nowIso() };

  // A change of column puts the task at the bottom of its new column and closes the gap it left.
  let next = getData().tasks.map((t) => (t.id === id ? updated : t));
  if (moved) {
    const numbers = next.filter((t) => t.project_id === existing.project_id && t.status === data.status && t.id !== id);
    updated.position = numbers.length;
    next = next.map((t) => (t.id === id ? updated : t));
    next = renumberColumn(next, existing.project_id, existing.status);
  }

  const reorder = changedRows(getData().tasks, next).filter((row) => row.id !== id);
  commit({ tasks: next }, async () => {
    await api.patch(`/api/tasks/${id}`, { ...data, position: updated.position });
    if (reorder.length) await api.post('/api/tasks/reorder', { changes: reorder });
  });
  return updated;
}

// For drag and drop. Puts the task in column `toStatus` at position `toIndex` (0 = top).
export function moveTask(id, toStatus, toIndex) {
  const before = getData().tasks;
  const task = before.find((t) => t.id === id);
  if (!task) throw new Error('Task not found. It may have been deleted.');
  if (!TASK_STATUSES.some((s) => s.value === toStatus)) throw new Error('Unknown column.');

  const next = placeTask(before, id, toStatus, toIndex);
  const rows = changedRows(before, next);
  commit({ tasks: next }, () => api.post('/api/tasks/reorder', { changes: rows }));
  return next.find((t) => t.id === id);
}

export function deleteTask(id) {
  const before = getData().tasks;
  const task = before.find((t) => t.id === id);
  if (!task) throw new Error('Task not found. It may have been deleted.');

  const without = before.filter((t) => t.id !== id);
  const next = renumberColumn(without, task.project_id, task.status);
  const rows = changedRows(without, next);
  commit({ tasks: next }, async () => {
    await api.delete(`/api/tasks/${id}`);
    if (rows.length) await api.post('/api/tasks/reorder', { changes: rows });
  });
}
