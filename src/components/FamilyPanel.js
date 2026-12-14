'use client';
// Family page controls: invite, roles, switch family, create/join, log out.
import { useActionState, useEffect, useState, useTransition, startTransition } from 'react';
import { useRouter } from 'next/navigation';
import {
  switchFamily, createFamily, joinFamily, setRole, removeFromFamily, newInvite, logout,
} from '@/app/authActions';
import { Field, SubmitButton } from './form';

import { t as tx, roleName } from '@/lib/i18n';

const ROLES = ['admin', 'caregiver', 'viewer'];

function FormBox({ action, label, fieldName, fieldLabel, placeholder, button, savingLabel }) {
  const [state, run, pending] = useActionState(action, {});
  const [value, setValue] = useState('');
  const submit = (e) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startTransition(() => run(fd));
  };
  return (
    <form onSubmit={submit} className="space-y-3 rounded-2xl border border-stone-200 bg-white p-4" noValidate>
      <p className="font-semibold">{label}</p>
      <Field label={fieldLabel} name={fieldName} value={value} onChange={(e) => setValue(e.target.value)} placeholder={placeholder} error={state?.error} />
      <SubmitButton pending={pending} pendingLabel={savingLabel}>{button}</SubmitButton>
    </form>
  );
}

export default function FamilyPanel({ ctx, people, lang = 'en' }) {
  const L = (key, vars) => tx(lang, key, vars); // translate
  const router = useRouter();
  const [pending, start] = useTransition();
  const [code, setCode] = useState(ctx.family?.inviteCode || '');
  const [msg, setMsg] = useState(null);
  const admin = ctx.role === 'admin';
  const [origin, setOrigin] = useState('');
  useEffect(() => setOrigin(window.location.origin), []);
  const inviteLink = origin && code ? `${origin}/signup?invite=${code}` : '';

  const run = (fn) =>
    start(async () => {
      setMsg(null);
      const res = await fn();
      if (res?.error) setMsg(res.error);
      else router.refresh();
    });

  return (
    <div className="space-y-6">
      {ctx.family && (
        <section className="space-y-3 rounded-2xl border border-stone-200 bg-white p-4">
          <h2 className="text-xl font-semibold">👪 {ctx.family.name}</h2>
          <p className="text-stone-600">{L('youAre', { role: roleName(lang, ctx.role) })}</p>

          {/* People in this family */}
          <ul className="divide-y divide-stone-200">
            {people.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center gap-2 py-3">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{p.name}{p.id === ctx.user.id && ` ${L('you')}`}</p>
                  <p className="truncate text-sm text-stone-500">{p.email}</p>
                </div>
                {admin && p.id !== ctx.user.id ? (
                  <>
                    <label className="sr-only" htmlFor={`role-${p.id}`}>{L('roleFor', { name: p.name })}</label>
                    <select
                      id={`role-${p.id}`}
                      value={p.role}
                      disabled={pending}
                      onChange={(e) => run(() => setRole(p.id, e.target.value))}
                      className="h-11 rounded-xl border border-stone-300 bg-white px-2"
                    >
                      {ROLES.map((r) => <option key={r} value={r}>{roleName(lang, r)}</option>)}
                    </select>
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() => run(() => removeFromFamily(p.id))}
                      className="h-11 rounded-xl border border-red-300 px-3 font-semibold text-red-700 hover:bg-red-50"
                    >
                      {L('remove')}
                    </button>
                  </>
                ) : (
                  <span className="rounded-full bg-stone-100 px-3 py-1 text-sm font-semibold">{roleName(lang, p.role)}</span>
                )}
              </li>
            ))}
          </ul>
          <ul className="text-sm text-stone-500">
            {ROLES.map((r) => <li key={r}>• {L(`help_${r}`)}</li>)}
          </ul>

          {/* Invite */}
          {admin && (
            <div className="space-y-2 rounded-xl bg-sky-50 p-3 text-sky-950">
              <p className="font-semibold">{L('inviteTitle')}</p>
              <p>{L('inviteCodeIs')} <strong className="font-mono text-lg tracking-widest">{code}</strong></p>
              {inviteLink && (
                <button
                  type="button"
                  onClick={() => navigator.clipboard?.writeText(inviteLink).then(() => setMsg(L('inviteCopied')))}
                  className="min-h-11 rounded-xl bg-sky-700 px-4 font-semibold text-white"
                >
                  {L('copyInvite')}
                </button>
              )}
              <button
                type="button"
                disabled={pending}
                onClick={() => start(async () => { const r = await newInvite(); if (r.code) setCode(r.code); else setMsg(r.error); })}
                className="ml-2 min-h-11 rounded-xl border border-sky-300 bg-white px-4 font-semibold"
              >
                {L('newCode')}
              </button>
              <p className="text-sm">{L('inviteNote')}</p>
            </div>
          )}
        </section>
      )}

      {msg && <p role="status" className="rounded-xl bg-amber-100 p-3 font-medium text-amber-900">{msg}</p>}

      {/* Switch family */}
      {ctx.families.length > 1 && (
        <section className="space-y-2">
          <h2 className="text-lg font-semibold">{L('yourFamilies')}</h2>
          {ctx.families.map((f) => (
            <button
              key={f.id}
              type="button"
              disabled={pending || f.id === ctx.family?.id}
              onClick={() => run(() => switchFamily(f.id))}
              className={`flex min-h-12 w-full items-center justify-between rounded-2xl border px-4 ${
                f.id === ctx.family?.id ? 'border-sky-700 bg-sky-50 font-semibold' : 'border-stone-300 bg-white hover:bg-stone-50'
              }`}
            >
              <span>{f.name}</span>
              <span className="text-sm text-stone-500">{f.id === ctx.family?.id ? L('openNow') : roleName(lang, f.role)}</span>
            </button>
          ))}
        </section>
      )}

      <FormBox action={joinFamily} label={L('joinTitle')} fieldName="code" fieldLabel={L('inviteCode')} placeholder="K7QM2XPA" button={L('joinBtn')} savingLabel={L('saving')} />
      <FormBox action={createFamily} label={L('newFamilyTitle')} fieldName="name" fieldLabel={L('familyName')} placeholder={L('familyNamePh')} button={L('createFamilyBtn')} savingLabel={L('saving')} />

      <button
        type="button"
        onClick={() => start(() => logout())}
        className="min-h-12 w-full rounded-2xl border border-stone-300 bg-white font-semibold hover:bg-stone-50"
      >
        {L('logout', { email: ctx.user.email })}
      </button>
    </div>
  );
}
