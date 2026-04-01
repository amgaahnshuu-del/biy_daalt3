import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../config/db.js';
import { asyncHandler, dataWithTenant, logActivity, notifyUsers, notifyAdmin, parsePagination, parseSort, scopeTenant } from '../../utils.js';
import { requirePermission } from '../../middlewares/auth.middleware.js';

const router = Router();

const createSchema = z.object({
  items: z.array(z.object({
    productId: z.string(),
    quantity: z.number().int().min(1),
  })).min(1),
});

const statusSchema = z.object({
  status: z.enum([
    'PENDING',
    'PAYMENT_PENDING',
    'PAYMENT_FAILED',
    'PAID',
    'SHIPPING',
    'DELIVERED',
    'REFUND_PENDING',
    'REFUNDED',
    'CANCELLED',
    'FULFILLED',
  ]),
  statusNote: z.string().max(500).optional(),
});

async function getCompanyIdForUser(userId, tenantId) {
  const company = await prisma.company.findFirst({ where: { ownerId: userId, tenantId }, select: { id: true } });
  return company?.id || null;
}

async function checkLowStockForProducts(productIds, tenantId) {
  if (!productIds.length) return;
  const products = await prisma.product.findMany({ where: { id: { in: productIds }, tenantId } });
  for (const product of products) {
    if (product.stock <= product.lowStockThreshold && !product.lowStockNotifiedAt) {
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
    if (product.stock > product.lowStockThreshold && product.lowStockNotifiedAt) {
      await prisma.product.update({
        where: { id: product.id },
        data: { lowStockNotifiedAt: null },
      });
    }
  }
}

router.post('/', requirePermission('orders', 'create'), asyncHandler(async (req, res) => {
  const data = createSchema.parse(req.body);
  const productIds = [...new Set(data.items.map((item) => item.productId))];

  const products = await prisma.product.findMany({
    where: scopeTenant(req, { id: { in: productIds }, isActive: true }),
  });

  if (products.length !== productIds.length) {
    return res.status(400).json({ message: 'Some products are unavailable' });
  }

  const companyIds = new Set(products.map((product) => product.companyId));
  if (companyIds.size > 1) {
    return res.status(400).json({ message: 'Order must contain items from one company only' });
  }

  const productMap = new Map(products.map((product) => [product.id, product]));
  const itemsData = [];
  let total = 0;

  for (const item of data.items) {
    const product = productMap.get(item.productId);
    if (!product) return res.status(400).json({ message: 'Product not found' });
    if (product.stock < item.quantity) {
      return res.status(400).json({ message: `Not enough stock for ${product.name}` });
    }
    const unitPrice = product.price;
    const subtotal = Number((unitPrice * item.quantity).toFixed(2));
    total += subtotal;
    itemsData.push({
      productId: product.id,
      quantity: item.quantity,
      unitPrice,
      subtotal,
    });
  }

  const order = await prisma.$transaction(async (tx) => {
    const created = await tx.order.create({
      data: dataWithTenant(req, {
        userId: req.user.id,
        status: 'PENDING',
        statusNote: 'Order created',
        total: Number(total.toFixed(2)),
        items: { create: itemsData.map((item) => ({ ...item, tenantId: req.tenantId })) },
      }),
      include: {
        items: { include: { product: { include: { company: true } } } },
      },
    });

    for (const item of itemsData) {
      await tx.product.update({
        where: { id: item.productId },
        data: { stock: { decrement: item.quantity } },
      });
    }

    return created;
  });

  await checkLowStockForProducts(itemsData.map((item) => item.productId), req.tenantId);

  const companyOwnerId = order.items[0]?.product?.company?.ownerId;
  await logActivity({
    userId: req.user.id,
    tenantId: req.tenantId,
    action: 'ORDER_CREATED',
    entityType: 'Order',
    entityId: order.id,
    message: 'Order created',
    newValue: { total: order.total, status: order.status },
  });
  await notifyUsers(
    [req.user.id, companyOwnerId],
    {
      tenantId: req.tenantId,
      title: 'New order',
      message: `Order ${order.id.slice(0, 6)} created`,
      data: { orderId: order.id },
    }
  );

  void notifyAdmin({
    subject: `New order: ${order.id.slice(0, 6)}`,
    html: `
      <p>A new order was created.</p>
      <p><strong>Order:</strong> ${order.id}</p>
      <p><strong>Total:</strong> ${order.total}</p>
      <p><strong>Buyer:</strong> ${req.user.name} (${req.user.email})</p>
      <p><strong>Company:</strong> ${order.items[0]?.product?.company?.name || 'Unknown'}</p>
    `,
  });

  res.status(201).json(order);
}));

router.get('/', requirePermission('orders', 'read'), asyncHandler(async (req, res) => {
  const { skip, limit } = parsePagination(req.query);
  const orderBy = parseSort(req.query, ['createdAt', 'total', 'status'], { createdAt: 'desc' });
  let where = {};
  let companyId = null;
  const status = req.query.status ? String(req.query.status) : null;
  const q = req.query.q ? String(req.query.q) : null;
  const dateFrom = req.query.dateFrom ? new Date(String(req.query.dateFrom)) : null;
  const dateTo = req.query.dateTo ? new Date(String(req.query.dateTo)) : null;
  const companyIdParam = req.query.companyId ? String(req.query.companyId) : null;
  const userIdParam = req.query.userId ? String(req.query.userId) : null;

  if (req.user.role === 'USER') {
    where = { userId: req.user.id };
  }

  if (req.user.role === 'COMPANY') {
    companyId = await getCompanyIdForUser(req.user.id, req.tenantId);
    if (!companyId) return res.status(404).json({ message: 'Company profile not found' });
    where = { items: { some: { product: { companyId } } } };
  }

  if (req.user.role === 'ADMIN') {
    if (companyIdParam) {
      where = { ...where, items: { some: { product: { companyId: companyIdParam } } } };
    }
    if (userIdParam) {
      where = { ...where, userId: userIdParam };
    }
  }

  if (status) {
    where = { ...where, status };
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
        { id: { contains: q, mode: 'insensitive' } },
        { user: { name: { contains: q, mode: 'insensitive' } } },
        { user: { email: { contains: q, mode: 'insensitive' } } },
        { items: { some: { product: { name: { contains: q, mode: 'insensitive' } } } } },
      ],
    };
    where = { AND: [where, search] };
  }

  const orders = await prisma.order.findMany({
    where: scopeTenant(req, where),
    include: {
      user: { select: { id: true, name: true, email: true } },
      items: { include: { product: { include: { company: true } } } },
    },
    orderBy,
    skip,
    take: limit,
  });

  const filtered = companyId
    ? orders.map((order) => ({
        ...order,
        items: order.items.filter((item) => item.product.companyId === companyId),
      }))
    : orders;

  res.json(filtered);
}));

router.patch('/:id/status', requirePermission('orders', 'update'), asyncHandler(async (req, res) => {
  const data = statusSchema.parse(req.body);
  const order = await prisma.order.findFirst({
    where: scopeTenant(req, { id: req.params.id }),
    include: { items: { include: { product: true } } },
  });

  if (!order) return res.status(404).json({ message: 'Order not found' });

  if (req.user.role === 'COMPANY') {
    const companyId = await getCompanyIdForUser(req.user.id, req.tenantId);
    const ownsOrder = companyId && order.items.every((item) => item.product.companyId === companyId);
    if (!ownsOrder) return res.status(403).json({ message: 'Forbidden' });
  }

  const updated = await prisma.order.update({
    where: { id: order.id },
    data: { status: data.status, statusNote: data.statusNote ?? order.statusNote },
  });

  await logActivity({
    userId: req.user.id,
    tenantId: req.tenantId,
    action: 'ORDER_STATUS_CHANGED',
    entityType: 'Order',
    entityId: order.id,
    message: `Order status -> ${data.status}`,
    oldValue: { status: order.status },
    newValue: { status: data.status, statusNote: data.statusNote ?? order.statusNote },
  });

  const companyOwnerId = order.items[0]?.product?.companyId
    ? (await prisma.company.findFirst({ where: { id: order.items[0].product.companyId, tenantId: req.tenantId } }))?.ownerId
    : null;

  await notifyUsers(
    [order.userId, companyOwnerId],
    {
      tenantId: req.tenantId,
      title: 'Order update',
      message: `Order ${order.id.slice(0, 6)} status: ${data.status}`,
      data: { orderId: order.id },
    }
  );

  void notifyAdmin({
    subject: `Order status update: ${order.id.slice(0, 6)}`,
    html: `
      <p>Order status changed.</p>
      <p><strong>Order:</strong> ${order.id}</p>
      <p><strong>Old:</strong> ${order.status}</p>
      <p><strong>New:</strong> ${data.status}</p>
      <p><strong>Updated by:</strong> ${req.user.name} (${req.user.email})</p>
    `,
  });

  res.json(updated);
}));

export default router;
