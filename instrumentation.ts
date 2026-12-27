/** Runs once when the server starts: looks every minute for reminders to send. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return;
  const { sendReminders } = await import('./lib/push');
  const store = globalThis as unknown as { dringReminders?: NodeJS.Timeout };
  clearInterval(store.dringReminders);
  store.dringReminders = setInterval(
    () => sendReminders().catch((e) => console.error('[reminder]', e.message)),
    60_000,
  );
  store.dringReminders.unref();
}
