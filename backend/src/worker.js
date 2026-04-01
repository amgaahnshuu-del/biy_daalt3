import { env } from './config/env.js';
import './jobs/reminder.worker.js';

console.log(`Worker running (reminders) with Redis ${env.redisUrl}`);
