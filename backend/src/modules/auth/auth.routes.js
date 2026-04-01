import { Router } from 'express';
import bcrypt from 'bcrypt';
import { z } from 'zod';
import { prisma } from '../../config/db.js';
import { signToken, asyncHandler, notifyAdmin, DEFAULT_TENANT_ID } from '../../utils.js';
import { PERMISSIONS } from '../../config/permissions.js';
import { requireAuth } from '../../middlewares/auth.middleware.js';

const router = Router();

const registerSchema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  password: z.string().min(6),
  role: z.enum(['USER', 'COMPANY']),
  companyName: z.string().min(2).optional(),
  companyDescription: z.string().max(400).optional(),
  companyPhone: z.string().max(50).optional(),
  companyAddress: z.string().max(200).optional(),
  tenantSlug: z.string().min(2).optional(),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
});

const userSelect = {
  id: true,
  tenantId: true,
  name: true,
  email: true,
  role: true,
  createdAt: true,
};

function slugify(value) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 40) || 'tenant';
}

async function createTenantForCompany(name) {
  const base = slugify(name);
  let slug = base;
  let suffix = 1;

  while (await prisma.tenant.findUnique({ where: { slug } })) {
    slug = `${base}-${suffix}`;
    suffix += 1;
  }

  const tenant = await prisma.tenant.create({
    data: { name, slug },
  });
  return tenant.id;
}

router.post('/register', asyncHandler(async (req, res) => {
  const data = registerSchema.parse(req.body);

  const existing = await prisma.user.findUnique({ where: { email: data.email } });
  if (existing) return res.status(400).json({ message: 'Email already exists' });

  const passwordHash = await bcrypt.hash(data.password, 10);

  let tenantId = DEFAULT_TENANT_ID;
  if (data.role === 'COMPANY') {
    tenantId = await createTenantForCompany(data.companyName || data.name);
  } else if (data.tenantSlug) {
    const tenant = await prisma.tenant.findUnique({ where: { slug: data.tenantSlug } });
    if (!tenant) return res.status(400).json({ message: 'Tenant not found' });
    tenantId = tenant.id;
  }

  const user = await prisma.user.create({
    data: {
      tenantId,
      name: data.name,
      email: data.email,
      passwordHash,
      role: data.role,
    },
    select: userSelect,
  });

  let company = null;
  if (data.role === 'COMPANY') {
    company = await prisma.company.create({
      data: {
        tenantId,
        ownerId: user.id,
        name: data.companyName || data.name,
        description: data.companyDescription || null,
        phone: data.companyPhone || null,
        address: data.companyAddress || null,
      },
    });
  }

  void notifyAdmin({
    subject: data.role === 'COMPANY'
      ? `New user registered (Company): ${user.name}`
      : `New user registered: ${user.name}`,
    html: `
      <p>A new user account was created.</p>
      <p><strong>Name:</strong> ${user.name}</p>
      <p><strong>Email:</strong> ${user.email}</p>
      <p><strong>Role:</strong> ${user.role}</p>
      ${company ? `<p><strong>Company:</strong> ${company.name}</p>` : ''}
    `,
  });

  const token = signToken(user);
  res.status(201).json({ token, user: { ...user, company } });
}));

router.post('/login', asyncHandler(async (req, res) => {
  const body = loginSchema.parse(req.body);

  const user = await prisma.user.findUnique({
    where: { email: body.email },
    include: { company: true },
  });

  if (!user || user.deletedAt) return res.status(400).json({ message: 'Invalid credentials' });

  const ok = await bcrypt.compare(body.password, user.passwordHash);
  if (!ok) return res.status(400).json({ message: 'Invalid credentials' });

  const token = signToken(user);
  const safeUser = { id: user.id, tenantId: user.tenantId, name: user.name, email: user.email, role: user.role, company: user.company };
  res.json({ token, user: safeUser });
}));

router.get('/me', requireAuth, asyncHandler(async (req, res) => {
  const user = await prisma.user.findUnique({
    where: { id: req.user.id },
    include: { company: true },
  });
  if (!user) return res.status(404).json({ message: 'User not found' });
  const safeUser = { id: user.id, tenantId: user.tenantId, name: user.name, email: user.email, role: user.role, company: user.company };
  res.json({ user: safeUser });
}));

router.get('/permissions', requireAuth, asyncHandler(async (req, res) => {
  const role = req.user.role;
  res.json({ role, permissions: PERMISSIONS[role] || {} });
}));

export default router;
