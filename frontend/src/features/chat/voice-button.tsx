'use client';

import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { errorMessage } from '@/lib/api/http';
import { conversationsApi } from '@/lib/api/services';

const MAX_SECONDS = 60;

/** Message vocal : enregistrement dans le navigateur, transcription par le service IA, texte à relire avant l'envoi. */
export function VoiceButton({ disabled, onText, onError }: {
  disabled?: boolean; onText: (text: string) => void; onError: (message: string) => void;
}) {
  const [state, setState] = useState<'idle' | 'recording' | 'transcribing'>('idle');
  const [seconds, setSeconds] = useState(0);
  const recorder = useRef<MediaRecorder | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => () => { if (timer.current) clearInterval(timer.current); recorder.current?.stream.getTracks().forEach((t) => t.stop()); }, []);

  async function start() {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      onError('Ce navigateur ne permet pas d’enregistrer la voix.');
      return;
    }
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      onError('Micro refusé : autorisez-le dans le navigateur pour envoyer un message vocal.');
      return;
    }
    const chunks: Blob[] = [];
    const rec = new MediaRecorder(stream);
    rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
    rec.onstop = async () => {
      stream.getTracks().forEach((t) => t.stop());
      if (timer.current) clearInterval(timer.current);
      setState('transcribing');
      try {
        const type = rec.mimeType || 'audio/webm';
        const { text } = await conversationsApi.transcribe(new Blob(chunks, { type }), type.includes('ogg') ? 'message.ogg' : 'message.webm');
        if (text.trim()) onText(text.trim());
        else onError('Aucune parole reconnue dans l’enregistrement.');
      } catch (e) {
        onError(errorMessage(e));
      } finally {
        setState('idle');
      }
    };
    recorder.current = rec;
    rec.start();
    setSeconds(0);
    setState('recording');
    timer.current = setInterval(() => setSeconds((s) => {
      if (s + 1 >= MAX_SECONDS) rec.stop();
      return s + 1;
    }), 1000);
  }

  if (state === 'recording') {
    return (
      <Button variant="danger" onClick={() => recorder.current?.stop()} aria-live="polite">
        <span className="size-2 animate-pulse rounded-full bg-danger" aria-hidden />Arrêter ({seconds} s)
      </Button>
    );
  }
  return (
    <Button onClick={start} disabled={disabled} busy={state === 'transcribing'} title="Dicter un message (60 s au plus)">
      {state === 'transcribing' ? 'Transcription' : 'Dicter'}
    </Button>
  );
}
