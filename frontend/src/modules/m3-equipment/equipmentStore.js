// Equipment checklists: the gear each project needs (camera, tripod, mic...).
//
// Reading:  useEquipment(projectId), getEquipment()
// Changing: addEquipment(projectId, values), updateEquipment(id, changes),
//           deleteEquipment(id)
// Other:    equipmentPdfUrl(projectId), validateEquipment(values)
//
// Changes show at once and are saved to the server in the background.

import { useMemo } from 'react';
import { useData, getData, commit } from '../../shared/dataStore.js';
import { api } from '../../shared/api.js';
import { newId, nowIso } from '../../shared/ids.js';

export const NAME_MAX = 80;
export const NOTES_MAX = 300;
export const QTY_MAX = 999;

export const getEquipment = () => getData().equipment;

export function useEquipment(projectId) {
  const { equipment } = useData();
  return useMemo(
    () =>
      equipment
        .filter((item) => item.project_id === projectId)
        .sort((a, b) => a.created_at.localeCompare(b.created_at)),
    [equipment, projectId]
  );
}

export const equipmentPdfUrl = (projectId) => `/api/projects/${projectId}/equipment/export`;

// Returns { field: 'message' }. An empty object means the values are fine.
export function validateEquipment(values) {
  const errors = {};
  const name = (values.item_name ?? '').trim();
  if (!name) errors.item_name = 'Give the item a name.';
  else if (name.length > NAME_MAX) errors.item_name = `Name must be ${NAME_MAX} characters or less.`;

  const qty = Number(values.quantity);
  if (!Number.isInteger(qty) || qty < 1 || qty > QTY_MAX) errors.quantity = `Quantity must be 1 to ${QTY_MAX}.`;

  if ((values.notes ?? '').length > NOTES_MAX) errors.notes = `Notes must be ${NOTES_MAX} characters or less.`;
  return errors;
}

function clean(values) {
  return {
    item_name: values.item_name.trim().replace(/\s+/g, ' '),
    quantity: Number(values.quantity),
    notes: (values.notes ?? '').trim(),
  };
}

function checkOrThrow(values) {
  const first = Object.values(validateEquipment(values))[0];
  if (first) throw new Error(first);
}

export function addEquipment(projectId, values) {
  checkOrThrow(values);
  const now = nowIso();
  const item = { id: newId(), project_id: projectId, ...clean(values), checked: false, created_at: now, updated_at: now };
  commit({ equipment: [...getData().equipment, item] }, () => api.post(`/api/projects/${projectId}/equipment`, item));
  return item;
}

// `changes` holds only the fields that are changing, for example { checked: true }.
export function updateEquipment(id, changes) {
  const existing = getData().equipment.find((item) => item.id === id);
  if (!existing) throw new Error('That item no longer exists.');

  const merged = { ...existing, ...changes };
  checkOrThrow(merged);

  const body = { ...clean(merged), checked: Boolean(merged.checked) };
  const updated = { ...existing, ...body, updated_at: nowIso() };
  commit(
    { equipment: getData().equipment.map((item) => (item.id === id ? updated : item)) },
    () => api.patch(`/api/equipment/${id}`, body)
  );
  return updated;
}

export function deleteEquipment(id) {
  if (!getData().equipment.some((item) => item.id === id)) throw new Error('That item no longer exists.');
  commit({ equipment: getData().equipment.filter((item) => item.id !== id) }, () => api.delete(`/api/equipment/${id}`));
}
