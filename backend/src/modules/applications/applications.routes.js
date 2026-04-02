import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../config/db.js';
import { asyncHandler, dataWithTenant, getCompanyIdForUser, logActivity, notifyUsers, parsePagination, parseSort, scopeTenant } from '../../utils.js';
import { requirePermission } from '../../middlewares/auth.middleware.js';
import { COMPANY_MANAGER_ROLES, ROLE, isCompanyManager } from '../../config/roles.js';

const router = Router();

const createSchema = z.object({
  companyId: z.string().min(1),
  fullName: z.string().min(2),
  phone: z.string().min(6),
  previousJob: z.string().min(2),
  experience: z.string().min(2),
  message: z.string().max(1000).optional(),
});

const updateSchema = z.object({
  status: z.enum(['APPROVED', 'REJECTED']),
});

router.post('/', requirePermission('applications', 'create'), asyncHandler(async (req, res) => {
  if (req.user.role !== ROLE.USER) return res.status(403).json({ message: 'Only users can apply' });

  const data = createSchema.parse(req.body);
  const company = await prisma.company.findFirst({ where: scopeTenant(req, { id: data.companyId }) });
  if (!company) return res.status(404).json({ message: 'Company not found' });

  const existing = await prisma.jobApplication.findUnique({
    where: { companyId_userId: { companyId: data.companyId, userId: req.user.id } },
  });
  if (existing) return res.status(400).json({ message: 'Application already exists' });

  const item = await prisma.jobApplication.create({
    data: dataWithTenant(req, {
      companyId: data.companyId,
      userId: req.user.id,
      fullName: data.fullName,
      phone: data.phone,
      previousJob: data.previousJob,
      experience: data.experience,
      message: data.message || null,
    }),
  });

  const reviewers = await prisma.user.findMany({
    where: scopeTenant(req, { companyId: company.id, role: { in: COMPANY_MANAGER_ROLES }, deletedAt: null }),
    select: { id: true },
  });
  await notifyUsers(
    reviewers.map((user) => user.id),
    {
      tenantId: req.tenantId,
      title: 'New job application',
      message: `${req.user.name} applied to ${company.name}`,
      data: { applicationId: item.id },
    }
  );

  await logActivity({
    userId: req.user.id,
    tenantId: req.tenantId,
    action: 'JOB_APPLICATION_CREATED',
    entityType: 'JobApplication',
    entityId: item.id,
    message: 'Job application submitted',
  });

  res.status(201).json(item);
}));

router.get('/mine', requirePermission('applications', 'read'), asyncHandler(async (req, res) => {
  if (req.user.role !== ROLE.USER) return res.status(403).json({ message: 'Forbidden' });
  const { skip, limit } = parsePagination(req.query);
  const orderBy = parseSort(req.query, ['createdAt', 'updatedAt'], { createdAt: 'desc' });

  const items = await prisma.jobApplication.findMany({
    where: scopeTenant(req, { userId: req.user.id }),
    include: { company: { select: { id: true, name: true } } },
    orderBy,
    skip,
    take: limit,
  });

  res.json(items);
}));

router.get('/', requirePermission('applications', 'read'), asyncHandler(async (req, res) => {
  const { skip, limit } = parsePagination(req.query);
  const orderBy = parseSort(req.query, ['createdAt', 'updatedAt', 'status'], { createdAt: 'desc' });
  const status = req.query.status ? String(req.query.status) : null;
  const companyIdParam = req.query.companyId ? String(req.query.companyId) : null;

  let where = {};
  if (status) where = { ...where, status };

  if (req.user.role === ROLE.ADMIN) {
    if (companyIdParam) where = { ...where, companyId: companyIdParam };
  } else if (isCompanyManager(req.user.role)) {
    const companyId = await getCompanyIdForUser(req.user.id, req.tenantId);
    if (!companyId) return res.status(404).json({ message: 'Company profile not found' });
    where = { ...where, companyId };
  } else {
    return res.status(403).json({ message: 'Forbidden' });
  }

  const items = await prisma.jobApplication.findMany({
    where: scopeTenant(req, where),
    include: {
      user: { select: { id: true, name: true, email: true } },
      company: { select: { id: true, name: true } },
      decidedBy: { select: { id: true, name: true, email: true } },
    },
    orderBy,
    skip,
    take: limit,
  });

  res.json(items);
}));

router.patch('/:id', requirePermission('applications', 'update'), asyncHandler(async (req, res) => {
  const data = updateSchema.parse(req.body);
  const application = await prisma.jobApplication.findFirst({ where: scopeTenant(req, { id: req.params.id }) });
  if (!application) return res.status(404).json({ message: 'Application not found' });

  if (req.user.role !== ROLE.ADMIN) {
    const companyId = await getCompanyIdForUser(req.user.id, req.tenantId);
    if (!companyId || application.companyId !== companyId) {
      return res.status(403).json({ message: 'Forbidden' });
    }
  }

  const applicant = await prisma.user.findFirst({
    where: scopeTenant(req, { id: application.userId, deletedAt: null }),
    select: { id: true, role: true, companyId: true },
  });
  if (!applicant) return res.status(404).json({ message: 'Applicant not found' });

  if (data.status === 'APPROVED') {
    if (applicant.role !== ROLE.USER) {
      return res.status(400).json({ message: 'Applicant is not eligible for approval' });
    }
    if (applicant.companyId && applicant.companyId !== application.companyId) {
      return res.status(400).json({ message: 'Applicant already belongs to another company' });
    }

    await prisma.user.update({
      where: { id: applicant.id },
      data: { role: ROLE.COMPANY_EMPLOYEE, companyId: application.companyId },
    });
  }

  const updated = await prisma.jobApplication.update({
    where: { id: application.id },
    data: {
      status: data.status,
      decidedById: req.user.id,
      decidedAt: new Date(),
    },
    include: {
      user: { select: { id: true, name: true, email: true } },
      company: { select: { id: true, name: true } },
      decidedBy: { select: { id: true, name: true, email: true } },
    },
  });

  await notifyUsers([application.userId], {
    tenantId: req.tenantId,
    title: 'Job application update',
    message: data.status === 'APPROVED'
      ? 'Your application was approved. Your role is now Employee.'
      : 'Your application was rejected.',
    data: { applicationId: updated.id, status: updated.status },
  });

  await logActivity({
    userId: req.user.id,
    tenantId: req.tenantId,
    action: 'JOB_APPLICATION_DECIDED',
    entityType: 'JobApplication',
    entityId: updated.id,
    message: `Application ${data.status.toLowerCase()}`,
  });

  res.json(updated);
}));

export default router;
