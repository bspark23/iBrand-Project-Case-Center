// The allowed values for each field. These match docs/05-data-model.md.
// If you add a value here, the app's dropdowns need it too (labels.js or taskRules.js).

export const PROJECT_TYPES = ['event', 'livestream', 'brand_film', 'documentary'];
export const PROJECT_STATUSES = ['planning', 'active', 'delivered', 'archived'];
export const TASK_STATUSES = ['todo', 'in_progress', 'done'];
export const TEAM_ROLES = ['intern', 'staff', 'admin'];

// Share links can point at a project today. Clients and case studies come later.
export const SHARE_TARGETS = ['project'];
