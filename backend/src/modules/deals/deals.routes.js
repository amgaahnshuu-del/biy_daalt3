import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../config/db.js';
import { asyncHandler, dataWithTenant, parsePagination, parseSort, scopeTenant } from '../../utils.js';
import { requirePermission } from '../../middlewares/auth.middleware.js';

const router = Router();

const schema = z.object({
  contactId: z.string().optional().nullable(),
  title: z.string().min(2),
  value: z.number().nonnegative().default(0),
  stage: z.enum(['PROSPECT', 'QUALIFIED', 'PROPOSAL', 'WON', 'LOST']).optional(),
  expectedCloseDate: z.string().datetime().optional().nullable(),
});

router.get('/', requirePermission('deals', 'read'), asyncHandler(async (req, res) => {
  const { skip, limit, page } = parsePagination(req.query);
  const isStaff = ['ADMIN', 'AGENT'].includes(req.user.role);
  const stage = req.query.stage?.toString() || '';
  const orderBy = parseSort(req.query, ['createdAt', 'value', 'expectedCloseDate'], { createdAt: 'desc' });
  const where = scopeTenant(req, {
    deletedAt: null,
    ...(isStaff ? {} : { ownerId: req.user.id }),
    ...(stage ? { stage } : {}),
  });
  const [items, total] = await Promise.all([
    prisma.deal.findMany({ where, skip, take: limit, include: { contact: true }, orderBy }),
    prisma.deal.count({ where }),
  ]);
  res.json({ items, page, limit, total });
}));

router.post('/', requirePermission('deals', 'create'), asyncHandler(async (req, res) => {
  const data = schema.parse(req.body);
  if (data.contactId) {
    const contact = await prisma.contact.findFirst({ where: scopeTenant(req, { id: data.contactId, deletedAt: null }) });
    if (!contact) return res.status(400).json({ message: 'Contact not found' });
  }
  const item = await prisma.deal.create({
    data: dataWithTenant(req, {
      ...data,
      ownerId: req.user.id,
      expectedCloseDate: data.expectedCloseDate ? new Date(data.expectedCloseDate) : null,
    }),
  });
  res.status(201).json(item);
}));

router.patch('/:id', requirePermission('deals', 'update'), asyncHandler(async (req, res) => {
  const isStaff = ['ADMIN', 'AGENT'].includes(req.user.role);
  const exists = await prisma.deal.findFirst({
    where: scopeTenant(req, {
      id: req.params.id,
      deletedAt: null,
      ...(isStaff ? {} : { ownerId: req.user.id }),
    }),
    select: { id: true },
  });
  if (!exists) return res.status(404).json({ message: 'Deal not found' });
  const data = schema.partial().parse(req.body);
  if (data.contactId) {
    const contact = await prisma.contact.findFirst({ where: scopeTenant(req, { id: data.contactId, deletedAt: null }) });
    if (!contact) return res.status(400).json({ message: 'Contact not found' });
  }
  const item = await prisma.deal.update({
    where: { id: req.params.id },
    data: {
      ...data,
      expectedCloseDate: data.expectedCloseDate ? new Date(data.expectedCloseDate) : undefined,
    },
  });
  res.json(item);
}));

router.patch('/:id/stage', requirePermission('deals', 'update'), asyncHandler(async (req, res) => {
  const isStaff = ['ADMIN', 'AGENT'].includes(req.user.role);
  const exists = await prisma.deal.findFirst({
    where: scopeTenant(req, {
      id: req.params.id,
      deletedAt: null,
      ...(isStaff ? {} : { ownerId: req.user.id }),
    }),
    select: { id: true },
  });
  if (!exists) return res.status(404).json({ message: 'Deal not found' });
  const body = z.object({ stage: z.enum(['PROSPECT', 'QUALIFIED', 'PROPOSAL', 'WON', 'LOST']) }).parse(req.body);
  const item = await prisma.deal.update({ where: { id: req.params.id }, data: { stage: body.stage } });
  res.json(item);
}));

router.delete('/:id', requirePermission('deals', 'delete'), asyncHandler(async (req, res) => {
  const isStaff = ['ADMIN', 'AGENT'].includes(req.user.role);
  const exists = await prisma.deal.findFirst({
    where: scopeTenant(req, {
      id: req.params.id,
      deletedAt: null,
      ...(isStaff ? {} : { ownerId: req.user.id }),
    }),
    select: { id: true },
  });
  if (!exists) return res.status(404).json({ message: 'Deal not found' });
  await prisma.deal.update({ where: { id: req.params.id }, data: { deletedAt: new Date() } });
  res.json({ message: 'Deleted' });
}));

export default router;
