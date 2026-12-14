// /scan : AI prescription scan (English or Bangla)
import { Suspense } from 'react';
import Link from 'next/link';
import { connection } from 'next/server';
import { getMembers } from '@/lib/queries';
import { requirePage } from '@/lib/pageAuth';
import { canEdit } from '@/lib/auth';
import { getLang } from '@/lib/lang';
import { t } from '@/lib/i18n';
import BackLink from '@/components/BackLink';
import ScanFlow from '@/components/ScanFlow';

export const metadata = { title: 'Scan prescription · MedFam' };

export default function ScanPage() {
  return (
    <div className="space-y-4">
      <BackLink />
      <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-stone-200" />}>
        <ScanLoader />
      </Suspense>
    </div>
  );
}

async function ScanLoader() {
  await connection();
  const [ctx, lang] = await Promise.all([requirePage(), getLang()]);
  const title = <h1 className="text-3xl font-bold">{t(lang, 'scanTitle')}</h1>;

  if (!canEdit(ctx.role)) {
    return (
      <div className="space-y-4" lang={lang}>
        {title}
        <p className="rounded-2xl bg-stone-200 p-4">{t(lang, 'viewOnly')}</p>
      </div>
    );
  }

  const members = await getMembers(ctx.family.id);
  if (members.length === 0) {
    return (
      <div className="space-y-4" lang={lang}>
        {title}
        <div className="rounded-2xl bg-sky-50 p-4 text-sky-900">
          {t(lang, 'addMemberFirst')} <Link href="/members/new" className="font-semibold underline">{t(lang, 'addMember')}</Link>
        </div>
      </div>
    );
  }
  // Only send the browser what it needs (id + name)
  return (
    <div className="space-y-4" lang={lang}>
      {title}
      <ScanFlow members={members.map((m) => ({ id: m.id, name: m.name }))} lang={lang} />
    </div>
  );
}
