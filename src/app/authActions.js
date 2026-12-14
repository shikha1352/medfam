'use server';
// Sign up, log in, log out, demo login, and family management.
import { redirect } from 'next/navigation';
import { db } from '@/lib/db';
import { serverT } from '@/lib/lang';
import {
  hashPassword, verifyPassword, startSession, endSession, setActiveFamily,
  getContext, requireAction, newInviteCode,
} from '@/lib/auth';
import { createDemoSandbox, cleanupOldDemos } from '@/lib/demo';

const text = (fd, k) => String(fd.get(k) ?? '').trim();
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Only allow redirects inside our own site ("/members/1"), never "https://evil.com" or "//evil.com"
function safeNext(value) {
  const v = String(value || '');
  return v.startsWith('/') && !v.startsWith('//') ? v : '/';
}

async function createFamilyFor(userId, name) {
  const [r] = await db.query('INSERT INTO families (name, invite_code) VALUES (?, ?)', [name.slice(0, 80), newInviteCode()]);
  await db.query("INSERT INTO family_users (family_id, user_id, role) VALUES (?, ?, 'admin')", [r.insertId, userId]);
  return r.insertId;
}

async function familyByCode(code) {
  const [[f]] = await db.query('SELECT id, name FROM families WHERE invite_code = ?', [String(code || '').trim().toUpperCase()]);
  return f || null;
}

// ---------------------------------------------------------------
// SIGN UP: new account. With an invite code -> join that family as caregiver.
// Without -> a new family is created and you are its admin.
// ---------------------------------------------------------------
export async function signup(prev, fd) {
  const tr = await serverT(); // messages in the visitor's language
  const name = text(fd, 'name');
  const email = text(fd, 'email').toLowerCase();
  const password = String(fd.get('password') ?? '');
  const invite = text(fd, 'invite');

  const errors = {};
  if (!name) errors.name = tr('e_yourName');
  if (!EMAIL_RE.test(email)) errors.email = tr('e_email');
  if (password.length < 8) errors.password = tr('e_pwShort');
  let family = null;
  if (invite) {
    family = await familyByCode(invite);
    if (!family) errors.invite = tr('e_invite');
  }
  if (Object.keys(errors).length) return { errors };

  const [[taken]] = await db.query('SELECT id FROM users WHERE email = ?', [email]);
  if (taken) return { errors: { email: tr('e_emailTaken') } };

  const [r] = await db.query('INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)', [
    name.slice(0, 80),
    email,
    await hashPassword(password),
  ]);
  const userId = r.insertId;

  let familyId;
  if (family) {
    await db.query("INSERT INTO family_users (family_id, user_id, role) VALUES (?, ?, 'caregiver')", [family.id, userId]);
    familyId = family.id;
  } else {
    familyId = await createFamilyFor(userId, tr.lang === 'bn' ? `${name}-এর পরিবার` : `${name}'s family`);
  }

  await startSession(userId);
  await setActiveFamily(familyId);
  redirect('/');
}

// ---------------------------------------------------------------
// LOG IN
// ---------------------------------------------------------------
export async function login(prev, fd) {
  const tr = await serverT(); // messages in the visitor's language
  const email = text(fd, 'email').toLowerCase();
  const password = String(fd.get('password') ?? '');
  const [[user]] = await db.query('SELECT id, password_hash FROM users WHERE email = ?', [email]);
  // Same message for "no such email" and "wrong password": don't tell attackers which emails exist
  if (!user || !(await verifyPassword(password, user.password_hash))) {
    return { error: tr('e_badLogin') };
  }
  await startSession(user.id);
  redirect(safeNext(fd.get('next')));
}

// "Try the demo": every visitor gets their OWN private demo family (a sandbox),
// so nobody can change or delete another visitor's demo. Old sandboxes (24 h+) are cleaned up here.
export async function loginDemo() {
  const tr = await serverT(); // messages in the visitor's language
  if (process.env.DEMO_LOGIN === 'off') return { error: tr('e_demoOff') };
  try {
    await cleanupOldDemos();
  } catch (e) {
    console.warn('Demo cleanup skipped:', e.code || e.message);
  }
  let userId;
  try {
    userId = await createDemoSandbox();
  } catch (e) {
    console.error(e);
    return { error: tr('e_demo') };
  }
  await startSession(userId);
  redirect('/');
}

export async function logout() {
  await endSession();
  redirect('/login');
}

// ---------------------------------------------------------------
// FAMILIES
// ---------------------------------------------------------------
export async function switchFamily(familyId) {
  const tr = await serverT(); // messages in the visitor's language
  const ctx = await getContext();
  if (!ctx) return { error: tr('e_login') };
  if (!ctx.families.some((f) => f.id === Number(familyId))) return { error: tr('e_notInFamily') };
  await setActiveFamily(Number(familyId));
  redirect('/');
}

export async function createFamily(prev, fd) {
  const tr = await serverT(); // messages in the visitor's language
  const ctx = await getContext();
  if (!ctx) return { error: tr('e_login') };
  const name = text(fd, 'name');
  if (!name) return { error: tr('e_familyName') };
  const id = await createFamilyFor(ctx.user.id, name);
  await setActiveFamily(id);
  redirect('/');
}

export async function joinFamily(prev, fd) {
  const tr = await serverT(); // messages in the visitor's language
  const ctx = await getContext();
  if (!ctx) return { error: tr('e_login') };
  const family = await familyByCode(text(fd, 'code'));
  if (!family) return { error: tr('e_invite') };
  await db.query("INSERT IGNORE INTO family_users (family_id, user_id, role) VALUES (?, ?, 'caregiver')", [family.id, ctx.user.id]);
  await setActiveFamily(family.id);
  redirect('/');
}

// Admin only: change someone's role, or remove them
export async function setRole(userId, role) {
  const tr = await serverT(); // messages in the visitor's language
  const { ctx, error } = await requireAction('admin');
  if (error) return { error };
  if (!['admin', 'caregiver', 'viewer'].includes(role)) return { error: tr('e_unknown') };
  if (Number(userId) === ctx.user.id) return { error: tr('e_ownRole') };
  await db.query('UPDATE family_users SET role = ? WHERE family_id = ? AND user_id = ?', [role, ctx.family.id, Number(userId)]);
  return { ok: true };
}

export async function removeFromFamily(userId) {
  const tr = await serverT(); // messages in the visitor's language
  const { ctx, error } = await requireAction('admin');
  if (error) return { error };
  if (Number(userId) === ctx.user.id) return { error: tr('e_removeSelf') };
  await db.query('DELETE FROM family_users WHERE family_id = ? AND user_id = ?', [ctx.family.id, Number(userId)]);
  return { ok: true };
}

export async function newInvite() {
  const { ctx, error } = await requireAction('admin');
  if (error) return { error };
  const code = newInviteCode();
  await db.query('UPDATE families SET invite_code = ? WHERE id = ?', [code, ctx.family.id]);
  return { ok: true, code };
}
