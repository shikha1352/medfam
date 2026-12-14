// /dose/2/1400 : one dose, in English or Bangla (the elder's screen)
import { Suspense } from 'react';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import { getDose, timeFromUrl } from '@/lib/doseQueries';
import { requirePage } from '@/lib/pageAuth';
import { canEdit } from '@/lib/auth';
import { getLang } from '@/lib/lang';
import { t, formatTime, formatAmount } from '@/lib/i18n';
import { Avatar, StatusPill } from '@/components/ui';
import BackLink from '@/components/BackLink';
import DoseActions from '@/components/DoseActions';
import MedicineExplainer from '@/components/MedicineExplainer';

const ICON = { tablet: '💊', capsule: '💊', syrup: '🥄', injection: '💉', drops: '💧' };

export default function DosePage({ params }) {
  return (
    <Suspense fallback={<div className="h-[70vh] animate-pulse rounded-2xl bg-stone-200" />}>
      <DoseContent params={params} />
    </Suspense>
  );
}

async function DoseContent({ params }) {
  await connection();
  const { medId, time: rawTime } = await params;
  const time = timeFromUrl(rawTime);
  if (!time || !/^\d+$/.test(medId)) notFound();

  const ctx = await requirePage();
  // getDose only finds the dose if it belongs to MY family
  const [lang, dose] = await Promise.all([getLang(), getDose(Number(medId), time, ctx.family.id)]);
  if (!dose) notFound();

  const amount = formatAmount(lang, dose.dose, dose.form);
  const label = t(lang, dose.label);
  const speakText =
    lang === 'bn'
      ? `${dose.memberName}। ${dose.medName} ${dose.strength || ''}। ${amount}। ${label}।`
      : `${dose.memberName}. ${dose.medName} ${dose.strength || ''}. ${amount}. ${label}.`;

  return (
    <div className="space-y-4" lang={lang}>
      <BackLink>{t(lang, 'back')}</BackLink>
      <div className="flex min-h-[75vh] flex-col">
        <div className="flex items-center justify-center gap-3">
          <Avatar name={dose.memberName} color={dose.color} size="sm" />
          <p className="text-lg text-stone-600">
            {dose.memberName} · {formatTime(lang, dose.time)}
          </p>
        </div>

        <div className="mt-6 text-center">
          <div aria-hidden="true" className="mx-auto flex h-28 w-28 items-center justify-center rounded-full bg-sky-100 text-6xl">
            {ICON[dose.form] || '💊'}
          </div>
          {/* Medicine names stay as written on the box (usually English) */}
          <h1 className="mt-4 text-4xl font-bold" lang="en">{dose.medName}</h1>
          {dose.strength && <p className="mt-1 text-2xl text-stone-600" lang="en">{dose.strength}</p>}
          <p className="mt-4 text-2xl font-semibold">{amount}</p>
          <p className="text-lg text-stone-600">{label}</p>
          <div className="mt-3">
            <StatusPill status={dose.status} lang={lang} />
          </div>
          {/* ✨ AI feature: explain this medicine in simple words */}
          <div className="mt-5">
            <MedicineExplainer medName={dose.medName} lang={lang} />
          </div>
        </div>

        <div className="flex-1" />
        <div className="mt-8">
          <DoseActions
            lang={lang}
            medId={dose.medId}
            time={dose.time}
            initialStatus={dose.status}
            initialEventId={dose.eventId}
            initialMarkedAt={dose.markedAt}
            canMark={dose.activeToday}
            viewOnly={!canEdit(ctx.role)}
            speakText={speakText}
          />
        </div>
      </div>
    </div>
  );
}
