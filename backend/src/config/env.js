import dotenv from 'dotenv';
dotenv.config();

const rawRedisUrl = (process.env.REDIS_URL || '').trim();
const redisDisabled = process.env.REDIS_DISABLED === 'true';
const redisPlaceholder = rawRedisUrl.includes('<') || rawRedisUrl.includes('>');
const fallbackRedisUrl = process.env.NODE_ENV === 'production' ? '' : 'redis://127.0.0.1:6379';
const redisUrl = redisDisabled
  ? ''
  : (rawRedisUrl && !redisPlaceholder ? rawRedisUrl : fallbackRedisUrl);

export const env = {
  port: Number(process.env.PORT || 5000),
  databaseUrl: process.env.DATABASE_URL,
  jwtSecret: process.env.JWT_SECRET || 'secret',
  redisUrl,
  redisEnabled: Boolean(redisUrl),
  resendApiKey: process.env.RESEND_API_KEY || '',
  resendFrom: process.env.RESEND_FROM || '',
  adminNotifyEmail: process.env.ADMIN_NOTIFY_EMAIL || '',
  appBaseUrl: process.env.APP_BASE_URL || 'http://localhost:5173',
  dashboardCacheTtl: Number(process.env.DASHBOARD_CACHE_TTL || 60),
};
