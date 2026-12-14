// SQL for the member page.
import { db } from './db';
import { todayKey } from './doses';

function addDays(key, n) {
  const [y, m, d] = key.split('-').map(Number);
  return todayKey(new Date(y, m - 1, d + n));
}

// Only returns the member if they are in THIS family. The other functions below are
// called only after this check has passed.
export async function getMember(id, familyId) {
  const [[member]] = await db.query('SELECT id, name, relation, age, allergies, color FROM members WHERE id = ? AND family_id = ?', [id, familyId]);
  return member || null;
}

// All medicines of one person, with their times joined into one text: "08:00,14:00,21:00"
// GROUP_CONCAT = combine many rows into one comma-separated value
export async function getMemberMedicines(memberId) {
  const today = todayKey();
  const [rows] = await db.query(
    `SELECT
        d.id, d.name, d.strength, d.form, d.dose, d.label, d.start_date AS startDate, d.days, d.stock,
        GROUP_CONCAT(TIME_FORMAT(t.dose_time, '%H:%i') ORDER BY t.dose_time) AS times,
        COUNT(t.id) AS perDay,
        CASE WHEN d.days IS NULL THEN NULL
             ELSE DATEDIFF(DATE_ADD(d.start_date, INTERVAL d.days DAY), ?) END AS courseDaysLeft
     FROM medications d
     LEFT JOIN medication_times t ON t.medication_id = d.id
     WHERE d.member_id = ?
     GROUP BY d.id, d.name, d.strength, d.form, d.dose, d.label, d.start_date, d.days, d.stock
     ORDER BY d.name`,
    [today, memberId]
  );

  return rows.map((r) => {
    const perDayUnits = Number(r.dose) * Number(r.perDay);
    const stockDays = r.stock === null || perDayUnits === 0 ? null : Math.floor(r.stock / perDayUnits);
    let state = 'active';
    if (r.startDate > today) state = 'not_started';
    else if (r.courseDaysLeft !== null && r.courseDaysLeft <= 0) state = 'finished';
    return { ...r, times: r.times ? r.times.split(',') : [], stockDays, state };
  });
}

// Last 7 days (not counting today): how many doses were planned vs taken, per day.
// Step by step:
//   1. Build a small table of 7 dates (UNION ALL)
//   2. JOIN the medicines that were active on each date, and their times  -> planned doses
//   3. LEFT JOIN the events of that date                                  -> which were taken
//   4. GROUP BY date and count
export async function getWeekAdherence(memberId) {
  const today = todayKey();
  const days = [7, 6, 5, 4, 3, 2, 1].map((n) => addDays(today, -n));
  const dayTable = days.map(() => 'SELECT ? AS day').join(' UNION ALL ');

  const [rows] = await db.query(
    `SELECT
        dd.day,
        COUNT(t.id) AS planned,
        SUM(CASE WHEN e.status = 'taken' THEN 1 ELSE 0 END) AS taken
     FROM (${dayTable}) dd
     JOIN medications d
          ON d.member_id = ?
         AND d.start_date <= dd.day
         AND (d.days IS NULL OR dd.day < DATE_ADD(d.start_date, INTERVAL d.days DAY))
     JOIN medication_times t ON t.medication_id = d.id
     LEFT JOIN dose_events e
          ON e.medication_id = d.id AND e.dose_date = dd.day AND e.dose_time = t.dose_time
     GROUP BY dd.day
     ORDER BY dd.day`,
    [...days, memberId]
  );

  // Days with no medicine at all don't come back from SQL: fill them with zeros
  const byDay = Object.fromEntries(rows.map((r) => [String(r.day).slice(0, 10), r]));
  const week = days.map((day) => ({
    day,
    planned: Number(byDay[day]?.planned || 0),
    taken: Number(byDay[day]?.taken || 0),
  }));
  const planned = week.reduce((s, d) => s + d.planned, 0);
  const taken = week.reduce((s, d) => s + d.taken, 0);
  return { week, percent: planned === 0 ? null : Math.round((taken / planned) * 100) };
}
