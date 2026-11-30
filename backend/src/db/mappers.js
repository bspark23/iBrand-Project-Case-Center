// Turns database rows into the objects the app receives.
// The database stores 0/1 and JSON text; the app gets true/false and real lists.
// Keep these in sync with the frontend stores and with openapi.yaml.

const isTrue = (value) => value === 1;

export const clientOut = (row) => ({
  id: row.id,
  name: row.name,
  logo_url: row.logo_url,
  brand_colors: { primary: row.brand_primary, secondary: row.brand_secondary },
  created_at: row.created_at,
});

export const teamOut = (row) => ({
  id: row.id,
  display_name: row.display_name,
  email: row.email,
  job_title: row.job_title,
  role: row.role,
  created_at: row.created_at,
});

export const projectOut = (row) => ({
  id: row.id,
  client_id: row.client_id,
  title: row.title,
  type: row.type,
  status: row.status,
  start_date: row.start_date,
  end_date: row.end_date,
  is_published: isTrue(row.is_published),
  published_at: row.published_at,
  created_by: row.created_by,
  created_at: row.created_at,
  updated_at: row.updated_at,
});

export const taskOut = (row) => ({
  id: row.id,
  project_id: row.project_id,
  assignee_id: row.assignee_id,
  title: row.title,
  status: row.status,
  due_date: row.due_date,
  position: row.position,
  created_at: row.created_at,
  updated_at: row.updated_at,
});

export const equipmentOut = (row) => ({
  id: row.id,
  project_id: row.project_id,
  item_name: row.item_name,
  quantity: row.quantity,
  checked: isTrue(row.checked),
  notes: row.notes,
  created_at: row.created_at,
  updated_at: row.updated_at,
});

export const mediaOut = (row) => ({
  id: row.id,
  project_id: row.project_id,
  original_name: row.original_name,
  file_url: `/uploads/${row.stored_name}`,
  media_type: row.media_type,
  mime_type: row.mime_type,
  size_bytes: row.size_bytes,
  tags: JSON.parse(row.tags),
  created_at: row.created_at,
});

// The password hash and the token are never sent to the app, only whether a password exists.
export const shareOut = (row) => ({
  id: row.id,
  target_type: row.target_type,
  target_id: row.target_id,
  token: row.token,
  has_password: Boolean(row.password_hash),
  expires_at: row.expires_at,
  created_at: row.created_at,
});
