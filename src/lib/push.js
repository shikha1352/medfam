// Sends push notifications to every browser that turned reminders on.
// Server only. Uses the "web-push" package and your VAPID keys from .env.local.
//
// Note: web-push has NO default export, so we import the function by name.
// (Next.js 16 / Turbopack checks this strictly.)
import { sendNotification } from 'web-push';
import { db } from './db';

// Read the keys from .env.local. Returns null if something is missing.
function vapidDetails() {
  const { VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT } = process.env;
  if (!VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY) return null;
  return {
    subject: VAPID_SUBJECT || 'mailto:admin@example.com',
    publicKey: VAPID_PUBLIC_KEY,
    privateKey: VAPID_PRIVATE_KEY,
  };
}

export const pushConfigured = () => vapidDetails() !== null;

// Reminder for a medicine -> only the devices of users who belong to THAT family
export async function sendToFamily(familyId, payload) {
  const [subs] = await db.query(
    `SELECT ps.id, ps.endpoint, ps.p256dh, ps.auth, ps.lang
       FROM push_subscriptions ps
       JOIN family_users fu ON fu.user_id = ps.user_id
      WHERE fu.family_id = ?`,
    [familyId]
  );
  return sendTo(subs, payload);
}

// Test notification -> only this user's own devices
export async function sendToUser(userId, payload) {
  const [subs] = await db.query('SELECT id, endpoint, p256dh, auth, lang FROM push_subscriptions WHERE user_id = ?', [userId]);
  return sendTo(subs, payload);
}

// payload: { title, body, url, tag }, or a function (lang) => payload,
// so every phone gets the notification in ITS chosen language.
async function sendTo(subs, payload) {
  const vapid = vapidDetails();
  if (!vapid) return { sent: 0, reason: 'VAPID keys missing' };
  let sent = 0;
  await Promise.all(
    subs.map(async (s) => {
      try {
        await sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          JSON.stringify(typeof payload === 'function' ? payload(s.lang === 'bn' ? 'bn' : 'en') : payload),
          {
            TTL: 60 * 60, // if the phone is offline, keep trying for 1 hour
            vapidDetails: vapid, // proves the message comes from OUR server
          }
        );
        sent++;
      } catch (e) {
        // 404/410 = that browser unsubscribed or the subscription expired -> remove it
        if (e.statusCode === 404 || e.statusCode === 410) {
          await db.query('DELETE FROM push_subscriptions WHERE id = ?', [s.id]);
        } else {
          console.warn('Push failed', e.statusCode, e.body);
        }
      }
    })
  );
  return { sent };
}
