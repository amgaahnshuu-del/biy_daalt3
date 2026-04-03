import { Router } from 'express';
import bcrypt from 'bcrypt';
import { z } from 'zod';
import { prisma } from '../../config/db.js';
import { asyncHandler, getCompanyIdForUser, notifyAdminWithCode, scopeTenant } from '../../utils.js';
import { requirePermission } from '../../middlewares/auth.middleware.js';
import { COMPANY_STAFF_ROLES, ROLE, isCompanyManager } from '../../config/roles.js';

const router = Router();

const roleEnum = z.enum(['ADMIN', 'USER', 'COMPANY_ADMIN', 'COMPANY_AGENT', 'COMPANY_EMPLOYEE']);
const staffRoleEnum = z.enum(['ADMIN', 'COMPANY_ADMIN', 'COMPANY_AGENT', 'COMPANY_EMPLOYEE']);
const createUserSchema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  password: z.string().min(6),
  role: roleEnum,
  companyId: z.string().optional(),
  companyName: z.string().min(2).optional(),
  companyDescription: z.string().max(400).optional(),
  companyPhone: z.string().max(50).optional(),
  companyAddress: z.string().max(200).optional(),
});

router.get('/', requirePermission('users', 'read'), asyncHandler(async (req, res) => {
  const roleFilter = req.query.role ? roleEnum.parse(req.query.role) : null;
  const q = req.query.q ? String(req.query.q) : null;

  let roleScope = roleFilter ? [roleFilter] : null;
  if (isCompanyManager(req.user.role)) {
    roleScope = roleScope
      ? roleScope.filter((role) => COMPANY_STAFF_ROLES.includes(role))
      : [...COMPANY_STAFF_ROLES];
  }

  const search = q
    ? {
        OR: [
          { name: { contains: q, mode: 'insensitive' } },
          { email: { contains: q, mode: 'insensitive' } },
        ],
      }
    : {};

  const companyId = isCompanyManager(req.user.role)
    ? await getCompanyIdForUser(req.user.id, req.tenantId)
    : null;

  const items = await prisma.user.findMany({
    where: {
      deletedAt: null,
      tenantId: req.tenantId,
      ...(roleScope ? { role: { in: roleScope } } : {}),
      ...(companyId ? { companyId } : {}),
      ...search,
    },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      createdAt: true,
      companyMember: { select: { id: true, name: true } },
      company: { select: { id: true, name: true } },
    },
    orderBy: { createdAt: 'desc' },
  });
  res.json(items);
}));

router.post('/', requirePermission('users', 'create'), asyncHandler(async (req, res) => {
  const body = createUserSchema.parse(req.body);

  const existing = await prisma.user.findUnique({ where: { email: body.email } });
  if (existing) return res.status(400).json({ message: 'Email already exists' });

  let company = null;
  let resolvedCompanyId = body.companyId || null;

  if (req.user.role === ROLE.COMPANY_ADMIN) {
    if (![ROLE.COMPANY_AGENT, ROLE.COMPANY_EMPLOYEE].includes(body.role)) {
      return res.status(400).json({ message: 'Only agent or employee can be added by company admin' });
    }
    resolvedCompanyId = await getCompanyIdForUser(req.user.id, req.tenantId);
    if (!resolvedCompanyId) return res.status(404).json({ message: 'Company profile not found' });
  } else if ([ROLE.COMPANY_AGENT, ROLE.COMPANY_EMPLOYEE].includes(body.role) && !resolvedCompanyId) {
    return res.status(400).json({ message: 'companyId is required for company staff' });
  }

  if (body.role === ROLE.COMPANY_ADMIN && resolvedCompanyId) {
    company = await prisma.company.findFirst({ where: scopeTenant(req, { id: resolvedCompanyId }) });
    if (!company) return res.status(400).json({ message: 'Company not found' });
  }

  const passwordHash = await bcrypt.hash(body.password, 10);

  const item = await prisma.user.create({
    data: {
      tenantId: req.tenantId,
      name: body.name,
      email: body.email,
      passwordHash,
      role: body.role,
      companyId: resolvedCompanyId,
    },
    select: { id: true, name: true, email: true, role: true, companyId: true },
  });

  if (body.role === ROLE.COMPANY_ADMIN) {
    if (!resolvedCompanyId) {
      company = await prisma.company.create({
        data: {
          tenantId: req.tenantId,
          ownerId: item.id,
          name: body.companyName || body.name,
          description: body.companyDescription || null,
          phone: body.companyPhone || null,
          address: body.companyAddress || null,
        },
      });
      await prisma.user.update({
        where: { id: item.id },
        data: { companyId: company.id },
      });
    }
  }

  if ([ROLE.USER, ROLE.COMPANY_ADMIN, ROLE.COMPANY_AGENT].includes(item.role)) {
    void notifyAdminWithCode({
      subject: `New user created: ${item.name}`,
      html: `
        <p>A new account was created.</p>
        <p><strong>Name:</strong> ${item.name}</p>
        <p><strong>Email:</strong> ${item.email}</p>
        <p><strong>Role:</strong> ${item.role}</p>
        ${company ? `<p><strong>Company:</strong> ${company.name}</p>` : ''}
        <p><strong>Created by:</strong> ${req.user.name} (${req.user.email})</p>
      `,
    });
  }

  res.status(201).json({ ...item, company });
}));

router.patch('/:id/role', requirePermission('users', 'update'), asyncHandler(async (req, res) => {
  const body = z.object({ role: staffRoleEnum }).parse(req.body);

  const target = await prisma.user.findFirst({
    where: scopeTenant(req, { id: req.params.id, deletedAt: null }),
    select: { id: true },
  });
  if (!target) return res.status(404).json({ message: 'User not found' });

  const item = await prisma.user.update({
    where: { id: req.params.id },
    data: { role: body.role },
    select: { id: true, name: true, email: true, role: true },
  });
  res.json(item);
}));

router.delete('/:id', requirePermission('users', 'delete'), asyncHandler(async (req, res) => {
  const target = await prisma.user.findFirst({
    where: scopeTenant(req, { id: req.params.id, deletedAt: null }),
    select: { id: true, role: true, companyId: true, name: true, email: true },
  });
  if (!target) return res.status(404).json({ message: 'User not found' });

  if (target.id === req.user.id) {
    return res.status(400).json({ message: 'You cannot delete your own account' });
  }

  if (req.user.role === ROLE.COMPANY_ADMIN) {
    const companyId = await getCompanyIdForUser(req.user.id, req.tenantId);
    if (!companyId || target.companyId !== companyId) {
      return res.status(403).json({ message: 'Forbidden' });
    }
    if (![ROLE.COMPANY_AGENT, ROLE.COMPANY_EMPLOYEE].includes(target.role)) {
      return res.status(403).json({ message: 'Only agent or employee can be deleted' });
    }
  }

  if (target.role === 'ADMIN') {
    const adminCount = await prisma.user.count({
      where: scopeTenant(req, { role: 'ADMIN', deletedAt: null }),
    });
    if (adminCount <= 1) {
      return res.status(400).json({ message: 'At least one admin must remain' });
    }
  }

  await prisma.user.update({
    where: { id: target.id },
    data: { deletedAt: new Date() },
  });

  if ([ROLE.USER, ROLE.COMPANY_ADMIN, ROLE.COMPANY_AGENT].includes(target.role)) {
    void notifyAdminWithCode({
      subject: `User deleted: ${target.name}`,
      html: `
        <p>An account was deleted.</p>
        <p><strong>Name:</strong> ${target.name}</p>
        <p><strong>Email:</strong> ${target.email}</p>
        <p><strong>Role:</strong> ${target.role}</p>
        <p><strong>Deleted by:</strong> ${req.user.name} (${req.user.email})</p>
      `,
    });
  }

  res.json({ ok: true });
}));

router.get('/:id/profile', requirePermission('profile', 'read'), asyncHandler(async (req, res) => {
  const userId = req.params.id;
  if (req.user.role === 'USER' && req.user.id !== userId) {
    return res.status(403).json({ message: 'Forbidden' });
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, tenantId: true, name: true, email: true, role: true, createdAt: true },
  });
  if (!user || user.tenantId !== req.tenantId) return res.status(404).json({ message: 'User not found' });

  const orders = await prisma.order.findMany({
    where: scopeTenant(req, { userId }),
    include: { items: { include: { product: { include: { company: true } } } } },
    orderBy: { createdAt: 'desc' },
    take: 10,
  });

  const spentAgg = await prisma.order.aggregate({
    where: scopeTenant(req, { userId }),
    _sum: { total: true },
    _count: { _all: true },
  });

  const complaints = await prisma.complaint.findMany({
    where: scopeTenant(req, { createdById: userId }),
    orderBy: { createdAt: 'desc' },
    take: 10,
  });

  res.json({
    user,
    stats: {
      orders: spentAgg._count._all || 0,
      spent: spentAgg._sum.total || 0,
      complaints: complaints.length,
    },
    recentOrders: orders,
    recentComplaints: complaints,
  });
}));

export default router;
