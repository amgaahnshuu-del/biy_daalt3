export const PERMISSIONS = {
  ADMIN: {
    '*': ['manage'],
  },
  AGENT: {
    dashboard: ['read'],
    audit: ['read'],
    users: ['read'],
    profile: ['read'],
    companies: ['read'],
    products: ['read'],
    complaints: ['read', 'update', 'reply'],
    contacts: ['read', 'create', 'update', 'delete'],
    deals: ['read', 'create', 'update', 'delete'],
    activities: ['read', 'create', 'update', 'delete'],
    reminders: ['read', 'create', 'update', 'delete'],
    csv: ['import', 'export'],
    notifications: ['read', 'update'],
  },
  USER: {
    dashboard: ['read'],
    profile: ['read'],
    companies: ['read'],
    products: ['read'],
    orders: ['read', 'create'],
    complaints: ['read', 'create'],
    contacts: ['read', 'create', 'update', 'delete'],
    deals: ['read', 'create', 'update', 'delete'],
    activities: ['read', 'create', 'update', 'delete'],
    reminders: ['read', 'create', 'update', 'delete'],
    csv: ['import', 'export'],
    notifications: ['read', 'update'],
  },
  COMPANY: {
    dashboard: ['read'],
    companies: ['read', 'update'],
    products: ['read', 'create', 'update', 'delete'],
    orders: ['read', 'update'],
    complaints: ['read', 'create', 'reply'],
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
