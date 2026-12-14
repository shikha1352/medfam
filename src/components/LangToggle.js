'use client';
// Language button in the top bar. Saves the choice in a cookie for 1 year,
// then asks the server to redraw the page in the new language.
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { saveSubscription } from '@/app/pushActions';

function readLang() {
  const match = document.cookie.match(/(?:^|; )lang=(en|bn)/);
  return match ? match[1] : 'en';
}

export default function LangToggle() {
  const router = useRouter();
  const [lang, setLang] = useState(null); // null until we read the cookie in the browser

  useEffect(() => {
    const l = readLang();
    setLang(l);
    document.documentElement.lang = l; // screen readers pronounce Bangla correctly
  }, []);

  const toggle = () => {
    const next = lang === 'bn' ? 'en' : 'bn';
    document.cookie = `lang=${next}; path=/; max-age=31536000; samesite=lax`;
    document.documentElement.lang = next;
    setLang(next);
    window.dispatchEvent(new Event('medfam-lang')); // small client parts (Back link) update too
    router.refresh(); // server parts are drawn again in the new language
    // Reminders on this device should also arrive in the new language
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.getRegistration().then(async (reg) => {
        const sub = await reg?.pushManager.getSubscription();
        if (sub) saveSubscription(sub.toJSON());
      }).catch(() => {});
    }
  };

  return (
    <button
      type="button"
      onClick={toggle}
      lang={lang === 'bn' ? 'en' : 'bn'}
      aria-label={lang === 'bn' ? 'Switch to English' : 'বাংলায় দেখুন (Switch to Bangla)'}
      className="flex min-h-11 items-center rounded-full border border-stone-300 px-3 font-semibold text-stone-800 hover:bg-stone-50"
    >
      {lang === null ? 'বাংলা / EN' : lang === 'bn' ? 'English' : 'বাংলা'}
    </button>
  );
}
