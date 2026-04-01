import app from './app.js';
import { env } from './config/env.js';
import { ensureDefaultTenant } from './tenancy/tenant.bootstrap.js';

ensureDefaultTenant().catch((err) => {
  console.error('Failed to ensure default tenant:', err?.message || err);
});

app.listen(env.port, () => {
  console.log(`API running on http://localhost:${env.port}`);
});
