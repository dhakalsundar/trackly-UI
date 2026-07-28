import cron, { type ScheduledTask } from 'node-cron';
import {
  deliverQueued,
  processBillingRolls,
  processBudgets,
  processReminders,
  processTrials,
  processWeeklySummary,
} from '../services/notification-engine.service';

const tasks: ScheduledTask[] = [];

export async function runJob(name: string, fn: () => Promise<number>): Promise<void> {
  try {
    const count = await fn();
    if (count > 0) console.log(`[jobs] ${name}: ${count}`);
  } catch (err) {
    console.error(`[jobs] ${name} failed:`, err instanceof Error ? err.message : err);
  }
}

/** Registers all recurring notification jobs. Call once after the DB connects. */
export function startScheduler(): void {
  tasks.push(
    cron.schedule('0 * * * *', () => void runJob('reminders', processReminders)),
    cron.schedule('5 * * * *', () => void runJob('billing-roll', processBillingRolls)),
    cron.schedule('*/15 * * * *', () => void runJob('deliver-queued', deliverQueued)),
    cron.schedule('0 8 * * *', () => void runJob('trials', processTrials)),
    cron.schedule('0 * * * *', () => void runJob('budgets', processBudgets)),
    cron.schedule('0 9 * * 1', () => void runJob('weekly-summary', processWeeklySummary)),
  );
  console.log(`[jobs] scheduler started (${tasks.length} jobs)`);
}

export function stopScheduler(): void {
  for (const task of tasks) task.stop();
  tasks.length = 0;
}
