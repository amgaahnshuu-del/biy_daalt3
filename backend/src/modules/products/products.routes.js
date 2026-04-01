import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../config/db.js';
import { asyncHandler, dataWithTenant, logActivity, notifyUsers, parsePagination, parseSort, scopeTenant } from '../../utils.js';
import { requirePermission } from '../../middlewares/auth.middleware.js';

const router = Router();

const createSchema = z.object({
  name: z.string().min(2),
  description: z.string().max(600).optional(),
  price: z.number().min(0),
  stock: z.number().int().min(0),
  lowStockThreshold: z.number().int().min(0).optional(),
  isActive: z.boolean().optional(),
  companyId: z.string().optional(),
});

const updateSchema = z.object({
  name: z.string().min(2).optional(),
  description: z.string().max(600).optional(),
  price: z.number().min(0).optional(),
  stock: z.number().int().min(0).optional(),
  isActive: z.boolean().optional(),
  lowStockThreshold: z.number().int().min(0).optional(),
});

async function getCompanyIdForUser(userId, tenantId) {
  const company = await prisma.company.findFirst({ where: { ownerId: userId, tenantId }, select: { id: true } });
  return company?.id || null;
}

async function checkLowStock(product, tenantId) {
  if (!product) return;
  if (product.stock <= product.lowStockThreshold) {
    if (!product.lowStockNotifiedAt) {
      const company = await prisma.company.findFirst({ where: { id: product.companyId, tenantId } });
      await prisma.product.update({
        where: { id: product.id },
        data: { lowStockNotifiedAt: new Date() },
      });
      await notifyUsers([company?.ownerId], {
        tenantId,
        title: 'Low stock alert',
        message: `${product.name} stock is low (${product.stock})`,
        data: { productId: product.id },
      });
    }
  } else if (product.lowStockNotifiedAt) {
    await prisma.product.update({
      where: { id: product.id },
      data: { lowStockNotifiedAt: null },
    });
  }
}

router.get('/', requirePermission('products', 'read'), asyncHandler(async (req, res) => {
  const { skip, limit } = parsePagination(req.query);
  const orderBy = parseSort(req.query, ['createdAt', 'name', 'price', 'stock'], { createdAt: 'desc' });
  const scope = String(req.query.scope || 'public');
  const companyIdParam = req.query.companyId ? String(req.query.companyId) : null;
  const includeInactive = String(req.query.includeInactive || 'false') === 'true';

  let where = {};

  if (scope === 'mine') {
    if (req.user.role === 'COMPANY') {
      const companyId = await getCompanyIdForUser(req.user.id, req.tenantId);
      if (!companyId) return res.status(404).json({ message: 'Company profile not found' });
      where = { companyId, ...(includeInactive ? {} : { isActive: true }) };
    } else if (req.user.role === 'ADMIN' && companyIdParam) {
      where = { companyId: companyIdParam, ...(includeInactive ? {} : { isActive: true }) };
    } else {
      return res.status(403).json({ message: 'Forbidden' });
    }
  } else {
    where = {
      ...(companyIdParam ? { companyId: companyIdParam } : {}),
      isActive: true,
    };
  }

  const items = await prisma.product.findMany({
    where: scopeTenant(req, where),
    include: { company: { select: { id: true, name: true } } },
    orderBy,
    skip,
    take: limit,
  });
  res.json(items);
}));

router.post('/', requirePermission('products', 'create'), asyncHandler(async (req, res) => {
  const data = createSchema.parse(req.body);

  let companyId = data.companyId || null;
  if (req.user.role === 'COMPANY') {
    companyId = await getCompanyIdForUser(req.user.id, req.tenantId);
  }
  if (!companyId) return res.status(400).json({ message: 'Company is required' });

  const company = await prisma.company.findFirst({ where: scopeTenant(req, { id: companyId }) });
  if (!company) return res.status(404).json({ message: 'Company not found' });

  const item = await prisma.product.create({
    data: dataWithTenant(req, {
      companyId,
      name: data.name,
      description: data.description || null,
      price: data.price,
      stock: data.stock,
      lowStockThreshold: data.lowStockThreshold ?? 5,
      isActive: data.isActive ?? true,
    }),
  });
  await logActivity({
    userId: req.user.id,
    tenantId: req.tenantId,
    action: 'PRODUCT_CREATED',
    entityType: 'Product',
    entityId: item.id,
    message: 'Product created',
    newValue: { name: item.name, price: item.price, stock: item.stock },
  });
  res.status(201).json(item);
}));

router.patch('/:id', requirePermission('products', 'update'), asyncHandler(async (req, res) => {
  const data = updateSchema.parse(req.body);
  const product = await prisma.product.findFirst({ where: scopeTenant(req, { id: req.params.id }) });
  if (!product) return res.status(404).json({ message: 'Product not found' });

  if (req.user.role === 'COMPANY') {
    const companyId = await getCompanyIdForUser(req.user.id, req.tenantId);
    if (!companyId || product.companyId !== companyId) {
      return res.status(403).json({ message: 'Forbidden' });
    }
  }

  const updated = await prisma.product.update({
    where: { id: product.id },
    data,
  });
  await logActivity({
    userId: req.user.id,
    tenantId: req.tenantId,
    action: 'PRODUCT_UPDATED',
    entityType: 'Product',
    entityId: product.id,
    message: 'Product updated',
    oldValue: { price: product.price, stock: product.stock, isActive: product.isActive },
    newValue: { price: updated.price, stock: updated.stock, isActive: updated.isActive },
  });
  await checkLowStock(updated, req.tenantId);
  res.json(updated);
}));

router.delete('/:id', requirePermission('products', 'delete'), asyncHandler(async (req, res) => {
  const product = await prisma.product.findFirst({ where: scopeTenant(req, { id: req.params.id }) });
  if (!product) return res.status(404).json({ message: 'Product not found' });

  if (req.user.role === 'COMPANY') {
    const companyId = await getCompanyIdForUser(req.user.id, req.tenantId);
    if (!companyId || product.companyId !== companyId) {
      return res.status(403).json({ message: 'Forbidden' });
    }
  }

  await prisma.product.delete({ where: { id: product.id } });
  await logActivity({
    userId: req.user.id,
    tenantId: req.tenantId,
    action: 'PRODUCT_DELETED',
    entityType: 'Product',
    entityId: product.id,
    message: 'Product deleted',
    oldValue: { name: product.name },
  });
  res.json({ ok: true });
}));

export default router;
