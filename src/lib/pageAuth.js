// For PAGES: get the context or send the visitor to the right place.
// Call it inside the <Suspense> part of a page (it reads cookies).
import { redirect } from 'next/navigation';
import { getContext } from './auth';

export async function requirePage() {
  const ctx = await getContext();
  if (!ctx) redirect('/login');
  if (!ctx.family) redirect('/family');
  return ctx;
}
