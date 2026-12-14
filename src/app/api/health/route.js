import { db } from '@/lib/db';

// GET http://localhost:3000/api/health
export async function GET() {
  try {
    const [[m]] = await db.query('SELECT COUNT(*) AS members FROM members');
    const [[d]] = await db.query('SELECT COUNT(*) AS medications FROM medications');
    return Response.json({ ok: true, members: m.members, medications: d.medications });
  } catch (error) {
    return Response.json({ ok: false, error: error.message }, { status: 500 });
  }
}