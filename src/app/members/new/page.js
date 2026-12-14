// /members/new : add a family member (English or Bangla)
import { Suspense } from 'react';
import { connection } from 'next/server';
import { getLang } from '@/lib/lang';
import { t } from '@/lib/i18n';
import { requirePage } from '@/lib/pageAuth';
import { canEdit } from '@/lib/auth';
import BackLink from '@/components/BackLink';
import MemberForm from '@/components/MemberForm';

export const metadata = { title: 'Add family member · MedFam' };

export default function NewMemberPage() {
  return (
    <div className="space-y-4">
      <BackLink />
      <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-stone-200" />}>
        <Content />
      </Suspense>
    </div>
  );
}

async function Content() {
  await connection();
  const [ctx, lang] = await Promise.all([requirePage(), getLang()]);
  return (
    <div className="space-y-4" lang={lang}>
      <h1 className="text-3xl font-bold">{t(lang, 'addMemberTitle')}</h1>
      {canEdit(ctx.role) ? (
        <MemberForm lang={lang} />
      ) : (
        <p className="rounded-2xl bg-stone-200 p-4">{t(lang, 'viewOnly')}</p>
      )}
    </div>
  );
}
