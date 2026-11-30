// Share links: private links to a project or a published case study.
//
// For staff (no login yet):
//   GET    /api/share-links          list links
//   POST   /api/share-links          create a link (optional password and expiry)
//   DELETE /api/share-links/:id      revoke a link
//
// For the person who opens the link:
//   GET  /api/shared/:token                  is this link valid, and does it need a password?
//   POST /api/shared/:token/unlock           send the password, receive a 2-hour access token
//   GET  /api/shared/:token/project          the read-only project summary
//
// The project summary is built from a short list of fields on purpose. Tasks,
// equipment, media and internal notes are never sent through a share link.

import crypto from 'node:crypto';
import { Router } from 'express';
import { db } from '../../db/database.js';
import { shareOut } from '../../db/mappers.js';
import { HttpError } from '../../utils/httpError.js';
import { newId, nowIso, oneOf, requireUuid, invalid } from '../../utils/validate.js';
import { hashPassword, checkPassword, makeAccessToken, isAccessTokenValid } from '../../utils/security.js';

const LINK_TYPES = ['project', 'case'];

export const listShares = () =>
  db.prepare('SELECT * FROM share_links ORDER BY created_at DESC').all().map(shareOut);

function findShare(id) {
  const row = db.prepare('SELECT * FROM share_links WHERE id = ?').get(id);
  if (!row) throw new HttpError(404, 'NOT_FOUND', 'That link no longer exists.');
  return row;
}

// Looks up a link by its token and refuses it if it is missing or expired.
function findByToken(token) {
  const link = db.prepare('SELECT * FROM share_links WHERE token = ?').get(token);
  if (!link) throw new HttpError(404, 'NOT_FOUND', 'This link does not exist or was removed.');
  if (link.expires_at && Date.parse(link.expires_at) <= Date.now()) {
    throw new HttpError(410, 'EXPIRED', 'This link has expired. Ask the iBrand team for a new one.');
  }
  return link;
}

const router = Router();

router.get('/share-links', (req, res) => {
  res.json(listShares());
});

router.post('/share-links', (req, res) => {
  const targetType = oneOf(req.body.target_type, LINK_TYPES, 'link type');
  const targetId = requireUuid(req.body.target_id, 'Project');

  const project = db.prepare('SELECT id, is_published FROM projects WHERE id = ?').get(targetId);
  if (!project) throw new HttpError(404, 'NOT_FOUND', 'Project not found.');
  if (targetType === 'case' && !project.is_published) {
    throw new HttpError(409, 'CONFLICT', 'Only published projects can be shared as case studies.');
  }

  const password = typeof req.body.password === 'string' ? req.body.password : '';
  if (password && password.length < 4) throw invalid('The password must be at least 4 characters.');

  let expiresAt = null;
  if (req.body.expires_at) {
    const time = Date.parse(req.body.expires_at);
    if (Number.isNaN(time) || time <= Date.now()) throw invalid('The expiry date must be in the future.');
    expiresAt = new Date(time).toISOString();
  }

  const id = newId(req.body.id);
  const token = crypto.randomBytes(24).toString('base64url');
  db.prepare(
    `INSERT INTO share_links (id, target_type, target_id, token, password_hash, expires_at, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(id, targetType, targetId, token, password ? hashPassword(password) : null, expiresAt, nowIso());

  res.status(201).json(shareOut(findShare(id)));
});

router.delete('/share-links/:id', (req, res) => {
  const id = requireUuid(req.params.id, 'Link');
  findShare(id);
  db.prepare('DELETE FROM share_links WHERE id = ?').run(id);
  res.status(204).end();
});

// ---------- Public routes ----------

router.get('/shared/:token', (req, res) => {
  const link = findByToken(req.params.token);
  res.json({ target_type: link.target_type, requires_password: Boolean(link.password_hash) });
});

router.post('/shared/:token/unlock', (req, res) => {
  const link = findByToken(req.params.token);
  if (!link.password_hash) return res.json({ access_token: null }); // no password needed

  const password = typeof req.body.password === 'string' ? req.body.password : '';
  if (!password || !checkPassword(password, link.password_hash)) {
    throw new HttpError(401, 'WRONG_PASSWORD', 'That password is not right. Try again.');
  }
  res.json({ access_token: makeAccessToken(link.token) });
});

router.get('/shared/:token/project', (req, res) => {
  const link = findByToken(req.params.token);
  if (link.password_hash && !isAccessTokenValid(req.get('X-Share-Access'), link.token)) {
    throw new HttpError(401, 'PASSWORD_REQUIRED', 'Enter the password to see this project.');
  }

  const project = db
    .prepare(
      `SELECT p.title, p.type, p.status, p.start_date, p.end_date, p.is_published,
              c.name AS client_name, c.logo_url, c.brand_primary, c.brand_secondary
         FROM projects p JOIN clients c ON c.id = p.client_id
        WHERE p.id = ?`
    )
    .get(link.target_id);

  if (!project || (link.target_type === 'case' && !project.is_published)) {
    throw new HttpError(404, 'NOT_FOUND', 'This project is no longer available.');
  }

  res.json({
    title: project.title,
    type: project.type,
    status: project.status,
    start_date: project.start_date,
    end_date: project.end_date,
    is_published: Boolean(project.is_published),
    client: {
      name: project.client_name,
      logo_url: project.logo_url,
      brand_colors: { primary: project.brand_primary, secondary: project.brand_secondary },
    },
  });
});

export default router;
