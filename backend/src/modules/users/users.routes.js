import { Router } from 'express';
import bcrypt from 'bcrypt';
import { z } from 'zod';
import { prisma } from '../../config/db.js';
import { asyncHandler, notifyAdmin, scopeTenant } from '../../utils.js';
import { requirePermission } from '../../middlewares/auth.middleware.js';

const router = Router();

const roleEnum = z.enum(['ADMIN', 'AGENT', 'USER', 'COMPANY']);
const staffRoleEnum = z.enum(['ADMIN', 'AGENT']);

router.get('/', requirePermission('users', 'read'), asyncHandler(async (req, res) => {
  const roleFilter = req.query.role ? roleEnum.parse(req.query.role) : null;
  const q = req.query.q ? String(req.query.q) : null;

  let roleScope = roleFilter ? [roleFilter] : null;
  if (req.user.role === 'AGENT') {
    roleScope = roleScope ? roleScope.filter((role) => ['USER', 'COMPANY'].includes(role)) : ['USER', 'COMPANY'];
  }

  const search = q
    ? {
        OR: [
          { name: { contains: q, mode: 'insensitive' } },
          { email: { contains: q, mode: 'insensitive' } },
        ],
      }
    : {};

  const items = await prisma.user.findMany({
    where: {
      deletedAt: null,
      tenantId: req.tenantId,
      ...(roleScope ? { role: { in: roleScope } } : {}),
      ...search,
    },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      createdAt: true,
      company: { select: { id: true, name: true } },
    },
    orderBy: { createdAt: 'desc' },
  });
  res.json(items);
}));

router.post('/', requirePermission('users', 'create'), asyncHandler(async (req, res) => {
  const body = z.object({
    name: z.string().min(2),
    email: z.string().email(),
    password: z.string().min(6),
    role: staffRoleEnum,
  }).parse(req.body);

  const existing = await prisma.user.findUnique({ where: { email: body.email } });
  if (existing) return res.status(400).json({ message: 'Email already exists' });

  const passwordHash = await bcrypt.hash(body.password, 10);

  const item = await prisma.user.create({
    data: {
      tenantId: req.tenantId,
      name: body.name,
      email: body.email,
      passwordHash,
      role: body.role,
    },
    select: { id: true, name: true, email: true, role: true },
  });

  void notifyAdmin({
    subject: `New staff user created: ${item.name}`,
    html: `
      <p>A new staff account was created.</p>
      <p><strong>Name:</strong> ${item.name}</p>
      <p><strong>Email:</strong> ${item.email}</p>
      <p><strong>Role:</strong> ${item.role}</p>
      <p><strong>Created by:</strong> ${req.user.name} (${req.user.email})</p>
    `,
  });

  res.status(201).json(item);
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
