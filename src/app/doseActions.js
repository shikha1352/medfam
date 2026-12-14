'use server';
// Server actions for the dose page: mark taken / skipped, and undo.
import { db } from '@/lib/db';
import { todayKey } from '@/lib/doses';
import { normaliseTime } from '@/lib/pattern';

// ---------------------------------------------------------------
// MARK a dose as 'taken' or 'skipped' (today only)
// ---------------------------------------------------------------
export async function markDose(medId, time, status) {
  if (!['taken', 'skipped'].includes(status)) return { error: 'Unknown action' };
  const t = normaliseTime(time);
  const id = Number(medId);
  if (!t || !Number.isInteger(id)) return { error: 'This dose was not found' };
  const today = todayKey();

  // Is this a real, active dose for today?
  const [[med]] = await db.query(
    `SELECT d.id, d.dose, d.stock
       FROM medications d
       JOIN medication_times mt ON mt.medication_id = d.id AND mt.dose_time = ?
      WHERE d.id = ?
        AND d.start_date <= ?
        AND (d.days IS NULL OR ? < DATE_ADD(d.start_date, INTERVAL d.days DAY))`,
    [t, id, today, today]
  );
  if (!med) return { error: 'This dose is not scheduled for today' };

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    // The UNIQUE key (medication_id, dose_date, dose_time) makes double-marking impossible
    const [result] = await conn.query(
      'INSERT INTO dose_events (medication_id, dose_date, dose_time, status) VALUES (?, ?, ?, ?)',
      [id, today, t, status]
    );

    // Taking a dose uses up stock. GREATEST(..., 0) stops it going below zero.
    if (status === 'taken' && med.stock !== null) {
      await conn.query('UPDATE medications SET stock = GREATEST(stock - dose, 0) WHERE id = ?', [id]);
    }

    await conn.commit();
    const [[ev]] = await db.query("SELECT DATE_FORMAT(marked_at, '%H:%i') AS markedAt FROM dose_events WHERE id = ?", [result.insertId]);
    return { ok: true, eventId: result.insertId, status, markedAt: ev?.markedAt };
  } catch (e) {
    await conn.rollback();
    if (e.code === 'ER_DUP_ENTRY') return { error: 'Someone already marked this dose. Go back and refresh.' };
    console.error(e);
    return { error: "Couldn't save. Check that MySQL is running and try again." };
  } finally {
    conn.release();
  }
}

// ---------------------------------------------------------------
// UNDO: delete today's event and give the stock back
// ---------------------------------------------------------------
export async function undoDose(eventId) {
  const id = Number(eventId);
  const today = todayKey();

  const [[ev]] = await db.query(
    `SELECT e.id, e.status, e.medication_id, d.dose, d.stock
       FROM dose_events e JOIN medications d ON d.id = e.medication_id
      WHERE e.id = ? AND e.dose_date = ?`,
    [id, today]
  );
  if (!ev) return { error: 'Only today\'s doses can be undone' };

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    await conn.query('DELETE FROM dose_events WHERE id = ?', [id]);
    if (ev.status === 'taken' && ev.stock !== null) {
      await conn.query('UPDATE medications SET stock = stock + dose WHERE id = ?', [ev.medication_id]);
    }
    await conn.commit();
    return { ok: true };
  } catch (e) {
    await conn.rollback();
    console.error(e);
    return { error: "Couldn't undo. Try again." };
  } finally {
    conn.release();
  }
}
