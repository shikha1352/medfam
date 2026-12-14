// ACCOUNTS, SESSIONS AND FAMILIES (server only)
//
// How it works:
//   1. Passwords are never stored. We store a scrypt hash (slow on purpose, with a random salt).
//   2. After login we create a random session token, keep only its SHA-256 hash in the database,
//      and give the browser the token in an httpOnly cookie (JavaScript in the page can't read it).
//   3. Every page and every server action asks getContext(): who is logged in, which family
//      they are looking at, and their role in that family.
//   4. Every query is filtered by that family's id, which comes from the SESSION, never from the URL.
//      That stops one family from seeing another family's data (an "IDOR" bug).
import crypto from 'crypto';
import { promisify } from 'util';
import { cache } from 'react';
import { cookies } from 'next/headers';
import { db } from './db';

const scrypt = promisify(crypto.scrypt);
export const SESSION_COOKIE = 'medfam_session';
export const FAMILY_COOKIE = 'medfam_family';
const SESSION_DAYS = 30;

// ---------- Passwords ----------
export async function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = await scrypt(String(password), salt, 64);
  return `scrypt$${salt}$${hash.toString('hex')}`;
}

export async function verifyPassword(password, stored) {
  const [kind, salt, hex] = String(stored || '').split('$');
  if (kind !== 'scrypt' || !salt || !hex) return false;
  const hash = await scrypt(String(password), salt, 64);
  const expected = Buffer.from(hex, 'hex');
  // timingSafeEqual: comparison takes the same time whether 1 or 60 characters match
  return expected.length === hash.length && crypto.timingSafeEqual(expected, hash);
}

const sha256 = (text) => crypto.createHash('sha256').update(text).digest('hex');

// ---------- Sessions ----------
export async function startSession(userId) {
  const token = crypto.randomBytes(32).toString('base64url');
  await db.query('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, DATE_ADD(NOW(), INTERVAL ? DAY))', [
    sha256(token),
    userId,
    SESSION_DAYS,
  ]);
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true, // page JavaScript can't read it -> safer against XSS
    secure: process.env.NODE_ENV === 'production', // https only when online
    sameSite: 'lax', // not sent by other websites' forms -> safer against CSRF
    path: '/',
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  });
}

export async function endSession() {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) await db.query('DELETE FROM sessions WHERE token_hash = ?', [sha256(token)]);
  store.delete(SESSION_COOKIE);
  store.delete(FAMILY_COOKIE);
}

export async function setActiveFamily(familyId) {
  const store = await cookies();
  store.set(FAMILY_COOKIE, String(familyId), { httpOnly: true, sameSite: 'lax', path: '/', maxAge: 365 * 24 * 60 * 60 });
}

// cache() = run once per request, even if many components ask
export const getUser = cache(async () => {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const [[user]] = await db.query(
    `SELECT u.id, u.name, u.email, u.is_demo AS isDemo
       FROM sessions s JOIN users u ON u.id = s.user_id
      WHERE s.token_hash = ? AND s.expires_at > NOW()`,
    [sha256(token)]
  );
  return user || null;
});

// Who is logged in + which family they're looking at + their role there
export const getContext = cache(async () => {
  const user = await getUser();
  if (!user) return null;
  const [families] = await db.query(
    `SELECT f.id, f.name, f.invite_code AS inviteCode, fu.role
       FROM family_users fu JOIN families f ON f.id = fu.family_id
      WHERE fu.user_id = ?
      ORDER BY f.id`,
    [user.id]
  );
  const store = await cookies();
  const wanted = Number(store.get(FAMILY_COOKIE)?.value);
  // The cookie only CHOOSES among families the user really belongs to. A fake id is ignored.
  const family = families.find((f) => f.id === wanted) || families[0] || null;
  return { user, families, family, role: family?.role ?? null };
});

// ---------- Roles ----------
const RANK = { viewer: 1, caregiver: 2, admin: 3 };
export const canEdit = (role) => (RANK[role] || 0) >= RANK.caregiver;
export const isAdmin = (role) => role === 'admin';

// For server actions: returns the context, or an { error } to send back to the form
export async function requireAction(minRole = 'viewer') {
  const ctx = await getContext();
  if (!ctx) return { error: 'Please log in again.' };
  if (!ctx.family) return { error: 'Create or join a family first.' };
  if ((RANK[ctx.role] || 0) < RANK[minRole]) {
    return { error: minRole === 'admin' ? 'Only the family admin can do this.' : 'You have view-only access in this family.' };
  }
  return { ctx };
}

// ---------- "Does this belong to my family?" checks ----------
export async function memberInFamily(memberId, familyId) {
  const [[m]] = await db.query('SELECT id, name, allergies FROM members WHERE id = ? AND family_id = ?', [Number(memberId), familyId]);
  return m || null;
}

export async function medInFamily(medId, familyId) {
  const [[d]] = await db.query(
    `SELECT d.id, d.dose, d.stock, d.member_id AS memberId
       FROM medications d JOIN members m ON m.id = d.member_id
      WHERE d.id = ? AND m.family_id = ?`,
    [Number(medId), familyId]
  );
  return d || null;
}

export function newInviteCode() {
  // 8 characters, no look-alikes (0/O, 1/I)
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return Array.from(crypto.randomBytes(8), (b) => chars[b % chars.length]).join('');
}
