// Media: photos, videos and PDFs uploaded to a project.
//
//   POST   /api/projects/:id/media   upload one file (sent as base64 inside JSON)
//   PATCH  /api/media/:id            change the tags
//   DELETE /api/media/:id            delete the record and the file
//   GET    /uploads/<file>           the file itself (served by app.js)
//
// Why base64 inside JSON? It needs no extra upload library. A file of 8 MB
// becomes about 11 MB of text, so app.js allows larger request bodies.
//
// Files are saved to the uploads folder under random names, so the name in the
// URL can't be guessed. Limitation: anyone who has a file's URL can open it.
// Signed links come later, with login.

import fs from 'node:fs';
import path from 'node:path';
import { Router } from 'express';
import { db } from '../../db/database.js';
import { mediaOut } from '../../db/mappers.js';
import { config } from '../../config.js';
import { HttpError } from '../../utils/httpError.js';
import { newId, nowIso, text, requireUuid, invalid } from '../../utils/validate.js';
import { findProject } from '../projects/projects.routes.js';

// Allowed file types. Anything else is refused.
const ALLOWED = {
  'image/jpeg': { type: 'image', ext: 'jpg' },
  'image/png': { type: 'image', ext: 'png' },
  'image/gif': { type: 'image', ext: 'gif' },
  'image/webp': { type: 'image', ext: 'webp' },
  'video/mp4': { type: 'video', ext: 'mp4' },
  'video/webm': { type: 'video', ext: 'webm' },
  'video/quicktime': { type: 'video', ext: 'mov' },
  'application/pdf': { type: 'document', ext: 'pdf' },
};

export const listMedia = () =>
  db.prepare('SELECT * FROM media ORDER BY created_at DESC').all().map(mediaOut);

function findMedia(id) {
  const row = db.prepare('SELECT * FROM media WHERE id = ?').get(id);
  if (!row) throw new HttpError(404, 'NOT_FOUND', 'That file no longer exists.');
  return row;
}

// Deletes the files on disk for one project. The database rows go away with the project.
export function removeMediaFiles(projectId) {
  const rows = db.prepare('SELECT stored_name FROM media WHERE project_id = ?').all(projectId);
  for (const row of rows) deleteFile(row.stored_name);
}

function deleteFile(storedName) {
  fs.rmSync(path.join(config.uploadDir, storedName), { force: true });
}

function readTags(value) {
  const list = Array.isArray(value) ? value : [];
  const cleaned = [...new Set(list.map((tag) => String(tag).trim().toLowerCase()).filter(Boolean))];
  if (cleaned.length > 12) throw invalid('Use 12 tags or fewer per file.');
  for (const tag of cleaned) {
    if (tag.length > 24) throw invalid('Each tag must be 24 characters or fewer.');
  }
  return cleaned;
}

const router = Router();

router.post('/projects/:id/media', (req, res) => {
  const projectId = requireUuid(req.params.id, 'Project');
  findProject(projectId);

  const mime = String(req.body.mime_type ?? '');
  const kind = ALLOWED[mime];
  if (!kind) throw invalid('This file type is not allowed. Use JPG, PNG, GIF, WEBP, MP4, WEBM, MOV or PDF.');

  const buffer = Buffer.from(String(req.body.data_base64 ?? ''), 'base64');
  if (buffer.length === 0) throw invalid('The file is empty.');
  if (buffer.length > config.uploadMaxBytes) throw new HttpError(413, 'FILE_TOO_LARGE', 'Files can be up to 8 MB.');

  const id = newId(req.body.id);
  const storedName = `${id}.${kind.ext}`;
  fs.mkdirSync(config.uploadDir, { recursive: true });
  fs.writeFileSync(path.join(config.uploadDir, storedName), buffer);

  try {
    db.prepare(
      `INSERT INTO media (id, project_id, original_name, stored_name, media_type, mime_type, size_bytes, tags, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      id,
      projectId,
      text(req.body.original_name, 'File name', { max: 200 }),
      storedName,
      kind.type,
      mime,
      buffer.length,
      JSON.stringify(readTags(req.body.tags)),
      nowIso()
    );
  } catch (err) {
    deleteFile(storedName); // don't leave an orphan file behind
    throw err;
  }

  res.status(201).json(mediaOut(findMedia(id)));
});

router.patch('/media/:id', (req, res) => {
  const id = requireUuid(req.params.id, 'File');
  findMedia(id);
  db.prepare('UPDATE media SET tags = ? WHERE id = ?').run(JSON.stringify(readTags(req.body.tags)), id);
  res.json(mediaOut(findMedia(id)));
});

router.delete('/media/:id', (req, res) => {
  const id = requireUuid(req.params.id, 'File');
  const row = findMedia(id);
  db.prepare('DELETE FROM media WHERE id = ?').run(id);
  deleteFile(row.stored_name);
  res.status(204).end();
});

export default router;
