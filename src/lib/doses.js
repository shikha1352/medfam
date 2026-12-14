// Pure helper functions (no database here). Easy to test and explain.

const pad = (n) => String(n).padStart(2, '0');

// The family's clock. Online servers (like Vercel) run on UTC time, 6 hours behind Dhaka.
// appNow() returns a Date whose hours/minutes/day are Dhaka wall-clock time on ANY server.
export const APP_TIMEZONE = process.env.APP_TIMEZONE || 'Asia/Dhaka';
export function appNow() {
  return new Date(new Date().toLocaleString('en-US', { timeZone: APP_TIMEZONE }));
}

// Today's date as '2026-11-25' in the family's time zone
export function todayKey(d = appNow()) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

// '14:30' -> 870 (minutes since midnight)
export function toMinutes(hhmm) {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

// '14:30' -> '2:30 pm'
export function prettyTime(hhmm) {
  const [h, m] = hhmm.split(':').map(Number);
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${pad(m)} ${h >= 12 ? 'pm' : 'am'}`;
}

// Status rules:
//   taken / skipped -> the user pressed a button (row exists in dose_events)
//   due      -> from 30 min before until 60 min after the dose time
//   missed   -> more than 60 min late and nothing pressed
//   upcoming -> later today
export const EARLY_MINUTES = 30;
export const GRACE_MINUTES = 60;

export function doseStatus(time, eventStatus, now = appNow()) {
  if (eventStatus) return eventStatus;
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const t = toMinutes(time);
  if (nowMin > t + GRACE_MINUTES) return 'missed';
  if (nowMin >= t - EARLY_MINUTES) return 'due';
  return 'upcoming';
}

// Group today's doses by member and work out each person's overall status
export function summarise(members, doses) {
  return members.map((member) => {
    const mine = doses.filter((d) => d.memberId === member.id);
    const count = (s) => mine.filter((d) => d.status === s).length;
    const taken = count('taken');
    const missed = count('missed');
    const due = count('due');
    let overall = 'upcoming';
    if (mine.length === 0) overall = 'none';
    else if (missed > 0) overall = 'missed';
    else if (due > 0) overall = 'due';
    else if (taken + count('skipped') === mine.length) overall = 'done';
    const next = mine.find((d) => d.status === 'due' || d.status === 'upcoming');
    return { member, total: mine.length, taken, missed, due, overall, next };
  });
}
