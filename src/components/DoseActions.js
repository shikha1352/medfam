'use client';
// The big buttons on the dose page, in English or Bangla.
// HCI: Fitts's law (huge "I took it" button at the bottom), Hick's law (3 choices),
// forgiveness (Undo), visibility of status (clear confirmation).
import { useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { markDose, undoDose } from '@/app/doseActions';
import { snoozeDose } from '@/app/pushActions';
import { t, formatTime } from '@/lib/i18n';

export default function DoseActions({ lang = 'en', medId, time, initialStatus, initialEventId, initialMarkedAt, canMark, viewOnly, speakText }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [status, setStatus] = useState(initialStatus);
  const [eventId, setEventId] = useState(initialEventId);
  const [markedAt, setMarkedAt] = useState(initialMarkedAt);
  const [error, setError] = useState(null);
  const [laterNote, setLaterNote] = useState(null);

  const done = status === 'taken' || status === 'skipped';

  const mark = (newStatus) =>
    startTransition(async () => {
      setError(null);
      const res = await markDose(medId, time, newStatus);
      if (res.error) return setError(res.error);
      setStatus(res.status);
      setEventId(res.eventId);
      setMarkedAt(res.markedAt);
      router.refresh();
    });

  const undo = () =>
    startTransition(async () => {
      setError(null);
      const res = await undoDose(eventId);
      if (res.error) return setError(res.error);
      setStatus('due');
      setEventId(null);
      setMarkedAt(null);
      router.refresh();
    });

  const later = () =>
    startTransition(async () => {
      setError(null);
      const res = await snoozeDose(medId, time, 15);
      if (res.error) return setError(res.error);
      setLaterNote(t(lang, 'laterNote', { time: formatTime(lang, res.remindAt) }));
    });

  // Browser text-to-speech. Bangla needs a Bangla voice on the device
  // (Android: Google TTS -> Bangla; Windows: Settings -> Time & language -> Speech).
  const speak = () => {
    if (!('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(speakText);
    u.lang = lang === 'bn' ? 'bn-BD' : 'en-US';
    const voice = window.speechSynthesis.getVoices().find((v) => v.lang.toLowerCase().startsWith(lang === 'bn' ? 'bn' : 'en'));
    if (voice) u.voice = voice;
    u.rate = 0.85;
    window.speechSynthesis.speak(u);
  };

  return (
    <div className="space-y-4">
      <button
        type="button"
        onClick={speak}
        className="mx-auto flex min-h-12 items-center gap-2 rounded-full border border-stone-300 bg-white px-5 font-semibold hover:bg-stone-50"
      >
        <span aria-hidden="true">🔊</span> {t(lang, 'readAloud')}
      </button>

      <div aria-live="polite" className="min-h-6">
        {error && <p role="alert" className="rounded-xl bg-red-100 p-3 font-medium text-red-800">{error}</p>}
        {laterNote && !done && <p className="rounded-xl bg-sky-50 p-3 text-sky-900">{laterNote}</p>}
      </div>

      {viewOnly ? (
        <p className="rounded-xl bg-stone-200 p-3 text-center text-stone-700">{t(lang, 'viewOnlyShort')}</p>
      ) : !canMark ? (
        <p className="rounded-xl bg-stone-200 p-3 text-center text-stone-700">{t(lang, 'notToday')}</p>
      ) : done ? (
        <div className="space-y-3">
          <div className={`rounded-2xl p-5 text-center ${status === 'taken' ? 'bg-emerald-100 text-emerald-900' : 'bg-stone-200 text-stone-800'}`}>
            <p className="text-2xl font-bold">
              <span aria-hidden="true">{status === 'taken' ? '✓ ' : '– '}</span>
              {status === 'taken' ? t(lang, 'markedTaken') : t(lang, 'markedSkipped')}
            </p>
            {markedAt && <p className="mt-1">{t(lang, 'atTime', { time: formatTime(lang, markedAt) })}</p>}
          </div>
          <Link href="/" className="flex min-h-16 items-center justify-center rounded-2xl bg-sky-700 text-xl font-semibold text-white hover:bg-sky-800">
            {t(lang, 'backToFamily')}
          </Link>
          <button
            type="button"
            onClick={undo}
            disabled={pending}
            className="flex min-h-12 w-full items-center justify-center rounded-2xl border border-stone-300 bg-white font-semibold hover:bg-stone-50 disabled:opacity-60"
          >
            {pending ? t(lang, 'undoing') : `↶ ${t(lang, 'undo')}`}
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          <button
            type="button"
            onClick={() => mark('taken')}
            disabled={pending}
            className="flex min-h-20 w-full items-center justify-center rounded-2xl bg-emerald-700 text-2xl font-bold text-white hover:bg-emerald-800 disabled:opacity-60"
          >
            {pending ? t(lang, 'saving') : `✓ ${t(lang, 'iTookIt')}`}
          </button>
          <div className="grid grid-cols-2 gap-3">
            <button type="button" onClick={later} disabled={pending} className="min-h-14 rounded-2xl border border-stone-300 bg-white text-lg font-semibold hover:bg-stone-50">
              {t(lang, 'later')}
            </button>
            <button type="button" onClick={() => mark('skipped')} disabled={pending} className="min-h-14 rounded-2xl border border-stone-300 bg-white text-lg font-semibold hover:bg-stone-50">
              {t(lang, 'skip')}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
