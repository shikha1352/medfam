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

// payload: { title, body, url, tag }
export async function sendToAll(payload) {
  const vapid = vapidDetails();
  if (!vapid) return { sent: 0, reason: 'VAPID keys missing' };

  const [subs] = await db.query('SELECT id, endpoint, p256dh, auth FROM push_subscriptions');
  let sent = 0;
  await Promise.all(
    subs.map(async (s) => {
      try {
        await sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          JSON.stringify(payload),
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