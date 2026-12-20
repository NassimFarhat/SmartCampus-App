import { Suspense } from 'react';
import { ChatScreen } from '@/features/chat/chat-screen';

export default function ChatPage() {
  return <Suspense><ChatScreen /></Suspense>;
}
