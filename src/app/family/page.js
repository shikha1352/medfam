// /family : who is in my family, roles, invites, switch/create/join family, log out
import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { connection } from 'next/server';
import { db } from '@/lib/db';
import { getContext } from '@/lib/auth';
import { getLang } from '@/lib/lang';
import { t } from '@/lib/i18n';
import BackLink from '@/components/BackLink';
import FamilyPanel from '@/components/FamilyPanel';

export const metadata = { title: 'Family · MedFam' };

export default function FamilyPage() {
  return (
    <div className="space-y-4">
      <BackLink />
      <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-stone-200" />}>
        <FamilyContent />
      </Suspense>
    </div>
  );
}

async function FamilyContent() {
  await connection();
  const [ctx, lang] = await Promise.all([getContext(), getLang()]);
  if (!ctx) redirect('/login');

  let people = [];
  if (ctx.family) {
    [people] = await db.query(
      `SELECT u.id, u.name, u.email, fu.role
         FROM family_users fu JOIN users u ON u.id = fu.user_id
        WHERE fu.family_id = ?
        ORDER BY FIELD(fu.role, 'admin', 'caregiver', 'viewer'), u.name`,
      [ctx.family.id]
    );
  }

  // Only plain data goes to the browser (no password hashes, no tokens)
  const safeCtx = {
    user: ctx.user,
    families: ctx.families.map(({ id, name, role }) => ({ id, name, role })),
    family: ctx.family && { id: ctx.family.id, name: ctx.family.name, inviteCode: ctx.role === 'admin' ? ctx.family.inviteCode : null },
    role: ctx.role,
  };
  return (
    <div className="space-y-4" lang={lang}>
      <h1 className="text-3xl font-bold">{t(lang, 'familyTitle')}</h1>
      <FamilyPanel ctx={safeCtx} people={people} lang={lang} />
    </div>
  );
}
