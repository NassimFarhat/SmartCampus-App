import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cx } from '@/components/ui/cx';
import { ConversationSummary } from '@/lib/api/types';
import { CHANNEL_LABEL, CONVERSATION_STATUS_LABEL, formatDateTime } from '@/lib/format';

export function ConversationList({ items, selected, onSelect, onNew, creating }: {
  items: ConversationSummary[]; selected: string | null; onSelect: (id: string) => void; onNew: () => void; creating: boolean;
}) {
  return (
    <div className="flex h-full flex-col">
      <div className="p-3"><Button variant="primary" className="w-full" onClick={onNew} busy={creating}>Nouvelle conversation</Button></div>
      {items.length === 0 ? (
        <p className="px-4 text-sm text-muted">Vos conversations apparaîtront ici.</p>
      ) : (
        <ul className="flex-1 overflow-y-auto px-2 pb-3" aria-label="Mes conversations">
          {items.map((c) => (
            <li key={c.id}>
              <button type="button" onClick={() => onSelect(c.id)} aria-current={c.id === selected ? 'true' : undefined}
                className={cx('w-full rounded-md px-3 py-2 text-left hover:bg-paper', c.id === selected && 'bg-olive-soft')}>
                <span className="block truncate text-sm font-medium">{c.title}</span>
                <span className="mt-0.5 flex items-center gap-2 text-xs text-muted">
                  {formatDateTime(c.lastMessageAt)}
                  {c.channel === 'campagne' && <Badge tone="olive">{CHANNEL_LABEL.campagne}</Badge>}
                  {c.status !== 'open' && <Badge tone={c.status === 'handoff' ? 'warn' : 'neutral'}>{CONVERSATION_STATUS_LABEL[c.status]}</Badge>}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
