// The people who work at iBrand. Tasks are assigned to them.
//
// Reading:  useTeam(), useTeamMember(id), getTeam()
// Changing: addTeamMember(values), updateTeamMember(id, values), removeTeamMember(id)
//
// Changes show on screen straight away and are saved to the server in the background
// (see dataStore.js). Each function throws an Error with a readable message if a rule blocks it.

import { useMemo } from 'react';
import { useData, getData, commit } from './dataStore.js';
import { api } from './api.js';
import { newId, nowIso } from './ids.js';

export const TEAM_ROLES = [
  { value: 'intern', label: 'Intern' },
  { value: 'staff', label: 'Staff' },
  { value: 'admin', label: 'Admin' },
];
export const roleLabel = (role) => TEAM_ROLES.find((r) => r.value === role)?.label ?? 'Unknown';

export const NAME_MAX = 60;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const getTeam = () => getData().team;

export function useTeam() {
  const { team } = useData();
  return useMemo(() => [...team].sort((a, b) => a.display_name.localeCompare(b.display_name)), [team]);
}

export function useTeamMember(id) {
  const { team } = useData();
  return useMemo(() => team.find((m) => m.id === id) ?? null, [team, id]);
}

// Returns { field: 'message' }. An empty object means the values are fine.
export function validateTeamMember(values, { editingId } = {}) {
  const errors = {};
  const name = (values.display_name ?? '').trim();
  const email = (values.email ?? '').trim().toLowerCase();

  if (!name) errors.display_name = 'Name is required.';
  else if (name.length > NAME_MAX) errors.display_name = `Name must be ${NAME_MAX} characters or less.`;

  if (!email) errors.email = 'Email is required.';
  else if (!EMAIL.test(email)) errors.email = 'Enter a valid email, like name@ibrand.com.';
  else if (getTeam().some((m) => m.id !== editingId && m.email === email)) {
    errors.email = 'Someone on the team already uses this email.';
  }

  if (!TEAM_ROLES.some((r) => r.value === values.role)) errors.role = 'Pick a role.';
  return errors;
}

function clean(values) {
  return {
    display_name: values.display_name.trim().replace(/\s+/g, ' '),
    email: values.email.trim().toLowerCase(),
    job_title: (values.job_title ?? '').trim().replace(/\s+/g, ' '),
    role: values.role,
  };
}

function checkOrThrow(values, editingId) {
  const first = Object.values(validateTeamMember(values, { editingId }))[0];
  if (first) throw new Error(first);
}

export function addTeamMember(values) {
  checkOrThrow(values);
  const member = { id: newId(), ...clean(values), created_at: nowIso() };
  commit({ team: [...getData().team, member] }, () => api.post('/api/team', member));
  return member;
}

export function updateTeamMember(id, values) {
  checkOrThrow(values, id);
  const existing = getData().team.find((m) => m.id === id);
  if (!existing) throw new Error('Team member not found.');

  const updated = { ...existing, ...clean(values) };
  commit(
    { team: getData().team.map((m) => (m.id === id ? updated : m)) },
    () => api.patch(`/api/team/${id}`, clean(values))
  );
  return updated;
}

// Their tasks stay on the board, but show as Unassigned.
export function removeTeamMember(id) {
  const data = getData();
  commit(
    {
      team: data.team.filter((m) => m.id !== id),
      tasks: data.tasks.map((t) => (t.assignee_id === id ? { ...t, assignee_id: null } : t)),
    },
    () => api.delete(`/api/team/${id}`)
  );
}
