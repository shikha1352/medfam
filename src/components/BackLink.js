import Link from 'next/link';

export default function BackLink({ href = '/', children = 'Back' }) {
  return (
    <Link href={href} className="inline-flex min-h-11 items-center text-lg text-sky-800 hover:underline">
      <span aria-hidden="true" className="mr-1">‹</span> {children}
    </Link>
  );
}
