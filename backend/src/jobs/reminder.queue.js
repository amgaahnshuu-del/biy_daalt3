import * as BullMQ from 'bullmq';
import { redis } from '../config/redis.js';

const { Queue, QueueEvents, QueueScheduler } = BullMQ;

const defaultJobOptions = {
  attempts: 3,
  backoff: {
    type: 'exponential',
    delay: 30_000,
  },
  removeOnComplete: { count: 1000 },
  removeOnFail: { count: 5000 },
};

export const reminderQueue = redis
  ? new Queue('reminders', {
      connection: redis,
      defaultJobOptions,
    })
  : null;

export const reminderQueueScheduler = QueueScheduler && redis
  ? new QueueScheduler('reminders', { connection: redis })
  : null;

export const reminderQueueEvents = QueueEvents && redis
  ? new QueueEvents('reminders', { connection: redis })
  : null;
