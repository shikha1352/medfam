'use server';
// SERVER ACTIONS: functions the forms call directly. They run ONLY on the server,
// so they can safely use the database. Never trust what the browser sends:
// we validate everything again here, even if the form already checked it.
import { redirect } from 'next/navigation';
import { db } from '@/lib/db';
import { requireAction } from '@/lib/auth';
import { todayKey } from '@/lib/doses';
import { normaliseTime, FORMS, LABELS, COLORS } from '@/lib/pattern';

// Helper: read a text field, trimmed
const text = (formData, key) => String(formData.get(key) ?? '').trim();

// Helper: optional whole number within a range. Returns { value } or { error }
function optionalInt(raw, min, max, label) {
  if (raw === '') return { value: null };
  const n = Number(raw);
  if (!Number.isInteger(n) || n < min || n > max) return { error: `${label} must be a whole number from ${min} to ${max}` };
  return { value: n };
}

// ---------------------------------------------------------------
// ADD FAMILY MEMBER
// ---------------------------------------------------------------
export async function createMember(prevState, formData) {
  // Who is asking, in which family, and may they change things?
  const { ctx, error: denied } = await requireAction('caregiver');
  if (denied) return { errors: { name: denied } };
  const name = text(formData, 'name');
  const relation = text(formData, 'relation');
  const allergies = text(formData, 'allergies');
  const color = COLORS.includes(text(formData, 'color')) ? text(formData, 'color') : 'teal';

  const errors = {};
  if (!name) errors.name = 'Enter a name';
  else if (name.length > 80) errors.name = 'Keep the name under 80 letters';
  const age = optionalInt(text(formData, 'age'), 0, 120, 'Age');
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
  if (!name) errors.name = 'Enter the medicine name';
  else if (name.length > 100) errors.name = 'Keep the name under 100 letters';
  if (times.length === 0) errors.times = 'Pick at least one time';

  const dose = Number(text(formData, 'dose') || 1);
  if (!(dose > 0 && dose <= 10)) errors.dose = 'Units per dose must be between 0.5 and 10';

  const days = optionalInt(text(formData, 'days'), 1, 365, 'Course length');
  if (days.error) errors.days = days.error;
  const stock = optionalInt(text(formData, 'stock'), 0, 10000, 'Stock');
  if (stock.error) errors.stock = stock.error;

  const [[member]] = await db.query('SELECT id, name, allergies FROM members WHERE id = ? AND family_id = ?', [memberId, ctx.family.id]);
  if (!member) errors.memberId = 'Choose who this medicine is for';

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
      warnings.push(`${member.name} already has ${name}. Adding it twice could mean a double dose.`);
    }
    const allergyList = (member.allergies || '').toLowerCase().split(',').map((a) => a.trim()).filter(Boolean);
    const lower = name.toLowerCase();
    if (allergyList.some((a) => lower.includes(a) || a.includes(lower))) {
      warnings.push(`${name} may match ${member.name}'s allergy (${member.allergies}). Ask a doctor or pharmacist first.`);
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
    return { errors: { form: "Couldn't save. Check that MySQL is running and try again." } };
  } finally {
    conn.release();
  }

  redirect('/');
}
