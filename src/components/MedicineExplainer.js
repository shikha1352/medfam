'use client';
// "✨ What is this medicine for?" button on the dose page.
// Asks only when tapped (saves free AI quota), shows a clear "AI-generated" label.
import { useState, useTransition } from 'react';
import { explainMedicine } from '@/app/aiActions';

const TEXT = {
  en: {
    button: 'What is this medicine for?',
    loading: 'Asking AI…',
    usedFor: 'Used for',
    howToTake: 'How to take',
    sideEffects: 'Common side effects',
    warning: 'Get medical help if',
    unknown: "The AI doesn't recognise this name. Ask your pharmacist.",
    label: 'AI-generated general information. It can be wrong. Always follow your doctor or pharmacist.',
    hide: 'Hide',
  },
  bn: {
    button: 'এই ওষুধটা কীসের জন্য?',
    loading: 'AI-কে জিজ্ঞেস করা হচ্ছে…',
    usedFor: 'কীসের জন্য',
    howToTake: 'কীভাবে খাবেন',
    sideEffects: 'সাধারণ পার্শ্বপ্রতিক্রিয়া',
    warning: 'এসব হলে ডাক্তার দেখান',
    unknown: 'AI এই নামটি চিনতে পারেনি। ফার্মাসিস্টকে জিজ্ঞেস করুন।',
    label: 'AI-এর তৈরি সাধারণ তথ্য। ভুল হতে পারে। সবসময় ডাক্তার বা ফার্মাসিস্টের কথা মানুন।',
    hide: 'বন্ধ করুন',
  },
};

export default function MedicineExplainer({ medName, lang = 'en' }) {
  const tx = TEXT[lang] || TEXT.en;
  const [info, setInfo] = useState(null);
  const [error, setError] = useState(null);
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  const ask = () => {
    setOpen(true);
    if (info) return;
    startTransition(async () => {
      setError(null);
      const res = await explainMedicine(medName, lang);
      if (res.error) return setError(res.error);
      setInfo(res.info);
    });
  };

  const Section = ({ title, items }) =>
    items?.length ? (
      <div>
        <p className="font-semibold">{title}</p>
        <ul className="list-disc pl-5">{items.map((x) => <li key={x}>{x}</li>)}</ul>
      </div>
    ) : null;

  if (!open) {
    return (
      <button
        type="button"
        onClick={ask}
        className="mx-auto flex min-h-12 items-center gap-2 rounded-full border border-violet-300 bg-violet-50 px-5 font-semibold text-violet-900 hover:bg-violet-100"
      >
        <span aria-hidden="true">✨</span> {tx.button}
      </button>
    );
  }

  return (
    <section aria-live="polite" className="space-y-3 rounded-2xl border border-violet-200 bg-violet-50 p-4 text-left text-violet-950">
      <div className="flex items-center justify-between gap-2">
        <p className="font-semibold">✨ {medName}</p>
        <button type="button" onClick={() => setOpen(false)} className="min-h-11 rounded-full px-3 text-sm font-semibold hover:bg-violet-100">
          {tx.hide}
        </button>
      </div>

      {pending && <p>{tx.loading}</p>}
      {error && <p role="alert" className="rounded-xl bg-red-100 p-3 text-red-800">{error}</p>}

      {info && !info.known && <p>{tx.unknown}</p>}
      {info && info.known && (
        <div className="space-y-3">
          {info.usedFor && (
            <div>
              <p className="font-semibold">{tx.usedFor}</p>
              <p>{info.usedFor}</p>
            </div>
          )}
          <Section title={tx.howToTake} items={info.howToTake} />
          <Section title={tx.sideEffects} items={info.sideEffects || info.commonSideEffects} />
          <Section title={tx.warning} items={info.warningSigns} />
          {info.tip && <p className="rounded-xl bg-white/70 p-3">💡 {info.tip}</p>}
        </div>
      )}

      <p className="text-sm text-violet-800">⚠ {tx.label}</p>
    </section>
  );
}
