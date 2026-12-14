'use client';
// "Bought more" box: adds units to the stock.
import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { refillMedicine } from '@/app/memberActions';
import { t } from '@/lib/i18n';

export default function RefillForm({ medId, medName, lang = 'en' }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState('');
  const [error, setError] = useState(null);
  const [pending, startTransition] = useTransition();

  const save = (e) => {
    e.preventDefault();
    startTransition(async () => {
      const res = await refillMedicine(medId, amount);
      if (res.error) return setError(res.error);
      setOpen(false);
      setAmount('');
      setError(null);
      router.refresh();
    });
  };

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="min-h-11 rounded-xl border border-stone-300 bg-white px-4 font-semibold hover:bg-stone-50">
        {t(lang, 'boughtMore')}
      </button>
    );
  }

  const inputId = `refill-${medId}`;
  return (
    <form onSubmit={save} className="flex w-full flex-wrap items-end gap-2">
      <div className="flex-1">
        <label htmlFor={inputId} className="block text-sm text-stone-600">{t(lang, 'howManyBought', { name: medName })}</label>
        <input
          id={inputId}
          inputMode="numeric"
          autoFocus
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          placeholder="30"
          aria-invalid={error ? 'true' : undefined}
          className="h-11 w-full rounded-xl border border-stone-300 bg-white px-3 text-lg"
        />
      </div>
      <button type="submit" disabled={pending} className="h-11 rounded-xl bg-sky-700 px-4 font-semibold text-white disabled:opacity-60">
        {pending ? t(lang, 'saving') : t(lang, 'add')}
      </button>
      <button type="button" onClick={() => setOpen(false)} className="h-11 rounded-xl border border-stone-300 bg-white px-4 font-semibold">
        {t(lang, 'cancel')}
      </button>
      {error && <p role="alert" className="w-full text-sm font-medium text-red-700">{error}</p>}
    </form>
  );
}
