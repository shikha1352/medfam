'use client';
// Login and Sign-up forms (run in the browser, call server actions).
import { useActionState, useState, startTransition, useTransition } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { login, signup, loginDemo } from '@/app/authActions';
import { Field, SubmitButton } from './form';

const GOOGLE_ERRORS = {
  google_off: "Google login isn't set up yet. Use email and password.",
  google_cancel: 'Google login was cancelled.',
  google_state: 'The login took too long or was opened in another tab. Try again.',
  google_email: "Your Google email isn't verified yet.",
  google: "Couldn't log in with Google. Try again.",
};

// A normal link (not a form): the browser goes to Google and comes back
function GoogleButton({ next, invite }) {
  const qs = new URLSearchParams();
  if (next) qs.set('next', next);
  if (invite) qs.set('invite', invite);
  return (
    <a
      href={`/api/auth/google${qs.toString() ? `?${qs}` : ''}`}
      className="flex min-h-14 w-full items-center justify-center gap-3 rounded-2xl border border-stone-300 bg-white text-lg font-semibold hover:bg-stone-50"
    >
      <svg aria-hidden="true" width="22" height="22" viewBox="0 0 48 48">
        <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34.1 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
        <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34.1 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
        <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
        <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
      </svg>
      Continue with Google
    </a>
  );
}

function OrLine() {
  return (
    <div className="flex items-center gap-3 text-stone-500" aria-hidden="true">
      <span className="h-px flex-1 bg-stone-300" /> or <span className="h-px flex-1 bg-stone-300" />
    </div>
  );
}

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

  const googleError = GOOGLE_ERRORS[params.get('error')];

  return (
    <div className="space-y-6">
      {googleError && <p role="alert" className="rounded-xl bg-red-100 p-3 font-medium text-red-800">{googleError}</p>}
      <GoogleButton next={params.get('next')} />
      <OrLine />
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
    <GoogleButton invite={params.get('invite')} />
    <OrLine />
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
