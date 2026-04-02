export const PERMISSIONS = {
  ADMIN: {
    '*': ['manage'],
  },
  COMPANY_ADMIN: {
    dashboard: ['read'],
    audit: ['read'],
    users: ['read', 'create', 'delete'],
    profile: ['read'],
    companies: ['read', 'update'],
    applications: ['read', 'update'],
    products: ['read', 'create', 'update', 'delete'],
    complaints: ['read', 'update', 'reply'],
    contacts: ['read', 'create', 'update', 'delete'],
    deals: ['read', 'create', 'update', 'delete'],
    activities: ['read', 'create', 'update', 'delete'],
    reminders: ['read', 'create', 'update', 'delete'],
    csv: ['import', 'export'],
    notifications: ['read', 'update'],
    orders: ['read', 'update'],
  },
  COMPANY_AGENT: {
    dashboard: ['read'],
    profile: ['read'],
    companies: ['read'],
    applications: ['read', 'update'],
    users: ['read'],
    products: ['read', 'create', 'update', 'delete'],
    complaints: ['read', 'update', 'reply'],
    notifications: ['read', 'update'],
    orders: ['read', 'update'],
  },
  COMPANY_EMPLOYEE: {
    dashboard: ['read'],
    profile: ['read'],
    companies: ['read'],
    products: ['read', 'create', 'update', 'delete'],
    notifications: ['read', 'update'],
    orders: ['read'],
  },
  USER: {
    dashboard: ['read'],
    profile: ['read'],
    companies: ['read'],
    products: ['read'],
    orders: ['read', 'create'],
    complaints: ['read', 'create'],
    applications: ['read', 'create'],
    contacts: ['read', 'create', 'update', 'delete'],
    deals: ['read', 'create', 'update', 'delete'],
    activities: ['read', 'create', 'update', 'delete'],
    reminders: ['read', 'create', 'update', 'delete'],
    csv: ['import', 'export'],
    notifications: ['read', 'update'],
  },
};

export function hasPermission(role, resource, action) {
  if (!role || !resource || !action) return false;
  const rolePermissions = PERMISSIONS[role];
  if (!rolePermissions) return false;

  const wildcard = rolePermissions['*'];
  if (wildcard?.includes('manage') || wildcard?.includes(action)) return true;

  const actions = rolePermissions[resource] || [];
  if (actions.includes('manage') || actions.includes(action)) return true;

  return false;
}
