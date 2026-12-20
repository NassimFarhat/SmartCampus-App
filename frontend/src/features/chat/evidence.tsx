import { Badge } from '@/components/ui/badge';
import { MessageMeta, Source } from '@/lib/api/types';
import { AGENT_LABEL, formatMs, LANG_LABEL } from '@/lib/format';

/**
 * Les preuves d'une réponse : chaque page citée avec la proximité de sens (cosinus) entre la question et le
 * passage retrouvé. Une fiche de formation lue dans la base de l'équipe n'a pas de cosinus.
 */
export function Sources({ sources }: { sources: Source[] }) {
  if (!sources.length) return null;
  return (
    <div className="mt-3 border-t border-line pt-3">
      <p className="mb-2 text-xs font-medium text-muted">D’où vient cette réponse</p>
      <ul className="space-y-1.5">
        {sources.map((s) => (
          <li key={`${s.url}-${s.title}`} className="grid grid-cols-[1fr_auto] items-center gap-x-3 text-sm">
            <a href={s.url} target="_blank" rel="noreferrer" className="truncate" title={s.url}>{s.title || s.url}</a>
            {s.score === null ? (
              <span className="text-xs text-muted">fiche de la base</span>
            ) : (
              <span className="flex items-center gap-2" title="Proximité de sens entre la question et le passage (cosinus)">
                <span className="h-1.5 w-16 overflow-hidden rounded-full bg-line" aria-hidden>
                  <span className="block h-full rounded-full bg-sea" style={{ width: `${Math.max(4, Math.min(100, s.score * 100))}%` }} />
                </span>
                <span className="w-9 text-right text-xs tabular-nums text-muted">{s.score.toFixed(2)}</span>
              </span>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Ce que l'assistant a fait pour répondre : agent, langue, temps, contrôle des faits. */
export function AnswerFacts({ meta }: { meta: MessageMeta }) {
  const v = meta.verification;
  return (
    <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-muted">
      {meta.agent && <Badge>{`Agent ${AGENT_LABEL[meta.agent] ?? meta.agent}`}</Badge>}
      {meta.language && <Badge>{LANG_LABEL[meta.language] ?? meta.language}</Badge>}
      {meta.latencyMs !== undefined && <Badge>{formatMs(meta.latencyMs)}</Badge>}
      {v && v.checked > 0 && (
        <Badge tone="ok" className="cursor-help">
          <span title="Montants, dates et liens de la réponse comparés aux sources">{`${v.checked} montant(s), date(s) ou lien(s) contrôlé(s)`}</span>
        </Badge>
      )}
      {v && v.unverified.length > 0 && <Badge tone="warn">{`${v.unverified.length} affirmation(s) absente(s) des sources retirée(s)`}</Badge>}
      {v?.fallback && <Badge tone="warn">Réponse prudente</Badge>}
      {meta.cached && <Badge>Réponse déjà rédigée</Badge>}
      {meta.abstained && <Badge tone="warn">Pas d’information sûre</Badge>}
    </div>
  );
}
