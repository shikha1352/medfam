'use server';
// Server actions for the member page: refill stock, delete medicine, delete member.
import { redirect } from 'next/navigation';
import { db } from '@/lib/db';
import { serverT } from '@/lib/lang';
import { requireAction, medInFamily, memberInFamily } from '@/lib/auth';

// "I bought 30 more" -> stock = stock + 30 (if stock was empty, it becomes 30)
export async function refillMedicine(medId, amount) {
  const tr = await serverT(); // error messages in the visitor's language
  // Who is asking, in which family, and may they change things?
  const { ctx, error: denied } = await requireAction('caregiver');
  if (denied) return { error: denied };
  if (!(await medInFamily(medId, ctx.family.id))) return { error: tr('e_medNotFound') };
  const id = Number(medId);
  const n = Number(amount);
  if (!Number.isInteger(n) || n < 1 || n > 10000) return { error: tr('e_refill') };
  const [result] = await db.query('UPDATE medications SET stock = COALESCE(stock, 0) + ? WHERE id = ?', [n, id]);
  if (result.affectedRows === 0) return { error: tr('e_medNotFound') };
  return { ok: true };
}

// Deleting a medicine also deletes its times and history (ON DELETE CASCADE in schema.sql)
export async function deleteMedicine(medId) {
  const tr = await serverT(); // error messages in the visitor's language
  // Who is asking, in which family, and may they change things?
  const { ctx, error: denied } = await requireAction('caregiver');
  if (denied) return { error: denied };
  if (!(await medInFamily(medId, ctx.family.id))) return { error: tr('e_medNotFound') };
  const [result] = await db.query('DELETE FROM medications WHERE id = ?', [Number(medId)]);
  if (result.affectedRows === 0) return { error: tr('e_medNotFound') };
  return { ok: true };
}

// Deleting a member cascades to their medicines, times and history
export async function deleteMember(memberId) {
  const tr = await serverT(); // error messages in the visitor's language
  // Who is asking, in which family, and may they change things?
  const { ctx, error: denied } = await requireAction('admin');
  if (denied) return { error: denied };
  if (!(await memberInFamily(memberId, ctx.family.id))) return { error: tr('e_memberNotFound') };
  const [result] = await db.query('DELETE FROM members WHERE id = ?', [Number(memberId)]);
  if (result.affectedRows === 0) return { error: tr('e_memberNotFound') };
  redirect('/');
}
