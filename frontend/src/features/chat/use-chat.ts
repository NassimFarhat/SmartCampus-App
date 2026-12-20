'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { errorMessage } from '@/lib/api/http';
import { conversationsApi } from '@/lib/api/services';
import { Conversation, Message, Source } from '@/lib/api/types';

export interface Draft {
  question: string;
  text: string;
  sources: Source[];
}

/**
 * État d'une conversation : messages enregistrés, réponse en cours d'écriture (flux) et erreurs.
 * La question n'est ajoutée pour de bon qu'à la réception de la réponse contrôlée, comme côté backend.
 */
export function useChat(conversationId: string | null, onChanged: (c: Conversation) => void) {
  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    abortRef.current?.abort();
    setDraft(null);
    setError(null);
    if (!conversationId) { setConversation(null); setMessages([]); return; }
    let live = true;
    setLoading(true);
    conversationsApi.get(conversationId)
      .then((r) => { if (live) { setConversation(r.conversation); setMessages(r.messages); } })
      .catch((e) => { if (live) setError(errorMessage(e)); })
      .finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, [conversationId]);

  const send = useCallback(async (text: string, options: { voice: boolean; stream: boolean }): Promise<boolean> => {
    if (!conversationId) return false;
    setError(null);
    setDraft({ question: text, text: '', sources: [] });
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      if (!options.stream) {
        const exchange = await conversationsApi.ask(conversationId, text, options.voice);
        setMessages((all) => [...all, exchange.question, exchange.answer]);
        setConversation(exchange.conversation);
        onChanged(exchange.conversation);
        return true;
      }
      for await (const event of conversationsApi.askStream(conversationId, text, options.voice, controller.signal)) {
        if (event.type === 'meta') setDraft((d) => d && { ...d, sources: event.data.sources });
        else if (event.type === 'token') setDraft((d) => d && { ...d, text: d.text + event.data.text });
        else if (event.type === 'done') {
          setMessages((all) => [...all, event.data.question, event.data.answer]);
          setConversation(event.data.conversation);
          onChanged(event.data.conversation);
          return true;
        } else if (event.type === 'error') {
          setError(event.data.detail);
          return false;
        }
      }
      setError('La réponse s’est interrompue. Renvoyez la question.');
      return false;
    } catch (e) {
      if (!(e instanceof DOMException && e.name === 'AbortError')) setError(errorMessage(e));
      return false;
    } finally {
      setDraft(null);
      abortRef.current = null;
    }
  }, [conversationId, onChanged]);

  const stop = useCallback(() => abortRef.current?.abort(), []);

  return { conversation, setConversation, messages, loading, draft, error, setError, send, stop, busy: draft !== null };
}
