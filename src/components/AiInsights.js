'use client';
// "✨ AI insights" box on the member page.
// Plain code counts the last 14 days -> AI explains the patterns in kind, simple words.
import { useEffect, useState, useTransition } from 'react';
import { getAdherenceInsights } from '@/app/aiActions';

const TEXT = {
  en: {
    title: 'AI insights (last 14 days)',
    button: 'Get AI insights',
    loading: 'AI is looking at the last 14 days…',
    empty: 'Not enough history yet. Insights appear after a few days of use.',
    demo: 'Demo mode: simple rules, not AI. Add a GEMINI_API_KEY for real AI insights.',
    fallback: "The AI wasn't available, so these come from simple rules.",
    label: 'AI-generated. Not medical advice. Ask a doctor before changing any medicine time.',
    again: 'Refresh',
  },
  bn: {
    title: 'AI বিশ্লেষণ (গত ১৪ দিন)',
    button: 'AI বিশ্লেষণ দেখুন',
    loading: 'AI গত ১৪ দিনের তথ্য দেখছে…',
    empty: 'এখনও যথেষ্ট তথ্য নেই। কয়েক দিন ব্যবহারের পর বিশ্লেষণ দেখা যাবে।',
    demo: 'ডেমো মোড: সাধারণ নিয়মে তৈরি, AI নয়।',
    fallback: 'AI পাওয়া যায়নি, তাই সাধারণ নিয়মে তৈরি।',
    label: 'AI-এর তৈরি। এটি চিকিৎসা পরামর্শ নয়। ওষুধের সময় বদলানোর আগে ডাক্তারকে জিজ্ঞেস করুন।',
    again: 'আবার দেখুন',
  },
};

const ICON = { praise: '🌟', pattern: '📊', tip: '💡' };

export default function AiInsights({ memberId }) {
  const [lang, setLang] = useState('en');
  const [result, setResult] = useState(null);
  const [pending, startTransition] = useTransition();

  // This page doesn't pass the language, so read the same cookie the language button saves
  useEffect(() => {
    const m = document.cookie.match(/(?:^|; )lang=(en|bn)/);
    if (m) setLang(m[1]);
  }, []);
  const tx = TEXT[lang];

  const load = () =>
    startTransition(async () => {
      setResult(await getAdherenceInsights(memberId, lang));
    });

  return (
    <section aria-labelledby="ai-title" className="space-y-3 rounded-2xl border border-violet-200 bg-violet-50 p-4 text-violet-950">
      <div className="flex items-center justify-between gap-2">
        <h2 id="ai-title" className="text-lg font-semibold">✨ {tx.title}</h2>
        {result && !pending && (
          <button type="button" onClick={load} className="min-h-11 rounded-full px-3 text-sm font-semibold hover:bg-violet-100">
            {tx.again}
          </button>
        )}
      </div>

      {!result && !pending && (
        <button type="button" onClick={load} className="min-h-14 w-full rounded-2xl bg-violet-700 text-lg font-semibold text-white hover:bg-violet-800">
          {tx.button}
        </button>
      )}

      <div aria-live="polite" className="space-y-3">
        {pending && <p>{tx.loading}</p>}
        {result?.empty && <p>{tx.empty}</p>}
        {result?.demo && <p className="text-sm">{tx.demo}</p>}
        {result?.fallback && <p className="text-sm">{tx.fallback}</p>}
        {result?.insights?.map((x, i) => (
          <div key={i} className="rounded-xl bg-white p-3">
            <p className="font-semibold">
              <span aria-hidden="true">{ICON[x.kind] || '💡'} </span>
              {x.title}
            </p>
            <p className="text-stone-700">{x.detail}</p>
          </div>
        ))}
      </div>

      {result?.insights?.length > 0 && <p className="text-sm text-violet-800">⚠ {tx.label}</p>}
    </section>
  );
}
