import { Router } from 'express';
import multer from 'multer';
import { Readable } from 'stream';
import { parse } from 'csv-parse';
import { stringify } from 'csv-stringify/sync';
import { prisma } from '../config/db.js';
import { asyncHandler, dataWithTenant, scopeTenant } from '../utils.js';
import { requirePermission } from '../middlewares/auth.middleware.js';
import { isStaffRole } from '../config/roles.js';

const router = Router();
const upload = multer({ storage: multer.memoryStorage() });

router.post('/import/contacts', requirePermission('csv', 'import'), upload.single('file'), asyncHandler(async (req, res) => {
  if (!req.file) return res.status(400).json({ message: 'CSV file is required' });

  const isStaff = isStaffRole(req.user.role);
  const parser = parse({
    columns: true,
    skip_empty_lines: true,
    trim: true,
  });
  const stream = Readable.from(req.file.buffer.toString('utf-8'));
  stream.pipe(parser);

  const batchSize = 500;
  const maxRows = 10000;
  let imported = 0;
  let seen = 0;
  let batch = [];

  for await (const row of parser) {
    if (seen >= maxRows) break;
    seen += 1;
    const ownerId = isStaff ? (row.ownerId || req.user.id) : req.user.id;
    batch.push(dataWithTenant(req, {
      ownerId,
      name: row.name || 'Unknown',
      phone: row.phone || null,
      email: row.email || null,
      company: row.company || null,
      status: ['LEAD', 'ACTIVE', 'INACTIVE'].includes(row.status) ? row.status : 'LEAD',
    }));

    if (batch.length >= batchSize) {
      await prisma.contact.createMany({ data: batch });
      imported += batch.length;
      batch = [];
    }
  }

  if (batch.length) {
    await prisma.contact.createMany({ data: batch });
    imported += batch.length;
  }

  res.json({ imported });
}));

router.get('/export/contacts', requirePermission('csv', 'export'), asyncHandler(async (req, res) => {
  const isStaff = isStaffRole(req.user.role);
  const items = await prisma.contact.findMany({
    where: scopeTenant(req, {
      deletedAt: null,
      ...(isStaff ? {} : { ownerId: req.user.id }),
    }),
    select: { name: true, phone: true, email: true, company: true, status: true, createdAt: true },
    orderBy: { createdAt: 'desc' },
  });

  const csv = stringify(items, { header: true });
  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', 'attachment; filename="contacts.csv"');
  res.send(csv);
}));

export default router;
