import { Router } from 'express';
import { prisma } from '../../config/db.js';
import { redis } from '../../config/redis.js';
import { env } from '../../config/env.js';
import { asyncHandler, scopeTenant } from '../../utils.js';
import { requirePermission } from '../../middlewares/auth.middleware.js';

const router = Router();

router.get('/summary', requirePermission('dashboard', 'read'), asyncHandler(async (req, res) => {
  const role = req.user.role;
  const cacheTtl = Math.max(Number(env.dashboardCacheTtl || 60), 0);
  const cacheKey = `dashboard:${req.tenantId}:${role}:${req.user.id}`;

  if (cacheTtl > 0) {
    try {
      const cached = await redis.get(cacheKey);
      if (cached) {
        return res.json(JSON.parse(cached));
      }
    } catch (err) {
      console.log('Dashboard cache read failed:', err?.message || err);
    }
  }

  const send = async (payload) => {
    if (cacheTtl > 0) {
      try {
        await redis.set(cacheKey, JSON.stringify(payload), 'EX', cacheTtl);
      } catch (err) {
        console.log('Dashboard cache write failed:', err?.message || err);
      }
    }
    return res.json(payload);
  };

  if (role === 'ADMIN') {
    const upcomingDate = new Date();
    upcomingDate.setDate(upcomingDate.getDate() + 7);

    const [
      users,
      agents,
      companies,
      products,
      orders,
      revenueAgg,
      avgOrderAgg,
      complaints,
      dealsTotal,
      dealsWonCount,
      dealsWonAgg,
      upcomingDeals,
    ] = await Promise.all([
      prisma.user.count({ where: scopeTenant(req, { role: 'USER', deletedAt: null }) }),
      prisma.user.count({ where: scopeTenant(req, { role: 'AGENT', deletedAt: null }) }),
      prisma.company.count({ where: scopeTenant(req) }),
      prisma.product.count({ where: scopeTenant(req) }),
      prisma.order.count({ where: scopeTenant(req) }),
      prisma.order.aggregate({ where: scopeTenant(req), _sum: { total: true } }),
      prisma.order.aggregate({ where: scopeTenant(req), _avg: { total: true } }),
      prisma.complaint.count({ where: scopeTenant(req) }),
      prisma.deal.count({ where: scopeTenant(req, { deletedAt: null }) }),
      prisma.deal.count({ where: scopeTenant(req, { deletedAt: null, stage: 'WON' }) }),
      prisma.deal.aggregate({
        where: scopeTenant(req, { deletedAt: null, stage: 'WON' }),
        _sum: { value: true },
      }),
      prisma.deal.count({
        where: scopeTenant(req, {
          deletedAt: null,
          stage: { notIn: ['WON', 'LOST'] },
          expectedCloseDate: { gte: new Date(), lte: upcomingDate },
        }),
      }),
    ]);

    const resolvedComplaints = await prisma.complaint.findMany({
      where: scopeTenant(req, { resolvedAt: { not: null } }),
      select: { createdAt: true, resolvedAt: true },
      take: 200,
    });
    const resolutionAvg = resolvedComplaints.length
      ? resolvedComplaints.reduce((sum, item) => sum + (item.resolvedAt - item.createdAt), 0) / resolvedComplaints.length
      : 0;

    const conversionRate = users ? Number(((orders / users) * 100).toFixed(2)) : 0;
    const pipelineConversionRate = dealsTotal
      ? Number(((dealsWonCount / dealsTotal) * 100).toFixed(2))
      : 0;

    const recentOrders = await prisma.order.findMany({
      take: 5,
      orderBy: { createdAt: 'desc' },
      where: scopeTenant(req),
      include: {
        user: { select: { id: true, name: true, email: true } },
        items: { include: { product: { include: { company: true } } } },
      },
    });

    const payload = {
      role,
      stats: {
        users,
        agents,
        companies,
        products,
        orders,
        revenue: revenueAgg._sum.total || 0,
        complaints,
        avgOrderValue: avgOrderAgg._avg.total || 0,
        conversionRate,
        wonDealValue: dealsWonAgg._sum.value || 0,
        pipelineConversionRate,
        upcomingDeadlines: upcomingDeals,
        avgResolutionTimeHours: Number((resolutionAvg / (1000 * 60 * 60)).toFixed(2)),
      },
      recentOrders,
    };

    return send(payload);
  }

  if (role === 'AGENT') {
    const [users, companies, complaintsOpen, complaintsTotal] = await Promise.all([
      prisma.user.count({ where: scopeTenant(req, { role: 'USER', deletedAt: null }) }),
      prisma.company.count({ where: scopeTenant(req) }),
      prisma.complaint.count({ where: scopeTenant(req, { status: 'OPEN' }) }),
      prisma.complaint.count({ where: scopeTenant(req) }),
    ]);

    const resolvedComplaints = await prisma.complaint.findMany({
      where: scopeTenant(req, { resolvedAt: { not: null } }),
      select: { createdAt: true, resolvedAt: true },
      take: 200,
    });
    const resolutionAvg = resolvedComplaints.length
      ? resolvedComplaints.reduce((sum, item) => sum + (item.resolvedAt - item.createdAt), 0) / resolvedComplaints.length
      : 0;

    const recentComplaints = await prisma.complaint.findMany({
      take: 6,
      orderBy: { createdAt: 'desc' },
      where: scopeTenant(req),
      include: {
        createdBy: { select: { id: true, name: true, email: true, role: true } },
        company: { select: { id: true, name: true } },
      },
    });

    const payload = {
      role,
      stats: {
        users,
        companies,
        complaintsOpen,
        complaintsTotal,
        avgResolutionTimeHours: Number((resolutionAvg / (1000 * 60 * 60)).toFixed(2)),
      },
      recentComplaints,
    };

    return send(payload);
  }

  if (role === 'COMPANY') {
    const company = await prisma.company.findFirst({ where: scopeTenant(req, { ownerId: req.user.id }) });
    if (!company) return res.status(404).json({ message: 'Company profile not found' });

    const upcomingDate = new Date();
    upcomingDate.setDate(upcomingDate.getDate() + 7);

    const [products, activeProducts, orders, revenueAgg, complaints, dealsTotal, dealsWonCount, dealsWonAgg, upcomingDeals] = await Promise.all([
      prisma.product.count({ where: scopeTenant(req, { companyId: company.id }) }),
      prisma.product.count({ where: scopeTenant(req, { companyId: company.id, isActive: true }) }),
      prisma.order.count({ where: scopeTenant(req, { items: { some: { product: { companyId: company.id } } } }) }),
      prisma.orderItem.aggregate({
        where: scopeTenant(req, { product: { companyId: company.id } }),
        _sum: { subtotal: true },
      }),
      prisma.complaint.count({ where: scopeTenant(req, { companyId: company.id }) }),
      prisma.deal.count({ where: scopeTenant(req, { deletedAt: null, ownerId: req.user.id }) }),
      prisma.deal.count({ where: scopeTenant(req, { deletedAt: null, ownerId: req.user.id, stage: 'WON' }) }),
      prisma.deal.aggregate({
        where: scopeTenant(req, { deletedAt: null, ownerId: req.user.id, stage: 'WON' }),
        _sum: { value: true },
      }),
      prisma.deal.count({
        where: scopeTenant(req, {
          deletedAt: null,
          ownerId: req.user.id,
          stage: { notIn: ['WON', 'LOST'] },
          expectedCloseDate: { gte: new Date(), lte: upcomingDate },
        }),
      }),
    ]);

    const avgOrderAgg = await prisma.order.aggregate({
      where: scopeTenant(req, { items: { some: { product: { companyId: company.id } } } }),
      _avg: { total: true },
    });

    const recentOrders = await prisma.order.findMany({
      take: 5,
      orderBy: { createdAt: 'desc' },
      where: scopeTenant(req, { items: { some: { product: { companyId: company.id } } } }),
      include: {
        user: { select: { id: true, name: true, email: true } },
        items: { include: { product: true } },
      },
    });

    const filteredOrders = recentOrders.map((order) => ({
      ...order,
      items: order.items.filter((item) => item.product.companyId === company.id),
    }));

    const payload = {
      role,
      stats: {
        products,
        activeProducts,
        orders,
        revenue: revenueAgg._sum.subtotal || 0,
        complaints,
        avgOrderValue: avgOrderAgg._avg.total || 0,
        wonDealValue: dealsWonAgg._sum.value || 0,
        pipelineConversionRate: dealsTotal ? Number(((dealsWonCount / dealsTotal) * 100).toFixed(2)) : 0,
        upcomingDeadlines: upcomingDeals,
      },
      recentOrders: filteredOrders,
      company: { id: company.id, name: company.name },
    };

    return send(payload);
  }

  const upcomingDate = new Date();
  upcomingDate.setDate(upcomingDate.getDate() + 7);

  const [orders, spentAgg, companies, avgOrderAgg, dealsTotal, dealsWonCount, dealsWonAgg, upcomingDeals] = await Promise.all([
    prisma.order.count({ where: scopeTenant(req, { userId: req.user.id }) }),
    prisma.order.aggregate({ where: scopeTenant(req, { userId: req.user.id }), _sum: { total: true } }),
    prisma.company.count({ where: scopeTenant(req) }),
    prisma.order.aggregate({ where: scopeTenant(req, { userId: req.user.id }), _avg: { total: true } }),
    prisma.deal.count({ where: scopeTenant(req, { deletedAt: null, ownerId: req.user.id }) }),
    prisma.deal.count({ where: scopeTenant(req, { deletedAt: null, ownerId: req.user.id, stage: 'WON' }) }),
    prisma.deal.aggregate({ where: scopeTenant(req, { deletedAt: null, ownerId: req.user.id, stage: 'WON' }), _sum: { value: true } }),
    prisma.deal.count({
      where: scopeTenant(req, {
        deletedAt: null,
        ownerId: req.user.id,
        stage: { notIn: ['WON', 'LOST'] },
        expectedCloseDate: { gte: new Date(), lte: upcomingDate },
      }),
    }),
  ]);

  const recentOrders = await prisma.order.findMany({
    take: 5,
    orderBy: { createdAt: 'desc' },
    where: scopeTenant(req, { userId: req.user.id }),
    include: { items: { include: { product: { include: { company: true } } } } },
  });

  const payload = {
    role,
    stats: {
      orders,
      spent: spentAgg._sum.total || 0,
      companies,
      avgOrderValue: avgOrderAgg._avg.total || 0,
      wonDealValue: dealsWonAgg._sum.value || 0,
      pipelineConversionRate: dealsTotal ? Number(((dealsWonCount / dealsTotal) * 100).toFixed(2)) : 0,
      upcomingDeadlines: upcomingDeals,
    },
    recentOrders,
  };

  return send(payload);
}));

export default router;
