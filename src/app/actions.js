'use server';
// SERVER ACTIONS: functions the forms call directly. They run ONLY on the server,
// so they can safely use the database. Never trust what the browser sends:
// we validate everything again here, even if the form already checked it.
import { redirect } from 'next/navigation';
import { db } from '@/lib/db';
import { serverT } from '@/lib/lang';
import { requireAction } from '@/lib/auth';
import { todayKey } from '@/lib/doses';
import { normaliseTime, FORMS, LABELS, COLORS } from '@/lib/pattern';

// Helper: read a text field, trimmed
const text = (formData, key) => String(formData.get(key) ?? '').trim();

// Helper: optional whole number within a range. Returns { value } or { error }
function optionalInt(raw, min, max, label, tr) {
  if (raw === '') return { value: null };
  const n = Number(raw);
  if (!Number.isInteger(n) || n < min || n > max) return { error: tr('e_wholeRange', { label, min, max }) };
  return { value: n };
}

// ---------------------------------------------------------------
// ADD FAMILY MEMBER
// ---------------------------------------------------------------
export async function createMember(prevState, formData) {
  const tr = await serverT(); // error messages in the visitor's language
  // Who is asking, in which family, and may they change things?
  const { ctx, error: denied } = await requireAction('caregiver');
  if (denied) return { errors: { name: denied } };
  const name = text(formData, 'name');
  const relation = text(formData, 'relation');
  const allergies = text(formData, 'allergies');
  const color = COLORS.includes(text(formData, 'color')) ? text(formData, 'color') : 'teal';

  const errors = {};
  if (!name) errors.name = tr('e_name');
  else if (name.length > 80) errors.name = tr('e_nameLong', { n: 80 });
  const age = optionalInt(text(formData, 'age'), 0, 120, tr('l_age'), tr);
  if (age.error) errors.age = age.error;

  if (Object.keys(errors).length > 0) return { errors };

  // "?" placeholders stop SQL injection: values are sent separately from the SQL
  await db.query(
    'INSERT INTO members (family_id, name, relation, age, allergies, color) VALUES (?, ?, ?, ?, ?, ?)',
    [ctx.family.id, name, relation || null, age.value, allergies || null, color]
  );

  redirect('/'); // back to the Today page
}

// ---------------------------------------------------------------
// ADD MEDICINE
// ---------------------------------------------------------------
export async function createMedicine(prevState, formData) {
  const tr = await serverT(); // error messages in the visitor's language
  // Who is asking, in which family, and may they change things?
  const { ctx, error: denied } = await requireAction('caregiver');
  if (denied) return { errors: { form: denied } };
  const memberId = Number(formData.get('memberId'));
  const name = text(formData, 'name');
  const strength = text(formData, 'strength');
  const form = FORMS.includes(text(formData, 'form')) ? text(formData, 'form') : 'tablet';
  const label = LABELS[text(formData, 'label')] ? text(formData, 'label') : 'after_meal';
  const confirmed = formData.get('confirmWarnings') === 'yes';

  // times come as several fields with the same name -> getAll
  const times = [...new Set(formData.getAll('times').map(normaliseTime).filter(Boolean))].sort();

  // ----- 1. Validation (is the input correct?) -----
  const errors = {};
  if (!name) errors.name = tr('e_medName');
  else if (name.length > 100) errors.name = tr('e_nameLong', { n: 100 });
  if (times.length === 0) errors.times = tr('e_pickTime');

  const dose = Number(text(formData, 'dose') || 1);
  if (!(dose > 0 && dose <= 10)) errors.dose = tr('e_dose');

  const days = optionalInt(text(formData, 'days'), 1, 365, tr('l_course'), tr);
  if (days.error) errors.days = days.error;
  const stock = optionalInt(text(formData, 'stock'), 0, 10000, tr('l_stock'), tr);
  if (stock.error) errors.stock = stock.error;

  const [[member]] = await db.query('SELECT id, name, allergies FROM members WHERE id = ? AND family_id = ?', [memberId, ctx.family.id]);
  if (!member) errors.memberId = tr('e_chooseMember');

  if (Object.keys(errors).length > 0) return { errors };

  // ----- 2. Safety warnings (is it a good idea?) -----
  // We never block silently. We explain, and let the user decide after checking.
  if (!confirmed) {
    const warnings = [];
    const [dupes] = await db.query(
      'SELECT id FROM medications WHERE member_id = ? AND LOWER(name) = LOWER(?)',
      [memberId, name]
    );
    if (dupes.length > 0) {
      warnings.push(tr('w_duplicate', { member: member.name, med: name }));
    }
    const allergyList = (member.allergies || '').toLowerCase().split(',').map((a) => a.trim()).filter(Boolean);
    const lower = name.toLowerCase();
    if (allergyList.some((a) => lower.includes(a) || a.includes(lower))) {
      warnings.push(tr('w_allergy', { med: name, member: member.name, allergies: member.allergies }));
    }
    if (warnings.length > 0) return { warnings };
  }

  // ----- 3. Save: medicine + its times, all or nothing (TRANSACTION) -----
  // If saving the times fails, the medicine row is undone too: no half-saved data.
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    const [result] = await conn.query(
      `INSERT INTO medications (member_id, name, strength, form, dose, label, start_date, days, stock)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [memberId, name, strength || null, form, dose, label, todayKey(), days.value, stock.value]
    );
    const medId = result.insertId;
    // Bulk insert: [[medId,'08:00'], [medId,'21:00']]
    await conn.query('INSERT INTO medication_times (medication_id, dose_time) VALUES ?', [
      times.map((t) => [medId, t]),
    ]);
    await conn.commit();
  } catch (e) {
    await conn.rollback();
    console.error(e);
    return { errors: { form: tr('e_save') } };
  } finally {
    conn.release();
  }

  redirect('/');
}
