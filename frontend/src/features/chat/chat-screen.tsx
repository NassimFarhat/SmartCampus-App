'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppHeader } from '@/components/layout/app-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/field';
import { Modal } from '@/components/ui/modal';
import { Notice } from '@/components/ui/notice';
import { Spinner } from '@/components/ui/spinner';
import { useToast } from '@/components/ui/toast';
import { errorMessage } from '@/lib/api/http';
import { conversationsApi } from '@/lib/api/services';
import { Conversation, ConversationSummary } from '@/lib/api/types';
import { CONVERSATION_STATUS_LABEL } from '@/lib/format';
import { Composer } from './composer';
import { ConversationList } from './conversation-list';
import { Sources } from './evidence';
import { MessageItem } from './message-item';
import { RichText } from './rich-text';
import { useChat } from './use-chat';

const SUGGESTIONS = [
  'Quelles licences propose l’IIT ?',
  'Combien coûte le cycle ingénieur ?',
  'bac eco, chnouma el chou3ab elli njm na9rahom fil ISB ?',
  'Comment se passe la préinscription ?',
];

export function ChatScreen() {
  const router = useRouter();
  const selected = useSearchParams().get('c');
  const toast = useToast();
  const [list, setList] = useState<ConversationSummary[]>([]);
  const [listError, setListError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [text, setText] = useState('');
  const [voice, setVoice] = useState(false);
  const [stream, setStream] = useState(true);
  const [renaming, setRenaming] = useState(false);
  const [title, setTitle] = useState('');
  const bottom = useRef<HTMLDivElement>(null);

  const loadList = useCallback(async () => {
    try {
      setList((await conversationsApi.list({ size: 50 })).items);
      setListError(null);
    } catch (e) {
      setListError(errorMessage(e));
    }
  }, []);
  useEffect(() => { void loadList(); }, [loadList]);

  const onChanged = useCallback((c: Conversation) => {
    setList((all) => {
      const rest = all.filter((x) => x.id !== c.id);
      const old = all.find((x) => x.id === c.id);
      return [{ ...(old ?? { messageCount: 0, lastMessage: null, ownerEmail: null, candidateName: null, candidatePhone: null }), ...c, lastMessageAt: new Date().toISOString() }, ...rest];
    });
  }, []);
  const chat = useChat(selected, onChanged);

  useEffect(() => { bottom.current?.scrollIntoView({ block: 'end' }); }, [chat.messages.length, chat.draft?.text]);

  const select = (id: string | null) => router.replace(id ? `/chat?c=${id}` : '/chat');

  async function create(): Promise<string | null> {
    setCreating(true);
    try {
      const c = await conversationsApi.start();
      setList((all) => [{ ...c, messageCount: 0, lastMessage: null, ownerEmail: null, candidateName: null, candidatePhone: null }, ...all]);
      select(c.id);
      return c.id;
    } catch (e) {
      chat.setError(errorMessage(e));
      return null;
    } finally {
      setCreating(false);
    }
  }

  async function send(message = text) {
    const content = message.trim();
    if (!content) return;
    if (!selected) {
      // première question sans conversation ouverte : on la crée, puis l'envoi part au changement d'adresse
      const id = await create();
      if (id) setPending(content);
      return;
    }
    setText('');
    const ok = await chat.send(content, { voice, stream });
    if (ok) setVoice(false);
    else setText(content); // rien n'est enregistré côté serveur : la question est rendue pour réessayer
  }

  const [pending, setPending] = useState<string | null>(null);
  useEffect(() => {
    if (pending && selected && !chat.loading) {
      const p = pending;
      setPending(null);
      void send(p);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pending, selected, chat.loading]);

  async function setStatus(status: Conversation['status']) {
    if (!chat.conversation) return;
    try {
      const c = await conversationsApi.setStatus(chat.conversation.id, status);
      chat.setConversation(c);
      onChanged(c);
    } catch (e) { toast(errorMessage(e), 'danger'); }
  }

  async function remove() {
    if (!chat.conversation || !window.confirm('Supprimer cette conversation et ses messages ?')) return;
    try {
      await conversationsApi.remove(chat.conversation.id);
      setList((all) => all.filter((c) => c.id !== chat.conversation?.id));
      select(null);
      toast('Conversation supprimée.');
    } catch (e) { toast(errorMessage(e), 'danger'); }
  }

  async function rename() {
    if (!chat.conversation || !title.trim()) return;
    try {
      const c = await conversationsApi.rename(chat.conversation.id, title.trim());
      chat.setConversation(c);
      onChanged(c);
      setRenaming(false);
    } catch (e) { toast(errorMessage(e), 'danger'); }
  }

  const closed = chat.conversation?.status === 'closed';

  return (
    <div className="flex h-dvh flex-col">
      <AppHeader />
      <div className="flex min-h-0 flex-1">
        <aside className="hidden w-72 shrink-0 border-r border-line bg-surface md:block">
          {listError && <Notice className="m-3">{listError}</Notice>}
          <ConversationList items={list} selected={selected} onSelect={select} onNew={create} creating={creating} />
        </aside>
        <section className="flex min-w-0 flex-1 flex-col" aria-label="Conversation">
          {chat.conversation && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-surface px-4 py-2">
              <div className="flex min-w-0 items-center gap-2">
                <h1 className="truncate text-base font-medium">{chat.conversation.title}</h1>
                {chat.conversation.status !== 'open' && (
                  <Badge tone={chat.conversation.status === 'handoff' ? 'warn' : 'neutral'}>{CONVERSATION_STATUS_LABEL[chat.conversation.status]}</Badge>
                )}
              </div>
              <div className="flex gap-1">
                <Button size="sm" variant="ghost" className="md:hidden" onClick={() => select(null)}>Mes conversations</Button>
                <Button size="sm" variant="ghost" onClick={() => { setTitle(chat.conversation!.title); setRenaming(true); }}>Renommer</Button>
                <Button size="sm" variant="ghost" onClick={() => setStatus(closed ? 'open' : 'closed')}>{closed ? 'Rouvrir' : 'Fermer'}</Button>
                <Button size="sm" variant="ghost" className="text-danger" onClick={remove}>Supprimer</Button>
              </div>
            </div>
          )}
          <div className="flex-1 overflow-y-auto px-4 py-6">
            <div className="mx-auto flex max-w-3xl flex-col gap-4">
              {!selected && (
                <div className="py-10">
                  <h1 className="text-2xl">Une question sur l’admission ?</h1>
                  <p className="mt-2 max-w-xl text-muted">
                    Formations, frais, conditions selon votre bac, préinscription, vie étudiante : l’assistant répond à partir
                    des pages officielles et vous montre lesquelles il a lues.
                  </p>
                  <ul className="mt-6 flex flex-col gap-2" aria-label="Exemples de questions">
                    {SUGGESTIONS.map((s) => (
                      <li key={s}>
                        <button type="button" onClick={() => send(s)} className="w-full rounded-md border border-line bg-surface px-4 py-2.5 text-left hover:border-olive hover:bg-olive-soft">{s}</button>
                      </li>
                    ))}
                  </ul>
                  <div className="mt-6 md:hidden">
                    <ConversationList items={list} selected={selected} onSelect={select} onNew={create} creating={creating} />
                  </div>
                </div>
              )}
              {chat.loading && <Spinner label="Chargement de la conversation" />}
              {selected && !chat.loading && chat.messages.length === 0 && !chat.draft && (
                <p className="py-10 text-center text-muted">Posez votre première question ci-dessous.</p>
              )}
              {chat.messages.map((m) => <MessageItem key={m.id} message={m} />)}
              {chat.draft && (
                <>
                  <div className="flex justify-end"><div className="max-w-[85%] rounded-lg rounded-br-sm bg-sea/85 px-4 py-2.5 text-white"><RichText text={chat.draft.question} /></div></div>
                  <article className="max-w-[92%] rounded-lg rounded-bl-sm border border-line bg-surface px-4 py-3" aria-live="polite" aria-busy="true">
                    {chat.draft.text ? <RichText text={chat.draft.text} className="typing-caret" /> : <Spinner label="L’assistant cherche dans les pages officielles" />}
                    <Sources sources={chat.draft.sources} />
                  </article>
                </>
              )}
              {chat.error && <Notice>{chat.error}</Notice>}
              <div ref={bottom} />
            </div>
          </div>
          {closed ? (
            <div className="border-t border-line bg-surface px-4 py-4 text-center text-sm text-muted">
              Cette conversation est fermée. <Button size="sm" variant="ghost" onClick={() => setStatus('open')}>Rouvrir</Button> ou <Button size="sm" variant="ghost" onClick={create}>en commencer une autre</Button>
            </div>
          ) : (
            <Composer value={text} onChange={setText} onSend={() => send()} onStop={chat.stop} busy={chat.busy || creating}
              voice={voice} onVoice={setVoice} stream={stream} onStream={setStream} onError={(m) => chat.setError(m)} />
          )}
        </section>
      </div>
      <Modal open={renaming} title="Renommer la conversation" onClose={() => setRenaming(false)}>
        <form onSubmit={(e) => { e.preventDefault(); void rename(); }} className="flex flex-col gap-3">
          <Input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} aria-label="Titre" autoFocus />
          <div className="flex justify-end gap-2"><Button onClick={() => setRenaming(false)}>Annuler</Button><Button type="submit" variant="primary">Renommer</Button></div>
        </form>
      </Modal>
    </div>
  );
}
