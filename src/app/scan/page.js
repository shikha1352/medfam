// /scan : AI prescription scan
import { Suspense } from 'react';
import Link from 'next/link';
import { connection } from 'next/server';
import { getMembers } from '@/lib/queries';
import BackLink from '@/components/BackLink';
import ScanFlow from '@/components/ScanFlow';

export const metadata = { title: 'Scan prescription · MedFam' };

export default function ScanPage() {
  return (
    <div className="space-y-4">
      <BackLink />
      <h1 className="text-3xl font-bold">Scan prescription</h1>
      <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-stone-200" />}>
        <ScanLoader />
      </Suspense>
    </div>
  );
}

async function ScanLoader() {
  await connection();
  const members = await getMembers();
  if (members.length === 0) {
    return (
      <div className="rounded-2xl bg-sky-50 p-4 text-sky-900">
        Add a family member first. <Link href="/members/new" className="font-semibold underline">Add member</Link>
      </div>
    );
  }
  // Only send the browser what it needs (id + name)
  return <ScanFlow members={members.map((m) => ({ id: m.id, name: m.name }))} />;
}
