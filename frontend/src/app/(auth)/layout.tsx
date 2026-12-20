import { ReactNode } from 'react';
import { Wordmark } from '@/components/layout/wordmark';

const EXAMPLES = [
  { text: 'Quels sont les frais du cycle ingénieur à l’IIT ?', lang: 'Français' },
  { text: 'bac technique, njm na9ra informatique ?', lang: 'Tunisien' },
  { text: 'كيفاش نسجل في ISB ؟', lang: 'Arabe', rtl: true },
];

/** Pages de connexion : à gauche, ce que l'assistant comprend (dans les langues des candidats) ; à droite, le formulaire. */
export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-dvh md:grid-cols-[1.1fr_1fr]">
      <section className="hidden flex-col justify-between bg-ink px-12 py-10 text-paper md:flex">
        <div className="[&_a]:text-paper [&_span]:text-paper/80"><Wordmark /></div>
        <div className="max-w-lg">
          <h1 className="text-3xl leading-tight">Les réponses sur l’admission, tirées des pages officielles de l’IIT et de l’ISB.</h1>
          <p className="mt-4 text-paper/75">
            Posez votre question comme vous l’écririez à un ami. L’assistant cite la page d’où vient chaque réponse.
          </p>
          <ul className="mt-8 space-y-3" aria-label="Exemples de questions">
            {EXAMPLES.map((e) => (
              <li key={e.text} className="flex items-baseline justify-between gap-4 border-l-2 border-olive pl-4">
                <span dir={e.rtl ? 'rtl' : undefined} className="text-lg">{e.text}</span>
                <span className="shrink-0 text-xs text-paper/60">{e.lang}</span>
              </li>
            ))}
          </ul>
        </div>
        <p className="text-xs text-paper/50">Projet de fin d’études, Sfax</p>
      </section>
      <section className="flex flex-col justify-center px-6 py-10 sm:px-12">
        <div className="mb-10 md:hidden"><Wordmark /></div>
        <div className="mx-auto w-full max-w-sm">{children}</div>
      </section>
    </div>
  );
}
