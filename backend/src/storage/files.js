import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { config } from '../config.js';

// The file types we accept. The key is the type the browser reports.
// "kind" groups them into image, video or document for the gallery.
export const ALLOWED_TYPES = {
  'image/jpeg': { ext: '.jpg', kind: 'image' },
  'image/png': { ext: '.png', kind: 'image' },
  'image/gif': { ext: '.gif', kind: 'image' },
  'image/webp': { ext: '.webp', kind: 'image' },
  'video/mp4': { ext: '.mp4', kind: 'video' },
  'video/quicktime': { ext: '.mov', kind: 'video' },
  'video/webm': { ext: '.webm', kind: 'video' },
  'application/pdf': { ext: '.pdf', kind: 'document' },
};

// Checks the first bytes of the file. This stops someone renaming an .exe to .jpg.
export function matchesType(buffer, mimeType) {
  const head = buffer.subarray(0, 16);
  const text = (start, end) => buffer.subarray(start, end).toString('latin1');
  switch (mimeType) {
    case 'image/jpeg':
      return head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
    case 'image/png':
      return head.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]));
    case 'image/gif':
      return text(0, 4) === 'GIF8';
    case 'image/webp':
      return text(0, 4) === 'RIFF' && text(8, 12) === 'WEBP';
    case 'video/mp4':
    case 'video/quicktime':
      return text(4, 8) === 'ftyp' || (mimeType === 'video/quicktime' && text(4, 8) === 'moov');
    case 'video/webm':
      return head.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]));
    case 'application/pdf':
      return text(0, 4) === '%PDF';
    default:
      return false;
  }
}

// Saves the bytes under a random name we create. The user's file name is never used
// on disk, so nobody can pick a path like "../../something".
export function saveFile(buffer, mimeType) {
  const storedName = `${crypto.randomUUID()}${ALLOWED_TYPES[mimeType].ext}`;
  fs.writeFileSync(path.join(config.uploadDir, storedName), buffer);
  return storedName;
}

export const filePath = (storedName) => path.join(config.uploadDir, storedName);

export function deleteFile(storedName) {
  fs.rmSync(filePath(storedName), { force: true });
}
