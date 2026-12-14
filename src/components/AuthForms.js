'use client';
// Login and Sign-up forms (run in the browser, call server actions).
import { useActionState, useState, startTransition, useTransition } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { login, signup, loginDemo } from '@/app/authActions';
import { Field, SubmitButton } from './form';
import { t as tx } from '@/lib/i18n';

function useSubmit(action) {
  const [state, run, pending] = useActionState(action, {});
  const submit = (e) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    startTransition(() => run(data));
  };
  return { state, submit, pending };
}

export function LoginForm({ lang = 'en' }) {
  const L = (key, vars) => tx(lang, key, vars); // translate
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
        <Field label={L('email')} name="email" type="email" autoComplete="email" value={v.email} onChange={(e) => setV({ ...v, email: e.target.value })} />
        <Field label={L('password')} name="password" type="password" autoComplete="current-password" value={v.password} onChange={(e) => setV({ ...v, password: e.target.value })} />
        {state?.error && <p role="alert" className="rounded-xl bg-red-100 p-3 font-medium text-red-800">{state.error}</p>}
        <SubmitButton pending={pending} pendingLabel={L('saving')}>{L('loginBtn')}</SubmitButton>
      </form>

      <p className="text-center">
        {L('newHere')} <Link href="/signup" className="font-semibold text-sky-800 underline">{L('createAccountLink')}</Link>
      </p>

      <div className="rounded-2xl border border-violet-200 bg-violet-50 p-4 text-violet-950">
        <p className="font-semibold">{L('justLooking')}</p>
        <p className="mb-3 text-sm">{L('demoDesc')}</p>
        <button
          type="button"
          onClick={tryDemo}
          disabled={demoPending}
          className="min-h-12 w-full rounded-2xl bg-violet-700 font-semibold text-white hover:bg-violet-800 disabled:opacity-60"
        >
          {demoPending ? L('openingDemo') : L('tryDemo')}
        </button>
        {demoError && <p role="alert" className="mt-2 text-sm font-medium text-red-700">{demoError}</p>}
      </div>
    </div>
  );
}

export function SignupForm({ lang = 'en' }) {
  const L = (key, vars) => tx(lang, key, vars); // translate
  const params = useSearchParams();
  const { state, submit, pending } = useSubmit(signup);
  const errors = state?.errors || {};
  const [v, setV] = useState({ name: '', email: '', password: '', invite: params.get('invite') || '' });
  const set = (k) => (e) => setV({ ...v, [k]: e.target.value });

  return (
    <div className="space-y-6">
    <form onSubmit={submit} className="space-y-4" noValidate>
      <Field label={L('yourName')} name="name" autoComplete="name" value={v.name} onChange={set('name')} error={errors.name} />
      <Field label={L('email')} name="email" type="email" autoComplete="email" value={v.email} onChange={set('email')} error={errors.email} />
      <Field
        label={L('password')}
        name="password"
        type="password"
        autoComplete="new-password"
        value={v.password}
        onChange={set('password')}
        error={errors.password}
        hint={L('pwHint')}
      />
      <Field
        label={L('inviteOpt')}
        name="invite"
        value={v.invite}
        onChange={set('invite')}
        error={errors.invite}
        placeholder="K7QM2XPA"
        hint={L('inviteHint')}
      />
      <SubmitButton pending={pending} pendingLabel={L('saving')}>{L('createAccountBtn')}</SubmitButton>
      <p className="text-center">
        {L('haveAccount')} <Link href="/login" className="font-semibold text-sky-800 underline">{L('loginBtn')}</Link>
      </p>
    </form>
    </div>
  );
}
