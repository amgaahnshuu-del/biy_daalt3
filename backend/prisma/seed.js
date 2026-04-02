import bcrypt from 'bcrypt';
import { prisma } from '../src/config/db.js';

const passwordPlain = 'Demo1234';

const demoUsers = [
  { role: 'ADMIN', name: 'Demo Admin', email: 'admin@demo.com' },
  { role: 'USER', name: 'Demo User', email: 'user@demo.com' },
  {
    role: 'COMPANY_ADMIN',
    name: 'Blue Peak Admin',
    email: 'company@demo.com',
    company: { name: 'Blue Peak Trading', description: 'Outdoor gear and travel essentials.' },
  },
  {
    role: 'COMPANY_ADMIN',
    name: 'Steppe Harvest Admin',
    email: 'company2@demo.com',
    company: { name: 'Steppe Harvest', description: 'Organic pantry items from local farmers.' },
  },
  {
    role: 'COMPANY_AGENT',
    name: 'Blue Peak Agent',
    email: 'agent@demo.com',
    companyEmail: 'company@demo.com',
  },
  {
    role: 'COMPANY_EMPLOYEE',
    name: 'Blue Peak Employee',
    email: 'employee@demo.com',
    companyEmail: 'company@demo.com',
  },
];

const productSeeds = [
  {
    companyEmail: 'company@demo.com',
    items: [
      { name: 'Travel Backpack', description: '40L carry-on size backpack.', price: 189, stock: 14 },
      { name: 'Thermal Bottle', description: 'Keeps drinks cold for 24h.', price: 38, stock: 60 },
    ],
  },
  {
    companyEmail: 'company2@demo.com',
    items: [
      { name: 'Wild Honey', description: 'Raw honey 500g jar.', price: 16, stock: 80 },
      { name: 'Dried Apricots', description: 'Sun-dried apricots 1kg pack.', price: 22, stock: 45 },
    ],
  },
];

async function main() {
  const passwordHash = await bcrypt.hash(passwordPlain, 10);
  const usersByEmail = new Map();

  for (const user of demoUsers) {
    const created = await prisma.user.upsert({
      where: { email: user.email },
      update: {
        name: user.name,
        role: user.role,
        passwordHash,
        deletedAt: null,
      },
      create: {
        name: user.name,
        email: user.email,
        passwordHash,
        role: user.role,
      },
    });

    usersByEmail.set(user.email, created);

    if (user.role === 'COMPANY_ADMIN' && user.company) {
      const company = await prisma.company.upsert({
        where: { ownerId: created.id },
        update: {
          name: user.company.name,
          description: user.company.description,
        },
        create: {
          ownerId: created.id,
          name: user.company.name,
          description: user.company.description,
        },
      });
      await prisma.user.update({
        where: { id: created.id },
        data: { companyId: company.id },
      });
    }
  }

  for (const user of demoUsers) {
    if (!user.companyEmail) continue;
    const owner = usersByEmail.get(user.companyEmail);
    if (!owner) continue;
    const company = await prisma.company.findUnique({ where: { ownerId: owner.id } });
    if (!company) continue;
    const staff = usersByEmail.get(user.email);
    if (!staff) continue;
    await prisma.user.update({
      where: { id: staff.id },
      data: { companyId: company.id },
    });
  }

  for (const entry of productSeeds) {
    const owner = usersByEmail.get(entry.companyEmail);
    if (!owner) continue;
    const company = await prisma.company.findUnique({ where: { ownerId: owner.id } });
    if (!company) continue;

    for (const item of entry.items) {
      const existing = await prisma.product.findFirst({
        where: { companyId: company.id, name: item.name },
      });
      if (existing) continue;
      await prisma.product.create({
        data: {
          companyId: company.id,
          name: item.name,
          description: item.description,
          price: item.price,
          stock: item.stock,
        },
      });
    }
  }

  console.log('Demo accounts ready:');
  console.log(`Password: ${passwordPlain}`);
  for (const user of demoUsers) {
    console.log(`${user.role}: ${user.email}`);
  }
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
