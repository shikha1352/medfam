'use client';
// Add-medicine form. HCI ideas used here:
//  - Match the real world: type "1+0+1" like on a Bangladeshi prescription, times fill in
//  - Error prevention: inline errors, duplicate/allergy warnings before saving
//  - User control: warnings never block; you confirm after checking
import { useActionState, useState, startTransition } from 'react';
import { createMedicine } from '@/app/actions';
import { Field, ChipGroup, FieldError, SubmitButton } from './form';
import { parsePattern, normaliseTime, SLOT_TIMES, FORMS, LABELS } from '@/lib/pattern';
import { prettyTime } from '@/lib/doses';

const SLOT_NAME = { [SLOT_TIMES.morning]: 'Morning', [SLOT_TIMES.noon]: 'Noon', [SLOT_TIMES.night]: 'Night' };

export default function MedicineForm({ members, defaultMemberId }) {
  const [state, action, pending] = useActionState(createMedicine, {});
  const errors = state?.errors || {};

  // We submit by hand (instead of <form action>) so React does not clear the fields
  // when the server sends back an error.
  const submit = (e) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    startTransition(() => action(data));
  };
  const warnings = state?.warnings || [];

  const [v, setV] = useState({
    memberId: defaultMemberId || members[0]?.id,
    name: '',
    strength: '',
    form: 'tablet',
    pattern: '',
    dose: '1',
    label: 'after_meal',
    days: '',
    stock: '',
  });
  const [times, setTimes] = useState([SLOT_TIMES.morning]);
  const [customTime, setCustomTime] = useState('');
  const [customError, setCustomError] = useState(null);
  const [confirm, setConfirm] = useState(false);

  // Any change after a warning means the user must look again
  const set = (key) => (e) => {
    setV({ ...v, [key]: e.target.value });
    setConfirm(false);
  };

  // Typing "1+0+1" fills in times and units automatically
  const onPattern = (e) => {
    const pattern = e.target.value;
    const parsed = parsePattern(pattern);
    setV({ ...v, pattern, dose: parsed ? String(parsed.dose) : v.dose });
    if (parsed) setTimes(parsed.times);
  };

  const toggleTime = (t) => setTimes((prev) => (prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t].sort()));

  const addCustom = () => {
    const t = normaliseTime(customTime);
    if (!t) return setCustomError('Pick a time first');
    if (!times.includes(t)) setTimes([...times, t].sort());
    setCustomTime('');
    setCustomError(null);
  };

  const customTimes = times.filter((t) => !Object.values(SLOT_TIMES).includes(t));

  return (
    <form onSubmit={submit} className="space-y-6" noValidate>
      <ChipGroup
        legend="For whom?"
        name="memberId"
        value={v.memberId}
        onChange={(id) => { setV({ ...v, memberId: id }); setConfirm(false); }}
        options={members.map((m) => ({ value: m.id, label: m.name }))}
        error={errors.memberId}
      />

      <Field label="Medicine name" name="name" value={v.name} onChange={set('name')} placeholder="Napa" error={errors.name} autoComplete="off" />
      <Field label="Strength (optional)" name="strength" value={v.strength} onChange={set('strength')} placeholder="500 mg" />

      <ChipGroup
        legend="Type"
        name="form"
        value={v.form}
        onChange={(f) => setV({ ...v, form: f })}
        options={FORMS.map((f) => ({ value: f, label: f[0].toUpperCase() + f.slice(1) }))}
      />

      {/* Pattern shortcut. Not sent to the server: it only fills in the times below. */}
      <Field
        label="Dose pattern (morning + noon + night)"
        name="pattern_helper"
        value={v.pattern}
        onChange={onPattern}
        placeholder="1+0+1"
        hint="Type it like the prescription. Times below fill in by themselves."
        autoComplete="off"
      />

      <fieldset className="space-y-2">
        <legend className="mb-1 font-medium">When to take</legend>
        <div className="flex flex-wrap gap-2">
          {Object.values(SLOT_TIMES).map((t) => {
            const on = times.includes(t);
            return (
              <button
                type="button"
                key={t}
                aria-pressed={on}
                onClick={() => toggleTime(t)}
                className={`min-h-12 rounded-full border px-4 ${on ? 'border-sky-700 bg-sky-100 font-semibold text-sky-900' : 'border-stone-300 bg-white'}`}
              >
                {on && <span aria-hidden="true">✓ </span>}
                {SLOT_NAME[t]} {prettyTime(t)}
              </button>
            );
          })}
          {customTimes.map((t) => (
            <button
              type="button"
              key={t}
              onClick={() => toggleTime(t)}
              aria-label={`Remove ${prettyTime(t)}`}
              className="min-h-12 rounded-full border border-sky-700 bg-sky-100 px-4 font-semibold text-sky-900"
            >
              {prettyTime(t)} ✕
            </button>
          ))}
        </div>
        <div className="flex items-end gap-2">
          <div className="flex-1">
            <label htmlFor="customTime" className="block text-sm text-stone-600">Other time</label>
            <input
              id="customTime"
              type="time"
              value={customTime}
              onChange={(e) => setCustomTime(e.target.value)}
              className="h-12 w-full rounded-xl border border-stone-300 bg-white px-3 text-lg"
            />
          </div>
          <button type="button" onClick={addCustom} className="h-12 rounded-xl border border-stone-300 bg-white px-5 font-semibold">
            ＋ Add
          </button>
        </div>
        <FieldError error={customError || errors.times} />
        {/* The chosen times travel to the server as hidden fields */}
        {times.map((t) => (
          <input key={t} type="hidden" name="times" value={t} />
        ))}
      </fieldset>

      <ChipGroup
        legend="With food?"
        name="label"
        value={v.label}
        onChange={(l) => setV({ ...v, label: l })}
        options={Object.entries(LABELS).map(([value, label]) => ({ value, label }))}
      />

      <div className="grid grid-cols-2 gap-4">
        <Field label="Units each time" name="dose" value={v.dose} onChange={set('dose')} inputMode="decimal" error={errors.dose} />
        <Field label="Days (empty = ongoing)" name="days" value={v.days} onChange={set('days')} inputMode="numeric" placeholder="7" error={errors.days} />
      </div>
      <Field
        label="How many do you have? (optional)"
        name="stock"
        value={v.stock}
        onChange={set('stock')}
        inputMode="numeric"
        placeholder="30"
        hint="Used to warn you before it runs out."
        error={errors.stock}
      />

      {/* Safety warnings from the server */}
      {warnings.length > 0 && (
        <div role="alert" className="space-y-3 rounded-2xl border-2 border-red-300 bg-red-50 p-4 text-red-900">
          <p className="font-semibold">⚠ Please check before saving</p>
          <ul className="list-disc space-y-1 pl-5">
            {warnings.map((w) => <li key={w}>{w}</li>)}
          </ul>
          <label className="flex min-h-12 cursor-pointer items-center gap-3">
            <input type="checkbox" checked={confirm} onChange={(e) => setConfirm(e.target.checked)} className="h-6 w-6 accent-red-700" />
            <span>I have checked this. Add it anyway.</span>
          </label>
        </div>
      )}
      {confirm && <input type="hidden" name="confirmWarnings" value="yes" />}

      <FieldError error={errors.form} />
      <SubmitButton pending={pending}>Save medicine</SubmitButton>
    </form>
  );
}
