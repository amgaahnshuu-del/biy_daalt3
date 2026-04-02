import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../config/db.js';
import { asyncHandler, getCompanyForUser, getCompanyIdForUser, parsePagination, parseSort, scopeTenant } from '../../utils.js';
import { requirePermission } from '../../middlewares/auth.middleware.js';
import { isCompanyRole } from '../../config/roles.js';

const router = Router();

const updateSchema = z.object({
  name: z.string().min(2).optional(),
  description: z.string().max(400).optional(),
  phone: z.string().max(50).optional(),
  address: z.string().max(200).optional(),
});

router.get('/', requirePermission('companies', 'read'), asyncHandler(async (req, res) => {
  const { skip, limit } = parsePagination(req.query);
  const orderBy = parseSort(req.query, ['createdAt', 'name'], { createdAt: 'desc' });
  const q = req.query.q ? String(req.query.q) : null;

  const where = q
    ? {
        OR: [
          { name: { contains: q, mode: 'insensitive' } },
          { description: { contains: q, mode: 'insensitive' } },
        ],
      }
    : {};

  const items = await prisma.company.findMany({
    where: scopeTenant(req, { ...where, owner: { deletedAt: null } }),
    select: {
      id: true,
      name: true,
      description: true,
      phone: true,
      address: true,
      createdAt: true,
      _count: { select: { products: true } },
    },
    orderBy,
    skip,
    take: limit,
  });
  res.json(items);
}));

router.get('/me', requirePermission('companies', 'read'), asyncHandler(async (req, res) => {
  const company = await getCompanyForUser(req.user.id, req.tenantId);
  if (!company) return res.status(404).json({ message: 'Company profile not found' });
  const withProducts = await prisma.company.findFirst({
    where: scopeTenant(req, { id: company.id, owner: { deletedAt: null } }),
    include: { products: true },
  });
  res.json(withProducts);
}));

router.patch('/me', requirePermission('companies', 'update'), asyncHandler(async (req, res) => {
  const data = updateSchema.parse(req.body);
  const company = await getCompanyForUser(req.user.id, req.tenantId);
  if (!company) return res.status(404).json({ message: 'Company profile not found' });

  const updated = await prisma.company.update({
    where: { id: company.id },
    data,
  });
  res.json(updated);
}));

router.get('/:id', requirePermission('companies', 'read'), asyncHandler(async (req, res) => {
  const item = await prisma.company.findFirst({
    where: scopeTenant(req, { id: req.params.id, owner: { deletedAt: null } }),
    include: {
      products: { where: { isActive: true }, orderBy: { createdAt: 'desc' } },
    },
  });
  if (!item) return res.status(404).json({ message: 'Company not found' });
  res.json(item);
}));

async function getCompanyProfile(req, res, companyId) {
  const company = await prisma.company.findFirst({
    where: scopeTenant(req, { id: companyId, owner: { deletedAt: null } }),
    include: { products: true },
  });
  if (!company) return res.status(404).json({ message: 'Company not found' });

  if (isCompanyRole(req.user.role)) {
    const userCompanyId = await getCompanyIdForUser(req.user.id, req.tenantId);
    if (!userCompanyId || userCompanyId !== company.id) {
      return res.status(403).json({ message: 'Forbidden' });
    }
  }

  const orders = await prisma.order.findMany({
    where: scopeTenant(req, { items: { some: { product: { companyId: company.id } } } }),
    include: {
      user: { select: { id: true, name: true, email: true } },
      items: { include: { product: true } },
    },
    orderBy: { createdAt: 'desc' },
  });

  const orderItems = orders.flatMap((order) =>
    order.items.filter((item) => item.product.companyId === company.id)
  );

  const revenue = orderItems.reduce((sum, item) => sum + item.subtotal, 0);
  const statusCounts = orders.reduce((acc, order) => {
    acc[order.status] = (acc[order.status] || 0) + 1;
    return acc;
  }, {});

  const productRevenue = orderItems.reduce((acc, item) => {
    const key = item.productId;
    acc[key] = acc[key] || { productId: key, name: item.product.name, revenue: 0 };
    acc[key].revenue += item.subtotal;
    return acc;
  }, {});

  const topProducts = Object.values(productRevenue)
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 5);

  const lastDays = 14;
  const startDate = new Date();
  startDate.setDate(startDate.getDate() - (lastDays - 1));

  const dailyMap = new Map();
  for (let i = 0; i < lastDays; i += 1) {
    const day = new Date(startDate);
    day.setDate(startDate.getDate() + i);
    dailyMap.set(day.toISOString().slice(0, 10), 0);
  }

  orderItems.forEach((item) => {
    const dayKey = new Date(item.createdAt).toISOString().slice(0, 10);
    if (dailyMap.has(dayKey)) {
      dailyMap.set(dayKey, dailyMap.get(dayKey) + item.subtotal);
    }
  });

  const dailySales = Array.from(dailyMap.entries()).map(([date, value]) => ({ date, value }));

  const complaints = await prisma.complaint.findMany({
    where: scopeTenant(req, { companyId: company.id }),
    orderBy: { createdAt: 'desc' },
    take: 10,
  });

  return res.json({
    company: {
      id: company.id,
      name: company.name,
      description: company.description,
      phone: company.phone,
      address: company.address,
    },
    stats: {
      orders: orders.length,
      revenue,
      products: company.products.length,
    },
    dailySales,
    topProducts,
    funnel: statusCounts,
    recentOrders: orders.slice(0, 6),
    recentComplaints: complaints,
  });
}

router.get('/:id/profile', requirePermission('companies', 'read'), asyncHandler(async (req, res) => {
  return getCompanyProfile(req, res, req.params.id);
}));

router.get('/me/profile', requirePermission('companies', 'read'), asyncHandler(async (req, res) => {
  const company = await getCompanyForUser(req.user.id, req.tenantId);
  if (!company) return res.status(404).json({ message: 'Company profile not found' });
  return getCompanyProfile(req, res, company.id);
}));

export default router;
