// /medicines/new  (or /medicines/new?member=2 to pre-select a person)
// Reads members from MySQL -> same pattern as Step 2: shell + <Suspense> + live part.
import { Suspense } from 'react';
import Link from 'next/link';
import { connection } from 'next/server';
import { getMembers } from '@/lib/queries';
import BackLink from '@/components/BackLink';
import MedicineForm from '@/components/MedicineForm';

export const metadata = { title: 'Add medicine · MedFam' };

export default function NewMedicinePage({ searchParams }) {
  return (
    <div className="space-y-4">
      <BackLink />
      <h1 className="text-3xl font-bold">Add medicine</h1>
      <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-stone-200" />}>
        <FormLoader searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function FormLoader({ searchParams }) {
  await connection();
  const { member } = await searchParams; // in Next.js 15+, searchParams is a Promise
  const members = await getMembers();

  if (members.length === 0) {
    return (
      <div className="rounded-2xl bg-sky-50 p-4 text-sky-900">
        Add a family member first.{' '}
        <Link href="/members/new" className="font-semibold underline">Add member</Link>
      </div>
    );
  }

  const valid = members.some((m) => String(m.id) === String(member));
  return <MedicineForm members={members} defaultMemberId={valid ? Number(member) : undefined} />;
}
