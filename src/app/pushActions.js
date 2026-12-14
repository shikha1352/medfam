'use server';
// Server actions for reminders: save/remove a browser subscription, test, snooze.
import { db } from '@/lib/db';
import { sendToUser, pushConfigured } from '@/lib/push';
import { getUser, requireAction, medInFamily } from '@/lib/auth';
import { todayKey, appNow } from '@/lib/doses';
import { normaliseTime } from '@/lib/pattern';

// Each device's subscription belongs to the logged-in USER.
// Reminders then go only to users who are in the medicine's family.
export async function saveSubscription(sub) {
  const user = await getUser();
  if (!user) return { error: 'Please log in again.' };
  const endpoint = String(sub?.endpoint || '');
  const p256dh = String(sub?.keys?.p256dh || '');
  const auth = String(sub?.keys?.auth || '');
  if (!endpoint.startsWith('https://') || !p256dh || !auth) return { error: 'Invalid subscription' };
  await db.query(
    `INSERT INTO push_subscriptions (user_id, endpoint, p256dh, auth) VALUES (?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE user_id = VALUES(user_id), p256dh = VALUES(p256dh), auth = VALUES(auth)`,
    [user.id, endpoint, p256dh, auth]
  );
  return { ok: true };
}

export async function removeSubscription(endpoint) {
  const user = await getUser();
  if (!user) return { error: 'Please log in again.' };
  await db.query('DELETE FROM push_subscriptions WHERE endpoint = ? AND user_id = ?', [String(endpoint || ''), user.id]);
  return { ok: true };
}

export async function sendTestReminder() {
  if (!pushConfigured()) return { error: 'VAPID keys are missing in .env.local' };
  const user = await getUser();
  if (!user) return { error: 'Please log in again.' };
  const res = await sendToUser(user.id, { title: '💊 MedFam test', body: 'Reminders are working on this device.', url: '/', tag: 'test' });
  return res.sent > 0 ? { ok: true } : { error: 'No device has reminders turned on yet' };
}

// "Later" on the dose page: remind again in N minutes
export async function snoozeDose(medId, time, minutes = 15) {
  const t = normaliseTime(time);
  const id = Number(medId);
  if (!t || !Number.isInteger(id)) return { error: 'Dose not found' };
  const { ctx, error: denied } = await requireAction('caregiver');
  if (denied) return { error: denied };
  if (!(await medInFamily(id, ctx.family.id))) return { error: 'Dose not found' };
  const d = new Date(appNow().getTime() + minutes * 60 * 1000);
  const pad = (n) => String(n).padStart(2, '0');
  const remindAt = `${todayKey(d)} ${pad(d.getHours())}:${pad(d.getMinutes())}:00`;
  await db.query('INSERT INTO snoozes (medication_id, dose_date, dose_time, remind_at) VALUES (?, ?, ?, ?)', [
    id,
    todayKey(),
    t,
    remindAt,
  ]);
  return { ok: true, remindAt: `${pad(d.getHours())}:${pad(d.getMinutes())}` };
}
