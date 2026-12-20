import { Notice } from '@/components/ui/notice';
import { Message } from '@/lib/api/types';
import { formatDateTime } from '@/lib/format';
import { AnswerFacts, Sources } from './evidence';
import { ListenButton } from './listen-button';
import { RichText } from './rich-text';

/** Un message : la question à droite, la réponse à gauche avec ses preuves. */
export function MessageItem({ message, showFacts = true }: { message: Message; showFacts?: boolean }) {
  if (message.role === 'user') {
    return (
      <div className="flex justify-end">
        <div className="max-w-[85%] rounded-lg rounded-br-sm bg-sea px-4 py-2.5 text-white">
          <RichText text={message.content} />
          <p className="mt-1 text-right text-[11px] text-white/70">
            {message.meta.voice ? 'Message vocal, ' : ''}{formatDateTime(message.createdAt)}
          </p>
        </div>
      </div>
    );
  }
  const meta = message.meta;
  return (
    <article className="max-w-[92%] rounded-lg rounded-bl-sm border border-line bg-surface px-4 py-3">
      {meta.campaignId && <p className="mb-1 text-xs text-muted">Message de l’équipe d’admission{meta.waPending ? ' (en attente : part sur WhatsApp à la première réponse du candidat)' : ''}</p>}
      {meta.waError && <p className="mb-1 text-xs text-danger">Non remis sur WhatsApp : {meta.waError}</p>}
      <RichText text={message.content} />
      {(meta.language === 'fr' || meta.language === 'en') && <ListenButton text={message.content} language={meta.language} />}
      {!!meta.attachments?.length && (
        <ul className="mt-3 flex flex-wrap gap-2">
          {meta.attachments.map((a) => (
            <li key={a.url}><a href={a.url} target="_blank" rel="noreferrer" className="inline-block rounded-md border border-olive/40 bg-olive-soft px-3 py-1 text-sm text-olive-dark no-underline hover:bg-olive hover:text-white">{a.title}</a></li>
          ))}
        </ul>
      )}
      {meta.handoff && <Notice tone="info" className="mt-3">Votre demande est transmise : un membre de l’équipe d’admission vous recontactera.</Notice>}
      {meta.optOut && <Notice tone="info" className="mt-3">C’est noté : vous ne recevrez plus de messages de relance.</Notice>}
      <Sources sources={meta.sources ?? []} />
      {showFacts && !meta.campaignId && <AnswerFacts meta={meta} />}
    </article>
  );
}
