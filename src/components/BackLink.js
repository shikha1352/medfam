'use client';
import Link from 'next/link';
import { useLang } from './useLang';
import { t } from '@/lib/i18n';

export default function BackLink({ href = '/', children }) {
  const lang = useLang();
  return (
    <Link href={href} className="inline-flex min-h-11 items-center text-lg text-sky-800 hover:underline">
      <span aria-hidden="true" className="mr-1">‹</span> {children || t(lang, 'back')}
    </Link>
  );
}
