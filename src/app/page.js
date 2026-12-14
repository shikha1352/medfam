// TODAY page (localhost:3000/), now in English or Bangla.
import { Suspense } from 'react';
import Link from 'next/link';
import { connection } from 'next/server';
import { getMembers, getTodayDoses, getRefillAlerts } from '@/lib/queries';
import { summarise, appNow } from '@/lib/doses';
import { getLang } from '@/lib/lang';
import { t, formatTime, formatDate } from '@/lib/i18n';
import { Avatar, StatusPill } from '@/components/ui';
import AutoRefresh from '@/components/AutoRefresh';
import { requirePage } from '@/lib/pageAuth';
import { canEdit } from '@/lib/auth';

export default function TodayPage() {
  return (
    <>
      <AutoRefresh />
      <Suspense fallback={<LoadingSkeleton />}>
        <TodayContent />
      </Suspense>
    </>
  );
}

function LoadingSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading">
      <div className="h-10 w-2/3 animate-pulse rounded-xl bg-stone-200" />
      {[1, 2, 3].map((i) => (
        <div key={i} className="h-24 animate-pulse rounded-2xl bg-stone-200" />
      ))}
    </div>
  );
}

async function TodayContent() {
  await connection();
  const ctx = await requirePage(); // not logged in -> /login ; no family -> /family
  const fid = ctx.family.id;       // from the SESSION, never from the URL
  const [lang, members, doses, refills] = await Promise.all([getLang(), getMembers(fid), getTodayDoses(fid), getRefillAlerts(fid)]);

  const summaries = summarise(members, doses);
  const urgent = doses.filter((d) => d.status === 'due' || d.status === 'missed');

  return (
    <div className="space-y-6" lang={lang}>
      {/* Demo visitors see what a demo is: their own copy, deleted after 24 hours */}
      {ctx.user.isDemo ? (
        <div className="rounded-2xl border border-violet-200 bg-violet-50 p-4 text-violet-950">
          <p className="font-semibold">✨ Your private demo</p>
          <p className="text-sm">Try anything: mark doses, add or delete medicines, scan a prescription. Only you see this copy, and it is deleted after 24 hours. Please don't enter real health information.</p>
        </div>
      ) : null}
      <div>
        <p className="text-stone-500">{formatDate(lang, appNow())}</p>
        <h1 className="text-3xl font-bold">{t(lang, 'familyToday')}</h1>
        <Link href="/family" className="mt-1 inline-flex min-h-9 items-center gap-1 rounded-full bg-white px-3 text-sm font-semibold text-sky-800 ring-1 ring-stone-200 hover:bg-sky-50">
          👪 {ctx.family.name} · {ctx.role}
        </Link>
      </div>

      {/* 1. NEEDS ATTENTION */}
      {urgent.length > 0 && (
        <section aria-labelledby="urgent-title" className="space-y-3">
          <h2 id="urgent-title" className="text-lg font-semibold">{t(lang, 'needsAttention')}</h2>
          {urgent.map((d) => (
            <Link
              key={d.key}
              href={`/dose/${d.medId}/${d.time.replace(':', '')}`}
              className={`flex items-center gap-3 rounded-2xl border-2 bg-white p-4 transition hover:bg-stone-50 ${
                d.status === 'missed' ? 'border-red-400' : 'border-amber-400'
              }`}
            >
              <Avatar name={d.memberName} color={d.color} />
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">
                  {d.memberName}: {d.medName}
                </p>
                <p className="text-sm text-stone-500">{formatTime(lang, d.time)}</p>
              </div>
              <StatusPill status={d.status} lang={lang} />
            </Link>
          ))}
        </section>
      )}

      {/* 2. ONE CARD PER FAMILY MEMBER */}
      <section aria-labelledby="family-title" className="space-y-3">
        <h2 id="family-title" className="text-lg font-semibold">{t(lang, 'everyone')}</h2>
        {members.length === 0 && (
          <div className="rounded-2xl bg-sky-50 p-4 text-sky-900">
            <p className="font-semibold">Start your family list</p>
            <p>Add the people whose medicines you manage, then add their medicines.</p>
          </div>
        )}
        {summaries.map(({ member, total, taken, missed, overall, next }) => {
          const pillText =
            overall === 'missed' ? t(lang, 'missedCount', { n: missed })
            : overall === 'upcoming' && next ? t(lang, 'nextAt', { time: formatTime(lang, next.time) })
            : undefined;
          const progressText = total > 0 ? t(lang, 'takenOf', { taken, total }) : t(lang, 'noMedsToday');
          return (
            <Link key={member.id} href={`/members/${member.id}`} className="block rounded-2xl border border-stone-200 bg-white p-4 transition hover:bg-stone-50">
              <div className="flex items-center gap-3">
                <Avatar name={member.name} color={member.color} size="lg" />
                <div className="min-w-0 flex-1">
                  <p className="text-xl font-semibold">{member.name}</p>
                  <p className="text-sm text-stone-500">{progressText}</p>
                </div>
                <StatusPill status={overall} text={pillText} lang={lang} />
              </div>
              {total > 0 && (
                <div
                  className="mt-3 h-2 overflow-hidden rounded-full bg-stone-200"
                  role="progressbar"
                  aria-valuemin={0}
                  aria-valuemax={total}
                  aria-valuenow={taken}
                  aria-label={`${member.name}: ${progressText}`}
                >
                  <div className="h-full rounded-full bg-emerald-600" style={{ width: `${(taken / total) * 100}%` }} />
                </div>
              )}
            </Link>
          );
        })}
      </section>

      {/* 3. REFILL WARNINGS */}
      {refills.length > 0 && (
        <section aria-labelledby="refill-title" className="space-y-2">
          <h2 id="refill-title" className="text-lg font-semibold">{t(lang, 'runningOut')}</h2>
          {refills.map((r) => (
            <div key={r.id} className="rounded-xl bg-amber-100 p-3 text-amber-900">
              💊 {r.memberName} · {r.name}: <strong>{t(lang, 'stockLine', { days: Number(r.daysLeft), stock: Number(r.stock) })}</strong>
            </div>
          ))}
        </section>
      )}

      {/* 4. ACTIONS (hidden for view-only users; the server also refuses them) */}
      {canEdit(ctx.role) && <section className="space-y-3">
        <Link href="/scan" className="flex min-h-14 items-center justify-center rounded-2xl bg-sky-700 px-4 text-lg font-semibold text-white hover:bg-sky-800">
          📷 {t(lang, 'scan')}
        </Link>
        <div className="grid grid-cols-2 gap-3">
          <Link href="/medicines/new" className="flex min-h-14 items-center justify-center rounded-2xl border border-stone-300 bg-white px-3 text-center font-semibold hover:bg-stone-50">
            ＋ {t(lang, 'addMedicine')}
          </Link>
          <Link href="/members/new" className="flex min-h-14 items-center justify-center rounded-2xl border border-stone-300 bg-white px-3 text-center font-semibold hover:bg-stone-50">
            ＋ {t(lang, 'addMember')}
          </Link>
        </div>
      </section>}

      <p className="text-center text-sm text-stone-500">{t(lang, 'disclaimer')}</p>
    </div>
  );
}
