// Share links: private links to a project's progress, or to a published case study.
//
// Reading:  useShareLinks(), getShareLinks()
// Creating: createShareLink(values)   async – the server makes the link and its token
// Removing: revokeShareLink(id)       the link stops working straight away
//
// Helpers:  linkStatus(link), shareUrl(token), validateShareLink(values, projects)

import { useMemo } from 'react';
import { useData, getData, commit, sendAndStore } from '../../shared/dataStore.js';
import { api } from '../../shared/api.js';

export const LINK_TYPES = [
  { value: 'project', label: 'Project progress', hint: 'A private status page for the client. Shows no internal details.' },
  { value: 'case', label: 'Case study', hint: 'The public version of a published project.' },
];

export const EXPIRY_OPTIONS = [
  { value: 'never', label: 'Never', days: null },
  { value: '1d', label: '1 day', days: 1 },
  { value: '7d', label: '7 days', days: 7 },
  { value: '30d', label: '30 days', days: 30 },
];

export const PASSWORD_MIN = 4;

export const getShareLinks = () => getData().share_links;

export function useShareLinks() {
  const { share_links } = useData();
  return useMemo(() => [...share_links].sort((a, b) => b.created_at.localeCompare(a.created_at)), [share_links]);
}

// The public address of a link.
export const shareUrl = (token) => `${window.location.origin}/share/${token}`;

// Turns a choice like "7d" into a date, or null for "never".
export function expiryDate(value) {
  const option = EXPIRY_OPTIONS.find((o) => o.value === value);
  if (!option?.days) return null;
  return new Date(Date.now() + option.days * 86400000).toISOString();
}

// What a person looking at the list should know about a link, in one short label.
export function linkStatus(link) {
  if (link.expires_at) {
    const hoursLeft = (Date.parse(link.expires_at) - Date.now()) / 3600000;
    if (hoursLeft <= 0) return { key: 'expired', label: 'Expired' };
    if (hoursLeft <= 72) return { key: 'expiring', label: `Expires in ${Math.ceil(hoursLeft / 24) || 1}d` };
  }
  if (link.has_password) return { key: 'locked', label: 'Password' };
  return { key: 'open', label: 'Open' };
}

// Returns { field: 'message' }. Empty object = valid.
export function validateShareLink(values, projects) {
  const errors = {};
  if (!LINK_TYPES.some((t) => t.value === values.target_type)) errors.target_type = 'Choose what to share.';

  const project = projects.find((p) => p.id === values.target_id);
  if (!project) errors.target_id = 'Pick a project.';
  else if (values.target_type === 'case' && !project.is_published) {
    errors.target_id = 'Only published projects can be shared as case studies.';
  }

  if (values.password && values.password.length < PASSWORD_MIN) {
    errors.password = `The password must be at least ${PASSWORD_MIN} characters.`;
  }
  return errors;
}

export async function createShareLink(values, projects) {
  const error = Object.values(validateShareLink(values, projects))[0];
  if (error) throw new Error(error);

  const body = {
    target_type: values.target_type,
    target_id: values.target_id,
    password: values.password || '',
    expires_at: expiryDate(values.expiry),
  };
  return sendAndStore(
    () => api.post('/api/share-links', body),
    (link, state) => ({ share_links: [link, ...state.share_links] })
  );
}

export function revokeShareLink(id) {
  if (!getData().share_links.some((l) => l.id === id)) throw new Error('That link no longer exists.');
  commit({ share_links: getData().share_links.filter((l) => l.id !== id) }, () => api.delete(`/api/share-links/${id}`));
}
