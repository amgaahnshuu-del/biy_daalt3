import IORedis from 'ioredis';
import { env } from './env.js';

export const redis = env.redisEnabled
  ? new IORedis(env.redisUrl, {
      maxRetriesPerRequest: null,
    })
  : null;

export const redisEnabled = env.redisEnabled;
