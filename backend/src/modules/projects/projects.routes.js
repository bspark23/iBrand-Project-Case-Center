// Projects: one job for one client.
//
//   POST   /api/projects                    create
//   PATCH  /api/projects/:id                change details or status
//   POST   /api/projects/:id/publish        show in the Case Library (only when delivered)
//   POST   /api/projects/:id/unpublish      take out of the Case Library
//   DELETE /api/projects/:id                delete the project and everything inside it
//
// Rules (also checked in the app, but the server is the one that must enforce them):
//   1. Only a delivered project can be published.
//   2. is_published and published_at always change together.
//   3. A published project must stay delivered.
//   4. The end date can't be before the start date.

import { Router } from 'express';
import { db } from '../../db/database.js';
import { projectOut } from '../../db/mappers.js';
import { HttpError } from '../../utils/httpError.js';
import { newId, nowIso, text, oneOf, dateText, requireUuid } from '../../utils/validate.js';
import { removeMediaFiles } from '../media/media.routes.js';

export const PROJECT_TYPES = ['event', 'livestream', 'brand_film', 'documentary'];
export const PROJECT_STATUSES = ['planning', 'active', 'delivered', 'archived'];

export const listProjects = () =>
  db.prepare('SELECT * FROM projects ORDER BY created_at DESC').all().map(projectOut);

export function findProject(id) {
  const row = db.prepare('SELECT * FROM projects WHERE id = ?').get(id);
  if (!row) throw new HttpError(404, 'NOT_FOUND', 'Project not found. It may have been deleted.');
  return row;
}

function readProject(body) {
  const values = {
    client_id: requireUuid(body.client_id, 'Client'),
    title: text(body.title, 'Title', { max: 120 }),
    type: oneOf(body.type, PROJECT_TYPES, 'project type'),
    status: oneOf(body.status, PROJECT_STATUSES, 'status'),
    start_date: dateText(body.start_date, 'Start date'),
    end_date: dateText(body.end_date, 'End date'),
  };

  if (!db.prepare('SELECT id FROM clients WHERE id = ?').get(values.client_id)) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'Pick a client that exists.');
  }
  if (values.end_date < values.start_date) {
    throw new HttpError(400, 'VALIDATION_ERROR', "End date can't be before the start date.");
  }
  return values;
}

const router = Router();

router.post('/projects', (req, res) => {
  const values = readProject(req.body);
  const id = newId(req.body.id);
  const now = nowIso();

  db.prepare(
    `INSERT INTO projects (id, client_id, title, type, status, start_date, end_date,
       is_published, published_at, created_by, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, 0, NULL, NULL, ?, ?)`
  ).run(id, values.client_id, values.title, values.type, values.status, values.start_date, values.end_date, now, now);

  res.status(201).json(projectOut(findProject(id)));
});

router.patch('/projects/:id', (req, res) => {
  const id = requireUuid(req.params.id, 'Project');
  const existing = findProject(id);
  const values = readProject(req.body);

  if (existing.is_published && values.status !== 'delivered') {
    throw new HttpError(409, 'CONFLICT', 'A published project must stay Delivered.');
  }

  db.prepare(
    `UPDATE projects SET client_id = ?, title = ?, type = ?, status = ?, start_date = ?, end_date = ?, updated_at = ?
     WHERE id = ?`
  ).run(values.client_id, values.title, values.type, values.status, values.start_date, values.end_date, nowIso(), id);

  res.json(projectOut(findProject(id)));
});

router.post('/projects/:id/publish', (req, res) => {
  const id = requireUuid(req.params.id, 'Project');
  const project = findProject(id);

  if (project.is_published) throw new HttpError(409, 'CONFLICT', 'Already published.');
  if (project.status !== 'delivered') {
    throw new HttpError(409, 'CONFLICT', `Only delivered projects can be published. This one is ${project.status}.`);
  }

  const now = nowIso();
  db.prepare('UPDATE projects SET is_published = 1, published_at = ?, updated_at = ? WHERE id = ?').run(now, now, id);
  res.json(projectOut(findProject(id)));
});

router.post('/projects/:id/unpublish', (req, res) => {
  const id = requireUuid(req.params.id, 'Project');
  const project = findProject(id);
  if (!project.is_published) throw new HttpError(409, 'CONFLICT', 'This project is not published.');

  db.prepare('UPDATE projects SET is_published = 0, published_at = NULL, updated_at = ? WHERE id = ?').run(nowIso(), id);
  res.json(projectOut(findProject(id)));
});

router.delete('/projects/:id', (req, res) => {
  const id = requireUuid(req.params.id, 'Project');
  findProject(id);

  // Files on disk are not removed by the database, so remove them first.
  removeMediaFiles(id);
  db.prepare("DELETE FROM share_links WHERE target_id = ?").run(id);
  // Tasks, equipment and media rows are removed automatically (ON DELETE CASCADE).
  db.prepare('DELETE FROM projects WHERE id = ?').run(id);

  res.status(204).end();
});

export default router;
