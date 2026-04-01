import { Router } from 'express';
import { prisma } from '../../config/db.js';
import { asyncHandler, scopeTenant } from '../../utils.js';
import { requirePermission } from '../../middlewares/auth.middleware.js';

const router = Router();

router.get('/', requirePermission('notifications', 'read'), asyncHandler(async (req, res) => {
  const items = await prisma.notification.findMany({
    where: scopeTenant(req, { userId: req.user.id }),
    orderBy: { createdAt: 'desc' },
    take: 50,
  });
  res.json(items);
}));

router.patch('/:id/read', requirePermission('notifications', 'update'), asyncHandler(async (req, res) => {
  const item = await prisma.notification.findFirst({ where: scopeTenant(req, { id: req.params.id }) });
  if (!item || item.userId !== req.user.id) return res.status(404).json({ message: 'Not found' });

  const updated = await prisma.notification.update({
    where: { id: item.id },
    data: { readAt: new Date() },
  });
  res.json(updated);
}));

router.patch('/read-all', requirePermission('notifications', 'update'), asyncHandler(async (req, res) => {
  await prisma.notification.updateMany({
    where: scopeTenant(req, { userId: req.user.id, readAt: null }),
    data: { readAt: new Date() },
  });
  res.json({ ok: true });
}));

export default router;
