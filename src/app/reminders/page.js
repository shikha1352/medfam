// /reminders : turn notifications on, test them, install the app (English or Bangla)
import { Suspense } from 'react';
import { connection } from 'next/server';
import { getLang } from '@/lib/lang';
import { t } from '@/lib/i18n';
import BackLink from '@/components/BackLink';
import ReminderSetup from '@/components/ReminderSetup';

export const metadata = { title: 'Reminders · MedFam' };

export default function RemindersPage() {
  return (
    <div className="space-y-4">
      <BackLink />
      <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-stone-200" />}>
        <Content />
      </Suspense>
    </div>
  );
}

async function Content() {
  await connection();
  const lang = await getLang();
  return (
    <div className="space-y-4" lang={lang}>
      <h1 className="text-3xl font-bold">{t(lang, 'remindersTitle')}</h1>
      <ReminderSetup lang={lang} />
    </div>
  );
}
