'use server';
// Server actions for the AI scan:
//   scanPrescription      photo -> AI -> list of medicines (nothing saved to medications yet)
//   saveScannedMedicines  ONLY the lines the user ticked -> medications + times
import { redirect } from 'next/navigation';
import { db } from '@/lib/db';
import { requireAction } from '@/lib/auth';
import { todayKey } from '@/lib/doses';
import { parsePattern, FORMS, LABELS } from '@/lib/pattern';
import { readPrescription, isDemoMode, MODEL } from '@/lib/ai';

const MAX_BYTES = 900 * 1024; // the browser shrinks photos to well under this
const TYPES = ['image/jpeg', 'image/png', 'image/webp'];

// ---------------------------------------------------------------
// 1. READ the photo with AI
// ---------------------------------------------------------------
export async function scanPrescription(formData) {
  // Who is asking, in which family, and may they change things?
  const { ctx, error: denied } = await requireAction('caregiver');
  if (denied) return { error: denied };
  const file = formData.get('photo');
  if (!file || typeof file === 'string' || file.size === 0) return { error: 'Choose a photo first' };
  if (!TYPES.includes(file.type)) return { error: 'Use a JPG, PNG or WEBP photo' };
  if (file.size > MAX_BYTES) return { error: 'The photo is too large. Try again.' };

  let medicines;
  try {
    const base64 = Buffer.from(await file.arrayBuffer()).toString('base64');
    medicines = await readPrescription(base64, file.type);
  } catch (e) {
    console.error(e);
    return { error: "Couldn't read the photo. Try a clearer photo or add the medicine by hand." };
  }

  // Audit trail: keep what the AI said (not the photo). Skipped if the table doesn't exist yet.
  let extractionId = null;
  try {
    const [r] = await db.query('INSERT INTO ai_extractions (model, result_json) VALUES (?, ?)', [
      isDemoMode() ? 'demo' : MODEL,
      JSON.stringify(medicines),
    ]);
    extractionId = r.insertId;
  } catch (e) {
    console.warn('ai_extractions not saved:', e.code);
  }

  return { medicines, extractionId, demo: isDemoMode() };
}

// ---------------------------------------------------------------
// 2. SAVE the lines the user checked
// ---------------------------------------------------------------
export async function saveScannedMedicines({ memberId, items, extractionId, confirmWarnings }) {
  // Who is asking, in which family, and may they change things?
  const { ctx, error: denied } = await requireAction('caregiver');
  if (denied) return { error: denied };
  const id = Number(memberId);
  const [[member]] = await db.query('SELECT id, name, allergies FROM members WHERE id = ? AND family_id = ?', [id, ctx.family.id]);
  if (!member) return { error: 'Choose who these medicines are for' };

  const chosen = (Array.isArray(items) ? items : []).filter((x) => x && x.checked);
  if (chosen.length === 0) return { error: 'Tick at least one medicine you checked' };

  // ----- Validate every line again on the server -----
  const errors = {};
  const rows = chosen.map((x) => {
    const name = String(x.name || '').trim();
    const parsed = parsePattern(x.pattern);
    const days = x.durationDays === '' || x.durationDays == null ? null : Number(x.durationDays);
    if (!name) errors[x.key] = 'Enter the medicine name';
    else if (!parsed || parsed.times.length === 0) errors[x.key] = 'Pattern must look like 1+0+1';
    else if (days !== null && !(Number.isInteger(days) && days >= 1 && days <= 365)) errors[x.key] = 'Days must be 1 to 365, or empty';
    return {
      key: x.key,
      name,
      strength: String(x.strength || '').trim().slice(0, 40),
      form: FORMS.includes(x.form) ? x.form : 'tablet',
      label: LABELS[x.timing] ? x.timing : 'after_meal',
      dose: parsed?.dose || 1,
      times: parsed?.times || [],
      days,
    };
  });
  if (Object.keys(errors).length > 0) return { errors };

  // ----- Safety warnings (duplicate / allergy), same idea as Step 3 -----
  if (!confirmWarnings) {
    const [existing] = await db.query('SELECT LOWER(name) AS name FROM medications WHERE member_id = ?', [id]);
    const have = new Set(existing.map((e) => e.name));
    const allergies = (member.allergies || '').toLowerCase().split(',').map((a) => a.trim()).filter(Boolean);
    const warnings = [];
    for (const r of rows) {
      const n = r.name.toLowerCase();
      if (have.has(n)) warnings.push(`${member.name} already has ${r.name}. Adding it twice could mean a double dose.`);
      if (allergies.some((a) => n.includes(a) || a.includes(n))) {
        warnings.push(`${r.name} may match ${member.name}'s allergy (${member.allergies}). Ask a doctor or pharmacist first.`);
      }
    }
    if (warnings.length > 0) return { warnings };
  }

  // ----- Save everything in ONE transaction -----
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    for (const r of rows) {
      const [res] = await conn.query(
        `INSERT INTO medications (member_id, name, strength, form, dose, label, start_date, days, stock)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL)`,
        [id, r.name, r.strength || null, r.form, r.dose, r.label, todayKey(), r.days]
      );
      await conn.query('INSERT INTO medication_times (medication_id, dose_time) VALUES ?', [
        r.times.map((t) => [res.insertId, t]),
      ]);
    }
    await conn.commit();
  } catch (e) {
    await conn.rollback();
    console.error(e);
    return { error: "Couldn't save. Check that MySQL is running and try again." };
  } finally {
    conn.release();
  }

  // Audit trail: who it was for and how many lines the human approved
  if (extractionId) {
    await db
      .query('UPDATE ai_extractions SET member_id = ?, saved_count = ? WHERE id = ? AND member_id IS NULL', [id, rows.length, Number(extractionId)])
      .catch(() => {});
  }

  redirect(`/members/${id}`);
}
