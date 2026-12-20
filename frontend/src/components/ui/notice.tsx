import { ReactNode } from 'react';
import { cx } from './cx';

/** Message d'erreur, d'avertissement ou d'information, avec action éventuelle (Réessayer…). */
export function Notice({ tone = 'danger', children, action, className }: {
  tone?: 'danger' | 'warn' | 'info' | 'ok'; children: ReactNode; action?: ReactNode; className?: string;
}) {
  const tones = {
    danger: 'border-danger/30 bg-danger-soft text-danger',
    warn: 'border-warn/30 bg-warn-soft text-warn',
    info: 'border-sea/25 bg-sea-soft text-sea',
    ok: 'border-ok/30 bg-ok-soft text-ok',
  };
  return (
    <div role={tone === 'danger' ? 'alert' : 'status'} className={cx('flex items-start justify-between gap-3 rounded-md border px-3 py-2 text-sm', tones[tone], className)}>
      <div>{children}</div>
      {action}
    </div>
  );
}

export function EmptyState({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="rounded-lg border border-dashed border-line-strong px-6 py-10 text-center">
      <p className="font-medium">{title}</p>
      {children && <div className="mx-auto mt-1 max-w-md text-sm text-muted">{children}</div>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
