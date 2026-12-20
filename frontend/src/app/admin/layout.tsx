import { ReactNode } from 'react';
import { AdminShell } from '@/components/layout/admin-shell';
import { RequireAuth } from '@/lib/auth/require-auth';

export const metadata = { title: 'Administration' };

export default function AdminLayout({ children }: { children: ReactNode }) {
  return <RequireAuth role="admin"><AdminShell>{children}</AdminShell></RequireAuth>;
}
