// Server only: which language did the user choose? (saved in a cookie called "lang")
// cookies() reads the live request, so call this INSIDE a <Suspense> part of the page.
import { cookies } from 'next/headers';
import { LANGS, t } from './i18n';

export async function getLang() {
  const store = await cookies();
  const value = store.get('lang')?.value;
  return LANGS.includes(value) ? value : 'en';
}

// For server actions: a translate function in the visitor's language.
//   const tr = await serverT();  tr('e_name')
export async function serverT() {
  const lang = await getLang();
  const fn = (key, vars) => t(lang, key, vars);
  fn.lang = lang;
  return fn;
}
