// /members/1 : one family member
import { Suspense } from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import { getMember, getMemberMedicines, getWeekAdherence } from '@/lib/memberQueries';
import { getTodayDoses } from '@/lib/queries';
import { prettyTime } from '@/lib/doses';
import { LABELS } from '@/lib/pattern';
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

  const [medicines, adherence, allDoses] = await Promise.all([
    getMemberMedicines(memberId),
    getWeekAdherence(memberId),
    getTodayDoses(ctx.family.id),
  ]);
  const edit = canEdit(ctx.role);
  const doses = allDoses.filter((d) => d.memberId === memberId);

  return (
    <div className="space-y-6">
      {/* ---------- PROFILE ---------- */}
      <Card>
        <div className="flex items-center gap-4">
          <Avatar name={member.name} color={member.color} size="lg" />
          <div className="min-w-0 flex-1">
            <h1 className="text-3xl font-bold">{member.name}</h1>
            <p className="text-stone-600">{[member.relation, member.age ? `${member.age} years` : null].filter(Boolean).join(' · ')}</p>
          </div>
        </div>
        {member.allergies && (
          <p className="mt-3 rounded-xl bg-red-50 p-3 font-medium text-red-800">⚠ Allergies: {member.allergies}</p>
        )}
      </Card>

      {/* ---------- LAST 7 DAYS ---------- */}
      <section aria-labelledby="week-title">
        <Card>
          <div className="flex items-baseline justify-between">
            <h2 id="week-title" className="text-lg font-semibold">Last 7 days</h2>
            <p className="text-3xl font-bold">
              {adherence.percent === null ? '–' : `${adherence.percent}%`}
              <span className="ml-1 text-base font-normal text-stone-500">taken</span>
            </p>
          </div>
          <WeekBars week={adherence.week} />
        </Card>
      </section>

      {/* ---------- ✨ AI INSIGHTS ---------- */}
      <AiInsights memberId={member.id} />

      {/* ---------- TODAY ---------- */}
      <section aria-labelledby="today-title" className="space-y-3">
        <h2 id="today-title" className="text-lg font-semibold">Today</h2>
        {doses.length === 0 && <p className="text-stone-500">No medicines today.</p>}
        {doses.map((d) => (
          <Link
            key={d.key}
            href={`/dose/${d.medId}/${d.time.replace(':', '')}`}
            className="flex items-center gap-3 rounded-2xl border border-stone-200 bg-white p-4 hover:bg-stone-50"
          >
            <span className="w-20 text-stone-600">{prettyTime(d.time)}</span>
            <span className="flex-1 font-semibold">{d.medName}</span>
            <StatusPill status={d.status} />
          </Link>
        ))}
      </section>

      {/* ---------- MEDICINES ---------- */}
      <section aria-labelledby="meds-title" className="space-y-3">
        <h2 id="meds-title" className="text-lg font-semibold">Medicines</h2>
        {medicines.length === 0 && <p className="text-stone-500">No medicines yet.</p>}
        {medicines.map((m) => (
          <Card key={m.id} className={m.state === 'finished' ? 'opacity-70' : ''}>
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xl font-semibold">
                  {m.name} {m.strength && <span className="font-normal text-stone-500">{m.strength}</span>}
                </p>
                <p className="text-stone-600">
                  {Number(m.dose) % 1 === 0 ? Number(m.dose) : Number(m.dose).toFixed(1)} {m.form} · {LABELS[m.label]}
                </p>
                <p className="text-stone-600">{m.times.map(prettyTime).join(' · ')}</p>
              </div>
              <CourseBadge m={m} />
            </div>

            {m.stockDays !== null && (
              <p className={`mt-3 rounded-xl p-2 px-3 ${m.stockDays <= 5 ? 'bg-amber-100 text-amber-900' : 'bg-stone-100 text-stone-700'}`}>
                💊 {m.stock} left · about <strong>{m.stockDays} days</strong>
              </p>
            )}

            {edit && <div className="mt-3 flex flex-wrap gap-2">
              <RefillForm medId={m.id} medName={m.name} />
              <DeleteButton
                action={deleteMedicine}
                id={m.id}
                label="Delete"
                warning={`Delete ${m.name}? Its schedule and dose history will be removed. This can't be undone.`}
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
          ＋ Add medicine for {member.name}
        </Link>
        {isAdmin(ctx.role) && <div className="flex justify-center">
          <DeleteButton
            action={deleteMember}
            id={member.id}
            label={`Remove ${member.name} from family`}
            warning={`Remove ${member.name}? All their medicines and history will be deleted. This can't be undone.`}
          />
        </div>}
      </section>}
    </div>
  );
}

function CourseBadge({ m }) {
  if (m.state === 'finished') return <span className="whitespace-nowrap rounded-full bg-stone-200 px-3 py-1 text-sm font-semibold text-stone-700">Course finished</span>;
  if (m.state === 'not_started') return <span className="whitespace-nowrap rounded-full bg-sky-100 px-3 py-1 text-sm font-semibold text-sky-900">Starts later</span>;
  if (m.courseDaysLeft !== null) return <span className="whitespace-nowrap rounded-full bg-violet-100 px-3 py-1 text-sm font-semibold text-violet-900">{m.courseDaysLeft} days to go</span>;
  return <span className="whitespace-nowrap rounded-full bg-emerald-100 px-3 py-1 text-sm font-semibold text-emerald-800">Ongoing</span>;
}

// Simple bar chart made only with Tailwind boxes. Each bar = share of doses taken that day.
function WeekBars({ week }) {
  return (
    <div className="mt-4 grid grid-cols-7 items-end gap-2" role="list" aria-label="Doses taken per day">
      {week.map((d) => {
        const pct = d.planned === 0 ? 0 : Math.round((d.taken / d.planned) * 100);
        const dayName = new Date(`${d.day}T00:00:00`).toLocaleDateString('en-GB', { weekday: 'short' });
        const color = d.planned === 0 ? 'bg-stone-200' : pct === 100 ? 'bg-emerald-600' : pct >= 50 ? 'bg-amber-500' : 'bg-red-500';
        return (
          <div key={d.day} role="listitem" aria-label={`${dayName}: ${d.taken} of ${d.planned} taken`} className="flex flex-col items-center gap-1">
            <div className="flex h-24 w-full items-end rounded-lg bg-stone-100">
              <div className={`w-full rounded-lg ${color}`} style={{ height: `${d.planned === 0 ? 6 : Math.max(pct, 6)}%` }} />
            </div>
            <span className="text-xs text-stone-600">{dayName}</span>
            <span className="text-xs font-semibold">{d.planned === 0 ? '–' : `${d.taken}/${d.planned}`}</span>
          </div>
        );
      })}
    </div>
  );
}
