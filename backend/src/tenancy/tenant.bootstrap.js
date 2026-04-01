import { prisma } from '../config/db.js';
import { DEFAULT_TENANT_ID } from '../utils.js';

export async function ensureDefaultTenant() {
  const existing = await prisma.tenant.findUnique({
    where: { id: DEFAULT_TENANT_ID },
    select: { id: true },
  });

  if (!existing) {
    await prisma.tenant.create({
      data: {
        id: DEFAULT_TENANT_ID,
        name: 'Default Tenant',
        slug: DEFAULT_TENANT_ID,
      },
    });
  }
}
