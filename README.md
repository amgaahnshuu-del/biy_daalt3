# Kompan Market Hub

Role-based marketplace where:
- Companies list products and see their sales
- Users browse companies and place orders
- Agents manage complaints from users and companies
- Admins oversee everything and create staff accounts

## Stack
- Frontend: React + Vite + Tailwind
- Backend: Node.js + Express + Prisma + PostgreSQL

## Run
### Backend
```bash
cd backend
npm install
cp .env.example .env
npx prisma generate
npx prisma migrate dev --name init
npm run dev
```

### Frontend
```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

## Demo accounts
All demo accounts use password `Demo1234`.
- ADMIN: admin@demo.com
- AGENT: agent@demo.com
- USER: user@demo.com
- COMPANY: company@demo.com
