import Link from 'next/link';

/** Nom de la plateforme : « Smart » en encre, « Campus » en olive, les deux écoles en dessous. */
export function Wordmark({ href = '/' }: { href?: string }) {
  return (
    <Link href={href} className="group flex flex-col leading-none text-ink no-underline">
      <span className="text-lg font-semibold tracking-tight">Smart<span className="text-olive">Campus</span></span>
      <span className="mt-1 text-xs text-muted">IIT et ISB, Sfax</span>
    </Link>
  );
}
