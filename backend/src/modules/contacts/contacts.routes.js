import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../config/db.js';
import { asyncHandler, dataWithTenant, parsePagination, parseSort, scopeTenant } from '../../utils.js';
import { requirePermission } from '../../middlewares/auth.middleware.js';

const router = Router();

const schema = z.object({
  name: z.string().min(2),
  phone: z.string().optional().nullable(),
  email: z.string().email().optional().nullable(),
  company: z.string().optional().nullable(),
  status: z.enum(['LEAD', 'ACTIVE', 'INACTIVE']).optional(),
});

router.get('/', requirePermission('contacts', 'read'), asyncHandler(async (req, res) => {
  const { skip, limit, page } = parsePagination(req.query);
  const q = req.query.q?.toString() || '';
  const status = req.query.status?.toString() || '';
  const ownerIdParam = req.query.ownerId?.toString() || '';
  const orderBy = parseSort(req.query, ['createdAt', 'name'], { createdAt: 'desc' });
  const isStaff = ['ADMIN', 'AGENT'].includes(req.user.role);

  const where = scopeTenant(req, {
    deletedAt: null,
    ...(isStaff ? (ownerIdParam ? { ownerId: ownerIdParam } : {}) : { ownerId: req.user.id }),
    ...(status ? { status } : {}),
    ...(q ? { OR: [{ name: { contains: q, mode: 'insensitive' } }, { email: { contains: q, mode: 'insensitive' } }, { company: { contains: q, mode: 'insensitive' } }] } : {}),
  });

  const [items, total] = await Promise.all([
    prisma.contact.findMany({ where, skip, take: limit, orderBy }),
    prisma.contact.count({ where }),
  ]);

  res.json({ items, page, limit, total });
}));

router.post('/', requirePermission('contacts', 'create'), asyncHandler(async (req, res) => {
  const data = schema.parse(req.body);
  const item = await prisma.contact.create({
    data: dataWithTenant(req, {
      ...data,
      ownerId: req.user.id,
    }),
  });
  res.status(201).json(item);
}));

router.get('/:id', requirePermission('contacts', 'read'), asyncHandler(async (req, res) => {
  const isStaff = ['ADMIN', 'AGENT'].includes(req.user.role);
  const item = await prisma.contact.findFirst({
    where: {
      id: req.params.id,
      tenantId: req.tenantId,
      deletedAt: null,
      ...(isStaff ? {} : { ownerId: req.user.id }),
    },
    include: { deals: true, activities: true, reminders: true },
  });
  if (!item) return res.status(404).json({ message: 'Contact not found' });
  res.json(item);
}));

router.patch('/:id', requirePermission('contacts', 'update'), asyncHandler(async (req, res) => {
  const isStaff = ['ADMIN', 'AGENT'].includes(req.user.role);
  const exists = await prisma.contact.findFirst({
    where: scopeTenant(req, {
      id: req.params.id,
      deletedAt: null,
      ...(isStaff ? {} : { ownerId: req.user.id }),
    }),
    select: { id: true },
  });
  if (!exists) return res.status(404).json({ message: 'Contact not found' });
  const data = schema.partial().parse(req.body);
  const item = await prisma.contact.update({
    where: { id: req.params.id },
    data,
  });
  res.json(item);
}));

router.delete('/:id', requirePermission('contacts', 'delete'), asyncHandler(async (req, res) => {
  const isStaff = ['ADMIN', 'AGENT'].includes(req.user.role);
  const exists = await prisma.contact.findFirst({
    where: scopeTenant(req, {
      id: req.params.id,
      deletedAt: null,
      ...(isStaff ? {} : { ownerId: req.user.id }),
    }),
    select: { id: true },
  });
  if (!exists) return res.status(404).json({ message: 'Contact not found' });
  await prisma.contact.update({
    where: { id: req.params.id },
    data: { deletedAt: new Date() },
  });
  res.json({ message: 'Deleted' });
}));

export default router;
