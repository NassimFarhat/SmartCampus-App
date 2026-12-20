import { ReactNode } from 'react';
import { cx } from './cx';

export type Tone = 'neutral' | 'olive' | 'sea' | 'ok' | 'warn' | 'danger';

const TONES: Record<Tone, string> = {
  neutral: 'bg-line/60 text-ink',
  olive: 'bg-olive-soft text-olive-dark',
  sea: 'bg-sea-soft text-sea',
  ok: 'bg-ok-soft text-ok',
  warn: 'bg-warn-soft text-warn',
  danger: 'bg-danger-soft text-danger',
};

export function Badge({ tone = 'neutral', children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
  return <span className={cx('inline-flex items-center rounded-sm px-1.5 py-0.5 text-xs font-medium whitespace-nowrap', TONES[tone], className)}>{children}</span>;
}

/** Couleur d'école, la même partout : IIT en bleu de mer, ISB en olive. */
export function SchoolBadge({ school, empty }: { school: string | null | undefined; empty?: string }) {
  if (!school) return empty ? <Badge>{empty}</Badge> : <span className="text-muted">—</span>;
  return <Badge tone={school === 'IIT' ? 'sea' : 'olive'}>{school}</Badge>;
}
