export const ROLE = {
  ADMIN: 'ADMIN',
  USER: 'USER',
  COMPANY_ADMIN: 'COMPANY_ADMIN',
  COMPANY_AGENT: 'COMPANY_AGENT',
  COMPANY_EMPLOYEE: 'COMPANY_EMPLOYEE',
};

export const COMPANY_ROLES = [
  ROLE.COMPANY_ADMIN,
  ROLE.COMPANY_AGENT,
  ROLE.COMPANY_EMPLOYEE,
];

export const COMPANY_MANAGER_ROLES = [
  ROLE.COMPANY_ADMIN,
  ROLE.COMPANY_AGENT,
];

export const ROLE_LABEL_KEYS = {
  [ROLE.ADMIN]: 'admin',
  [ROLE.USER]: 'user',
  [ROLE.COMPANY_ADMIN]: 'companyAdmin',
  [ROLE.COMPANY_AGENT]: 'companyAgent',
  [ROLE.COMPANY_EMPLOYEE]: 'employee',
};

export function isCompanyRole(role) {
  return COMPANY_ROLES.includes(role);
}

export function isCompanyManager(role) {
  return COMPANY_MANAGER_ROLES.includes(role);
}

export function getRoleLabel(role, t) {
  const key = ROLE_LABEL_KEYS[role] || role?.toLowerCase() || 'user';
  return t ? t(key) : key;
}
