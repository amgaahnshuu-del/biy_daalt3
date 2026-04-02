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

export const COMPANY_STAFF_ROLES = [
  ROLE.COMPANY_AGENT,
  ROLE.COMPANY_EMPLOYEE,
];

export function isCompanyRole(role) {
  return COMPANY_ROLES.includes(role);
}

export function isCompanyManager(role) {
  return COMPANY_MANAGER_ROLES.includes(role);
}

export function isStaffRole(role) {
  return role === ROLE.ADMIN || isCompanyManager(role);
}
