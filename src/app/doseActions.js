'use server';
// Server actions for the dose page: mark taken / skipped, and undo.
import { db } from '@/lib/db';
import { serverT } from '@/lib/lang';
import { requireAction } from '@/lib/auth';
import { todayKey } from '@/lib/doses';
import { normaliseTime } from '@/lib/pattern';

// ---------------------------------------------------------------
// MARK a dose as 'taken' or 'skipped' (today only)
// ---------------------------------------------------------------
export async function markDose(medId, time, status) {
  const tr = await serverT(); // error messages in the visitor's language
  // Who is asking, in which family, and may they change things?
  const { ctx, error: denied } = await requireAction('caregiver');
  if (denied) return { error: denied };
  if (!['taken', 'skipped'].includes(status)) return { error: tr('e_unknown') };
  const t = normaliseTime(time);
  const id = Number(medId);
  if (!t || !Number.isInteger(id)) return { error: tr('e_doseNotFound') };
  const today = todayKey();

  // Is this a real, active dose for today?
  const [[med]] = await db.query(
    `SELECT d.id, d.dose, d.stock
       FROM medications d
       JOIN members m ON m.id = d.member_id
       JOIN medication_times mt ON mt.medication_id = d.id AND mt.dose_time = ?
      WHERE d.id = ?
        AND m.family_id = ?
        AND d.start_date <= ?
        AND (d.days IS NULL OR ? < DATE_ADD(d.start_date, INTERVAL d.days DAY))`,
    [t, id, ctx.family.id, today, today]
  );
  if (!med) return { error: tr('e_notToday') };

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
    if (e.code === 'ER_DUP_ENTRY') return { error: tr('e_alreadyMarked') };
    console.error(e);
    return { error: tr('e_save') };
  } finally {
    conn.release();
  }
}

// ---------------------------------------------------------------
// UNDO: delete today's event and give the stock back
// ---------------------------------------------------------------
export async function undoDose(eventId) {
  const tr = await serverT(); // error messages in the visitor's language
  // Who is asking, in which family, and may they change things?
  const { ctx, error: denied } = await requireAction('caregiver');
  if (denied) return { error: denied };
  const id = Number(eventId);
  const today = todayKey();

  const [[ev]] = await db.query(
    `SELECT e.id, e.status, e.medication_id, d.dose, d.stock
       FROM dose_events e
       JOIN medications d ON d.id = e.medication_id
       JOIN members m ON m.id = d.member_id
      WHERE e.id = ? AND e.dose_date = ? AND m.family_id = ?`,
    [id, today, ctx.family.id]
  );
  if (!ev) return { error: tr('e_undoToday') };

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
    return { error: tr('e_undo') };
  } finally {
    conn.release();
  }
}
