// Clients: the companies iBrand works for.
//
//   POST   /api/clients        add a client
//   PATCH  /api/clients/:id    change a client
//   DELETE /api/clients/:id    delete a client (refused while it still has projects)
//
// Reading clients happens through GET /api/bootstrap (see bootstrap.routes.js).

import { Router } from 'express';
import { db } from '../../db/database.js';
import { clientOut } from '../../db/mappers.js';
import { HttpError } from '../../utils/httpError.js';
import { newId, nowIso, text, hexColor, optionalUrl, requireUuid } from '../../utils/validate.js';

export const listClients = () =>
  db.prepare('SELECT * FROM clients ORDER BY name COLLATE NOCASE').all().map(clientOut);

function findClient(id) {
  const row = db.prepare('SELECT * FROM clients WHERE id = ?').get(id);
  if (!row) throw new HttpError(404, 'NOT_FOUND', 'Client not found. It may have been deleted.');
  return row;
}

// Checks the fields the app sends and returns them in database shape.
function readClient(body) {
  const colours = body.brand_colors ?? {};
  return {
    name: text(body.name, 'Client name', { max: 80 }),
    logo_url: optionalUrl(body.logo_url),
    brand_primary: hexColor(colours.primary, 'Main colour'),
    brand_secondary: hexColor(colours.secondary, 'Second colour'),
  };
}

// Two clients can't share a name, ignoring capital letters.
function ensureUniqueName(name, exceptId = '') {
  const clash = db.prepare('SELECT id FROM clients WHERE lower(name) = lower(?) AND id <> ?').get(name, exceptId);
  if (clash) throw new HttpError(409, 'CONFLICT', 'A client with this name already exists.');
}

const router = Router();

router.post('/', (req, res) => {
  const values = readClient(req.body);
  ensureUniqueName(values.name);

  const id = newId(req.body.id);
  db.prepare(
    'INSERT INTO clients (id, name, logo_url, brand_primary, brand_secondary, created_at) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(id, values.name, values.logo_url, values.brand_primary, values.brand_secondary, nowIso());

  res.status(201).json(clientOut(findClient(id)));
});

router.patch('/:id', (req, res) => {
  const id = requireUuid(req.params.id, 'Client');
  findClient(id);
  const values = readClient(req.body);
  ensureUniqueName(values.name, id);

  db.prepare(
    'UPDATE clients SET name = ?, logo_url = ?, brand_primary = ?, brand_secondary = ? WHERE id = ?'
  ).run(values.name, values.logo_url, values.brand_primary, values.brand_secondary, id);

  res.json(clientOut(findClient(id)));
});

router.delete('/:id', (req, res) => {
  const id = requireUuid(req.params.id, 'Client');
  findClient(id);

  const { count } = db.prepare('SELECT COUNT(*) AS count FROM projects WHERE client_id = ?').get(id);
  if (count > 0) {
    throw new HttpError(
      409,
      'CONFLICT',
      `This client still has ${count} ${count === 1 ? 'project' : 'projects'}. Delete those first.`
    );
  }

  db.prepare('DELETE FROM clients WHERE id = ?').run(id);
  res.status(204).end();
});

export default router;
