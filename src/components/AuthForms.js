'use client';
// Login and Sign-up forms (run in the browser, call server actions).
import { useActionState, useState, startTransition, useTransition } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { login, signup, loginDemo } from '@/app/authActions';
import { Field, SubmitButton } from './form';

function useSubmit(action) {
  const [state, run, pending] = useActionState(action, {});
  const submit = (e) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    startTransition(() => run(data));
  };
  return { state, submit, pending };
}

export function LoginForm() {
  const params = useSearchParams();
  const { state, submit, pending } = useSubmit(login);
  const [v, setV] = useState({ email: '', password: '' });
  const [demoPending, startDemo] = useTransition();
  const [demoError, setDemoError] = useState(null);

  const tryDemo = () =>
    startDemo(async () => {
      const res = await loginDemo();
      if (res?.error) setDemoError(res.error);
    });

  return (
    <div className="space-y-6">
      <form onSubmit={submit} className="space-y-4" noValidate>
        <input type="hidden" name="next" value={params.get('next') || '/'} />
        <Field label="Email" name="email" type="email" autoComplete="email" value={v.email} onChange={(e) => setV({ ...v, email: e.target.value })} />
        <Field label="Password" name="password" type="password" autoComplete="current-password" value={v.password} onChange={(e) => setV({ ...v, password: e.target.value })} />
        {state?.error && <p role="alert" className="rounded-xl bg-red-100 p-3 font-medium text-red-800">{state.error}</p>}
        <SubmitButton pending={pending}>Log in</SubmitButton>
      </form>

      <p className="text-center">
        New here? <Link href="/signup" className="font-semibold text-sky-800 underline">Create an account</Link>
      </p>

      <div className="rounded-2xl border border-violet-200 bg-violet-50 p-4 text-violet-950">
        <p className="font-semibold">Just looking around?</p>
        <p className="mb-3 text-sm">Get your own private demo family with sample medicines. Try every feature: nobody else sees your changes, and it is deleted after 24 hours.</p>
        <button
          type="button"
          onClick={tryDemo}
          disabled={demoPending}
          className="min-h-12 w-full rounded-2xl bg-violet-700 font-semibold text-white hover:bg-violet-800 disabled:opacity-60"
        >
          {demoPending ? 'Opening demo…' : '✨ Try the demo'}
        </button>
        {demoError && <p role="alert" className="mt-2 text-sm font-medium text-red-700">{demoError}</p>}
      </div>
    </div>
  );
}

export function SignupForm() {
  const params = useSearchParams();
  const { state, submit, pending } = useSubmit(signup);
  const errors = state?.errors || {};
  const [v, setV] = useState({ name: '', email: '', password: '', invite: params.get('invite') || '' });
  const set = (k) => (e) => setV({ ...v, [k]: e.target.value });

  return (
    <div className="space-y-6">
    <form onSubmit={submit} className="space-y-4" noValidate>
      <Field label="Your name" name="name" autoComplete="name" value={v.name} onChange={set('name')} error={errors.name} />
      <Field label="Email" name="email" type="email" autoComplete="email" value={v.email} onChange={set('email')} error={errors.email} />
      <Field
        label="Password"
        name="password"
        type="password"
        autoComplete="new-password"
        value={v.password}
        onChange={set('password')}
        error={errors.password}
        hint="At least 8 characters."
      />
      <Field
        label="Invite code (optional)"
        name="invite"
        value={v.invite}
        onChange={set('invite')}
        error={errors.invite}
        placeholder="K7QM2XPA"
        hint="Got a code from a family member? Enter it to join their family. Leave empty to start your own."
      />
      <SubmitButton pending={pending}>Create account</SubmitButton>
      <p className="text-center">
        Already have an account? <Link href="/login" className="font-semibold text-sky-800 underline">Log in</Link>
      </p>
    </form>
    </div>
  );
}
