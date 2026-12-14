// /signup   (or /signup?invite=K7QM2XPA from an invite link), English or Bangla
import { Suspense } from 'react';
import { connection } from 'next/server';
import { getLang } from '@/lib/lang';
import { t } from '@/lib/i18n';
import { SignupForm } from '@/components/AuthForms';

export const metadata = { title: 'Create account · MedFam' };

export default function SignupPage() {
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
      <h1 className="text-3xl font-bold">{t(lang, 'signupTitle')}</h1>
      <SignupForm lang={lang} />
    </div>
  );
}
