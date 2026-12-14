// /login
import { Suspense } from 'react';
import { LoginForm } from '@/components/AuthForms';

export const metadata = { title: 'Log in · MedFam' };

export default function LoginPage() {
  return (
    <div className="space-y-4">
      <h1 className="text-3xl font-bold">Log in</h1>
      <p className="text-stone-600">Medicine reminders for your whole family.</p>
      {/* useSearchParams() needs a Suspense boundary */}
      <Suspense fallback={<div className="h-80 animate-pulse rounded-2xl bg-stone-200" />}>
        <LoginForm />
      </Suspense>
    </div>
  );
}
