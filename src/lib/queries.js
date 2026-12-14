// All SQL for the Today page lives here, so pages stay clean.
import { db } from './db';
import { todayKey, doseStatus } from './doses';

export async function getMembers() {
  const [rows] = await db.query('SELECT id, name, relation, age, color FROM members ORDER BY id');
  return rows;
}

// Every dose that should happen today, for everyone.
// JOIN       = combine rows from tables that belong together
// LEFT JOIN  = keep the dose even if there is NO matching row in dose_events
//              (no row means nobody pressed anything yet -> due / missed / upcoming)
export async function getTodayDoses() {
  const today = todayKey();
  const [rows] = await db.query(
    `SELECT
        m.id   AS memberId,
        m.name AS memberName,
        m.color,
        d.id   AS medId,
        d.name AS medName,
        d.strength, d.form, d.dose, d.label,
        TIME_FORMAT(t.dose_time, '%H:%i') AS time,
        e.status AS eventStatus
     FROM medication_times t
     JOIN medications d ON d.id = t.medication_id
     JOIN members m     ON m.id = d.member_id
     LEFT JOIN dose_events e
            ON e.medication_id = d.id
           AND e.dose_date = ?
           AND e.dose_time = t.dose_time
     WHERE d.start_date <= ?
       AND (d.days IS NULL OR ? < DATE_ADD(d.start_date, INTERVAL d.days DAY))
     ORDER BY t.dose_time, m.id`,
    [today, today, today]
  );

  const now = new Date();
  return rows.map((r) => ({
    ...r,
    key: `${r.medId}_${r.time}`,
    status: doseStatus(r.time, r.eventStatus, now),
  }));
}

// Medicines that will run out within 5 days.
// days_left = stock ÷ (units per dose × number of times per day)
export async function getRefillAlerts(maxDays = 5) {
  const today = todayKey();
  const [rows] = await db.query(
    `SELECT
        d.id, d.name, d.stock,
        m.name AS memberName,
        FLOOR(d.stock / (d.dose * COUNT(t.id))) AS daysLeft
     FROM medications d
     JOIN members m          ON m.id = d.member_id
     JOIN medication_times t ON t.medication_id = d.id
     WHERE d.stock IS NOT NULL
       AND (d.days IS NULL OR ? < DATE_ADD(d.start_date, INTERVAL d.days DAY))
     GROUP BY d.id, d.name, d.stock, d.dose, m.name
     HAVING daysLeft <= ?
     ORDER BY daysLeft`,
    [today, maxDays]
  );
  return rows;
}
