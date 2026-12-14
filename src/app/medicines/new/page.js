// /medicines/new  (or /medicines/new?member=2 to pre-select a person)
import { Suspense } from 'react';
import Link from 'next/link';
import { connection } from 'next/server';
import { getMembers } from '@/lib/queries';
import { requirePage } from '@/lib/pageAuth';
import { canEdit } from '@/lib/auth';
import { getLang } from '@/lib/lang';
import { t } from '@/lib/i18n';
import BackLink from '@/components/BackLink';
import MedicineForm from '@/components/MedicineForm';

export const metadata = { title: 'Add medicine · MedFam' };

export default function NewMedicinePage({ searchParams }) {
  return (
    <div className="space-y-4">
      <BackLink />
      <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-stone-200" />}>
        <FormLoader searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function FormLoader({ searchParams }) {
  await connection();
  const [ctx, lang] = await Promise.all([requirePage(), getLang()]);
  const title = <h1 className="text-3xl font-bold">{t(lang, 'addMedicineTitle')}</h1>;

  if (!canEdit(ctx.role)) {
    return (
      <div className="space-y-4" lang={lang}>
        {title}
        <p className="rounded-2xl bg-stone-200 p-4">{t(lang, 'viewOnly')}</p>
      </div>
    );
  }

  const { member } = await searchParams; // in Next.js 15+, searchParams is a Promise
  const members = await getMembers(ctx.family.id); // only MY family's members

  if (members.length === 0) {
    return (
      <div className="space-y-4" lang={lang}>
        {title}
        <div className="rounded-2xl bg-sky-50 p-4 text-sky-900">
          {t(lang, 'addMemberFirst')}{' '}
          <Link href="/members/new" className="font-semibold underline">{t(lang, 'addMember')}</Link>
        </div>
      </div>
    );
  }

  const valid = members.some((m) => String(m.id) === String(member));
  return (
    <div className="space-y-4" lang={lang}>
      {title}
      <MedicineForm members={members} defaultMemberId={valid ? Number(member) : undefined} lang={lang} />
    </div>
  );
}
