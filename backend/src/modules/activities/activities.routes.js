import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../config/db.js';
import { asyncHandler, dataWithTenant, parsePagination, parseSort, scopeTenant } from '../../utils.js';
import { requirePermission } from '../../middlewares/auth.middleware.js';
import { isStaffRole } from '../../config/roles.js';

const router = Router();

const schema = z.object({
  contactId: z.string().optional().nullable(),
  dealId: z.string().optional().nullable(),
  type: z.enum(['CALL', 'EMAIL', 'MEETING']),
  note: z.string().min(2),
});

router.get('/', requirePermission('activities', 'read'), asyncHandler(async (req, res) => {
  const { skip, limit } = parsePagination(req.query);
  const orderBy = parseSort(req.query, ['createdAt'], { createdAt: 'desc' });
  const isStaff = isStaffRole(req.user.role);
  const items = await prisma.activity.findMany({
    where: scopeTenant(req, isStaff ? {} : { createdBy: req.user.id }),
    include: { contact: true, deal: true, creator: true },
    orderBy,
    skip,
    take: limit,
  });
  res.json(items);
}));

router.post('/', requirePermission('activities', 'create'), asyncHandler(async (req, res) => {
  const data = schema.parse(req.body);
  if (data.contactId) {
    const contact = await prisma.contact.findFirst({ where: scopeTenant(req, { id: data.contactId, deletedAt: null }) });
    if (!contact) return res.status(400).json({ message: 'Contact not found' });
  }
  if (data.dealId) {
    const deal = await prisma.deal.findFirst({ where: scopeTenant(req, { id: data.dealId, deletedAt: null }) });
    if (!deal) return res.status(400).json({ message: 'Deal not found' });
  }
  const item = await prisma.activity.create({
    data: dataWithTenant(req, {
      ...data,
      createdBy: req.user.id,
    }),
  });
  res.status(201).json(item);
}));

export default router;
