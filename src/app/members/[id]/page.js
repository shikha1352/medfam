// /members/1 : one family member
import { Suspense } from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import { getMember, getMemberMedicines, getWeekAdherence } from '@/lib/memberQueries';
import { getTodayDoses } from '@/lib/queries';
import { getLang } from '@/lib/lang';
import { t, formatTime, formatAmount, num } from '@/lib/i18n';
import { Avatar, StatusPill, Card } from '@/components/ui';
import BackLink from '@/components/BackLink';
import DeleteButton from '@/components/DeleteButton';
import RefillForm from '@/components/RefillForm';
import AiInsights from '@/components/AiInsights';
import { deleteMedicine, deleteMember } from '@/app/memberActions';
import { requirePage } from '@/lib/pageAuth';
import { canEdit, isAdmin } from '@/lib/auth';

export default function MemberPage({ params }) {
  return (
    <div className="space-y-4">
      <BackLink />
      <Suspense fallback={<div className="h-[70vh] animate-pulse rounded-2xl bg-stone-200" />}>
        <MemberContent params={params} />
      </Suspense>
    </div>
  );
}

async function MemberContent({ params }) {
  await connection();
  const { id } = await params;
  if (!/^\d+$/.test(id)) notFound();
  const memberId = Number(id);
  const ctx = await requirePage();

  // FIRST check the member is in MY family. Someone typing /members/7 for another
  // family's member just gets "not found" (we don't even say it exists).
  const member = await getMember(memberId, ctx.family.id);
  if (!member) notFound();

  const [lang, medicines, adherence, allDoses] = await Promise.all([
    getLang(),
    getMemberMedicines(memberId),
    getWeekAdherence(memberId),
    getTodayDoses(ctx.family.id),
  ]);
  const edit = canEdit(ctx.role);
  const doses = allDoses.filter((d) => d.memberId === memberId);

  return (
    <div className="space-y-6" lang={lang}>
      {/* ---------- PROFILE ---------- */}
      <Card>
        <div className="flex items-center gap-4">
          <Avatar name={member.name} color={member.color} size="lg" />
          <div className="min-w-0 flex-1">
            <h1 className="text-3xl font-bold">{member.name}</h1>
            <p className="text-stone-600">{[member.relation, member.age ? `${num(lang, member.age)} ${t(lang, 'years')}` : null].filter(Boolean).join(' · ')}</p>
          </div>
        </div>
        {member.allergies && (
          <p className="mt-3 rounded-xl bg-red-50 p-3 font-medium text-red-800">{t(lang, 'allergiesLabel', { list: member.allergies })}</p>
        )}
      </Card>

      {/* ---------- LAST 7 DAYS ---------- */}
      <section aria-labelledby="week-title">
        <Card>
          <div className="flex items-baseline justify-between">
            <h2 id="week-title" className="text-lg font-semibold">{t(lang, 'last7')}</h2>
            <p className="text-3xl font-bold">
              {adherence.percent === null ? '–' : `${num(lang, adherence.percent)}%`}
              <span className="ml-1 text-base font-normal text-stone-500">{t(lang, 'takenWord')}</span>
            </p>
          </div>
          <WeekBars week={adherence.week} lang={lang} />
        </Card>
      </section>

      {/* ---------- ✨ AI INSIGHTS ---------- */}
      <AiInsights memberId={member.id} lang={lang} />

      {/* ---------- TODAY ---------- */}
      <section aria-labelledby="today-title" className="space-y-3">
        <h2 id="today-title" className="text-lg font-semibold">{t(lang, 'todayHeading')}</h2>
        {doses.length === 0 && <p className="text-stone-500">{t(lang, 'noMedsToday2')}</p>}
        {doses.map((d) => (
          <Link
            key={d.key}
            href={`/dose/${d.medId}/${d.time.replace(':', '')}`}
            className="flex items-center gap-3 rounded-2xl border border-stone-200 bg-white p-4 hover:bg-stone-50"
          >
            <span className="w-24 text-stone-600">{formatTime(lang, d.time)}</span>
            <span className="flex-1 font-semibold">{d.medName}</span>
            <StatusPill status={d.status} lang={lang} />
          </Link>
        ))}
      </section>

      {/* ---------- MEDICINES ---------- */}
      <section aria-labelledby="meds-title" className="space-y-3">
        <h2 id="meds-title" className="text-lg font-semibold">{t(lang, 'medicinesHeading')}</h2>
        {medicines.length === 0 && <p className="text-stone-500">{t(lang, 'noMedsYet')}</p>}
        {medicines.map((m) => (
          <Card key={m.id} className={m.state === 'finished' ? 'opacity-70' : ''}>
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xl font-semibold">
                  {m.name} {m.strength && <span className="font-normal text-stone-500">{m.strength}</span>}
                </p>
                <p className="text-stone-600">
                  {formatAmount(lang, m.dose, m.form)} · {t(lang, m.label)}
                </p>
                <p className="text-stone-600">{m.times.map((tm) => formatTime(lang, tm)).join(' · ')}</p>
              </div>
              <CourseBadge m={m} lang={lang} />
            </div>

            {m.stockDays !== null && (
              <p className={`mt-3 rounded-xl p-2 px-3 ${m.stockDays <= 5 ? 'bg-amber-100 text-amber-900' : 'bg-stone-100 text-stone-700'}`}>
                {t(lang, 'stockLeft', { stock: Number(m.stock), days: Number(m.stockDays) })}
              </p>
            )}

            {edit && <div className="mt-3 flex flex-wrap gap-2">
              <RefillForm medId={m.id} medName={m.name} lang={lang} />
              <DeleteButton
                action={deleteMedicine}
                id={m.id}
                label={t(lang, 'deleteBtn')}
                warning={t(lang, 'delMedWarn', { name: m.name })}
                lang={lang}
              />
            </div>}
          </Card>
        ))}
      </section>

      {/* ---------- ACTIONS (by role; the server checks again) ---------- */}
      {edit && <section className="space-y-3">
        <Link
          href={`/medicines/new?member=${member.id}`}
          className="flex min-h-14 items-center justify-center rounded-2xl bg-sky-700 text-lg font-semibold text-white hover:bg-sky-800"
        >
          {t(lang, 'addMedFor', { name: member.name })}
        </Link>
        {isAdmin(ctx.role) && <div className="flex justify-center">
          <DeleteButton
            action={deleteMember}
            id={member.id}
            label={t(lang, 'removeMember', { name: member.name })}
            warning={t(lang, 'removeMemberWarn', { name: member.name })}
            lang={lang}
          />
        </div>}
      </section>}
    </div>
  );
}

function CourseBadge({ m, lang }) {
  if (m.state === 'finished') return <span className="whitespace-nowrap rounded-full bg-stone-200 px-3 py-1 text-sm font-semibold text-stone-700">{t(lang, 'courseFinished')}</span>;
  if (m.state === 'not_started') return <span className="whitespace-nowrap rounded-full bg-sky-100 px-3 py-1 text-sm font-semibold text-sky-900">{t(lang, 'startsLater')}</span>;
  if (m.courseDaysLeft !== null) return <span className="whitespace-nowrap rounded-full bg-violet-100 px-3 py-1 text-sm font-semibold text-violet-900">{t(lang, 'daysToGo', { n: Number(m.courseDaysLeft) })}</span>;
  return <span className="whitespace-nowrap rounded-full bg-emerald-100 px-3 py-1 text-sm font-semibold text-emerald-800">{t(lang, 'ongoing')}</span>;
}

// Simple bar chart made only with Tailwind boxes. Each bar = share of doses taken that day.
function WeekBars({ week, lang }) {
  return (
    <div className="mt-4 grid grid-cols-7 items-end gap-2" role="list" aria-label={t(lang, 'dosesPerDay')}>
      {week.map((d) => {
        const pct = d.planned === 0 ? 0 : Math.round((d.taken / d.planned) * 100);
        const dayName = new Date(`${d.day}T00:00:00`).toLocaleDateString(lang === 'bn' ? 'bn-BD' : 'en-GB', { weekday: 'short' });
        const color = d.planned === 0 ? 'bg-stone-200' : pct === 100 ? 'bg-emerald-600' : pct >= 50 ? 'bg-amber-500' : 'bg-red-500';
        return (
          <div key={d.day} role="listitem" aria-label={t(lang, 'dayLabel', { day: dayName, taken: d.taken, planned: d.planned })} className="flex flex-col items-center gap-1">
            <div className="flex h-24 w-full items-end rounded-lg bg-stone-100">
              <div className={`w-full rounded-lg ${color}`} style={{ height: `${d.planned === 0 ? 6 : Math.max(pct, 6)}%` }} />
            </div>
            <span className="text-xs text-stone-600">{dayName}</span>
            <span className="text-xs font-semibold">{d.planned === 0 ? '–' : `${num(lang, d.taken)}/${num(lang, d.planned)}`}</span>
          </div>
        );
      })}
    </div>
  );
}
