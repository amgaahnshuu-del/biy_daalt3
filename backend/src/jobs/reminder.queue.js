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

export const reminderQueue = new Queue('reminders', {
  connection: redis,
  defaultJobOptions,
});

export const reminderQueueScheduler = QueueScheduler
  ? new QueueScheduler('reminders', { connection: redis })
  : null;

export const reminderQueueEvents = QueueEvents
  ? new QueueEvents('reminders', { connection: redis })
  : null;
