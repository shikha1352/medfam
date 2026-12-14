'use client';
// For small shared pieces (like the Back link) that sit outside the server-rendered part.
// Reads the "lang" cookie and updates instantly when the language button is pressed.
import { useEffect, useState } from 'react';

const read = () => (document.cookie.match(/(?:^|; )lang=(en|bn)/) || [])[1] || 'en';

export function useLang() {
  const [lang, setLang] = useState('en');
  useEffect(() => {
    setLang(read());
    const onChange = () => setLang(read());
    window.addEventListener('medfam-lang', onChange);
    return () => window.removeEventListener('medfam-lang', onChange);
  }, []);
  return lang;
}
