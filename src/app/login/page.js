// /login (English or Bangla)
import { Suspense } from 'react';
import { connection } from 'next/server';
import { getLang } from '@/lib/lang';
import { t } from '@/lib/i18n';
import { LoginForm } from '@/components/AuthForms';

export const metadata = { title: 'Log in · MedFam' };

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-stone-200" />}>
      <Content />
    </Suspense>
  );
}

async function Content() {
  await connection();
  const lang = await getLang();
  return (
    <div className="space-y-4" lang={lang}>
      <h1 className="text-3xl font-bold">{t(lang, 'loginTitle')}</h1>
      <p className="text-stone-600">{t(lang, 'loginSub')}</p>
      <LoginForm lang={lang} />
    </div>
  );
}
