// /signup   (or /signup?invite=K7QM2XPA from an invite link)
import { Suspense } from 'react';
import { SignupForm } from '@/components/AuthForms';

export const metadata = { title: 'Create account · MedFam' };

export default function SignupPage() {
  return (
    <div className="space-y-4">
      <h1 className="text-3xl font-bold">Create account</h1>
      <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-stone-200" />}>
        <SignupForm />
      </Suspense>
    </div>
  );
}
