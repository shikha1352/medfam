'use client';
// Client component: runs in the browser so it can react while you type.
// useActionState connects the form to the server action and gives us:
//   state     -> what the server returned (errors)
//   action    -> what <form action={...}> calls
//   pending   -> true while saving (to show "Saving…")
import { useActionState, useState, startTransition } from 'react';
import { createMember } from '@/app/actions';
import { Field, ChipGroup, SubmitButton } from './form';
import { COLORS } from '@/lib/pattern';

import { t as tx } from '@/lib/i18n';

export default function MemberForm({ lang = 'en' }) {
  const L = (key, vars) => tx(lang, key, vars); // translate
  const [state, action, pending] = useActionState(createMember, {});
  const errors = state?.errors || {};

  // We submit by hand (instead of <form action>) so React does not clear the fields
  // when the server sends back an error.
  const submit = (e) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    startTransition(() => action(data));
  };

  // Controlled inputs keep what you typed if the server sends back an error
  const [v, setV] = useState({ name: '', relation: '', age: '', allergies: '', color: 'teal' });
  const set = (key) => (e) => setV({ ...v, [key]: e.target.value });

  return (
    <form onSubmit={submit} className="space-y-5" noValidate>
      <Field label={L('m_name')} name="name" value={v.name} onChange={set('name')} placeholder={L('m_namePh')} error={errors.name} autoFocus />
      <Field label={L('m_relation')} name="relation" value={v.relation} onChange={set('relation')} placeholder={L('m_relationPh')} />
      <Field label={L('m_age')} name="age" value={v.age} onChange={set('age')} inputMode="numeric" placeholder="72" error={errors.age} />
      <Field
        label={L('m_allergies')}
        name="allergies"
        value={v.allergies}
        onChange={set('allergies')}
        placeholder="penicillin, sulfa"
        hint={L('m_allergiesHint')}
      />
      <ChipGroup
        legend={L('m_colour')}
        name="color"
        value={v.color}
        onChange={(c) => setV({ ...v, color: c })}
        options={COLORS.map((c) => ({ value: c, label: L(`c_${c}`) }))}
      />
      <SubmitButton pending={pending} pendingLabel={L('saving')}>{L('saveMember')}</SubmitButton>
    </form>
  );
}
