import { ReactNode } from 'react';
import { RequireAuth } from '@/lib/auth/require-auth';

export const metadata = { title: 'Mon profil' };

export default function ProfileLayout({ children }: { children: ReactNode }) {
  return <RequireAuth>{children}</RequireAuth>;
}
