import { Fragment } from 'react';
import { isArabicScript } from '@/lib/format';

const URL_PATTERN = /(https?:\/\/[^\s)]+[^\s).,;!?])/g;

/** Texte d'une réponse : retours à la ligne gardés, liens cliquables, sens de lecture selon l'écriture. */
export function RichText({ text, className }: { text: string; className?: string }) {
  const parts = text.split(URL_PATTERN);
  return (
    <div dir={isArabicScript(text) ? 'rtl' : 'auto'} className={`whitespace-pre-line break-words ${className ?? ''}`}>
      {parts.map((part, i) => (i % 2 === 1
        ? <a key={i} href={part} target="_blank" rel="noreferrer" className="break-all">{part}</a>
        : <Fragment key={i}>{part}</Fragment>))}
    </div>
  );
}
