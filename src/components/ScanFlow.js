'use client';
// AI scan screen. The key HCI + safety idea:  AI SUGGESTS, the HUMAN CONFIRMS.
//   pick photo -> shrink it -> AI reads it -> user checks/edits each line -> save ticked lines
import { useState, useTransition } from 'react';
import { scanPrescription, saveScannedMedicines } from '@/app/scanActions';
import { parsePattern, FORMS, LABELS } from '@/lib/pattern';
import { t as tx, formatTime, formName } from '@/lib/i18n';

const LOW_CONFIDENCE = 0.8;

// Shrink the photo in the browser: faster upload on mobile data, and stays under the size limit
async function shrinkImage(file, maxSide = 1400, quality = 0.75) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = reject;
      i.src = url;
    });
    const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(img.width * scale);
    canvas.height = Math.round(img.height * scale);
    canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
    return new File([blob], 'prescription.jpg', { type: 'image/jpeg' });
  } finally {
    URL.revokeObjectURL(url);
  }
}

export default function ScanFlow({ members, lang = 'en' }) {
  const L = (key, vars) => tx(lang, key, vars); // translate
  const [phase, setPhase] = useState('pick'); // pick | reading | review
  const [preview, setPreview] = useState(null);
  const [items, setItems] = useState([]);
  const [extractionId, setExtractionId] = useState(null);
  const [demo, setDemo] = useState(false);
  const [memberId, setMemberId] = useState(members[0].id);
  const [error, setError] = useState(null);
  const [lineErrors, setLineErrors] = useState({});
  const [warnings, setWarnings] = useState([]);
  const [confirmWarnings, setConfirmWarnings] = useState(false);
  const [pending, startTransition] = useTransition();

  // ---------- Step A: photo -> AI ----------
  const onFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // allow picking the same file again
    if (!file) return;
    setError(null);
    setPreview(URL.createObjectURL(file));
    setPhase('reading');
    try {
      const small = await shrinkImage(file);
      const fd = new FormData();
      fd.append('photo', small);
      const res = await scanPrescription(fd);
      if (res.error) {
        setError(res.error);
        return setPhase('pick');
      }
      setItems(res.medicines.map((m, i) => ({ ...m, key: `k${i}`, checked: false })));
      setExtractionId(res.extractionId);
      setDemo(res.demo);
      setPhase('review');
    } catch (err) {
      console.error(err);
      setError(L('e_photoRead'));
      setPhase('pick');
    }
  };

  // Editing a line un-ticks it: the user must look at it again
  const update = (key, patch) => {
    setItems((prev) => prev.map((x) => (x.key === key ? { ...x, ...patch, checked: 'checked' in patch ? patch.checked : false } : x)));
    setWarnings([]);
    setConfirmWarnings(false);
    setError(null);
  };

  // ---------- Step B: save ticked lines ----------
  const save = () =>
    startTransition(async () => {
      setError(null);
      setLineErrors({});
      const res = await saveScannedMedicines({ memberId, items, extractionId, confirmWarnings });
      if (!res) return; // redirected
      if (res.error) setError(res.error);
      if (res.errors) setLineErrors(res.errors);
      if (res.warnings) setWarnings(res.warnings);
    });

  // ============ RENDER ============
  if (phase === 'pick') {
    return (
      <div className="space-y-4">
        {error && <p role="alert" className="rounded-xl bg-red-100 p-3 font-medium text-red-800">{error}</p>}
        <p className="text-stone-600">{L('scanTip')}</p>
        {/* A <label> wrapping a hidden file input = a big, accessible button */}
        <label className="flex min-h-20 cursor-pointer items-center justify-center rounded-2xl bg-sky-700 text-xl font-semibold text-white hover:bg-sky-800 has-[:focus-visible]:outline has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-sky-900">
          <input type="file" accept="image/*" capture="environment" onChange={onFile} className="sr-only" />
          {L('takePhoto')}
        </label>
        <label className="flex min-h-14 cursor-pointer items-center justify-center rounded-2xl border border-stone-300 bg-white text-lg font-semibold hover:bg-stone-50 has-[:focus-visible]:outline has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-sky-700">
          <input type="file" accept="image/*" onChange={onFile} className="sr-only" />
          {L('fromGallery')}
        </label>
      </div>
    );
  }

  if (phase === 'reading') {
    return (
      <div className="space-y-4 text-center" aria-live="polite" aria-busy="true">
        {preview && <img src={preview} alt={L('photoAlt')} className="mx-auto max-h-72 rounded-2xl object-contain" />}
        <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-sky-200 border-t-sky-700" aria-hidden="true" />
        <p className="text-lg text-stone-600">{L('reading')}</p>
      </div>
    );
  }

  // ---------- REVIEW ----------
  const checkedCount = items.filter((x) => x.checked).length;
  return (
    <div className="space-y-5">
      {demo && <p className="rounded-xl bg-sky-50 p-3 text-sky-900">{L('scanDemo')}</p>}
      <p className="rounded-xl bg-amber-100 p-3 text-amber-900">{L('scanAiNote')}</p>

      {preview && (
        <details className="rounded-xl border border-stone-200 bg-white p-3">
          <summary className="cursor-pointer font-semibold">{L('showPhoto')}</summary>
          <img src={preview} alt={L('photoAlt')} className="mt-3 w-full rounded-xl" />
        </details>
      )}

      <fieldset>
        <legend className="mb-2 font-medium">{L('forWhom')}</legend>
        <div className="flex flex-wrap gap-2">
          {members.map((m) => (
            <label key={m.id} className="flex min-h-12 cursor-pointer items-center rounded-full border border-stone-300 bg-white px-4 has-[:checked]:border-sky-700 has-[:checked]:bg-sky-100 has-[:checked]:font-semibold has-[:checked]:text-sky-900">
              <input type="radio" name="who" className="sr-only" checked={memberId === m.id} onChange={() => { setMemberId(m.id); setWarnings([]); setConfirmWarnings(false); }} />
              {memberId === m.id && <span aria-hidden="true" className="mr-1">✓</span>}
              {m.name}
            </label>
          ))}
        </div>
      </fieldset>

      {items.length === 0 && (
        <p className="rounded-xl bg-stone-200 p-3">{L('noneFound')}</p>
      )}

      {items.map((x, i) => {
        const low = x.confidence < LOW_CONFIDENCE;
        const parsed = parsePattern(x.pattern);
        const id = (f) => `${x.key}-${f}`;
        return (
          <div key={x.key} className={`space-y-3 rounded-2xl p-4 ${low ? 'border-2 border-amber-500 bg-amber-50' : 'border border-stone-200 bg-white'}`}>
            <p className={`font-semibold ${low ? 'text-amber-900' : 'text-emerald-800'}`}>
              {low ? L('unclear') : L('clear')}
              {x.note && <span className="font-normal"> · {x.note}</span>}
            </p>

            <div>
              <label htmlFor={id('name')} className="block text-sm text-stone-600">{L('med_name')}</label>
              <input id={id('name')} value={x.name} onChange={(e) => update(x.key, { name: e.target.value })} className="h-12 w-full rounded-xl border border-stone-300 bg-white px-3 text-lg" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor={id('strength')} className="block text-sm text-stone-600">{L('s_strength')}</label>
                <input id={id('strength')} value={x.strength} onChange={(e) => update(x.key, { strength: e.target.value })} className="h-12 w-full rounded-xl border border-stone-300 bg-white px-3 text-lg" />
              </div>
              <div>
                <label htmlFor={id('pattern')} className="block text-sm text-stone-600">{L('s_pattern')}</label>
                <input id={id('pattern')} value={x.pattern} onChange={(e) => update(x.key, { pattern: e.target.value })} className="h-12 w-full rounded-xl border border-stone-300 bg-white px-3 text-lg" />
              </div>
              <div>
                <label htmlFor={id('days')} className="block text-sm text-stone-600">{L('med_days')}</label>
                <input id={id('days')} inputMode="numeric" value={x.durationDays ?? ''} onChange={(e) => update(x.key, { durationDays: e.target.value })} className="h-12 w-full rounded-xl border border-stone-300 bg-white px-3 text-lg" />
              </div>
              <div>
                <label htmlFor={id('timing')} className="block text-sm text-stone-600">{L('s_withFood')}</label>
                <select id={id('timing')} value={x.timing} onChange={(e) => update(x.key, { timing: e.target.value })} className="h-12 w-full rounded-xl border border-stone-300 bg-white px-3 text-lg">
                  {Object.keys(LABELS).map((v) => <option key={v} value={v}>{L(v)}</option>)}
                </select>
              </div>
            </div>
            <div>
              <label htmlFor={id('form')} className="block text-sm text-stone-600">{L('med_type')}</label>
              <select id={id('form')} value={x.form} onChange={(e) => update(x.key, { form: e.target.value })} className="h-12 w-full rounded-xl border border-stone-300 bg-white px-3 text-lg">
                {FORMS.map((f) => <option key={f} value={f}>{formName(lang, f)}</option>)}
              </select>
            </div>

            {/* Show what the pattern means, so mistakes are easy to spot */}
            <p className="text-stone-700">
              {parsed && parsed.times.length > 0
                ? L('patternMeans', { dose: parsed.dose, times: parsed.times.map((tm) => formatTime(lang, tm)).join(', ') })
                : L('patternBad')}
            </p>

            {lineErrors[x.key] && <p role="alert" className="font-medium text-red-700">{lineErrors[x.key]}</p>}

            <label className="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl bg-white/60 px-2">
              <input
                type="checkbox"
                checked={x.checked}
                onChange={(e) => update(x.key, { checked: e.target.checked })}
                className="h-7 w-7 accent-sky-700"
              />
              <span className="text-lg">{L('checkedLine', { n: i + 1 })}</span>
            </label>
          </div>
        );
      })}

      {warnings.length > 0 && (
        <div role="alert" className="space-y-3 rounded-2xl border-2 border-red-300 bg-red-50 p-4 text-red-900">
          <p className="font-semibold">{L('checkBeforeSave')}</p>
          <ul className="list-disc space-y-1 pl-5">{warnings.map((w) => <li key={w}>{w}</li>)}</ul>
          <label className="flex min-h-12 cursor-pointer items-center gap-3">
            <input type="checkbox" checked={confirmWarnings} onChange={(e) => setConfirmWarnings(e.target.checked)} className="h-6 w-6 accent-red-700" />
            <span>{L('checkedAddAnyway')}</span>
          </label>
        </div>
      )}

      {error && <p role="alert" className="rounded-xl bg-red-100 p-3 font-medium text-red-800">{error}</p>}

      <button
        type="button"
        onClick={save}
        disabled={pending}
        className="flex min-h-16 w-full items-center justify-center rounded-2xl bg-sky-700 text-xl font-semibold text-white hover:bg-sky-800 disabled:opacity-60"
      >
        {pending ? L('saving') : checkedCount === 1 ? L('addChecked1') : L('addChecked', { n: checkedCount })}
      </button>
      <button type="button" onClick={() => { setPhase('pick'); setItems([]); setWarnings([]); }} className="w-full min-h-12 rounded-2xl border border-stone-300 bg-white font-semibold">
        {L('scanAnother')}
      </button>
      <p className="text-center text-sm text-stone-500">{L('disclaimer')}</p>
    </div>
  );
}
