// The reminder "clock". Runs inside the Next.js server every 60 seconds:
//   1. Dose time reached and not marked yet          -> "Medicine time" to everyone
//   2. Dose 60+ minutes late and still not marked    -> "Missed dose" alert (for the caregiver)
//   3. A "Later" snooze is due                        -> remind again
// reminders_sent makes sure each reminder goes out only once.
import { db } from './db';
import { getTodayDoses } from './queries';
import { sendToFamily, pushConfigured } from './push';
import { toMinutes, todayKey, appNow } from './doses';
import { t, formatTime, formatAmount } from './i18n';

const pad = (n) => String(n).padStart(2, '0');
const nowLocal = (d = appNow()) => `${todayKey(d)} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;

// Returns true only the FIRST time (INSERT IGNORE skips duplicates of the primary key)
async function firstTime(medId, date, time, kind) {
  const [r] = await db.query(
    'INSERT IGNORE INTO reminders_sent (medication_id, dose_date, dose_time, kind) VALUES (?, ?, ?, ?)',
    [medId, date, time, kind]
  );
  return r.affectedRows === 1;
}

export async function checkReminders() {
  if (!pushConfigured()) return;
  const now = appNow();
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const doses = await getTodayDoses(null); // every family; each reminder goes only to its own family

  for (const d of doses) {
    const late = nowMin - toMinutes(d.time);
    const url = `/dose/${d.medId}/${d.time.replace(':', '')}`;

    // 1. On time (within the first 30 minutes, so a server restart doesn't send old ones)
    if (d.status === 'due' && late >= 0 && late <= 30 && (await firstTime(d.medId, d.date ?? todayKey(), d.time, 'due'))) {
      await sendToFamily(d.familyId, (lang) => ({
        title: `💊 ${d.memberName}: ${d.medName}`,
        body: t(lang, 'n_dueBody', { time: formatTime(lang, d.time), amount: formatAmount(lang, d.dose, d.form) }),
        url,
        tag: `due-${d.key}`,
      }));
    }

    // 2. Missed (only within 90 minutes of the dose time)
    if (d.status === 'missed' && late <= 90 && (await firstTime(d.medId, d.date ?? todayKey(), d.time, 'missed'))) {
      await sendToFamily(d.familyId, (lang) => ({
        title: t(lang, 'n_missedTitle', { member: d.memberName }),
        body: t(lang, 'n_missedBody', { med: d.medName, time: formatTime(lang, d.time), member: d.memberName }),
        url,
        tag: `missed-${d.key}`,
      }));
    }
  }

  // 3. Snoozes that are due now
  const [snoozes] = await db.query(
    `SELECT s.id, s.medication_id AS medId, TIME_FORMAT(s.dose_time, '%H:%i') AS time,
            d.name AS medName, m.name AS memberName, m.family_id AS familyId,
            (SELECT COUNT(*) FROM dose_events e
              WHERE e.medication_id = s.medication_id AND e.dose_date = s.dose_date AND e.dose_time = s.dose_time) AS done
       FROM snoozes s
       JOIN medications d ON d.id = s.medication_id
       JOIN members m ON m.id = d.member_id
      WHERE s.remind_at <= ?`,
    [nowLocal(now)]
  );
  for (const s of snoozes) {
    await db.query('DELETE FROM snoozes WHERE id = ?', [s.id]);
    if (Number(s.done) > 0) continue; // already taken or skipped
    await sendToFamily(s.familyId, (lang) => ({
      title: t(lang, 'n_snoozeTitle', { member: s.memberName }),
      body: t(lang, 'n_snoozeBody', { med: s.medName, time: formatTime(lang, s.time) }),
      url: `/dose/${s.medId}/${s.time.replace(':', '')}`,
      tag: `snooze-${s.medId}-${s.time}`,
    }));
  }
}

// Start the clock once. NOT on Vercel: there the free cron-job.org timer calls
// /api/cron/reminders every minute instead (serverless servers don't stay running). (globalThis stops duplicates when Next.js reloads code in development)
export function startReminderJob() {
  if (process.env.VERCEL) return;
  if (globalThis._medfamReminderJob) return;
  globalThis._medfamReminderJob = setInterval(() => {
    checkReminders().catch((e) => console.warn('Reminder check failed:', e.code || e.message));
  }, 60 * 1000);
  console.log('⏰ MedFam reminder job started (checks every minute)');
}
