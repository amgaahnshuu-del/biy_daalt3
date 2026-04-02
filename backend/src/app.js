import express from 'express';
import cors from 'cors';
import helmet from 'helmet';

import authRoutes from './modules/auth/auth.routes.js';
import companiesRoutes from './modules/companies/companies.routes.js';
import productsRoutes from './modules/products/products.routes.js';
import ordersRoutes from './modules/orders/orders.routes.js';
import complaintsRoutes from './modules/complaints/complaints.routes.js';
import dashboardRoutes from './modules/dashboard/dashboard.routes.js';
import usersRoutes from './modules/users/users.routes.js';
import notificationsRoutes from './modules/notifications/notifications.routes.js';
import activityRoutes from './modules/activity/activity.routes.js';
import contactsRoutes from './modules/contacts/contacts.routes.js';
import dealsRoutes from './modules/deals/deals.routes.js';
import activitiesRoutes from './modules/activities/activities.routes.js';
import remindersRoutes from './modules/reminders/reminders.routes.js';
import csvRoutes from './modules/csv.routes.js';
import applicationsRoutes from './modules/applications/applications.routes.js';

import { requireAuth } from './middlewares/auth.middleware.js';
import { tenantContext } from './middlewares/tenant.middleware.js';
import { errorMiddleware } from './middlewares/error.middleware.js';

const app = express();

app.use(cors());
app.use(helmet());
app.use(express.json());

app.get('/api/health', (req, res) => res.json({ ok: true }));

app.use('/api/auth', authRoutes);
app.use('/api/companies', requireAuth, tenantContext, companiesRoutes);
app.use('/api/products', requireAuth, tenantContext, productsRoutes);
app.use('/api/orders', requireAuth, tenantContext, ordersRoutes);
app.use('/api/complaints', requireAuth, tenantContext, complaintsRoutes);
app.use('/api/dashboard', requireAuth, tenantContext, dashboardRoutes);
app.use('/api/users', requireAuth, tenantContext, usersRoutes);
app.use('/api/notifications', requireAuth, tenantContext, notificationsRoutes);
app.use('/api/activity', requireAuth, tenantContext, activityRoutes);
app.use('/api/contacts', requireAuth, tenantContext, contactsRoutes);
app.use('/api/deals', requireAuth, tenantContext, dealsRoutes);
app.use('/api/activities', requireAuth, tenantContext, activitiesRoutes);
app.use('/api/reminders', requireAuth, tenantContext, remindersRoutes);
app.use('/api/csv', requireAuth, tenantContext, csvRoutes);
app.use('/api/applications', requireAuth, tenantContext, applicationsRoutes);

app.use(errorMiddleware);

export default app;
