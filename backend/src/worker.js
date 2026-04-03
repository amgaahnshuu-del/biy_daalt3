import { env } from './config/env.js';

if (!env.redisEnabled) {
  console.log('Redis disabled. Worker skipped.');
  process.exit(0);
}

import './jobs/reminder.worker.js';

console.log(`Worker running (reminders) with Redis ${env.redisUrl}`);
