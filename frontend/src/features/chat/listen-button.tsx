'use client';

import { useEffect, useRef, useState } from 'react';
import { errorMessage } from '@/lib/api/http';
import { conversationsApi } from '@/lib/api/services';

/** « Écouter » : la réponse lue par les voix locales du service IA ; un second clic arrête la lecture. */
export function ListenButton({ text, language }: { text: string; language?: string }) {
  const [state, setState] = useState<'idle' | 'loading' | 'playing'>('idle');
  const [error, setError] = useState<string | null>(null);
  const audio = useRef<HTMLAudioElement | null>(null);
  const url = useRef<string | null>(null);

  useEffect(() => () => {
    audio.current?.pause();
    if (url.current) URL.revokeObjectURL(url.current);
  }, []);

  async function toggle() {
    if (state === 'playing') {
      audio.current?.pause();
      if (audio.current) audio.current.currentTime = 0;
      setState('idle');
      return;
    }
    setError(null);
    try {
      if (!url.current) {
        setState('loading');
        url.current = URL.createObjectURL(await conversationsApi.speak(text, language));
      }
      const player = audio.current ?? new Audio();
      player.src = url.current;
      player.onended = () => setState('idle');
      audio.current = player;
      await player.play();
      setState('playing');
    } catch (e) {
      setError(errorMessage(e));
      setState('idle');
    }
  }

  return (
    <div className="mt-2 flex items-center gap-2">
      <button
        type="button"
        onClick={toggle}
        disabled={state === 'loading'}
        aria-pressed={state === 'playing'}
        className="inline-flex h-7 items-center gap-1.5 rounded-md border border-line px-2 text-xs text-muted transition-colors hover:bg-paper hover:text-ink disabled:opacity-60"
      >
        {state === 'loading' && <span className="size-3 animate-spin rounded-full border-2 border-current border-r-transparent" aria-hidden />}
        {state === 'playing' ? 'Arrêter' : state === 'loading' ? 'Préparation' : 'Écouter'}
      </button>
      {error && <span className="text-xs text-danger" role="status">{error}</span>}
    </div>
  );
}
