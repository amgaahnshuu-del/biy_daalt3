import { Worker } from 'bullmq';
import { redis, redisEnabled } from '../config/redis.js';
import { prisma } from '../config/db.js';
import { resend } from '../config/resend.js';
import { env } from '../config/env.js';

if (!redisEnabled || !redis) {
  console.log('Redis disabled. Reminder worker will not start.');
  process.exit(0);
}

const worker = new Worker('reminders', async (job) => {
  const { reminderId } = job.data;
  const reminder = await prisma.reminder.findUnique({ where: { id: reminderId } });
  if (!reminder) return;

  try {
    if (!resend || !env.resendFrom) {
      await prisma.reminder.update({
        where: { id: reminderId },
        data: { status: 'FAILED' },
      });
      console.log('RESEND_FROM/RESEND_API_KEY missing: email skipped for', reminder.emailTo);
      return;
    }

    await resend.emails.send({
      from: env.resendFrom,
      to: reminder.emailTo,
      subject: reminder.title,
      html: `<p>${reminder.message || ''}</p>`,
    });

    await prisma.reminder.update({
      where: { id: reminderId },
      data: { status: 'SENT' },
    });
  } catch (error) {
    await prisma.reminder.update({
      where: { id: reminderId },
      data: { status: 'FAILED' },
    });
    throw error;
  }
}, {
  connection: redis,
  concurrency: 5,
});

worker.on('completed', (job) => console.log('Reminder sent:', job.id));
worker.on('failed', (job, err) => console.error('Reminder failed:', job?.id, err.message));
