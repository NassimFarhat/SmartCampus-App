'use client';

import { FormEvent, KeyboardEvent, useEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/field';
import { VoiceButton } from './voice-button';

export const MAX_MESSAGE = 1000;

/** Zone de saisie : Entrée envoie, Maj+Entrée va à la ligne ; dictée vocale ; réponse au fil de l'eau ou d'un bloc. */
export function Composer({ value, onChange, onSend, onStop, busy, disabled, voice, onVoice, stream, onStream, onError }: {
  value: string; onChange: (v: string) => void; onSend: () => void; onStop: () => void; busy: boolean; disabled?: boolean;
  voice: boolean; onVoice: (v: boolean) => void; stream: boolean; onStream: (v: boolean) => void; onError: (m: string) => void;
}) {
  const area = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    const el = area.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 200)}px`;
  }, [value]);

  const tooLong = value.length > MAX_MESSAGE;
  const submit = (e?: FormEvent) => {
    e?.preventDefault();
    if (!busy && value.trim() && !tooLong) onSend();
  };
  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) submit(e);
  };

  return (
    <form onSubmit={submit} className="border-t border-line bg-surface px-4 py-3">
      <div className="mx-auto max-w-3xl">
        <label htmlFor="composer" className="sr-only">Votre question</label>
        <textarea id="composer" ref={area} rows={1} value={value} disabled={disabled}
          onChange={(e) => { onChange(e.target.value); if (!e.target.value) onVoice(false); }} onKeyDown={onKey}
          placeholder="Écrivez votre question, en français, en tunisien ou en arabe…"
          className="w-full resize-none rounded-md border border-line-strong bg-surface px-3 py-2.5 text-base leading-relaxed focus:border-sea focus:outline-none focus:ring-2 focus:ring-sea/25" dir="auto" />
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <VoiceButton disabled={busy || disabled} onError={onError} onText={(t) => { onChange(t); onVoice(true); area.current?.focus(); }} />
            <Checkbox label="Réponse au fil de l’eau" checked={stream} onChange={onStream} disabled={busy} />
          </div>
          <div className="flex items-center gap-3">
            {voice && <span className="text-xs text-muted">Transcription : relisez avant d’envoyer</span>}
            <span className={`text-xs tabular-nums ${tooLong ? 'text-danger' : 'text-muted'}`}>{value.length}/{MAX_MESSAGE}</span>
            {busy
              ? <Button onClick={onStop}>Arrêter</Button>
              : <Button type="submit" variant="primary" disabled={!value.trim() || tooLong || disabled}>Envoyer</Button>}
          </div>
        </div>
      </div>
    </form>
  );
}
