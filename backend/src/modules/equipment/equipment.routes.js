// Equipment: the checklist of gear each project needs.
//
//   POST   /api/projects/:id/equipment           add an item
//   PATCH  /api/equipment/:id                    change an item (name, quantity, notes, ticked)
//   DELETE /api/equipment/:id                    remove an item
//   GET    /api/projects/:id/equipment/export    download the checklist as a PDF

import { Router } from 'express';
import { db } from '../../db/database.js';
import { equipmentOut } from '../../db/mappers.js';
import { HttpError } from '../../utils/httpError.js';
import { newId, nowIso, text, requireUuid, invalid } from '../../utils/validate.js';
import { buildPdf } from '../../utils/pdf.js';
import { findProject } from '../projects/projects.routes.js';

export const listEquipment = () =>
  db.prepare('SELECT * FROM equipment ORDER BY item_name COLLATE NOCASE').all().map(equipmentOut);

function findItem(id) {
  const row = db.prepare('SELECT * FROM equipment WHERE id = ?').get(id);
  if (!row) throw new HttpError(404, 'NOT_FOUND', 'That item no longer exists.');
  return row;
}

function readItem(body) {
  const quantity = Number(body.quantity ?? 1);
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 999) {
    throw invalid('Quantity must be a whole number from 1 to 999.');
  }
  return {
    item_name: text(body.item_name, 'Item name', { max: 80 }),
    quantity,
    checked: body.checked === true ? 1 : 0,
    notes: text(body.notes, 'Notes', { max: 300, required: false }),
  };
}

const router = Router();

router.post('/projects/:id/equipment', (req, res) => {
  const projectId = requireUuid(req.params.id, 'Project');
  findProject(projectId);
  const values = readItem(req.body);

  const id = newId(req.body.id);
  const now = nowIso();
  db.prepare(
    `INSERT INTO equipment (id, project_id, item_name, quantity, checked, notes, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(id, projectId, values.item_name, values.quantity, values.checked, values.notes, now, now);

  res.status(201).json(equipmentOut(findItem(id)));
});

router.patch('/equipment/:id', (req, res) => {
  const id = requireUuid(req.params.id, 'Item');
  const existing = findItem(id);
  // The app sends the whole item, but a tick-only change sends just { checked }.
  const merged = {
    item_name: req.body.item_name ?? existing.item_name,
    quantity: req.body.quantity ?? existing.quantity,
    checked: req.body.checked ?? Boolean(existing.checked),
    notes: req.body.notes ?? existing.notes,
  };
  const values = readItem(merged);

  db.prepare(
    'UPDATE equipment SET item_name = ?, quantity = ?, checked = ?, notes = ?, updated_at = ? WHERE id = ?'
  ).run(values.item_name, values.quantity, values.checked, values.notes, nowIso(), id);

  res.json(equipmentOut(findItem(id)));
});

router.delete('/equipment/:id', (req, res) => {
  const id = requireUuid(req.params.id, 'Item');
  findItem(id);
  db.prepare('DELETE FROM equipment WHERE id = ?').run(id);
  res.status(204).end();
});

router.get('/projects/:id/equipment/export', (req, res) => {
  const projectId = requireUuid(req.params.id, 'Project');
  const project = db
    .prepare('SELECT p.title, c.name AS client_name FROM projects p JOIN clients c ON c.id = p.client_id WHERE p.id = ?')
    .get(projectId);
  if (!project) throw new HttpError(404, 'NOT_FOUND', 'Project not found.');

  const items = db
    .prepare('SELECT * FROM equipment WHERE project_id = ? ORDER BY item_name COLLATE NOCASE')
    .all(projectId)
    .map(equipmentOut);
  const ticked = items.filter((item) => item.checked).length;

  const lines = [
    { text: 'Equipment checklist', size: 18 },
    { text: project.title, size: 13 },
    { text: `Client: ${project.client_name}`, size: 11 },
    { text: `Exported: ${new Date().toISOString().slice(0, 10)}`, size: 11 },
    { text: `${ticked} of ${items.length} items ticked`, size: 11 },
    { text: '', size: 8 },
    { text: 'Ticked   Qty   Item                              Notes', size: 10 },
    { text: '-----------------------------------------------------------------------------', size: 10 },
  ];

  if (items.length === 0) lines.push({ text: 'No items yet.', size: 11 });
  for (const item of items) {
    const box = item.checked ? '[x]' : '[ ]';
    const name = item.item_name.padEnd(32).slice(0, 32);
    const qty = String(item.quantity).padStart(3);
    lines.push({ text: `${box}     ${qty}   ${name}  ${item.notes}`, size: 10 });
  }

  const file = buildPdf(lines);
  const safeName = project.title.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '') || 'project';
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${safeName}-equipment.pdf"`);
  res.send(file);
});

export default router;
