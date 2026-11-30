// Team: the people who can be assigned tasks.
// There are no passwords or logins yet (that comes with P1-A02).
//
//   POST   /api/team        add a person
//   PATCH  /api/team/:id    change a person
//   DELETE /api/team/:id    remove a person (their tasks stay, unassigned)

import { Router } from 'express';
import { db } from '../../db/database.js';
import { teamOut } from '../../db/mappers.js';
import { HttpError } from '../../utils/httpError.js';
import { newId, nowIso, text, oneOf, requireUuid, invalid } from '../../utils/validate.js';

export const TEAM_ROLES = ['intern', 'staff', 'admin'];
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const listTeam = () =>
  db.prepare('SELECT * FROM team_members ORDER BY display_name COLLATE NOCASE').all().map(teamOut);

function findMember(id) {
  const row = db.prepare('SELECT * FROM team_members WHERE id = ?').get(id);
  if (!row) throw new HttpError(404, 'NOT_FOUND', 'Team member not found.');
  return row;
}

function readMember(body, exceptId = '') {
  const email = text(body.email, 'Email', { max: 120 }).toLowerCase();
  if (!EMAIL.test(email)) throw invalid('Enter a valid email, like name@ibrand.com.');

  const clash = db.prepare('SELECT id FROM team_members WHERE email = ? AND id <> ?').get(email, exceptId);
  if (clash) throw new HttpError(409, 'CONFLICT', 'Someone on the team already uses this email.');

  return {
    display_name: text(body.display_name, 'Name', { max: 60 }),
    email,
    job_title: text(body.job_title, 'Job title', { max: 80, required: false }),
    role: oneOf(body.role, TEAM_ROLES, 'role'),
  };
}

const router = Router();

router.post('/team', (req, res) => {
  const values = readMember(req.body);
  const id = newId(req.body.id);
  db.prepare(
    'INSERT INTO team_members (id, display_name, email, job_title, role, created_at) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(id, values.display_name, values.email, values.job_title, values.role, nowIso());
  res.status(201).json(teamOut(findMember(id)));
});

router.patch('/team/:id', (req, res) => {
  const id = requireUuid(req.params.id, 'Team member');
  findMember(id);
  const values = readMember(req.body, id);
  db.prepare('UPDATE team_members SET display_name = ?, email = ?, job_title = ?, role = ? WHERE id = ?').run(
    values.display_name,
    values.email,
    values.job_title,
    values.role,
    id
  );
  res.json(teamOut(findMember(id)));
});

router.delete('/team/:id', (req, res) => {
  const id = requireUuid(req.params.id, 'Team member');
  findMember(id);
  // Tasks keep existing; the database sets their assignee to empty (ON DELETE SET NULL).
  db.prepare('DELETE FROM team_members WHERE id = ?').run(id);
  res.status(204).end();
});

export default router;
