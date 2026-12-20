import { ReactNode } from 'react';
import { RequireAuth } from '@/lib/auth/require-auth';

export const metadata = { title: 'Assistant' };

export default function ChatLayout({ children }: { children: ReactNode }) {
  return <RequireAuth>{children}</RequireAuth>;
}
