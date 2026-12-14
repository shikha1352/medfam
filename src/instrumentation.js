// Next.js runs register() ONCE when the server starts.
// We use it to start the reminder clock.
export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    const { startReminderJob } = await import('./lib/reminderJob');
    startReminderJob();
  }
}
