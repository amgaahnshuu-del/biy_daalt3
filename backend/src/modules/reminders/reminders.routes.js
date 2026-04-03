import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../config/db.js';
import { asyncHandler, dataWithTenant, parsePagination, parseSort, scopeTenant } from '../../utils.js';
import { requirePermission } from '../../middlewares/auth.middleware.js';
import { isStaffRole } from '../../config/roles.js';
import { reminderQueue } from '../../jobs/reminder.queue.js';

const router = Router();

const schema = z.object({
  contactId: z.string().optional().nullable(),
  dealId: z.string().optional().nullable(),
  title: z.string().min(2),
  message: z.string().optional().nullable(),
  remindAt: z.string().datetime(),
  emailTo: z.string().email(),
});

router.get('/', requirePermission('reminders', 'read'), asyncHandler(async (req, res) => {
  const { skip, limit } = parsePagination(req.query);
  const orderBy = parseSort(req.query, ['remindAt', 'createdAt'], { remindAt: 'asc' });
  const isStaff = isStaffRole(req.user.role);
  const items = await prisma.reminder.findMany({
    where: scopeTenant(req, isStaff ? {} : { createdBy: req.user.id }),
    include: { contact: true, deal: true },
    orderBy,
    skip,
    take: limit,
  });
  res.json(items);
}));

router.post('/', requirePermission('reminders', 'create'), asyncHandler(async (req, res) => {
  const data = schema.parse(req.body);
  const remindAtDate = new Date(data.remindAt);

  if (data.contactId) {
    const contact = await prisma.contact.findFirst({ where: scopeTenant(req, { id: data.contactId, deletedAt: null }) });
    if (!contact) return res.status(400).json({ message: 'Contact not found' });
  }
  if (data.dealId) {
    const deal = await prisma.deal.findFirst({ where: scopeTenant(req, { id: data.dealId, deletedAt: null }) });
    if (!deal) return res.status(400).json({ message: 'Deal not found' });
  }

  const queueAvailable = Boolean(reminderQueue);
  const item = await prisma.reminder.create({
    data: dataWithTenant(req, {
      ...data,
      remindAt: remindAtDate,
      createdBy: req.user.id,
      status: queueAvailable ? 'QUEUED' : 'PENDING',
    }),
  });

  if (queueAvailable) {
    const delay = Math.max(remindAtDate.getTime() - Date.now(), 0);
    try {
      await reminderQueue.add('send-reminder', { reminderId: item.id }, { delay, jobId: `reminder:${item.id}` });
    } catch (err) {
      console.log('Reminder queue add failed, skipping worker:', err?.message || err);
      const updated = await prisma.reminder.update({
        where: { id: item.id },
        data: { status: 'PENDING' },
      });
      return res.status(201).json(updated);
    }
  }

  res.status(201).json(item);
}));

export default router;
