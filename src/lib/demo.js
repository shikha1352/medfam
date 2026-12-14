// PRIVATE DEMO SANDBOXES
// Every "Try the demo" click gets its OWN fresh demo family (Abba, Ammu, Riya + medicines
// + 7 days of history). Visitors can try everything, but they can never change or delete
// another visitor's demo. Sandboxes older than 24 hours are deleted automatically.
import crypto from 'crypto';
import { db } from './db';
import { todayKey, appNow } from './doses';
import { newInviteCode } from './auth';

const KEEP_HOURS = 24;

function addDays(key, n) {
  const [y, m, d] = key.split('-').map(Number);
  return todayKey(new Date(y, m - 1, d + n));
}

// Sample family, same as the original demo data
const MEMBERS = [
  { key: 'abba', name: 'Abba', relation: 'Father', age: 64, allergies: 'penicillin', color: 'teal' },
  { key: 'ammu', name: 'Ammu', relation: 'Mother', age: 58, allergies: null, color: 'purple' },
  { key: 'riya', name: 'Riya', relation: 'Niece', age: 8, allergies: null, color: 'coral' },
];
const MEDS = [
  { key: 'amlo', member: 'abba', name: 'Amlodipine', strength: '5 mg', form: 'tablet', label: 'after_meal', times: ['08:00'], stock: 4, startAgo: 10, days: null },
  { key: 'met', member: 'abba', name: 'Metformin', strength: '500 mg', form: 'tablet', label: 'after_meal', times: ['08:00', '14:00', '21:00'], stock: 60, startAgo: 10, days: null },
  { key: 'ins', member: 'ammu', name: 'Insulin', strength: '10 units', form: 'injection', label: 'before_meal', times: ['08:00', '14:00'], stock: 40, startAgo: 10, days: null },
  { key: 'cal', member: 'ammu', name: 'Calcium + D', strength: '500 mg', form: 'tablet', label: 'after_meal', times: ['21:00'], stock: 30, startAgo: 10, days: null },
  { key: 'amox', member: 'riya', name: 'Amoxicillin syrup', strength: '5 ml', form: 'syrup', label: 'after_meal', times: ['08:00', '20:00'], stock: 20, startAgo: 2, days: 7 },
];

async function seedFamily(familyId) {
  const today = todayKey(appNow());
  const memberIds = {};
  for (const m of MEMBERS) {
    const [r] = await db.query(
      'INSERT INTO members (family_id, name, relation, age, allergies, color) VALUES (?, ?, ?, ?, ?, ?)',
      [familyId, m.name, m.relation, m.age, m.allergies, m.color]
    );
    memberIds[m.key] = r.insertId;
  }

  const events = [];
  for (const d of MEDS) {
    const [r] = await db.query(
      `INSERT INTO medications (member_id, name, strength, form, dose, label, start_date, days, stock)
       VALUES (?, ?, ?, ?, 1, ?, ?, ?, ?)`,
      [memberIds[d.member], d.name, d.strength, d.form, d.label, addDays(today, -d.startAgo), d.days, d.stock]
    );
    const medId = r.insertId;
    await db.query('INSERT INTO medication_times (medication_id, dose_time) VALUES ?', [d.times.map((t) => [medId, t])]);

    // Last 7 days of history (Riya's course started 2 days ago, so less history)
    for (let i = 1; i <= Math.min(7, d.startAgo); i++) {
      const date = addDays(today, -i);
      d.times.forEach((time, j) => {
        if (d.key === 'ins' && time === '14:00' && i % 3 === 0) return; // Ammu often misses 2 pm insulin
        if ((i + j) % 9 === 0) return; // an occasional miss
        events.push([medId, date, time, d.key === 'amox' && time === '20:00' && i === 1 ? 'skipped' : 'taken']);
      });
    }
  }
  if (events.length) {
    await db.query('INSERT INTO dose_events (medication_id, dose_date, dose_time, status) VALUES ?', [events]);
  }
}

// Make a new visitor + their own demo family. Returns the new user id.
export async function createDemoSandbox() {
  const tag = crypto.randomBytes(6).toString('hex');
  // 'demo-no-password' is not a valid hash, so nobody can log in to this user with a password
  const [u] = await db.query(
    "INSERT INTO users (name, email, password_hash, is_demo) VALUES ('Demo visitor', ?, 'demo-no-password', 1)",
    [`demo-${tag}@demo.medfam.local`]
  );
  const [f] = await db.query("INSERT INTO families (name, invite_code, is_demo) VALUES ('Demo family', ?, 1)", [newInviteCode()]);
  // Admin of THEIR OWN sandbox, so visitors can try every feature (it only affects their copy)
  await db.query("INSERT INTO family_users (family_id, user_id, role) VALUES (?, ?, 'admin')", [f.insertId, u.insertId]);
  await seedFamily(f.insertId);
  return u.insertId;
}

// Delete sandboxes older than 24 hours (runs whenever someone starts a new demo)
export async function cleanupOldDemos() {
  const [fams] = await db.query('SELECT id FROM families WHERE is_demo = 1 AND created_at < NOW() - INTERVAL ? HOUR', [KEEP_HOURS]);
  const famIds = fams.map((f) => f.id);
  if (famIds.length) {
    // members -> medications -> times / events / snoozes / reminders are removed by ON DELETE CASCADE
    await db.query('DELETE FROM members WHERE family_id IN (?)', [famIds]);
    await db.query('DELETE FROM families WHERE id IN (?)', [famIds]); // family_users cascade
  }
  await db.query(
    `DELETE ps FROM push_subscriptions ps JOIN users u ON u.id = ps.user_id
      WHERE u.is_demo = 1 AND u.created_at < NOW() - INTERVAL ? HOUR`,
    [KEEP_HOURS]
  );
  await db.query('DELETE FROM users WHERE is_demo = 1 AND created_at < NOW() - INTERVAL ? HOUR', [KEEP_HOURS]); // sessions cascade
}
