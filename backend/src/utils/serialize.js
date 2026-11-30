// Turns database rows into the shape the app receives.
// The database stores true/false as 1/0 and lists as text.
// These functions convert them back, and leave out anything the app should not see.

export const toClient = (row) => ({
  id: row.id,
  name: row.name,
  logo_url: row.logo_url ?? '',
  brand_colors: JSON.parse(row.brand_colors),
  created_at: row.created_at,
});

export const toProject = (row) => ({
  id: row.id,
  client_id: row.client_id,
  title: row.title,
  type: row.type,
  status: row.status,
  start_date: row.start_date,
  end_date: row.end_date,
  is_published: row.is_published === 1,
  published_at: row.published_at ?? null,
  created_by: null, // filled in once login exists (P1-A02)
  created_at: row.created_at,
  updated_at: row.updated_at,
});

export const toTeamMember = (row) => ({
  id: row.id,
  display_name: row.display_name,
  email: row.email,
  role: row.role,
  created_at: row.created_at,
});

export const toTask = (row) => ({
  id: row.id,
  project_id: row.project_id,
  assignee_id: row.assignee_id ?? null,
  title: row.title,
  status: row.status,
  due_date: row.due_date ?? null,
  position: row.position,
  created_at: row.created_at,
  updated_at: row.updated_at,
});

export const toEquipment = (row) => ({
  id: row.id,
  project_id: row.project_id,
  item_name: row.item_name,
  quantity: row.quantity,
  checked: row.checked === 1,
  notes: row.notes,
  created_at: row.created_at,
  updated_at: row.updated_at,
});

export const toMedia = (row) => ({
  id: row.id,
  project_id: row.project_id,
  file_name: row.file_name,
  mime_type: row.mime_type,
  media_type: row.media_type,
  size_bytes: row.size_bytes,
  tags: JSON.parse(row.tags),
  file_url: `/api/media/${row.id}/file`,
  thumbnail_url: row.media_type === 'image' ? `/api/media/${row.id}/file` : null,
  created_at: row.created_at,
});

export const toShareLink = (row, targetTitle) => ({
  id: row.id,
  target_type: row.target_type,
  target_id: row.target_id,
  target_title: targetTitle ?? null,
  token: row.token,
  has_password: Boolean(row.password_hash),
  expires_at: row.expires_at ?? null,
  created_at: row.created_at,
  path: `/s/${row.token}`,
});
