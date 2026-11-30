// Clients and projects.
//
// Reading:  useClients(), useProjects(), useProject(id), getClients(), getProjects()
// Clients:  createClient(values), updateClient(id, values), deleteClient(id)
// Projects: createProject(values), updateProject(id, values), setProjectStatus(id, status),
//           markProjectDone(id), publishProject(id), unpublishProject(id), deleteProject(id)
//
// Every function checks the rules first and throws a readable Error if one is broken.
// Then it updates the screen and saves to the server in the background (see shared/dataStore.js).
// The server checks the same rules again, so a bad change can never be saved.

import { useMemo } from 'react';
import { useData, getData, commit } from '../../shared/dataStore.js';
import { api } from '../../shared/api.js';
import { newId, nowIso } from '../../shared/ids.js';
import { canMarkDone, getPublishState, pickEditable, validateProject } from './projectRules.js';
import { normalizeClient, validateClient } from './clientRules.js';
import { PROJECT_STATUSES } from './labels.js';

const firstError = (errors) => Object.values(errors)[0];

// ---------- Reading ----------

export const getClients = () => getData().clients;
export const getProjects = () => getData().projects;

export function useClients() {
  const { clients } = useData();
  return useMemo(() => [...clients].sort((a, b) => a.name.localeCompare(b.name)), [clients]);
}

// Each project comes with its client attached as project.client.
const withClient = (project, clients) => ({
  ...project,
  client: clients.find((c) => c.id === project.client_id) ?? null,
});

export function useProjects() {
  const { projects, clients } = useData();
  return useMemo(() => projects.map((p) => withClient(p, clients)), [projects, clients]);
}

export function useProject(id) {
  const { projects, clients } = useData();
  return useMemo(() => {
    const project = projects.find((p) => p.id === id);
    return project ? withClient(project, clients) : null;
  }, [projects, clients, id]);
}

// ---------- Clients ----------

export function createClient(values) {
  const error = firstError(validateClient(values, { existing: getClients() }));
  if (error) throw new Error(error);

  const client = { id: newId(), ...normalizeClient(values), created_at: nowIso() };
  commit({ clients: [...getClients(), client] }, () => api.post('/api/clients', client));
  return client;
}

export function updateClient(id, values) {
  const error = firstError(validateClient(values, { existing: getClients(), editingId: id }));
  if (error) throw new Error(error);

  const changes = normalizeClient(values);
  const existing = getClients().find((c) => c.id === id);
  if (!existing) throw new Error('Client not found. It may have been deleted.');

  const updated = { ...existing, ...changes };
  commit({ clients: getClients().map((c) => (c.id === id ? updated : c)) }, () => api.patch(`/api/clients/${id}`, changes));
  return updated;
}

// A client with projects can't be deleted, so no project is left without a client.
export function deleteClient(id) {
  const count = getProjects().filter((p) => p.client_id === id).length;
  if (count > 0) {
    throw new Error(`This client still has ${count} ${count === 1 ? 'project' : 'projects'}. Delete those first.`);
  }
  commit({ clients: getClients().filter((c) => c.id !== id) }, () => api.delete(`/api/clients/${id}`));
}

// ---------- Projects ----------

function checkProjectValues(values, { isPublished = false } = {}) {
  const error = firstError(validateProject(values, { clients: getClients(), isPublished }));
  if (error) throw new Error(error);
}

function findProject(id) {
  const project = getProjects().find((p) => p.id === id);
  if (!project) throw new Error('Project not found. It may have been deleted.');
  return project;
}

// Replaces one project on screen and sends the change to the server.
function saveProject(updated, send) {
  commit({ projects: getProjects().map((p) => (p.id === updated.id ? updated : p)) }, send);
  return updated;
}

export function createProject(values) {
  checkProjectValues(values);
  const now = nowIso();
  const project = {
    id: newId(),
    ...pickEditable(values),
    title: values.title.trim(),
    is_published: false,
    published_at: null,
    created_by: null, // set to the logged-in user once login exists
    created_at: now,
    updated_at: now,
  };
  commit({ projects: [project, ...getProjects()] }, () => api.post('/api/projects', project));
  return project;
}

export function updateProject(id, values) {
  const existing = findProject(id);
  checkProjectValues(values, { isPublished: existing.is_published });

  const merged = { ...existing, ...pickEditable(values), title: values.title.trim(), updated_at: nowIso() };
  return saveProject(merged, () => api.patch(`/api/projects/${id}`, pickEditable(merged)));
}

// Change only the status: Start, Mark as done, Archive, Restore.
export function setProjectStatus(id, status) {
  const existing = findProject(id);
  if (!PROJECT_STATUSES.some((s) => s.value === status)) throw new Error('Unknown status.');
  if (existing.is_published && status !== 'delivered') throw new Error('A published project must stay Delivered.');

  const updated = { ...existing, status, updated_at: nowIso() };
  return saveProject(updated, () => api.patch(`/api/projects/${id}`, pickEditable(updated)));
}

// "Done" means the work is delivered to the client.
export function markProjectDone(id) {
  if (!canMarkDone(findProject(id))) throw new Error('Only planning or active projects can be marked as done.');
  return setProjectStatus(id, 'delivered');
}

export function publishProject(id) {
  const existing = findProject(id);
  const { canPublish, reason } = getPublishState(existing);
  if (!canPublish) throw new Error(reason);

  // is_published and published_at always change together.
  const now = nowIso();
  const updated = { ...existing, is_published: true, published_at: now, updated_at: now };
  return saveProject(updated, () => api.post(`/api/projects/${id}/publish`));
}

export function unpublishProject(id) {
  const existing = findProject(id);
  if (!existing.is_published) throw new Error('This project is not published.');

  const updated = { ...existing, is_published: false, published_at: null, updated_at: nowIso() };
  return saveProject(updated, () => api.post(`/api/projects/${id}/unpublish`));
}

// Deleting a project also removes its tasks, equipment, media and share links.
export function deleteProject(id) {
  findProject(id);
  const data = getData();
  commit(
    {
      projects: data.projects.filter((p) => p.id !== id),
      tasks: data.tasks.filter((t) => t.project_id !== id),
      equipment: data.equipment.filter((e) => e.project_id !== id),
      media: data.media.filter((m) => m.project_id !== id),
      share_links: data.share_links.filter((s) => s.target_id !== id),
    },
    () => api.delete(`/api/projects/${id}`)
  );
}
