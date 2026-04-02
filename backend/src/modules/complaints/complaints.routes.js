import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../config/db.js';
import { asyncHandler, dataWithTenant, getCompanyIdForUser, logActivity, notifyUsers, notifyAdmin, parsePagination, parseSort, scopeTenant } from '../../utils.js';
import { requirePermission } from '../../middlewares/auth.middleware.js';
import { COMPANY_MANAGER_ROLES, ROLE, isCompanyManager, isCompanyRole } from '../../config/roles.js';

const router = Router();

const createSchema = z.object({
  subject: z.string().min(3).max(120),
  message: z.string().min(10).max(1000),
  companyId: z.string().optional(),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT']).optional(),
});

const updateSchema = z.object({
  status: z.enum(['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED']).optional(),
  assignedAgentId: z.string().optional(),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT']).optional(),
  slaDueAt: z.string().datetime().optional(),
  internalNote: z.string().max(2000).optional(),
});

const replySchema = z.object({
  message: z.string().min(2).max(1000),
});

function getSlaDueAt(priority) {
  const hoursByPriority = {
    LOW: 72,
    MEDIUM: 48,
    HIGH: 24,
    URGENT: 6,
  };
  const hours = hoursByPriority[priority] ?? hoursByPriority.MEDIUM;
  return new Date(Date.now() + hours * 60 * 60 * 1000);
}

router.post('/', requirePermission('complaints', 'create'), asyncHandler(async (req, res) => {
  const data = createSchema.parse(req.body);

  if (data.companyId) {
    const company = await prisma.company.findFirst({ where: scopeTenant(req, { id: data.companyId }) });
    if (!company) return res.status(400).json({ message: 'Company not found' });
  }

  const priority = data.priority || 'MEDIUM';
  const slaDueAt = getSlaDueAt(priority);

  const item = await prisma.complaint.create({
    data: dataWithTenant(req, {
      createdById: req.user.id,
      companyId: data.companyId || null,
      subject: data.subject,
      message: data.message,
      priority,
      slaDueAt,
    }),
  });

  await logActivity({
    userId: req.user.id,
    tenantId: req.tenantId,
    action: 'COMPLAINT_CREATED',
    entityType: 'Complaint',
    entityId: item.id,
    message: 'Complaint created',
    newValue: { subject: item.subject, priority },
  });

  const companyOwnerId = item.companyId
    ? (await prisma.company.findFirst({ where: { id: item.companyId, tenantId: req.tenantId } }))?.ownerId
    : null;
  const agents = item.companyId
    ? await prisma.user.findMany({
        where: scopeTenant(req, { role: { in: COMPANY_MANAGER_ROLES }, companyId: item.companyId, deletedAt: null }),
        select: { id: true },
      })
    : [];
  await notifyUsers(
    [companyOwnerId, ...agents.map((agent) => agent.id)],
    {
      tenantId: req.tenantId,
      title: 'New complaint',
      message: item.subject,
      data: { complaintId: item.id },
    }
  );

  void notifyAdmin({
    subject: `New complaint: ${item.subject}`,
    html: `
      <p>A new complaint was submitted.</p>
      <p><strong>Subject:</strong> ${item.subject}</p>
      <p><strong>Priority:</strong> ${item.priority}</p>
      <p><strong>From:</strong> ${req.user.name} (${req.user.email})</p>
    `,
  });

  res.status(201).json(item);
}));

router.get('/', requirePermission('complaints', 'read'), asyncHandler(async (req, res) => {
  const { skip, limit } = parsePagination(req.query);
  const orderBy = parseSort(req.query, ['createdAt', 'priority', 'status', 'slaDueAt'], { createdAt: 'desc' });
  let where = {};
  const status = req.query.status ? String(req.query.status) : null;
  const priority = req.query.priority ? String(req.query.priority) : null;
  const q = req.query.q ? String(req.query.q) : null;
  const dateFrom = req.query.dateFrom ? new Date(String(req.query.dateFrom)) : null;
  const dateTo = req.query.dateTo ? new Date(String(req.query.dateTo)) : null;
  const companyIdParam = req.query.companyId ? String(req.query.companyId) : null;
  const assignedAgentId = req.query.assignedAgentId ? String(req.query.assignedAgentId) : null;

  if (req.user.role === ROLE.USER) {
    where = { createdById: req.user.id };
  }

  if (isCompanyRole(req.user.role)) {
    const companyId = await getCompanyIdForUser(req.user.id, req.tenantId);
    const or = [{ createdById: req.user.id }];
    if (companyId) or.push({ companyId });
    where = { OR: or };
  }

  if (status) {
    where = { ...where, status };
  }

  if (priority) {
    where = { ...where, priority };
  }

  if (companyIdParam && req.user.role === ROLE.ADMIN) {
    where = { ...where, companyId: companyIdParam };
  }

  if (assignedAgentId && req.user.role === ROLE.ADMIN) {
    where = { ...where, assignedAgentId };
  }

  if (dateFrom || dateTo) {
    where = {
      ...where,
      createdAt: {
        ...(dateFrom ? { gte: dateFrom } : {}),
        ...(dateTo ? { lte: dateTo } : {}),
      },
    };
  }

  if (q) {
    const search = {
      OR: [
        { subject: { contains: q, mode: 'insensitive' } },
        { message: { contains: q, mode: 'insensitive' } },
      ],
    };
    where = { AND: [where, search] };
  }

  const items = await prisma.complaint.findMany({
    where: scopeTenant(req, where),
    include: {
      createdBy: { select: { id: true, name: true, email: true, role: true } },
      assignedAgent: { select: { id: true, name: true, email: true } },
      company: { select: { id: true, name: true } },
      replies: {
        include: { author: { select: { id: true, name: true, email: true, role: true } } },
        orderBy: { createdAt: 'asc' },
      },
    },
    orderBy,
    skip,
    take: limit,
  });

  if (req.user.role === ROLE.ADMIN || isCompanyManager(req.user.role)) {
    return res.json(items);
  }

  const sanitized = items.map((item) => ({ ...item, internalNote: null }));
  return res.json(sanitized);
}));

router.patch('/:id', requirePermission('complaints', 'update'), asyncHandler(async (req, res) => {
  const data = updateSchema.parse(req.body);
  const complaint = await prisma.complaint.findFirst({ where: scopeTenant(req, { id: req.params.id }) });
  if (!complaint) return res.status(404).json({ message: 'Complaint not found' });

  let assignedAgentId = data.assignedAgentId || null;
  if (req.user.role === ROLE.COMPANY_AGENT) {
    assignedAgentId = req.user.id;
  }
  if (assignedAgentId) {
    const agent = await prisma.user.findFirst({
      where: scopeTenant(req, { id: assignedAgentId, role: ROLE.COMPANY_AGENT, deletedAt: null }),
      select: { id: true, companyId: true },
    });
    if (!agent) return res.status(400).json({ message: 'Assigned agent not found' });
    if (req.user.role !== ROLE.ADMIN && agent.companyId !== complaint.companyId) {
      return res.status(400).json({ message: 'Assigned agent must belong to the same company' });
    }
  }

  let resolvedAt = complaint.resolvedAt;
  if (data.status) {
    resolvedAt = ['RESOLVED', 'CLOSED'].includes(data.status) ? new Date() : null;
  }

  const nextPriority = data.priority ?? complaint.priority;
  const nextSlaDueAt = data.slaDueAt
    ? new Date(data.slaDueAt)
    : data.priority
      ? getSlaDueAt(nextPriority)
      : complaint.slaDueAt;

  const updated = await prisma.complaint.update({
    where: { id: complaint.id },
    data: {
      status: data.status ?? complaint.status,
      assignedAgentId: assignedAgentId ?? complaint.assignedAgentId,
      priority: nextPriority,
      slaDueAt: nextSlaDueAt,
      internalNote: data.internalNote ?? complaint.internalNote,
      resolvedAt,
    },
    include: {
      createdBy: { select: { id: true, name: true, email: true, role: true } },
      assignedAgent: { select: { id: true, name: true, email: true } },
      company: { select: { id: true, name: true } },
      replies: {
        include: { author: { select: { id: true, name: true, email: true, role: true } } },
        orderBy: { createdAt: 'asc' },
      },
    },
  });

  await logActivity({
    userId: req.user.id,
    tenantId: req.tenantId,
    action: 'COMPLAINT_UPDATED',
    entityType: 'Complaint',
    entityId: complaint.id,
    message: `Complaint updated (${updated.status})`,
    oldValue: { status: complaint.status, priority: complaint.priority },
    newValue: { status: updated.status, priority: updated.priority },
  });

  const companyOwnerId = updated.companyId
    ? (await prisma.company.findFirst({ where: { id: updated.companyId, tenantId: req.tenantId } }))?.ownerId
    : null;
  await notifyUsers(
    [updated.createdById, companyOwnerId, updated.assignedAgentId],
    {
      tenantId: req.tenantId,
      title: 'Complaint update',
      message: `${updated.subject} - ${updated.status}`,
      data: { complaintId: updated.id },
    }
  );

  void notifyAdmin({
    subject: `Complaint update: ${updated.subject}`,
    html: `
      <p>Complaint status updated.</p>
      <p><strong>Subject:</strong> ${updated.subject}</p>
      <p><strong>Status:</strong> ${updated.status}</p>
      <p><strong>Updated by:</strong> ${req.user.name} (${req.user.email})</p>
    `,
  });

  res.json(updated);
}));

router.post('/:id/replies', requirePermission('complaints', 'reply'), asyncHandler(async (req, res) => {
  const data = replySchema.parse(req.body);
  const complaint = await prisma.complaint.findFirst({ where: scopeTenant(req, { id: req.params.id }) });
  if (!complaint) return res.status(404).json({ message: 'Complaint not found' });

  if (isCompanyRole(req.user.role)) {
    const companyId = await getCompanyIdForUser(req.user.id, req.tenantId);
    const ownsComplaint = companyId && complaint.companyId === companyId;
    const isAuthor = complaint.createdById === req.user.id;
    if (!ownsComplaint && !isAuthor) {
      return res.status(403).json({ message: 'Forbidden' });
    }
  }

  const reply = await prisma.complaintReply.create({
    data: dataWithTenant(req, {
      complaintId: complaint.id,
      authorId: req.user.id,
      message: data.message,
    }),
    include: {
      author: { select: { id: true, name: true, email: true, role: true } },
    },
  });

  await logActivity({
    userId: req.user.id,
    tenantId: req.tenantId,
    action: 'COMPLAINT_REPLY',
    entityType: 'Complaint',
    entityId: complaint.id,
    message: 'Complaint reply added',
  });

  const companyOwnerId = complaint.companyId
    ? (await prisma.company.findFirst({ where: { id: complaint.companyId, tenantId: req.tenantId } }))?.ownerId
    : null;
  const notifyTargets = [complaint.createdById, complaint.assignedAgentId, companyOwnerId]
    .filter((id) => id && id !== req.user.id);

  await notifyUsers(notifyTargets, {
    tenantId: req.tenantId,
    title: 'New complaint reply',
    message: complaint.subject,
    data: { complaintId: complaint.id },
  });

  void notifyAdmin({
    subject: `Complaint reply: ${complaint.subject}`,
    html: `
      <p>A new complaint reply was added.</p>
      <p><strong>Subject:</strong> ${complaint.subject}</p>
      <p><strong>Author:</strong> ${req.user.name} (${req.user.email})</p>
    `,
  });

  res.status(201).json(reply);
}));

export default router;
