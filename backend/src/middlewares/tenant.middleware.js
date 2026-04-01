import { DEFAULT_TENANT_ID } from '../utils.js';

export function tenantContext(req, res, next) {
  const headerTenant = req.headers['x-tenant-id'];
  const userTenant = req.user?.tenantId || DEFAULT_TENANT_ID;
  const tenantId = req.user?.role === 'ADMIN' && headerTenant
    ? String(headerTenant)
    : userTenant;

  req.tenantId = tenantId;
  next();
}
