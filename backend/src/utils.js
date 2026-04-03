import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { env } from './config/env.js';
import { prisma } from './config/db.js';
import { Resend } from 'resend';

const resendClient = env.resendApiKey ? new Resend(env.resendApiKey) : null;
export const DEFAULT_TENANT_ID = 'default';

export function normalizeTenantId(tenantId) {
  return tenantId || DEFAULT_TENANT_ID;
}

export function getTenantId(req) {
  return req?.tenantId || req?.user?.tenantId || DEFAULT_TENANT_ID;
}

export function scopeTenant(req, where = {}) {
  return { ...where, tenantId: getTenantId(req) };
}

export function dataWithTenant(req, data = {}) {
  return { ...data, tenantId: getTenantId(req) };
}

export async function sendEmail({ to, subject, html }) {
  if (!resendClient || !env.resendFrom || !to) return false;
  await resendClient.emails.send({
    from: env.resendFrom,
    to,
    subject,
    html,
  });
  return true;
}

export async function notifyAdmin({ subject, message, html }) {
  if (!env.adminNotifyEmail) return false;
  const content = html || `<p>${message || ''}</p>`;
  try {
    const sent = await sendEmail({
      to: env.adminNotifyEmail,
      subject,
      html: content,
    });
    return sent;
  } catch (err) {
    console.log('Admin notify email failed:', err?.message || err);
    return false;
  }
}

export function generateAdminCode() {
  return String(crypto.randomInt(100000, 999999));
}

export async function notifyAdminWithCode({ subject, message, html }) {
  const code = generateAdminCode();
  const content = html || `<p>${message || ''}</p>`;
  const payload = `${content}<p><strong>Code:</strong> ${code}</p>`;
  await notifyAdmin({ subject, html: payload });
  return code;
}

export function signToken(user) {
  return jwt.sign(
    { id: user.id, role: user.role, email: user.email, name: user.name, tenantId: user.tenantId || 'default' },
    env.jwtSecret,
    { expiresIn: '7d' }
  );
}

export function parsePagination(query) {
  const page = Math.max(Number(query.page || 1), 1);
  const limit = Math.min(Math.max(Number(query.limit || 50), 1), 200);
  const skip = (page - 1) * limit;
  return { page, limit, skip };
}

export function asyncHandler(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
}

export async function logActivity({
  userId,
  tenantId,
  action,
  entityType,
  entityId,
  message,
  oldValue,
  newValue,
}) {
  if (!userId) return null;
  const resolvedTenantId = normalizeTenantId(tenantId);
  return prisma.auditLog.create({
    data: {
      tenantId: resolvedTenantId,
      userId,
      action,
      entityType,
      entityId,
      message: message || null,
      oldValue: oldValue ?? null,
      newValue: newValue ?? null,
    },
  });
}

export function createNotification({ userId, tenantId, title, message, data }) {
  if (!userId) return null;
  const resolvedTenantId = normalizeTenantId(tenantId);
  return prisma.notification.create({
    data: {
      tenantId: resolvedTenantId,
      userId,
      title,
      message,
      data: data ?? null,
    },
  });
}

export async function notifyUsers(userIds, payload) {
  const tenantId = payload?.tenantId;
  const resolvedTenantId = normalizeTenantId(tenantId);
  const uniqueIds = [...new Set(userIds.filter(Boolean))];
  if (!uniqueIds.length) return [];
  const users = await prisma.user.findMany({
    where: { id: { in: uniqueIds }, tenantId: resolvedTenantId, deletedAt: null },
    select: { id: true, email: true, name: true },
  });

  await prisma.$transaction(
    users.map((user) => createNotification({ userId: user.id, tenantId: resolvedTenantId, ...payload }))
  );

  if (resendClient && env.resendFrom) {
    await Promise.allSettled(
      users.map((user) =>
        resendClient.emails.send({
          from: env.resendFrom,
          to: user.email,
          subject: payload.title,
          html: `<p>${payload.message}</p>`,
        })
      )
    );
  }

  return users;
}

export async function getCompanyIdForUser(userId, tenantId) {
  if (!userId) return null;
  const resolvedTenantId = normalizeTenantId(tenantId);
  const member = await prisma.user.findUnique({
    where: { id: userId },
    select: { companyId: true, role: true },
  });
  if (member?.companyId) return member.companyId;

  const approvedApplication = await prisma.jobApplication.findFirst({
    where: { userId, tenantId: resolvedTenantId, status: 'APPROVED' },
    orderBy: [{ decidedAt: 'desc' }, { createdAt: 'desc' }],
    select: { companyId: true },
  });
  if (approvedApplication?.companyId) {
    await prisma.user.update({
      where: { id: userId },
      data: {
        companyId: approvedApplication.companyId,
        ...(member?.role === 'USER' ? { role: 'COMPANY_EMPLOYEE' } : {}),
      },
    });
    return approvedApplication.companyId;
  }

  const owned = await prisma.company.findFirst({
    where: { ownerId: userId, tenantId: resolvedTenantId },
    select: { id: true },
  });
  if (owned?.id) {
    await prisma.user.update({
      where: { id: userId },
      data: { companyId: owned.id },
    });
  }
  return owned?.id || null;
}

export async function getCompanyForUser(userId, tenantId) {
  const resolvedTenantId = normalizeTenantId(tenantId);
  const companyId = await getCompanyIdForUser(userId, resolvedTenantId);
  if (!companyId) return null;
  return prisma.company.findFirst({ where: { id: companyId, tenantId: resolvedTenantId } });
}

export function parseSort(query, allowedFields, fallback) {
  const raw = typeof query.sort === 'string' ? query.sort.trim() : '';
  if (!raw) return fallback;

  let field = raw;
  let direction = 'asc';
  if (raw.startsWith('-')) {
    field = raw.slice(1);
    direction = 'desc';
  } else if (raw.includes(':')) {
    const [f, dir] = raw.split(':');
    field = f;
    direction = dir === 'desc' ? 'desc' : 'asc';
  }

  if (!allowedFields.includes(field)) return fallback;
  return { [field]: direction };
}
