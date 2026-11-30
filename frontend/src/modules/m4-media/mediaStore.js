// Photos, videos and PDFs uploaded to each project.
//
// Reading:  useMedia(projectId), getMedia()
// Uploads:  uploadMedia(projectId, file)   async – waits for the server, then shows the file
// Changing: setMediaTags(id, tags), deleteMedia(id)
//
// Uploads wait for the server (they can take a few seconds), so the new file
// only appears once it is really saved. Tag and delete changes show at once.

import { useMemo } from 'react';
import { useData, getData, commit, sendAndStore } from '../../shared/dataStore.js';
import { api } from '../../shared/api.js';
import { newId } from '../../shared/ids.js';

export const MAX_FILE_BYTES = 8 * 1024 * 1024;
export const MAX_TAGS = 12;
export const MAX_TAG_LENGTH = 24;

export const ACCEPTED_TYPES = [
  'image/jpeg',
  'image/png',
  'image/gif',
  'image/webp',
  'video/mp4',
  'video/webm',
  'video/quicktime',
  'application/pdf',
];

export const TYPE_LABELS = { image: 'Photos', video: 'Videos', document: 'Documents' };

export const getMedia = () => getData().media;

export function useMedia(projectId) {
  const { media } = useData();
  return useMemo(
    () => media.filter((m) => m.project_id === projectId).sort((a, b) => b.created_at.localeCompare(a.created_at)),
    [media, projectId]
  );
}

// Returns an error message for a file the server would refuse, or null if it is fine.
export function checkFile(file) {
  if (!ACCEPTED_TYPES.includes(file.type)) {
    return `"${file.name}" is not a supported type. Use JPG, PNG, GIF, WEBP, MP4, WEBM, MOV or PDF.`;
  }
  if (file.size === 0) return `"${file.name}" is empty.`;
  if (file.size > MAX_FILE_BYTES) return `"${file.name}" is ${formatBytes(file.size)}. The limit is 8 MB.`;
  return null;
}

// Reads a file as text in base64, which is what the server expects.
function readAsBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '');
    reader.onerror = () => reject(new Error(`Could not read "${file.name}".`));
    reader.readAsDataURL(file);
  });
}

export async function uploadMedia(projectId, file) {
  const problem = checkFile(file);
  if (problem) throw new Error(problem);

  const data_base64 = await readAsBase64(file);
  const id = newId();
  return sendAndStore(
    () =>
      api.post(`/api/projects/${projectId}/media`, {
        id,
        original_name: file.name,
        mime_type: file.type,
        data_base64,
        tags: [],
      }),
    (media, state) => ({ media: [media, ...state.media] })
  );
}

// Cleans a tag list the same way the server does: lower case, no repeats.
export function cleanTags(tags) {
  const cleaned = [...new Set(tags.map((t) => t.trim().toLowerCase()).filter(Boolean))];
  if (cleaned.length > MAX_TAGS) throw new Error(`Use ${MAX_TAGS} tags or fewer per file.`);
  if (cleaned.some((t) => t.length > MAX_TAG_LENGTH)) throw new Error(`Each tag must be ${MAX_TAG_LENGTH} characters or less.`);
  return cleaned;
}

export function setMediaTags(id, tags) {
  const cleaned = cleanTags(tags);
  const existing = getData().media.find((m) => m.id === id);
  if (!existing) throw new Error('That file no longer exists.');
  commit(
    { media: getData().media.map((m) => (m.id === id ? { ...m, tags: cleaned } : m)) },
    () => api.patch(`/api/media/${id}`, { tags: cleaned })
  );
}

export function deleteMedia(id) {
  if (!getData().media.some((m) => m.id === id)) throw new Error('That file no longer exists.');
  commit({ media: getData().media.filter((m) => m.id !== id) }, () => api.delete(`/api/media/${id}`));
}

// Counts how often each tag is used in a list of files, most used first.
export function tagCounts(list) {
  const counts = new Map();
  for (const file of list) for (const tag of file.tags) counts.set(tag, (counts.get(tag) ?? 0) + 1);
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}

export function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
