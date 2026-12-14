// SQL for ONE dose (the dose page).
import { db } from './db';
import { todayKey, doseStatus } from './doses';

// URL "0800" -> "08:00" ; anything else -> null
export function timeFromUrl(value) {
  const m = /^([01]\d|2[0-3])([0-5]\d)$/.exec(String(value));
  return m ? `${m[1]}:${m[2]}` : null;
}

export async function getDose(medId, time, familyId) {
  const today = todayKey();
  const [[row]] = await db.query(
    `SELECT
        d.id AS medId, d.name AS medName, d.strength, d.form, d.dose, d.label, d.stock,
        m.id AS memberId, m.name AS memberName, m.color,
        TIME_FORMAT(t.dose_time, '%H:%i') AS time,
        e.id AS eventId, e.status AS eventStatus,
        DATE_FORMAT(e.marked_at, '%H:%i') AS markedAt,
        (d.start_date <= ? AND (d.days IS NULL OR ? < DATE_ADD(d.start_date, INTERVAL d.days DAY))) AS activeToday
     FROM medication_times t
     JOIN medications d ON d.id = t.medication_id
     JOIN members m     ON m.id = d.member_id
     LEFT JOIN dose_events e
            ON e.medication_id = d.id AND e.dose_date = ? AND e.dose_time = t.dose_time
     WHERE d.id = ? AND t.dose_time = ? AND m.family_id = ?`,
    [today, today, today, medId, time, familyId]
  );
  if (!row) return null;
  return { ...row, activeToday: Boolean(row.activeToday), status: doseStatus(row.time, row.eventStatus) };
}
