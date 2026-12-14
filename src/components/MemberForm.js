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

const COLOR_LABEL = { teal: 'Green', purple: 'Purple', coral: 'Orange', blue: 'Blue', pink: 'Pink', amber: 'Yellow' };

export default function MemberForm() {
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
      <Field label="Name" name="name" value={v.name} onChange={set('name')} placeholder="Nanu" error={errors.name} autoFocus />
      <Field label="Relation (optional)" name="relation" value={v.relation} onChange={set('relation')} placeholder="Grandmother" />
      <Field label="Age (optional)" name="age" value={v.age} onChange={set('age')} inputMode="numeric" placeholder="72" error={errors.age} />
      <Field
        label="Allergies (optional)"
        name="allergies"
        value={v.allergies}
        onChange={set('allergies')}
        placeholder="penicillin, sulfa"
        hint="Separate with commas. We'll warn you if a new medicine matches."
      />
      <ChipGroup
        legend="Colour (helps tell people apart)"
        name="color"
        value={v.color}
        onChange={(c) => setV({ ...v, color: c })}
        options={COLORS.map((c) => ({ value: c, label: COLOR_LABEL[c] }))}
      />
      <SubmitButton pending={pending}>Save member</SubmitButton>
    </form>
  );
}
